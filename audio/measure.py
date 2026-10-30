"""Measurements for the Happy Rock audio kit ("I can't listen", so everything is measured).

Per file: sample peak, true peak (4x oversampled), EBU R128 integrated loudness / LRA / true peak
(ffmpeg ebur128), DC offset, spectral centroid (overall and attack), Schroeder T60 (broadband and
at the fundamental), partials, attack noisiness (spectral flatness), energy above 19.5 kHz (digital
clicks, aliasing, and modes near 20 kHz all show up there), edge samples, and a spectrogram PNG.

Used by `python3 audio/instruments.py --demos`; it can also be run on its own:

    python3 audio/measure.py audio/kit/theme_full.wav [more.wav ...]
    python3 audio/measure.py audio/kit/stone_gold_hard.wav --f1 493.9     # a single note: adds decay
"""
from __future__ import annotations

import json
import math
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
_HP_195 = signal.ellip(10, 0.05, 100, 19500, 'highpass', fs=SR, output='sos')


def load(path):
    x, sr = sf.read(path, dtype='float64', always_2d=True)
    if sr != SR:
        raise ValueError(f'{path}: expected {SR} Hz, got {sr}')
    return x


def mono(x):
    x = np.asarray(x, np.float64)
    return x if x.ndim == 1 else x.mean(axis=1)


def db(v, floor=-200.0):
    return float(max(20.0 * math.log10(max(float(v), 1e-30)), floor))


def true_peak(x):
    x = np.asarray(x, np.float64)
    x = x[:, None] if x.ndim == 1 else x
    return float(max(np.max(np.abs(signal.resample_poly(x[:, c], 4, 1))) for c in range(x.shape[1])))


def ebur128(path):
    """Integrated loudness (LUFS), loudness range (LU) and true peak (dBTP) from ffmpeg's ebur128."""
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true',
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = err[err.rfind('Summary:'):]
    grab = lambda pat: (float(m.group(1)) if (m := re.search(pat, tail)) else float('nan'))
    return dict(lufs=grab(r'I:\s+(-?[\d.]+|-inf) LUFS'), lra=grab(r'LRA:\s+(-?[\d.]+) LU'),
                true_peak_dbtp=grab(r'Peak:\s+(-?[\d.]+|-inf) dBFS'))


def onset_index(x, thresh_db=-40.0):
    """First sample whose magnitude reaches thresh_db relative to the peak."""
    a = np.abs(mono(x))
    return int(np.argmax(a >= a.max() * 10 ** (thresh_db / 20.0)))


def centroid(x, t0=None, t1=None, n_fft=2048, hop=512):
    """Energy-weighted spectral centroid (Hz) over frames within 60 dB of the loudest frame."""
    y = mono(x)
    if t0 is not None or t1 is not None:
        y = y[int((t0 or 0) * SR):int(t1 * SR) if t1 else None]
    f, _, Z = signal.stft(y, SR, nperseg=n_fft, noverlap=n_fft - hop, boundary=None, padded=False)
    P = np.abs(Z) ** 2
    e = P.sum(axis=0)
    if e.size == 0 or e.max() <= 0:
        return float('nan')
    keep = e > e.max() * 1e-6
    c = (f[:, None] * P).sum(axis=0) / (e + 1e-30)
    return float(np.sum(c[keep] * e[keep]) / np.sum(e[keep]))


def schroeder(y, lo=-5.0, hi=-35.0):
    """T60 from a line fit to the Schroeder backward-integrated decay between lo and hi dB."""
    e = np.asarray(y, np.float64) ** 2
    edc = np.cumsum(e[::-1])[::-1]
    if edc[0] <= 0:
        return float('nan')
    L = 10 * np.log10(edc / edc[0] + 1e-30)
    i0 = int(np.argmax(L <= lo))
    i1 = int(np.argmax(L <= hi))
    if i1 <= i0 + 10:
        return float('nan')
    t = np.arange(i0, i1) / SR
    slope = np.polyfit(t, L[i0:i1], 1)[0]
    return float(-60.0 / slope) if slope < 0 else float('nan')


def decay_times(x, f1=None):
    """Broadband EDT and T30 (from the onset), and T30 in a third-octave band around f1."""
    y = mono(x)
    y = y[onset_index(y):]
    out = dict(edt_s=schroeder(y, 0.0, -10.0), t60_s=schroeder(y, -5.0, -35.0))
    if f1:
        sos = signal.butter(4, [f1 * 2 ** (-1 / 6), f1 * 2 ** (1 / 6)], 'bandpass', fs=SR, output='sos')
        out['t60_fund_s'] = schroeder(signal.sosfiltfilt(sos, y), -5.0, -35.0)
    return out


