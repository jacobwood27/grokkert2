"""A 12-second, 120 BPM groove for the "Beat" concept, synthesized from scratch:
taiko (don), shime-daiko (tsuku), a small kane gong, a sub bass pulse, the koto (gakuso tuning) and the story's stones.

  python3 audio/beat_track.py gen/music/beat120.wav

Bars are 2.0 s; beats 0.5 s. Bar 0 intro (koto alone, a taiko roll into bar 1), bars 1-3 groove (her stone on 4.0, his on 6.0),
bar 4 the climax ("who loved each other very much"), bar 5 the final hit and ring-out.
"""
import os, sys
import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from instruments import koto, stone, room, pan, SR, midi_to_hz   # noqa: E402

DUR = 12.0
BEAT = 0.5
N = int((DUR + 2.0) * SR)
rng = np.random.default_rng(7)


def env_exp(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))


def taiko(v=1.0):
    n = int(0.9 * SR); t = np.arange(n) / SR
    f = 58 + 52 * np.exp(-t / 0.045)                       # the head's pitch drops as it settles
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.32)
    body += 0.35 * np.sin(2 * np.pi * 2.3 * np.cumsum(f) / SR) * env_exp(n, 0.08)
    skin = rng.standard_normal(n) * env_exp(n, 0.012)
    skin = np.convolve(skin, np.ones(6) / 6, mode='same')
    return (0.9 * body + 0.35 * skin) * v


def shime(v=1.0):
    n = int(0.25 * SR); t = np.arange(n) / SR
    f = 330 + 90 * np.exp(-t / 0.01)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.045)
    click = rng.standard_normal(n) * env_exp(n, 0.004)
    click = click - np.convolve(click, np.ones(4) / 4, mode='same')   # keep the bright part
    return (0.55 * x + 0.5 * click) * v


def kane(v=1.0):
    n = int(0.8 * SR); t = np.arange(n) / SR
    parts = [(1180, 1.0, 0.28), (2860, 0.6, 0.18), (4310, 0.45, 0.12), (5750, 0.3, 0.08), (7300, 0.2, 0.05)]
    x = sum(a * np.sin(2 * np.pi * f * t + i) * env_exp(n, d) for i, (f, a, d) in enumerate(parts))
    return 0.22 * x * v


def bass(midi, dur=0.42, v=1.0):
    n = int((dur + 0.1) * SR); t = np.arange(n) / SR
    f = midi_to_hz(midi)
    x = np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t)
    e = np.minimum(1, t / 0.008) * np.exp(-t / 0.25) * (t < dur + 0.05)
    return 0.5 * x * e * v


bus = np.zeros((N, 2), np.float32)


def add(x, t, db=0.0, p=0.0):
    x = np.asarray(x, np.float32)
    st = pan(x, p) if x.ndim == 1 else x
    i = int(round(t * SR))
    m = min(len(st), N - i)
    if m > 0:
        bus[i:i + m] += st[:m] * (10 ** (db / 20))


# koto riff (gakuso scale: G A B D E), 8ths; bars 0-3 the riff, bar 4 up an octave
RIFF = [67, 71, 74, 76, 74, 71, 69, 71,  67, 71, 74, 79, 76, 74, 71, 69]
for bar in range(5):
    for i in range(8):
        t = bar * 2.0 + i * 0.25
        m = RIFF[(bar % 2) * 8 + i] + (12 if bar == 4 else 0)
        add(room(koto(m, velocity=0.55 + 0.15 * (i % 2 == 0), seed=bar * 8 + i), wet=0.1, seed=1), t, db=-7, p=-0.25 + 0.1 * (i % 3))
# sararin sweeps into bar 1, into the climax and on "much"
for t, m in [(1.86, 79), (7.86, 81), (9.11, 83)]:
    add(room(koto(m, velocity=0.7, technique='sararin', seed=int(t * 10)), wet=0.12, seed=2), t, db=-6, p=0.2)

# the taiko roll into bar 1, then the groove
for i, t in enumerate([1.25, 1.5, 1.625, 1.75, 1.875]):
    add(taiko(0.35 + 0.15 * i), t, db=-4)
for bar in range(1, 6):
    b0 = bar * 2.0
    hits = [0, 1.0] if bar < 4 else [0, 0.5, 1.0, 1.5]
    if bar == 5:
        hits = [0, 1.0]
    for h in hits:
        add(taiko(1.0 if h == 0 else 0.8), b0 + h, db=-2)
    if bar < 5:
        add(taiko(0.55), b0 + 1.75, db=-5)                      # the pickup
        for k in range(16):                                      # shime 16ths, accents on the beat
            add(shime(0.9 if k % 4 == 0 else 0.45), b0 + k * 0.125, db=-9, p=0.3)
        for k in range(4):                                       # kane on the offbeats
            add(kane(0.8), b0 + 0.25 + k * 0.5, db=-12, p=-0.35)
        root = [55, 55, 52, 50, 55][bar - 1] if bar <= 5 else 55
        for h in [0, 1.0]:
            add(bass(root - 12), b0 + h, db=-6)
# the characters' stones: her entrance, his, and the gold on "loved"
add(room(stone('granite_high', velocity=0.8, mallet='hard', seed=1), wet=0.1, seed=3), 4.0, db=-6, p=0.25)
add(room(stone('granite_low', velocity=0.85, mallet='hard', seed=2), wet=0.1, seed=3), 6.0, db=-6, p=-0.25)
add(room(stone('gold', velocity=0.8, mallet='medium', seed=3), wet=0.12, seed=3), 8.0, db=-7)
# the final hit and ring-out
add(taiko(1.0), 10.0, db=0); add(kane(1.0), 10.0, db=-8); add(room(stone('gold', velocity=0.9, seed=4), wet=0.14, seed=3), 10.0, db=-6)
for m in [67, 74, 79, 83]:
    add(room(koto(m, velocity=0.6, seed=m), wet=0.16, seed=5), 10.02 + (m - 67) * 0.012, db=-8)

x = bus[:int(DUR * SR)]
fade = int(0.4 * SR); x[-fade:] *= np.linspace(1, 0, fade)[:, None]
x /= max(1e-6, np.abs(x).max()) / 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'gen/music/beat120.wav'
os.makedirs(os.path.dirname(out), exist_ok=True)
sf.write(out, x, SR, subtype='FLOAT')
print('wrote', out, f'{len(x) / SR:.2f} s')
