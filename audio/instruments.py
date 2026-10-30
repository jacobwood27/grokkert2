#!/usr/bin/env python3
"""Instruments for "The Happy Rock": a lithophone, a koto, and a rin, all built in code.

(A sho was attempted and dropped: it measured as synthetic. See docs/AUDIO_KIT.md.)

Everything here is deterministic: the same arguments always give bit-identical float32 output at
48 kHz. There are no samples, SoundFonts, or downloaded audio; each sound is synthesized from a
physical sketch of the instrument.

    stone(name, velocity=0.8, mallet='soft'|'medium'|'hard', seed=0)  one struck stone slab
    koto(midi_pitch, velocity=0.8, technique=None, seed=0, dur=None, **opts)
                                                  one plucked koto string ('oshide', 'yuri', 'sararin')
    rin(freq=880.0, velocity=0.8, seed=0, dur=12.0)                     a small bowl bell (orin)
    room(x, wet=0.16, t60=0.8, ...)           a small, deterministic stereo room
    pan(x, position)                          constant-power pan of a mono signal to stereo

Run everything (kit demos, measurements, spectrograms):

    python3 audio/instruments.py --demos

The theme, the koto figures, and the scene plan live in score.py; the measurements in measure.py.
"""
from __future__ import annotations

import argparse
import functools
import math
import os
import sys
import zlib

import numpy as np
from scipy import signal

SR = 48000                    # every array in this kit is mono or stereo float32 at 48 kHz
MAX_PARTIAL_HZ = 18500.0      # no synthesized partial is placed above this (nothing near 20 kHz)
REF_LOUDNESS = -20.0          # K-weighted level (dB) of a reference strike over its first 0.5 s

try:                                             # the koto string loop is a per-sample recursion
    from numba import njit as _njit
except Exception:                                # pragma: no cover - slow pure-Python fallback
    def _njit(*args, **kwargs):
        if args and callable(args[0]):
            return args[0]
        return lambda f: f


# --------------------------------------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------------------------------------

def _rng(*keys) -> np.random.Generator:
    """A generator seeded from a stable hash of the keys (Python's hash() is salted per run)."""
    return np.random.default_rng(zlib.crc32('|'.join(str(k) for k in keys).encode('utf-8')))


_LETTER = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def note_to_midi(note) -> int:
    """'D4' -> 62, 'Bb3' -> 58, 'F#5' -> 78; ints pass through."""
    if isinstance(note, (int, np.integer)):
        return int(note)
    s = str(note).strip()
    semis, rest = _LETTER[s[0].upper()], s[1:]
    while rest and rest[0] in '#b':
        semis += 1 if rest[0] == '#' else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + semis


def midi_to_name(m: int) -> str:
    names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    return f'{names[m % 12]}{m // 12 - 1}'


def midi_to_hz(m, cents=0.0) -> float:
    return 440.0 * 2.0 ** ((float(m) - 69.0) / 12.0 + cents / 1200.0)


def _fade_out(x, seconds):
    """Raised-cosine fade over the last `seconds` (mono or multichannel); the last sample becomes 0."""
    n = min(len(x), max(2, int(seconds * SR)))
    w = 0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, n)))
    x[-n:] *= w.reshape((n,) + (1,) * (x.ndim - 1))
    return x


def _fade_in(x, seconds):
    """Raised-cosine fade over the first `seconds` (mono or multichannel); the first sample becomes 0."""
    n = min(len(x), max(2, int(seconds * SR)))
    w = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, n)))
    x[:n] *= w.reshape((n,) + (1,) * (x.ndim - 1))
    return x


_HPF_20 = signal.butter(2, 20.0, 'highpass', fs=SR, output='sos')
# Guard low-pass on every instrument output: passband to 18 kHz, -100 dB from about 19.3 kHz, so
# noise bursts and pluck excitations cannot leave energy near 20 kHz (and nothing can alias).
_LP_GUARD = signal.ellip(10, 0.05, 100, 18000.0, 'lowpass', fs=SR, output='sos')
_HPF_35 = signal.butter(2, 35.0, 'highpass', fs=SR, output='sos')

# ITU-R BS.1770 K-weighting at 48 kHz (pre-filter shelf + RLB high-pass).
_K_SOS = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285,
                    1.0, -1.69065929318241, 0.73248077421585],
                   [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621]])


def k_level_db(x) -> float:
    """K-weighted mean-square level in dB (LUFS-like, no gating) of a mono signal."""
    y = signal.sosfilt(_K_SOS, np.asarray(x, np.float64))
    return 10.0 * math.log10(float(np.mean(y * y)) + 1e-20) - 0.691


def _modal_sum(freqs, amps, t60s, n):
    """Sum of exponentially decaying sines (each mode starts at zero phase: an impulse response)."""
    out = np.zeros(n)
    t = np.arange(n) / SR
    for f, a, t60 in zip(freqs, amps, t60s):
        if a == 0.0 or f <= 0.0 or f >= MAX_PARTIAL_HZ:
            continue
        alpha = 6.907755 / t60                                  # ln(1000) / T60
        m = min(n, int(math.log(abs(a) / 1e-7 + 1.0) / alpha * SR) + 2)   # stop below -140 dB
        tt = t[:m]
        out[:m] += a * np.exp(-alpha * tt) * np.sin(2.0 * np.pi * f * tt)
    return out