def partials(x, f1=None, t1=0.4, top=8):
    """Strongest spectral peaks in the first 0.4 s after the onset: [(Hz, dB re strongest, ratio to f1)].

    The window is the falling half of a Blackman-Harris window starting at the onset, so partials that
    die young still count and there are no window side-lobes to mistake for modes.
    """
    y = mono(x)
    i = onset_index(y)
    seg = y[i: i + int(t1 * SR)]
    w = signal.windows.blackmanharris(2 * len(seg))[len(seg):]
    n = 1 << 18
    S = np.abs(np.fft.rfft(seg * w, n))
    f = np.fft.rfftfreq(n, 1.0 / SR)
    SdB = 20 * np.log10(S / S.max() + 1e-12)
    pk, _ = signal.find_peaks(SdB, height=-50, prominence=15, distance=int(25 / (SR / n)))
    pk = pk[np.argsort(SdB[pk])[::-1][:top]]
    pk = np.sort(pk)
    return [(round(float(f[p]), 1), round(float(SdB[p]), 1), round(float(f[p] / f1), 4) if f1 else None)
            for p in pk]


def flatness(y, lo=100.0, hi=16000.0):
    f, P = signal.periodogram(y * np.hanning(len(y)), SR)
    band = (f > lo) & (f < hi)
    P = P[band] + 1e-30
    return float(np.exp(np.mean(np.log(P))) / np.mean(P))


_HP_2K = signal.butter(4, 2000.0, 'highpass', fs=SR, output='sos')


def attack_noise(x):
    """How noisy and bright the strike is (a sine-wave toy scores near 0 / very low dB).

    attack_flatness:  spectral flatness over 1-16 kHz in the first 10 ms (dense/noisy -> high)
    sustain_flatness: the same band, 0.3-0.5 s later
    attack_hf_db:     peak of the >2 kHz band in the first 30 ms, dB re the overall peak
    """
    y = mono(x)
    i = onset_index(y)
    a = y[i:i + int(0.010 * SR)]
    s = y[i + int(0.3 * SR):i + int(0.5 * SR)]
    hp = signal.sosfilt(_HP_2K, y)[i:i + int(0.03 * SR)]
    return dict(attack_flatness=flatness(a, 1000.0) if len(a) > 64 else float('nan'),
                sustain_flatness=flatness(s, 1000.0) if len(s) > 1024 else float('nan'),
                attack_hf_db=db(np.max(np.abs(hp)) / (np.max(np.abs(y)) + 1e-30)))


def hf_residual_db(x):
    """Peak of everything above 19.5 kHz relative to the full-band peak (clicks, aliasing, >20 kHz)."""
    y = mono(x)
    hp = signal.sosfilt(_HP_195, y)
    return db(np.max(np.abs(hp)) / (np.max(np.abs(y)) + 1e-30))


def edges(x):
    """First/last sample magnitude and the RMS of the last 10 ms, all in dB re the peak."""
    y = np.abs(np.asarray(x, np.float64)).max(axis=1) if np.asarray(x).ndim == 2 else np.abs(x)
    pk = y.max() + 1e-30
    tail = np.asarray(x, np.float64)[-int(0.01 * SR):]
    return dict(first_db=db(y[0] / pk), last_db=db(y[-1] / pk),
                tail10ms_rms_db=db(np.sqrt(np.mean(tail ** 2)) / pk))


def onsets(x):
    """Onset times (s) of the struck or plucked notes, from librosa's spectral-flux detector."""
    import librosa
    y = mono(x).astype(np.float32)
    env = librosa.onset.onset_strength(y=y, sr=SR, hop_length=128)
    return [round(float(t), 3) for t in
            librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=128, units='time', backtrack=False)]


def analyze(path, f1=None, want_decay=True):
    x = load(path)
    y = mono(x)
    r = dict(file=os.path.basename(path), seconds=round(len(x) / SR, 3), channels=int(x.shape[1]),
             sample_peak_dbfs=round(db(np.max(np.abs(x))), 2), true_peak_dbtp_4x=round(db(true_peak(x)), 2),
             dc_offset=float(np.max(np.abs(x.mean(axis=0)))), hf_above_19k5_db=round(hf_residual_db(x), 1))
    r.update(ebur128(path))
    r.update({k: round(v, 1) for k, v in edges(x).items()})
    r['centroid_hz'] = round(centroid(y), 0)
    i = onset_index(y)
    r['attack_centroid_hz'] = round(centroid(y[i:i + int(0.06 * SR)], n_fft=1024, hop=256), 0)
    if want_decay:        # brightness of the ring itself, after the strike's noise has gone
        ring = y[i + int(0.3 * SR):i + int(1.3 * SR)]
        r['ring_centroid_hz'] = round(centroid(ring), 0) if len(ring) > 4096 else float('nan')
    if want_decay:
        r.update({k: round(v, 3) for k, v in decay_times(y, f1).items()})
        r.update({k: round(v, 4) for k, v in attack_noise(y).items()})
    if f1:
        r['partials'] = partials(y, f1)
    return r


