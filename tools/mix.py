"""Mix the film's sound from gen/timeline.json: voice, score, sfx and ambience buses -> gen/audio/mix.wav (48 kHz stereo).

  python3 tools/mix.py [--voices-only] [--out gen/audio/mix.wav]

Everything is placed from the same timeline the picture uses. Levels are set by measurement (LUFS, true peak), not by ear.
"""
import argparse, json, os, subprocess, sys
import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000


def load(path, sr=SR):
    y, s = sf.read(path, always_2d=True, dtype='float32')
    if s != sr:
        import librosa
        y = np.stack([librosa.resample(y[:, c], orig_sr=s, target_sr=sr) for c in range(y.shape[1])], axis=1)
    return y


def mono(y):
    return y.mean(axis=1) if y.ndim == 2 else y


def db(x):
    return 10 ** (x / 20)


def pan(x, p):                       # constant power, p in [-1, 1]
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a) * np.sqrt(2), x * np.sin(a) * np.sqrt(2)], axis=1)


def place(bus, x, t, gain=1.0):
    """add stereo or mono signal x at time t (seconds) into bus (N,2)"""
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    i = int(round(t * SR))
    if i < 0:
        x, i = x[-i:], 0
    j = min(len(bus), i + len(x))
    if j > i:
        bus[i:j] += x[:j - i] * gain


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'hp', fs=SR, output='sos'), x, axis=0)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, 'lp', fs=SR, output='sos'), x, axis=0)


def shelf_boost(x, f, g_db):
    """crude low shelf: add a low-passed copy"""
    return x + lp(x, f) * (db(g_db) - 1)


from numba import njit


@njit(cache=True)
def _follow(env, a, r):
    out = np.empty_like(env)
    e = 0.0
    for i in range(len(env)):
        v = env[i]
        e = a * e + (1 - a) * v if v > e else r * e + (1 - r) * v
        out[i] = e
    return out


def compress(x, thr_db=-20, ratio=3.0, attack=0.008, release=0.12, makeup_db=0):
    env = np.abs(mono(x) if x.ndim == 2 else x).astype(np.float64)
    a, r = np.exp(-1 / (attack * SR)), np.exp(-1 / (release * SR))
    out = _follow(env, a, r)
    lvl = 20 * np.log10(out + 1e-9)
    over = np.maximum(lvl - thr_db, 0)
    g = db(-over * (1 - 1 / ratio) + makeup_db)
    return x * (g[:, None] if x.ndim == 2 else g)


def reverb_ir(seconds=1.2, predelay=0.012, damp=4000, early=((0.011, 0.5), (0.019, 0.35), (0.027, 0.3), (0.041, 0.2)), seed=1):
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2), np.float32)
    tail = rng.standard_normal((n, 2)).astype(np.float32) * np.exp(-t * 6.9 / seconds)[:, None]
    tail = lp(tail, damp)
    ir += tail * 0.25
    for d, g in early:
        k = int((predelay + d) * SR)
        ir[k, 0] += g
        ir[k + int(0.0013 * SR), 1] += g * 0.9
    return ir


def apply_reverb(x, ir, wet):
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    y = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], axis=1)
    return x * (1 - wet * 0.3) + y * wet