def _bandpassed_noise(rng, n, lo, hi, order=2):
    w = rng.standard_normal(n + 2048)
    hi = min(hi, 17500.0)
    sos = signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos')
    w = signal.sosfilt(sos, w)[2048:]                     # drop the filter's start-up transient
    return w / (np.std(w) + 1e-12)


def _burst_envelope(n, attack, decay):
    """Half-Hann rise over `attack` s, then exp(-t/decay). Starts at exactly 0."""
    t = np.arange(n) / SR
    env = np.exp(-np.maximum(t - attack, 0.0) / decay)
    na = max(2, int(attack * SR))
    env[:na] *= 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, na)))
    return env


# --------------------------------------------------------------------------------------------
# Stones: modal synthesis of struck, irregular slabs (a lithophone)
# --------------------------------------------------------------------------------------------

# Free-free (Euler-Bernoulli) bar: beta_n * L, and mode ratios (beta_n / beta_1)^2.
_BETA = np.array([4.730040745, 7.853204624, 10.99560784, 14.13716549,
                  17.27875966, 20.42035225, 23.56194490])
FREE_FREE = (_BETA / _BETA[0]) ** 2            # 1, 2.7565, 5.4039, 8.9330, 13.344, 18.638, 24.814


def _ff_shape(k, x):
    """Mode shape k (0-based) of a free-free bar at relative position x, normalized to +-1 at the ends."""
    b = _BETA[k]
    s = (math.cosh(b) - math.cos(b)) / (math.sinh(b) - math.sin(b))
    return 0.5 * (math.cosh(b * x) + math.cos(b * x) - s * (math.sinh(b * x) + math.sin(b * x)))


# The six stones. Pitches are the theme's stone-to-pitch map (see score.py / docs/AUDIO_KIT.md).
#   ratios:  base mode ratios (default: free-free), then perturbed by sigma (fraction, per stone)
#   t60:     decay of the fundamental; decay_p: T60_k = t60 * (f1 / f_k) ** decay_p
#   tilt:    dB per octave on the mode amplitudes (radiation + material brightness)
#   strike:  where the mallet lands along the slab (0 = end, 0.5 = middle)
#   pairs:   each bending mode is a near-degenerate doublet in an irregular slab -> slow beats
#   extra:   weak torsional / width modes; cloud: the dense, fast-dying high modes (the "tick")
#   clank:   iron only: a rough cluster of close modes that dies in a quarter second
#   mode_db: deliberate per-mode level offsets (gold and silver are "carved" to ring brighter)
STONES = {
    'granite_low': dict(
        note='D4', cents=-3.0, kind='granite', about="Grokkert's body, low: root; dull and short",
        sigma=0.035, n_modes=5, t60=1.55, decay_p=0.85, t60_jitter=0.15, tilt=-3.0, strike=0.40,
        pair_split=(0.2, 0.9), pair_depth=(0.05, 0.16),
        extra_n=8, extra_db=(-24.0, -14.0), extra_ratio=(1.25, 11.0), extra_t60=0.7,
        cloud_n=110, cloud_f=(600.0, 9000.0), cloud_db=-12.0, cloud_t60=(0.003, 0.025), cloud_tilt=-2.0,
        thump_hz=105.0, thump_db=-20.0, thump_t60=0.07, level_db=0.0),
    'granite_high': dict(
        note='A4', cents=+2.0, kind='granite', about="Grokkert's body, high: fifth; dull and short",
        sigma=0.035, n_modes=5, t60=1.30, decay_p=0.85, t60_jitter=0.15, tilt=-3.0, strike=0.36,
        pair_split=(0.2, 1.0), pair_depth=(0.05, 0.16),
        extra_n=8, extra_db=(-24.0, -14.0), extra_ratio=(1.25, 11.0), extra_t60=0.7,
        cloud_n=110, cloud_f=(700.0, 10000.0), cloud_db=-12.0, cloud_t60=(0.003, 0.025), cloud_tilt=-2.0,
        thump_hz=125.0, thump_db=-22.0, thump_t60=0.06, level_db=0.0),
    'iron': dict(
        note='E4', cents=-5.0, kind='ringing', about='taisha red: warm, slightly dull, a hint of clank',
        sigma=0.022, n_modes=5, t60=2.3, decay_p=1.0, t60_jitter=0.12, tilt=-2.5, strike=0.45,
        pair_split=(0.2, 0.8), pair_depth=(0.08, 0.2),
        extra_n=5, extra_db=(-26.0, -16.0), extra_ratio=(1.3, 10.0), extra_t60=0.5,
        cloud_n=80, cloud_f=(900.0, 10000.0), cloud_db=-14.0, cloud_t60=(0.003, 0.030), cloud_tilt=-2.5,
        clank=dict(ratios=(4.62, 4.77, 4.93, 7.35), db=(-5.0, -6.0, -8.0, -13.0), t60=(0.30, 0.26, 0.22, 0.15)),
        thump_hz=115.0, thump_db=-26.0, thump_t60=0.05, level_db=0.0),
    'turquoise': dict(
        note='G4', cents=+1.0, kind='ringing', about='glassy and pure: long clean ring, bright tink',
        sigma=0.008, n_modes=5, t60=4.4, decay_p=0.65, t60_jitter=0.08, tilt=-4.5, strike=0.47,
        pair_split=(0.08, 0.2), pair_depth=(0.02, 0.06),
        extra_n=3, extra_db=(-36.0, -28.0), extra_ratio=(1.5, 9.0), extra_t60=0.8,
        cloud_n=50, cloud_f=(4000.0, 15000.0), cloud_db=-10.0, cloud_t60=(0.003, 0.020), cloud_tilt=0.0,
        thump_hz=0.0, level_db=0.0),
    'gold': dict(
        note='B4', cents=0.0, kind='ringing',
        about='bright and bell-like: overtones carved onto E6 and E7, notes of the scale; longest ring',
        ratios=(1.0, 2.670, 5.339), mode_db=(0.0, 3.0, 2.0, 0.0, 0.0), sigma=0.003, n_modes=5, t60=4.8,
        decay_p=0.35, t60_jitter=0.06, tilt=-1.0, strike=0.05, pair_split=(0.5, 1.3), pair_depth=(0.12, 0.25),
        extra_n=4, extra_db=(-30.0, -24.0), extra_ratio=(1.6, 12.0), extra_t60=0.25,
        cloud_n=60, cloud_f=(2500.0, 16000.0), cloud_db=-12.0, cloud_t60=(0.006, 0.070), cloud_tilt=-1.0,
        thump_hz=0.0, level_db=0.5),
    'silver': dict(
        note='D5', cents=+4.0, kind='ringing', about='high shimmer: two close modes beat about 6.5 times a second',
        mode_db=(0.0, 5.0, 5.0, 3.0, 0.0), sigma=0.015, n_modes=5, t60=3.2, decay_p=0.30, t60_jitter=0.08,
        tilt=-1.0, strike=0.08,
        pairs=((6.5, 0.42), (11.0, 0.35), (17.0, 0.3), (23.0, 0.25), (29.0, 0.2)),
        extra_n=5, extra_db=(-26.0, -18.0), extra_ratio=(1.4, 12.0), extra_t60=0.7,
        cloud_n=70, cloud_f=(4000.0, 17500.0), cloud_db=-11.0, cloud_t60=(0.010, 0.090), cloud_tilt=0.0,
        thump_hz=0.0, level_db=-0.5),
}
STONE_NAMES = tuple(STONES)