# --------------------------------------------------------------------------------------------
# Pictures
# --------------------------------------------------------------------------------------------

def spectrogram_png(path, png, title=None, fmin=40.0, fmax=20000.0, marks=None):
    """Waveform + log-frequency spectrogram (dB, 90 dB range). marks: optional onset times (s)."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    x = load(path)
    y = mono(x)
    n_fft, hop = 4096, 256
    f, t, Z = signal.stft(y, SR, nperseg=n_fft, noverlap=n_fft - hop)
    S = 20 * np.log10(np.abs(Z) + 1e-12)
    S -= S.max()
    band = (f >= fmin) & (f <= fmax)
    fig = plt.figure(figsize=(16, 8), dpi=100)
    gs = fig.add_gridspec(2, 1, height_ratios=[1, 3.2], hspace=0.08)
    ax0 = fig.add_subplot(gs[0])
    tt = np.arange(len(y)) / SR
    ax0.plot(tt, x[:, 0], lw=0.4, color='#2F4A6B')
    if x.shape[1] > 1:
        ax0.plot(tt, x[:, 1], lw=0.4, color='#9C4B2D', alpha=0.6)
    ax0.set_xlim(0, tt[-1])
    ax0.set_ylim(-1, 1)
    ax0.set_ylabel('amplitude')
    plt.setp(ax0.get_xticklabels(), visible=False)
    ax0.set_title(title or os.path.basename(path), fontsize=11, loc='left')
    ax1 = fig.add_subplot(gs[1], sharex=ax0)
    ax1.pcolormesh(t, f[band], S[band], vmin=-90, vmax=0, cmap='magma', shading='auto')
    ax1.set_yscale('log')
    ax1.set_ylim(fmin, fmax)
    ax1.set_yticks([50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000])
    ax1.set_yticklabels(['50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'])
    ax1.set_ylabel('Hz')
    ax1.set_xlabel('seconds')
    for m in marks or []:
        ax1.axvline(m, color='#3E9F9B', lw=0.8, alpha=0.8)
    fig.savefig(png, bbox_inches='tight')
    plt.close(fig)
    return png


def stones_overview_png(paths, names, f1s, png):
    """One row per stone: the spectrum of its first second, and its energy decay (Schroeder, dB)."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, axes = plt.subplots(len(paths), 2, figsize=(16, 2.6 * len(paths)), dpi=90,
                             gridspec_kw=dict(width_ratios=[2.2, 1]))
    for row, (p, name, f1) in enumerate(zip(paths, names, f1s)):
        y = mono(load(p))
        i = onset_index(y)
        seg = y[i:i + int(0.4 * SR)]
        n = 1 << 17
        S = np.abs(np.fft.rfft(seg * signal.windows.blackmanharris(2 * len(seg))[len(seg):], n))
        fr = np.fft.rfftfreq(n, 1 / SR)
        ax = axes[row, 0]
        ax.semilogx(fr[1:], 20 * np.log10(S[1:] / S.max() + 1e-9), lw=0.6, color='#1F1C1B')
        for k in range(1, 12):
            ax.axvline(f1 * k, color='#C8A24A', lw=0.5, alpha=0.5)
        ax.set_xlim(60, 20000)
        ax.set_ylim(-90, 3)
        ax.set_title(f'{name}: spectrum of the first 0.4 s, attack-weighted (gold lines = harmonics of f1: '
                     f'a stone\'s partials fall between them)', fontsize=9, loc='left')
        e = y[i:] ** 2
        edc = np.cumsum(e[::-1])[::-1]
        ax = axes[row, 1]
        ax.plot(np.arange(len(edc)) / SR, 10 * np.log10(edc / edc[0] + 1e-30), color='#9C4B2D', lw=1)
        ax.set_ylim(-80, 2)
        ax.set_xlim(0, 8)
        ax.grid(alpha=0.3)
        ax.set_title('energy decay (dB)', fontsize=9, loc='left')
    fig.tight_layout()
    fig.savefig(png)
    plt.close(fig)
    return png


# --------------------------------------------------------------------------------------------
# The whole kit
# --------------------------------------------------------------------------------------------