def loudnorm(inp, out, I=-14.0, TP=-1.0, LRA=11.0):
    af = f'loudnorm=I={I}:TP={TP}:LRA={LRA}'
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', inp, '-af', af + ':print_format=json', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    m = json.loads(err[err.rindex('{'):err.rindex('}') + 1])
    af += (f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
           f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', inp, '-af', af, '-ar', '48000', '-c:a', 'pcm_s24le', out], check=True)


# ------------------------------------------------------------------ voices
VOICE_FX = {
    # who: (pan, room_wet, hp_hz, extra)
    'NARRATOR': (0.0, 0.10, 70, 'warm'),
    'VOICE': (0.0, 0.0, 60, 'close'),        # heaven: no room at all, very close
    'GROKKERT': (0.0, 0.0, 60, 'close'),
    'GROKKERT3': (-0.2, 0.16, 110, 'air'),
    'BOY7': (0.25, 0.16, 110, 'air'),
    'TEEN': (0.0, 0.14, 100, 'air'),
    'MAN': (0.15, 0.14, 90, 'air'),
    'PARENT': (-0.45, 0.16, 100, 'air'),
}


# per-line or per-speaker trims in dB (measured: the man's gushing thanks was the loudest moment of the film)
VOICE_GAIN = {'MAN': -1.0, 'M02': -3.0, 'TEEN': -1.0}


def voice_bus(TL, dur):
    bus = np.zeros((int(dur * SR) + SR, 2), np.float32)
    room = reverb_ir(0.9, damp=5000, seed=3)
    air = reverb_ir(1.6, predelay=0.02, damp=3500, seed=5)
    for L in TL['lines']:
        who = L['who']
        # the Voice in heaven speaks in the narrator's voice, but inside Grokkert's white room: dry, near, a touch warmer
        p, wet, hpf, kind = VOICE_FX[who]
        x = mono(load(os.path.join(ROOT, L['file'])))
        x = hp(x, hpf)
        x = compress(x, thr_db=-24, ratio=2.5, makeup_db=3)
        if kind == 'close':
            x = shelf_boost(x, 180, 2.0)
        if kind == 'warm':
            x = shelf_boost(x, 220, 1.0)
        s = pan(x, p) * db(VOICE_GAIN.get(L['id'], VOICE_GAIN.get(who, 0.0)))
        if wet > 0:
            s = apply_reverb(s, room if kind == 'warm' else air, wet)
        place(bus, s, L['t_file'])
    return bus


# ------------------------------------------------------------------ loudness (ITU-R BS.1770, gated)
def _biquad(b, a, x):
    from scipy.signal import lfilter
    return lfilter(b, a, x, axis=0)


def kweight(x):
    # pre-filter (high shelf) and RLB high-pass at 48 kHz
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    return _biquad(b2, a2, _biquad(b1, a1, x))


def lufs(x, block=0.4, hop=0.1):
    x = x if x.ndim == 2 else x[:, None]
    y = kweight(x.astype(np.float64))
    n, h = int(block * SR), int(hop * SR)
    if len(y) < n:
        return -70.0
    ms = np.array([np.mean(y[i:i + n] ** 2, axis=0).sum() for i in range(0, len(y) - n, h)])
    L = -0.691 + 10 * np.log10(ms + 1e-12)
    g = ms[L > -70]
    if not len(g):
        return -70.0
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    g2 = ms[(L > -70) & (L > rel)]
    return float(-0.691 + 10 * np.log10(g2.mean())) if len(g2) else -70.0


def envelope(x, attack=0.02, release=0.35):
    e = np.abs(mono(x) if x.ndim == 2 else x).astype(np.float64)
    a, r = np.exp(-1 / (attack * SR)), np.exp(-1 / (release * SR))
    return _follow(e, a, r)


def limiter(x, ceiling_db=-1.5, lookahead=0.004, release=0.08):
    c = db(ceiling_db)
    peak = np.abs(x).max(axis=1)
    la = int(lookahead * SR)
    # required gain per sample, then a smoothed minimum filter so it acts before the peak
    need = np.minimum(1.0, c / np.maximum(peak, 1e-9))
    from scipy.ndimage import minimum_filter1d
    need = minimum_filter1d(need, size=2 * la + 1)
    r = np.exp(-1 / (release * SR))
    g = _follow_min(need, r)
    return x * g[:, None]


@njit(cache=True)
def _follow_min(need, r):
    g = np.empty_like(need)
    v = 1.0
    for i in range(len(need)):
        v = need[i] if need[i] < v else r * v + (1 - r) * need[i]
        g[i] = v
    return g


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voices-only', action='store_true')
    ap.add_argument('--out', default='gen/audio/mix.wav')
    a = ap.parse_args()
    TL = json.load(open(os.path.join(ROOT, 'gen', 'timeline.json')))
    dur = TL['dur']
    os.makedirs(os.path.join(ROOT, 'gen', 'audio'), exist_ok=True)
    V = voice_bus(TL, dur)
    sf.write(os.path.join(ROOT, 'gen', 'audio', 'bus_voice.wav'), V[:int(dur * SR)], SR, subtype='FLOAT')
    mix = V.copy()
    report = {'voice_lufs': round(lufs(V), 2)}
    if not a.voices_only:
        # bus levels relative to speech, measured (BS.1770 gated loudness over each bus's active regions)
        speech = lufs(V)
        env = envelope(V)
        duck = 1.0 - 0.45 * np.clip(env / (np.percentile(env[env > 1e-4], 60) + 1e-9), 0, 1)       # dip beds under voices
        targets = {'score': speech - 11.0, 'amb': speech - 17.0, 'sfx': speech - 7.0, 'rain': speech + 3.0}
        for name, target in targets.items():
            pth = os.path.join(ROOT, 'gen', 'audio', f'bus_{name}_raw.wav')
            if not os.path.exists(pth):
                continue
            b = load(pth)
            n = min(len(mix), len(b))
            b = b[:n]
            Lb = lufs(b)
            g = db(target - Lb) if Lb > -69 else 1.0
            b = b * g
            if name in ('score', 'amb'):
                b = b * duck[:n, None]
            sf.write(os.path.join(ROOT, 'gen', 'audio', f'stem_{name}.wav'), b, SR, subtype='FLOAT')
            report[f'{name}_lufs_raw'] = round(Lb, 2); report[f'{name}_gain_db'] = round(target - Lb, 2)
            mix[:n] += b
        sf.write(os.path.join(ROOT, 'gen', 'audio', 'stem_voice.wav'), V, SR, subtype='FLOAT')
    mix = mix[:int(dur * SR)]
    mix = limiter(mix, -2.0)
    json.dump(report, open(os.path.join(ROOT, 'gen', 'audio', 'mix_report.json'), 'w'), indent=1)
    print(report)
    raw = os.path.join(ROOT, 'gen', 'audio', 'mix_raw.wav')
    sf.write(raw, mix, SR, subtype='FLOAT')
    loudnorm(raw, os.path.join(ROOT, a.out), TP=-1.6)
    print('wrote', a.out, f'{dur:.1f}s')


if __name__ == '__main__':
    main()