# Mallets: contact time (a smooth, slightly skewed force pulse), how hard the dense high modes are
# driven, and the contact noise (felt thud ... wooden click). Harder = brighter and shorter.
MALLETS = {
    'soft':   dict(tau=1.00e-3, cloud_db=-6.0, noise_band=(300.0, 1600.0), noise_t=0.0060, noise_db=-20.0),
    'medium': dict(tau=0.50e-3, cloud_db=0.0, noise_band=(1000.0, 6000.0), noise_t=0.0035, noise_db=-14.0),
    'hard':   dict(tau=0.18e-3, cloud_db=4.0, noise_band=(2500.0, 14000.0), noise_t=0.0020, noise_db=-8.0),
}


def _mallet_pulse(tau):
    L = max(3, int(round(tau * SR)))
    u = (np.arange(L) + 0.5) / L
    p = u ** 1.4 * (1.0 - u) ** 2.2          # Hertz-like contact force, a little skewed (no deep nulls)
    return p / p.sum()


@functools.lru_cache(maxsize=None)
def _stone_identity(name):
    """The fixed physical identity of one stone: its modes, decays, and polarities (not the strike)."""
    p = STONES[name]
    rng = _rng('stone-identity', name)
    f1 = midi_to_hz(note_to_midi(p['note']), p['cents'])
    n = p['n_modes']
    base = list(p.get('ratios') or [])
    base = np.array(base + list(FREE_FREE[len(base):n]), float)[:n]
    jit = np.clip(rng.standard_normal(n), -2.5, 2.5) * p['sigma']
    jit[0] = 0.0
    if p.get('ratios'):
        jit[:len(p['ratios'])] = 0.0                   # carved (tuned) modes stay where they were put
    ratios = np.maximum.accumulate(base * (1.0 + jit))
    t60 = p['t60'] * ratios ** (-p['decay_p'])
    t60[1:] *= np.exp(np.clip(rng.standard_normal(n - 1), -2, 2) * p['t60_jitter'])
    amp_db = p['tilt'] * np.log2(ratios) + np.array((list(p.get('mode_db', ())) + [0.0] * n)[:n])
    polarity = np.where(rng.random(n) < 0.5, -1.0, 1.0)
    polarity[0] = 1.0
    if 'pairs' in p:
        pairs = [p['pairs'][min(k, len(p['pairs']) - 1)] for k in range(n)]
    else:
        pairs = [(rng.uniform(*p['pair_split']) * (1.0 + 0.5 * k), rng.uniform(*p['pair_depth']))
                 for k in range(n)]
    # weak extra modes (torsion, width bending), kept away from the main modes
    extra = []
    while len(extra) < p['extra_n']:
        r = math.exp(rng.uniform(math.log(p['extra_ratio'][0]), math.log(p['extra_ratio'][1])))
        if np.min(np.abs(ratios / r - 1.0)) < 0.04:
            continue
        db = rng.uniform(*p['extra_db']) + p['tilt'] * 0.5 * math.log2(r)
        tt = p['t60'] * r ** (-p['decay_p']) * p['extra_t60'] * math.exp(0.2 * rng.standard_normal())
        extra.append((r, db, tt, 1.0 if rng.random() < 0.5 else -1.0))
    # the dense high-mode cloud: the gritty, inharmonic "tick" of stone
    lo, hi = p['cloud_f']
    hi = min(hi, MAX_PARTIAL_HZ)
    cf = np.exp(rng.uniform(math.log(lo), math.log(hi), p['cloud_n']))
    ca = rng.rayleigh(1.0, p['cloud_n']) * 10 ** ((p['cloud_db'] + p['cloud_tilt'] * np.log2(cf / lo)) / 20.0)
    ca *= np.where(rng.random(p['cloud_n']) < 0.5, -1.0, 1.0)
    ct = np.exp(rng.uniform(math.log(p['cloud_t60'][0]), math.log(p['cloud_t60'][1]), p['cloud_n']))
    return dict(f1=f1, ratios=ratios, t60=t60, amp_db=amp_db, polarity=polarity, pairs=pairs,
                extra=extra, cloud=(cf, ca, ct))


