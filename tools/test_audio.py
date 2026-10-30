"""Small mixer for short test clips.

  python3 tools/test_audio.py spec.json out.wav

spec: {"dur": s, "voice": [{"file", "t"}], "beds": [{"file", "t0", "t1", "db"}], "stones": [{"name", "t", "vel", "mallet", "db"}],
       "bells": [{"freq", "t", "vel", "db", "pan"}], "koto": [{"note", "t", "vel", "technique", "db", "pan"}], "sfx": [{"file", "t", "db"}]}
Voices are dry and close (high-pass, gentle compression, no artificial room). Master: -16 LUFS, true peak <= -1.5 dBTP.
"""
import json, os, sys
import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
sys.path.insert(0, os.path.join(ROOT, 'audio'))
from mix import load, mono, hp, compress, place, loudnorm, db, SR, pan   # noqa: E402


def main():
    spec = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    N = int(spec['dur'] * SR)
    bus = np.zeros((N + SR, 2), np.float32)
    for v in spec.get('voice', []):
        x = mono(load(os.path.join(ROOT, v['file'])))
        x = hp(x, 70)
        x = compress(x, thr_db=-22, ratio=2.0, makeup_db=2)
        place(bus, pan(x, v.get('pan', 0.0)) * db(v.get('db', 0)), v['t'])
    for b in spec.get('beds', []):
        x = load(os.path.join(ROOT, b['file']))
        n0, n1 = int(b['t0'] * SR), int(b['t1'] * SR)
        seg = np.zeros((n1 - n0, 2), np.float32)
        k = 0
        while k < len(seg):
            m = min(len(x), len(seg) - k); seg[k:k + m] += x[:m]; k += m
        fi, fo = int(b.get('fade_in', 1.5) * SR), int(b.get('fade_out', 1.5) * SR)
        seg[:fi] *= np.linspace(0, 1, fi)[:, None]; seg[-fo:] *= np.linspace(1, 0, fo)[:, None]
        # an envelope that follows the picture: [[t, dB], ...] in film time, eased between points (e.g. the rain's drops per second)
        if b.get('env'):
            et = np.array([e[0] for e in b['env']]); ed = np.array([e[1] for e in b['env']])
            tt = b['t0'] + np.arange(len(seg)) / SR
            seg *= (10 ** (np.interp(tt, et, ed) / 20)).astype(np.float32)[:, None]
        place(bus, seg * db(b.get('db', -20)), b['t0'])
    if spec.get('stones'):
        from instruments import stone, room, pan as ipan
        from score import STONE_PAN
        for s in spec['stones']:
            x = room(ipan(stone(s['name'], velocity=s.get('vel', 0.6), mallet=s.get('mallet', 'soft'), seed=s.get('seed', 0)), STONE_PAN[s['name']]),
                     wet=0.12, seed=1)
            place(bus, x * db(s.get('db', -8)), s['t'])
    if spec.get('bells'):
        from instruments import rin, room, pan as ipan
        for b in spec['bells']:
            x = room(ipan(rin(b.get('freq', 880.0), velocity=b.get('vel', 0.5), seed=b.get('seed', 0), dur=b.get('dur', 8.0)), b.get('pan', 0.0)), wet=0.12, seed=2)
            place(bus, x * db(b.get('db', -14)), b['t'])
    if spec.get('koto'):
        from instruments import koto, room, pan as ipan
        for k in spec['koto']:
            opts = {kk: v for kk, v in k.items() if kk in ('n_strings', 'direction', 'depth', 'rate', 'at', 'bend', 'rise')}
            x = room(ipan(koto(k['note'], velocity=k.get('vel', 0.6), technique=k.get('technique'), seed=k.get('seed', 0), **opts), k.get('pan', 0.0)),
                     wet=0.14, seed=3)
            place(bus, x * db(k.get('db', -14)), k['t'])
    # with "sfx_ref_lufs", every effect is first brought to that loudness, so a cue's dB means the same thing for every sample
    ref = spec.get('sfx_ref_lufs')
    if ref is not None:
        from mix import lufs
    cache = {}
    for s in spec.get('sfx', []):
        key = s['file']
        if key not in cache:
            x = load(os.path.join(ROOT, s['file']))
            if ref is not None:
                l = lufs(x)
                if l > -69: x = x * db(ref - l)
            cache[key] = x
        x = cache[key]
        # optional: a playback rate (pitch and length together, like a slower or faster tape) and a pan (the source goes mono first)
        r = s.get('rate', 1.0)
        if abs(r - 1.0) > 1e-3:
            n = int(len(x) / r); src = np.arange(n) * r
            x = np.stack([np.interp(src, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])], axis=1).astype(np.float32)
        if 'pan' in s: x = pan(mono(x), s['pan'])
        place(bus, x * db(s.get('db', -10)), s['t'])
    raw = out.replace('.wav', '_raw.wav')
    sf.write(raw, bus[:N], SR, subtype='FLOAT')
    loudnorm(raw, out, I=spec.get('lufs', -16.0), TP=-1.5)
    print('wrote', out)


if __name__ == '__main__':
    main()