def _mfcc_mean(path, seconds=1.0):
    return _mfcc_mean_array(normalize_peak(mono(load(path))), seconds)


def normalize_peak(y):
    return y / (np.max(np.abs(y)) + 1e-30) * 10 ** (-1 / 20)


def _mfcc_mean_array(y, seconds=1.0):
    import librosa
    y = normalize_peak(np.asarray(y, np.float64)).astype(np.float32)
    i = onset_index(y)
    seg = y[i:i + int(seconds * SR)]
    return librosa.feature.mfcc(y=seg, sr=SR, n_mfcc=20, n_fft=2048, hop_length=512)[1:].mean(axis=1)


def hf_residual_loop_db(x):
    """hf_residual_db for a loop: measured on the middle copy of three, so the file's own abrupt
    start (it begins mid-sound by design) does not count, but the wrap-around point does."""
    y = mono(x)
    t = np.concatenate([y, y, y])
    hp = signal.sosfilt(_HP_195, t)[len(y):2 * len(y) + SR // 10]
    return db(np.max(np.abs(hp)) / (np.max(np.abs(y)) + 1e-30))


def seam(x):
    """Loop seam: the step from the last sample to the first, compared with the 99.9th percentile of
    all sample-to-sample steps in the file (a click would stand far above it)."""
    y = mono(x)
    step = float(abs(y[0] - y[-1]))
    p999 = float(np.percentile(np.abs(np.diff(y)), 99.9)) + 1e-30
    return dict(seam_step_vs_p999=round(step / p999, 3), hf_above_19k5_loop_db=round(hf_residual_loop_db(x), 1))


def measure_kit(out_dir, rendered, plots=True, extras=None):
    """rendered: list of dicts from score.render_demos (file, kind, f1, onsets...)."""
    rows, problems = [], []
    spec_dir = os.path.join(out_dir, 'spectrograms')
    os.makedirs(spec_dir, exist_ok=True)
    for item in rendered:
        path = os.path.join(out_dir, item['file'])
        single = item['kind'] in ('stone', 'koto_note', 'rin')
        r = analyze(path, f1=item.get('f1'), want_decay=single)
        r['kind'] = item['kind']
        for k in ('stone', 'mallet', 'note', 'intended_onsets_s', 'loop_seam', 'shared_gain_db'):
            if k in item:
                r[k] = item[k]
        if item.get('loop_seam'):
            r.update(seam(load(path)))
        if 'intended_onsets_s' in item:
            found = onsets(load(path))
            r['detected_onsets_s'] = found
            err = []
            for t in item['intended_onsets_s']:
                if found:
                    err.append(min(abs(t - f) for f in found))
            r['onset_error_ms_max'] = round(1000 * max(err), 1) if err else None
        # checks
        if r['sample_peak_dbfs'] > -0.99:
            problems.append(f"{r['file']}: sample peak {r['sample_peak_dbfs']} dBFS above -1")
        if r['true_peak_dbtp_4x'] > -0.95:
            problems.append(f"{r['file']}: true peak {r['true_peak_dbtp_4x']} dBTP above -1")
        if r['dc_offset'] > 1e-4:
            problems.append(f"{r['file']}: DC offset {r['dc_offset']:.2e}")
        if item.get('loop_seam'):
            r['hf_above_19k5_db'] = r['hf_above_19k5_loop_db']
            if r['seam_step_vs_p999'] > 1.0:
                problems.append(f"{r['file']}: loop seam step is {r['seam_step_vs_p999']}x the 99.9th-percentile step")
        else:
            if r['first_db'] > -80 or r['last_db'] > -80:
                problems.append(f"{r['file']}: does not start/end at silence ({r['first_db']}, {r['last_db']} dB)")
            if r['tail10ms_rms_db'] > -60:
                problems.append(f"{r['file']}: tail still sounding at the end ({r['tail10ms_rms_db']} dB): cut off?")
        if r['hf_above_19k5_db'] > -70:
            problems.append(f"{r['file']}: energy above 19.5 kHz at {r['hf_above_19k5_db']} dB (click/alias?)")
        if r.get('onset_error_ms_max') is not None and r['onset_error_ms_max'] > 25:
            problems.append(f"{r['file']}: an intended onset is {r['onset_error_ms_max']} ms from any detected onset")
        if plots:
            png = os.path.join(spec_dir, os.path.splitext(r['file'])[0] + '.png')
            ttl = f"{r['file']}  |  {r['lufs']} LUFS, true peak {r['true_peak_dbtp_4x']} dBTP, centroid {r['centroid_hz']:.0f} Hz"
            spectrogram_png(path, png, ttl, marks=item.get('intended_onsets_s'))
            r['spectrogram'] = os.path.relpath(png, out_dir)
        rows.append(r)

    # stone set: distinguishable? (centroid, decay, and an MFCC timbre distance)
    stones = [r for r in rows if r['kind'] == 'stone']
    by_mallet = {}
    for r in stones:
        by_mallet.setdefault(r['mallet'], []).append(r)
    distinct = {}
    for mallet, rs in by_mallet.items():
        feats = {r['stone']: _mfcc_mean(os.path.join(out_dir, r['file'])) for r in rs}
        names = list(feats)
        pairs = []
        for a in range(len(names)):
            for b in range(a + 1, len(names)):
                ra = next(r for r in rs if r['stone'] == names[a])
                rb = next(r for r in rs if r['stone'] == names[b])
                d = float(np.linalg.norm(feats[names[a]] - feats[names[b]]))
                pairs.append(dict(a=names[a], b=names[b], mfcc_dist=round(d, 1),
                                  centroid_ratio=round(max(ra['centroid_hz'], rb['centroid_hz']) /
                                                       min(ra['centroid_hz'], rb['centroid_hz']), 2),
                                  t60_ratio=round(max(ra['t60_fund_s'], rb['t60_fund_s']) /
                                                  min(ra['t60_fund_s'], rb['t60_fund_s']), 2)))
        pairs.sort(key=lambda p: p['mfcc_dist'])
        distinct[mallet] = pairs
        # baseline: the same stone struck twice (different strike seeds) should sit far closer
        import instruments as _I
        base = []
        for r in rs:
            a = _I.stone(r['stone'], 0.8, mallet, seed=0)
            b = _I.stone(r['stone'], 0.8, mallet, seed=1)
            fa, fb = _mfcc_mean_array(a), _mfcc_mean_array(b)
            base.append(float(np.linalg.norm(fa - fb)))
        distinct[mallet + '_same_stone_two_strikes_max_mfcc_dist'] = round(max(base), 1)
    report = dict(files=rows, problems=problems, stone_pairs=distinct, extras=extras or {})
    for vname, chk in (extras or {}).get('removal_identity', {}).items():
        if chk['relative_db'] > -120:
            problems.append(f'{vname}: surviving stones differ from the full theme ({chk["relative_db"]} dB)')
    report['ok'] = not problems
    if plots and stones:
        med = sorted([r for r in stones if r['mallet'] == 'hard'], key=lambda r: r['stone'])
        if med:
            report['stones_overview'] = os.path.relpath(stones_overview_png(
                [os.path.join(out_dir, r['file']) for r in med], [r['stone'] for r in med],
                [next(i['f1'] for i in rendered if i['file'] == r['file']) for r in med],
                os.path.join(spec_dir, 'stones_overview_hard.png')), out_dir)
    with open(os.path.join(out_dir, 'measurements.json'), 'w') as fh:
        json.dump(report, fh, indent=1)
    return report


def print_summary(report):
    cols = ('file', 'seconds', 'sample_peak_dbfs', 'true_peak_dbtp', 'lufs', 'centroid_hz',
            'ring_centroid_hz', 't60_fund_s', 'edt_s', 'attack_hf_db', 'hf_above_19k5_db')
    print('  '.join(f'{c:>14}' if c != 'file' else f'{c:<38}' for c in cols))
    for r in report['files']:
        vals = []
        for c in cols:
            v = r.get(c, '')
            if c == 'file':
                vals.append(f'{v:<38}')
            else:
                vals.append(f'{v:>14}' if not isinstance(v, float) else f'{v:>14.4g}')
        print('  '.join(vals))
    for mallet, pairs in report.get('stone_pairs', {}).items():
        if isinstance(pairs, list) and pairs:
            p = pairs[0]
            print(f"closest stones ({mallet} mallet): {p['a']} / {p['b']}: MFCC distance {p['mfcc_dist']}, "
                  f"centroid ratio {p['centroid_ratio']}, T60 ratio {p['t60_ratio']}")
    print('problems:' if report['problems'] else 'no problems found by the checks')
    for p in report['problems']:
        print('  -', p)


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser(description='Measure WAV files (48 kHz).')
    ap.add_argument('files', nargs='+')
    ap.add_argument('--f1', type=float, help='fundamental of a single note: adds its T60 band and partials')
    ap.add_argument('--decay', action='store_true',
                    help='add decay times and attack noise (meaningful for single notes only)')
    a = ap.parse_args()
    for p in a.files:
        print(json.dumps(analyze(p, f1=a.f1, want_decay=a.decay or a.f1 is not None), indent=1))