def stone_modes(name):
    """Main bending modes of a stone as a list of (Hz, T60 s, relative dB) for documentation."""
    I = _stone_identity(name)
    return [(float(I['f1'] * r), float(t), float(a)) for r, t, a in zip(I['ratios'], I['t60'], I['amp_db'])]


def _stone_raw(name, velocity, mallet, seed):
    if name not in STONES:
        raise ValueError(f'unknown stone {name!r}; choose from {", ".join(STONES)}')
    if mallet not in MALLETS:
        raise ValueError(f'unknown mallet {mallet!r}; choose soft, medium or hard')
    p, I, M = STONES[name], _stone_identity(name), MALLETS[mallet]
    v = float(np.clip(velocity, 0.02, 1.0))
    rng = _rng('stone-hit', name, mallet, f'{v:.4f}', int(seed))
    f1 = I['f1']
    xs = float(np.clip(p['strike'] + 0.015 * rng.standard_normal(), 0.01, 0.99))

    freqs, amps, t60s = [], [], []
    for k, (r, t60, adb, pol) in enumerate(zip(I['ratios'], I['t60'], I['amp_db'], I['polarity'])):
        shape = 0.3 + 0.7 * abs(_ff_shape(k, xs))             # irregular slabs have no perfect nodes
        a = 10 ** (adb / 20.0) * shape * pol * 10 ** (0.04 * rng.standard_normal())
        split, depth = I['pairs'][k]
        f = f1 * r
        freqs += [f - 0.5 * split, f + 0.5 * split]
        amps += [a * (1.0 - depth), a * depth]
        t60s += [t60, t60 * 0.96]
    for r, db, tt, pol in I['extra']:
        freqs.append(f1 * r)
        amps.append(pol * 10 ** ((db + 1.5 * rng.standard_normal()) / 20.0))
        t60s.append(tt)
    clank = p.get('clank')
    if clank:
        for r, db, tt in zip(clank['ratios'], clank['db'], clank['t60']):
            freqs.append(f1 * r)
            amps.append(10 ** ((db + v * 2.0 - 1.6) / 20.0))      # clanks more when hit harder
            t60s.append(tt)
    cf, ca, ct = I['cloud']
    cj = 10 ** ((M['cloud_db'] + 6.0 * (v - 0.8) + 2.0 * rng.standard_normal(len(cf))) / 20.0)
    freqs += list(cf)
    amps += list(ca * cj)
    t60s += list(ct)
    if p.get('thump_hz'):
        freqs.append(p['thump_hz'])
        amps.append(10 ** (p['thump_db'] / 20.0))
        t60s.append(p['thump_t60'])

    length = float(np.clip(1.75 * float(np.max(I['t60'])) + 0.1, 0.8, 10.0))
    n = int(length * SR)
    y = _modal_sum(freqs, amps, t60s, n)

    tau = M['tau'] * (v / 0.8) ** -0.25                    # a harder blow compresses the contact
    y = np.convolve(y, _mallet_pulse(tau))[:n] * v
    nn = int(M['noise_t'] * 9 * SR)
    noise = _bandpassed_noise(rng, nn, *M['noise_band']) * _burst_envelope(nn, 0.00025, M['noise_t'])
    y[:nn] += noise * 10 ** (M['noise_db'] / 20.0) * v * math.sqrt(v / 0.8)    # noise grows faster than tone
    y = signal.sosfilt(_LP_GUARD, signal.sosfilt(_HPF_20, y))
    return _fade_out(y, 0.05)


@functools.lru_cache(maxsize=None)
def _stone_gain(name):
    ref = _stone_raw(name, 0.8, 'medium', 0)
    return 10 ** ((REF_LOUDNESS + STONES[name]['level_db'] - k_level_db(ref[:SR // 2])) / 20.0)


def stone(name, velocity=0.8, mallet='soft', seed=0):
    """One strike of a named stone. Returns mono float32 at 48 kHz (its natural decay, then silence).

    name:     granite_low, granite_high, iron, turquoise, gold, silver
    velocity: 0..1; louder and (through a shorter contact) brighter
    mallet:   'soft' (felt/rubber), 'medium' (hard rubber/wood), 'hard' (wood or stone on stone)
    seed:     varies the strike (exact spot, noise, high-mode cloud), never the stone's tuning
    """
    return (_stone_raw(name, velocity, mallet, seed) * _stone_gain(name)).astype(np.float32)


# --------------------------------------------------------------------------------------------
# Koto: a plucked silk/tetron string (digital waveguide) on a paulownia body
# --------------------------------------------------------------------------------------------

# 13 strings (ichi ... kin) in a yo-scale tuning on D: hira-joshi's layout with its Bb and Eb
# raised to B and E. String 1 doubles string 5.
KOTO_TUNING = (62, 55, 57, 59, 62, 64, 67, 69, 71, 74, 76, 79, 81)
KOTO_STRING_NAMES = ('ichi', 'ni', 'san', 'shi', 'go', 'roku', 'shichi', 'hachi', 'ku', 'ju',
                     'to', 'i', 'kin')

# Paulownia (kiri) body: a few broad, low-Q resonances (Hz, T60 s, peak gain).
_KOTO_BODY = ((112, 0.10, 0.30), (205, 0.08, 0.55), (298, 0.07, 0.85), (395, 0.06, 0.8),
              (520, 0.05, 0.7), (690, 0.045, 0.6), (880, 0.04, 0.5), (1150, 0.03, 0.45),
              (1500, 0.025, 0.35), (2000, 0.02, 0.28), (2700, 0.016, 0.2), (3600, 0.012, 0.14))


@_njit(cache=False)
def _ks_loop(exc, delay, gain, apole, n):
    """Waveguide string loop: y[i] = exc[i] + LP(gain * y[i - delay[i]]), 4-point Lagrange read.

    delay[i] is fractional and may change every sample (bends, vibrato); gain[i] too (hand damping).
    """
    size = 8192
    mask = size - 1
    buf = np.zeros(size)
    out = np.zeros(n)
    ne = exc.shape[0]
    lp = 0.0
    for i in range(n):
        pos = i - delay[i]
        k = int(math.floor(pos))
        mu = pos - k
        xm1 = buf[(k - 1) & mask]
        x0 = buf[k & mask]
        x1 = buf[(k + 1) & mask]
        x2 = buf[(k + 2) & mask]
        s = (-mu * (mu - 1.0) * (mu - 2.0) / 6.0 * xm1 + (mu + 1.0) * (mu - 1.0) * (mu - 2.0) / 2.0 * x0
             - (mu + 1.0) * mu * (mu - 2.0) / 2.0 * x1 + (mu + 1.0) * mu * (mu - 1.0) / 6.0 * x2)
        lp = gain[i] * (1.0 - apole) * s + apole * lp
        v = lp
        if i < ne:
            v += exc[i]
        buf[i & mask] = v
        out[i] = v
    return out


def _koto_loss(f0, t60_fund, t60_high, k_high=10):
    """One-pole loop filter g(1-a)/(1-a z^-1) meeting a T60 at f0 and at the k-th harmonic."""
    g = 10 ** (-3.0 / (f0 * t60_fund))
    w = min(2 * math.pi * k_high * f0 / SR, 0.9 * math.pi)
    r = min(10 ** (-3.0 / (f0 * t60_high)) / g, 0.9999)
    c = math.cos(w)
    A, B = 1 - r * r, -2 * (1 - r * r * c)
    a = (-B - math.sqrt(max(B * B - 4 * A * A, 0.0))) / (2 * A)
    return g, float(np.clip(a, 0.0, 0.95))


@functools.lru_cache(maxsize=None)
def _koto_body_ir():
    L = int(0.35 * SR)
    t = np.arange(L) / SR
    ir = np.zeros(L)
    rng = _rng('koto-body')
    for f, t60, g in _KOTO_BODY:
        alpha = 6.907755 / t60
        f = f * (1 + 0.01 * rng.standard_normal())
        ir += g * (2 * alpha / SR) * np.exp(-alpha * t) * np.sin(2 * np.pi * f * t)
    return ir


def _sympathetic(x, played_midi):
    """Faint ring of the other open strings whose harmonics the note excites."""
    out = np.zeros_like(x)
    for m in sorted(set(KOTO_TUNING)):
        if m == played_midi:
            continue
        f0 = midi_to_hz(m)
        for h in range(1, 5):
            f = f0 * h
            if f > 4500:
                break
            t60 = 1.6 / math.sqrt(h)
            r = 10 ** (-3.0 / (t60 * SR))
            w = 2 * math.pi * f / SR
            b0 = (1 - r) * 2 * math.sin(w)                  # ~unit gain at resonance
            out += signal.lfilter([b0], [1.0, -2 * r * math.cos(w), r * r], x) / h
    return out


def _koto_excitation(f0, v, rng, pluck_pos=0.11):
    """One period of a plectrum (tsume) pluck: a sharp triangle near the end, a little noise."""
    N = max(8, int(round(SR / f0)))
    x = (np.arange(N) + 0.5) / N
    tri = np.where(x < pluck_pos, x / pluck_pos, (1.0 - x) / (1.0 - pluck_pos))
    noise = signal.lfilter([1.0], [1.0, -0.5], rng.standard_normal(N))
    e = tri + (0.12 + 0.15 * v) * noise / (np.std(noise) + 1e-12)
    fc = 1500.0 + 8500.0 * v ** 1.6                        # a firmer pluck releases more highs
    sos = signal.butter(2, min(fc, 15000.0), fs=SR, output='sos')
    e = signal.sosfilt(sos, np.concatenate([e, np.zeros(96)]))
    e -= np.mean(e)
    ramp = min(16, len(e) // 4)
    e[:ramp] *= np.linspace(0, 1, ramp)
    e[-ramp:] *= np.linspace(1, 0, ramp)
    return e


def _koto_raw(midi_pitch, velocity=0.8, technique=None, seed=0, dur=None, **opts):
    m = note_to_midi(midi_pitch)
    v = float(np.clip(velocity, 0.02, 1.0))
    f0 = midi_to_hz(m)
    rng = _rng('koto', m, technique, f'{v:.4f}', int(seed), sorted(opts.items()))
    t60_fund = 3.4 * (293.66 / f0) ** 0.55
    t60_high = 0.30 * (293.66 / f0) ** 0.25
    natural = float(min(10.0, 1.6 * t60_fund))
    length = (float(dur) + 0.03) if dur is not None else natural
    n = max(int(length * SR), 64)
    t = np.arange(n) / SR

    semis = (0.06 + 0.12 * v) * np.exp(-t / 0.05)        # pluck tension: starts sharp, settles
    gain_scale = np.ones(n)
    if technique == 'oshide':                               # press left of the bridge after the pluck
        bend = float(opts.get('bend', 2.0))
        at, rise = float(opts.get('at', 0.14)), float(opts.get('rise', 0.16))
        u = np.clip((t - at) / rise, 0.0, 1.0)
        s = u * u * (3.0 - 2.0 * u)
        wob = signal.sosfilt(signal.butter(1, 2.5, fs=SR, output='sos'), rng.standard_normal(n))
        wob = wob / (np.std(wob) + 1e-12) * 0.025
        semis = semis + bend * s + wob * s
        gain_scale = 1.0 + 0.3 * s                           # exponent: the pressing hand damps a little
    elif technique == 'yuri':                                # slow pressing vibrato (raises pitch only)
        depth, rate, at = float(opts.get('depth', 0.35)), float(opts.get('rate', 4.0)), float(opts.get('at', 0.25))
        tt = np.maximum(t - at, 0.0)
        ramp = np.clip(tt / 0.5, 0.0, 1.0)
        semis = semis + depth * 0.5 * (1.0 - np.cos(2 * np.pi * rate * tt)) * ramp
    elif technique not in (None, 'plain'):
        raise ValueError(f'unknown koto technique {technique!r}; use None, oshide, yuri or sararin')

    f_t = f0 * 2.0 ** ((semis - 0.003) / 12.0)              # vertical polarization: 0.3 cents flat
    g, a = _koto_loss(f0, t60_fund, t60_high)
    w = 2 * np.pi * f_t / SR
    phase_delay = np.arctan2(a * np.sin(w), 1.0 - a * np.cos(w)) / w
    delay = SR / f_t - phase_delay
    gain = g ** gain_scale
    exc = _koto_excitation(f0, v, rng, pluck_pos=0.11 + 0.01 * rng.standard_normal()).astype(np.float64)
    # two polarizations, centred on the target pitch: vertical (couples to the bridge, dies sooner) and
    # horizontal (0.9 cents sharper than it, rings longer). Together: double decay and a slow beat.
    share = float(np.clip(0.28 + 0.08 * rng.standard_normal(), 0.12, 0.45))   # depends on the pluck angle
    g2, a2 = _koto_loss(f0, 1.6 * t60_fund, 1.3 * t60_high)
    f_t2 = f_t * 2.0 ** (0.9 / 1200.0)                         # +0.6 cents re the target
    w2 = 2 * np.pi * f_t2 / SR
    delay2 = SR / f_t2 - np.arctan2(a2 * np.sin(w2), 1.0 - a2 * np.cos(w2)) / w2
    y = ((1.0 - share) * _ks_loop(exc, delay.astype(np.float64), gain.astype(np.float64), a, n)
         + share * _ks_loop(exc, delay2.astype(np.float64), (g2 ** gain_scale).astype(np.float64), a2, n))
    # a string fixed at both ends puts nothing below its fundamental into the bridge; the loop's
    # first pass (the raw pluck shape) does, so remove it before it can thump the body
    y = signal.sosfilt(signal.butter(2, 0.6 * f0, 'highpass', fs=SR, output='sos'), y)

    # the tsume (ivory/plastic plectrum) touching and leaving the string
    nn = int(0.02 * SR)
    click = _bandpassed_noise(rng, nn, 2200.0, 7500.0) * _burst_envelope(nn, 0.0002, 0.0022)
    y[:nn] += click * 0.10 * v ** 1.5 * np.max(np.abs(exc))
    y = y + 0.035 * _sympathetic(y, m)
    y = y + 0.6 * signal.oaconvolve(y, _koto_body_ir())[:n]
    y = signal.sosfilt(_LP_GUARD, signal.sosfilt(_HPF_35, y))
    y *= v
    return _fade_out(y, 0.025 if dur is not None else 0.06)


@functools.lru_cache(maxsize=None)
def _koto_gain(m):
    ref = _koto_raw(m, 0.8, None, 0)
    return 10 ** ((REF_LOUDNESS - k_level_db(ref[:SR // 2])) / 20.0)


SARARIN_LEAD = 0.14    # seconds from the start of a sararin sweep to its target (last) string


def sararin_plucks(target_midi, velocity=0.8, n_strings=5, span=SARARIN_LEAD, direction='up'):
    """The individual plucks of a sararin sweep ending on target_midi: [(offset_s, midi, velocity)]."""
    m = note_to_midi(target_midi)
    scale = sorted(set(KOTO_TUNING))
    if direction == 'up':
        path = [p for p in scale if p < m][-(n_strings - 1):] + [m]
    else:
        path = [p for p in scale if p > m][:n_strings - 1][::-1] + [m]
    k = len(path)
    offsets = [span * (i / (k - 1)) ** 0.85 if k > 1 else 0.0 for i in range(k)]   # slight rush
    vels = [velocity * (0.45 + 0.35 * i / max(k - 1, 1)) for i in range(k - 1)] + [velocity]
    return list(zip(offsets, path, vels))


def koto(midi_pitch, velocity=0.8, technique=None, seed=0, dur=None, **opts):
    """One koto pluck (mono float32, 48 kHz).

    midi_pitch: the open string's pitch (int or 'A4'); with 'oshide' this is the note before the press
    technique:  None; 'oshide' (press after the pluck; opts bend=2.0 semitones [1 or 2], at=0.14 s,
                rise=0.16 s); 'yuri' (slow vibrato; opts depth=0.35 semitones, rate=4.0 Hz, at=0.25 s);
                'sararin' (a quick sweep up the strings that lands on midi_pitch at SARARIN_LEAD s;
                opts n_strings=5, direction='up')
    dur:        if given, the string is stopped (damped over 25 ms) after dur seconds
    """
    if technique == 'sararin':
        plucks = sararin_plucks(midi_pitch, velocity, int(opts.get('n_strings', 5)),
                                direction=opts.get('direction', 'up'))
        parts = []
        for i, (off, m, vel) in enumerate(plucks):
            d = None if dur is None else max(float(dur) + SARARIN_LEAD - off, 0.05)
            parts.append((off, _koto_raw(m, vel, None, seed * 31 + i, d) * _koto_gain(m)))
        n = max(int(round(off * SR)) + len(x) for off, x in parts)
        out = np.zeros(n)
        for off, x in parts:
            s = int(round(off * SR))
            out[s:s + len(x)] += x
        return out.astype(np.float32)
    m = note_to_midi(midi_pitch)
    return (_koto_raw(m, velocity, technique, seed, dur, **opts) * _koto_gain(m)).astype(np.float32)


# --------------------------------------------------------------------------------------------
# Rin: a small temple bowl bell (beating mode pairs, long ring)
# --------------------------------------------------------------------------------------------

_RIN_RATIOS = (1.0, 2.71, 5.08, 8.02, 11.5, 15.6)
_RIN_AMPS_DB = (0.0, 1.0, -4.0, -9.0, -14.0, -20.0)


def _rin_raw(freq, velocity, seed, dur):
    ident = _rng('rin-identity', f'{freq:.3f}')
    rng = _rng('rin-hit', f'{freq:.3f}', f'{velocity:.4f}', int(seed))
    v = float(np.clip(velocity, 0.02, 1.0))
    t60_1 = float(np.clip(14.0 * (880.0 / freq) ** 0.5, 6.0, 22.0))
    freqs, amps, t60s = [], [], []
    for k, (r, adb) in enumerate(zip(_RIN_RATIOS, _RIN_AMPS_DB)):
        f = freq * r * (1.0 + (0.008 * ident.standard_normal() if k else 0.0))
        if f > MAX_PARTIAL_HZ:
            break
        split = ident.uniform(0.6, 1.6) * (1.0 + 0.45 * k)       # the bowl's two orientations beat
        depth = ident.uniform(0.25, 0.45)
        t60 = t60_1 * r ** -0.8
        a = 10 ** ((adb + 1.0 * rng.standard_normal()) / 20.0)
        freqs += [f - split / 2, f + split / 2]
        amps += [a * (1 - depth), a * depth]
        t60s += [t60, t60 * 0.93]
    cf = np.exp(ident.uniform(math.log(3000.0), math.log(15000.0), 30))
    ca = ident.rayleigh(1.0, 30) * 10 ** (-24.0 / 20.0) * np.where(ident.random(30) < 0.5, -1, 1)
    ct = np.exp(ident.uniform(math.log(0.005), math.log(0.05), 30))
    freqs += list(cf)
    amps += list(ca)
    t60s += list(ct)
    n = int(dur * SR)
    y = _modal_sum(freqs, amps, t60s, n)
    y = np.convolve(y, _mallet_pulse(0.30e-3 * (v / 0.8) ** -0.25))[:n] * v
    nn = int(0.02 * SR)
    y[:nn] += _bandpassed_noise(rng, nn, 2500.0, 9000.0) * _burst_envelope(nn, 0.0002, 0.002) * 0.05 * v ** 1.5
    y = signal.sosfilt(_LP_GUARD, signal.sosfilt(_HPF_20, y))
    return _fade_out(y, min(2.0, 0.25 * dur))


def rin(freq=880.0, velocity=0.8, seed=0, dur=12.0):
    """A small rin (bowl bell) struck on the rim with a leather-wrapped stick. Mono float32, 48 kHz."""
    y = _rin_raw(float(freq), velocity, seed, float(dur))
    ref = _rin_raw(float(freq), 0.8, 0, 1.0)
    return (y * 10 ** ((REF_LOUDNESS - k_level_db(ref[:SR // 2])) / 20.0)).astype(np.float32)


# --------------------------------------------------------------------------------------------
# Space: pan and a small room
# --------------------------------------------------------------------------------------------

def pan(x, position=0.0):
    """Constant-power pan of a mono signal: position -1 (left) .. +1 (right). Returns (n, 2)."""
    a = (float(position) + 1.0) * math.pi / 4.0
    x = np.asarray(x, np.float64)
    return np.stack([x * math.cos(a), x * math.sin(a)], axis=1) * math.sqrt(2.0)


@functools.lru_cache(maxsize=8)
def _room_ir(t60, predelay, seed):
    rng = _rng('room', f'{t60:.3f}', f'{predelay:.4f}', seed)
    L = int((1.25 * t60 + predelay + 0.05) * SR)
    t = np.arange(L) / SR
    ir = np.zeros((L, 2))
    for ch in range(2):                                     # early reflections off wood and paper walls
        for _ in range(9):
            d = predelay + rng.uniform(0.003, 0.045)
            ir[int(d * SR), ch] += rng.uniform(0.25, 0.6) * math.exp(-d / 0.06) * (1 if rng.random() < 0.6 else -1)
    start = predelay + 0.012
    onset = np.clip((t - start) / 0.03, 0, 1)
    for lo, hi, T, g in ((None, 500.0, 1.15 * t60, 1.0), (500.0, 4000.0, t60, 0.8), (4000.0, None, 0.5 * t60, 0.45)):
        if lo is None:
            sos = signal.butter(2, hi, 'lowpass', fs=SR, output='sos')
        elif hi is None:
            sos = signal.butter(2, lo, 'highpass', fs=SR, output='sos')
        else:
            sos = signal.butter(2, [lo, hi], 'bandpass', fs=SR, output='sos')
        for ch in range(2):
            nz = signal.sosfilt(sos, rng.standard_normal(L))
            ir[:, ch] += g * 0.35 * nz * onset * np.exp(-6.907755 * t / T)
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))
    ir[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
    return ir


def room(x, wet=0.16, t60=0.8, predelay=0.012, seed=0):
    """A small wooden room (tatami-sized) as a deterministic stereo convolution. Returns (n, 2).

    x may be mono (n,) or stereo (n, 2). The dry signal passes unchanged; `wet` scales the room.
    """
    x = np.asarray(x, np.float64)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    ir = _room_ir(float(t60), float(predelay), int(seed))
    n = len(x) + len(ir) - 1
    out = np.zeros((n, 2))
    out[:len(x)] += x
    for ch in range(2):
        out[:, ch] += wet * signal.oaconvolve(x[:, ch], ir[:, ch])[:n]
    return out


# --------------------------------------------------------------------------------------------
# Files
# --------------------------------------------------------------------------------------------

def true_peak(x) -> float:
    """Peak magnitude after 4x oversampling (an estimate of the true, inter-sample peak)."""
    x = np.asarray(x, np.float64)
    if x.ndim == 1:
        x = x[:, None]
    return float(max(np.max(np.abs(signal.resample_poly(x[:, c], 4, 1))) for c in range(x.shape[1])))


def normalize(x, peak_db=-1.0):
    """Scale so the true (4x oversampled) peak sits at peak_db; sample peaks then sit at or below it."""
    x = np.asarray(x, np.float64)
    return x * (10 ** (peak_db / 20.0) / max(true_peak(x), 1e-12))


def write_wav(path, x, peak_db=-1.0):
    """Normalize to peak_db (true peak) and write 48 kHz 24-bit PCM."""
    import soundfile as sf
    y = normalize(x, peak_db) if peak_db is not None else np.asarray(x, np.float64)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    sf.write(path, y.astype(np.float32), SR, subtype='PCM_24')
    return path


# --------------------------------------------------------------------------------------------
# Command line
# --------------------------------------------------------------------------------------------

def main(argv=None):
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description='Render and measure the Happy Rock audio kit.')
    ap.add_argument('--demos', action='store_true', help='render every demo into audio/kit and measure it')
    ap.add_argument('--out', default=os.path.join(here, 'kit'), help='output folder (default audio/kit)')
    ap.add_argument('--no-plots', action='store_true', help='skip the spectrogram PNGs')
    args = ap.parse_args(argv)
    if not args.demos:
        ap.print_help()
        return 0
    sys.dont_write_bytecode = True
    if here not in sys.path:
        sys.path.insert(0, here)
    import score
    import measure
    rendered, extras = score.render_demos(args.out)
    report = measure.measure_kit(args.out, rendered, plots=not args.no_plots, extras=extras)
    measure.print_summary(report)
    return 0 if report.get('ok', False) else 1


if __name__ == '__main__':
    sys.exit(main())
