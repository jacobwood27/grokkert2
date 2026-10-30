"""The sound of the first 30 seconds: every cue tied to something on screen. Writes renders/v2/v2c_audio.json and gen/sfx/sfx_gust.wav.

Palette: the brush (only the main gestures), stones (one voice per rock, and one per rock paint as it blooms into Grokkert),
koto (love, the arch, the passing years, the start of the story), a bowl bell (the sun, the wedding), one synthesized gust of air
(the petals flying past). No ambience bed: between cues there is silence.
"""
import json, os
import numpy as np, soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
LINES = {'N01': 4.0, 'N02': 13.2, 'N03': 19.4, 'N04': 26.2}


def words():
    sel = json.load(open(os.path.join(ROOT, 'gen/voices/selected.json')))
    W = {}
    for lid, t0 in LINES.items():
        v = sel[lid]; d = W[lid] = {}
        for x in v['words']:
            w = ''.join(c for c in x[0].lower() if c.isalpha())
            d.setdefault(w, t0 - v['lead'] + x[1])
    return sel, W


def title_word_starts(t0, total=1.75):
    """The same schedule as paintTitle() in engine/films/v2c.js: when each word of the title starts being written."""
    T = json.load(open(os.path.join(ROOT, 'gen/title_strokes.json')))
    length = lambda st: sum(np.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(st['pts'][:-1], st['pts'][1:]))
    L0 = sum(length(st) for st in T['strokes']); nw = len({st['word'] for st in T['strokes']})
    gap = 0.006
    speed = L0 / (total - 0.14 * (nw - 1) - gap * len(T['strokes']))
    t, w, starts = t0, 0, [t0]
    for st in T['strokes']:
        if st['word'] != w:
            t += 0.14; w = st['word']; starts.append(t)
        t += max(0.02, length(st) / speed) + gap
    return starts


def gust(path, dur=2.6):
    """Air moving through the scene from right to left: band-limited noise that swells and passes."""
    rng = np.random.default_rng(7)
    n = int(dur * SR)
    x = np.cumsum(rng.standard_normal(n)) * 0.02                     # brownish
    x += rng.standard_normal(n) * 0.35
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR)
    X *= np.exp(-0.5 * (np.log(np.maximum(f, 1) / 700) / 0.8) ** 2)   # a soft band around 700 Hz
    x = np.fft.irfft(X, n)
    u = np.linspace(0, 1, n)
    env = np.sin(np.pi * np.clip(u / 0.85, 0, 1)) ** 1.6 * (1 - 0.15 * np.sin(u * 23))
    x = x * env / (np.abs(x * env).max() + 1e-9) * 0.5
    pan = np.clip(1 - u * 1.3, 0, 1)                                   # travels right to left
    st = np.stack([x * np.sqrt(1 - pan), x * np.sqrt(pan)], 1)
    sf.write(path, st.astype(np.float32), SR)


def main():
    sel, W = words()
    w1, w2, w3, w4 = W['N01'], W['N02'], W['N03'], W['N04']
    gust(os.path.join(ROOT, 'gen/sfx/sfx_gust.wav'))
    B = 'gen/sfx/sfx_brush_stroke.wav'
    tD = w3['welcomed'] - 0.05; t1 = tD + 0.4
    sfx = [  # [file, time, dB relative to the sample at -20 LUFS, why]
        (B, 0.12, -7, 'the wide brush wets the paper'), (B, 0.45, -10, 'second pass'), (B, 0.8, -9, 'color laid into the wet sky'),
        ('gen/sfx/sfx_brush_circle.wav', 2.32, -7, 'the sun, one circling stroke'),
        (B, 2.55, -10, 'far mountains'), (B, 3.55, -9, 'near mountains'), (B, 4.45, -4, 'the tree: one bold stroke up from the ground'),
        (B, 5.45, -10, 'the lake'), (B, 5.8, -11, 'the bank'), (B, 6.6, -8, 'she is painted'), (B, 8.05, -8, 'he is painted'),
        ('gen/sfx/sfx_stone_knock.wav', w2['nagging'] + 0.22, -17, 'she scoots up beside him'),
        ('gen/sfx/sfx_stone_knock.wav', w2['on'] + 0.1, -10, 'she bumps him'), ('gen/sfx/sfx_stone_knock.wav', w2['part'] + 0.1, -11, 'and again'),
        ('gen/sfx/sfx_stone_knock.wav', w2['he'] + 0.4, -13, 'he hops back to her'),
        (B, w2['asked'] + 0.05, -7, 'the branch shoots out over them'),
        ('gen/sfx/sfx_gust.wav', LINES['N03'] - 0.5, -6, 'the petals fly past (the years)'),
        ('gen/sfx/sfx_drop_paper.wav', tD - 0.04, -6, 'a drop of water lands'),
    ]
    for i, tw in enumerate(title_word_starts(LINES['N04'] + 0.12)):
        sfx.append((B, tw - 0.02, -9 - i, 'the title, word %d' % (i + 1)))
    stones = [  # [name, time, vel, dB, why]
        ('granite_high', 7.87, 0.5, -11, 'her eyes open: her voice'), ('granite_low', 9.37, 0.55, -11, 'his eyes open: his voice'),
        ('granite_high', w1['much'] + 0.17, 0.3, -16, 'they smile'), ('granite_low', w1['much'] + 0.3, 0.3, -16, 'they smile'),
        ('iron', t1 + 0.5, 0.35, -15, 'iron red blooms into him'), ('turquoise', t1 + 0.62, 0.35, -15, 'turquoise blooms'),
        ('gold', t1 + 1.05, 0.3, -16, 'a vein of gold'), ('silver', t1 + 1.34, 0.28, -17, 'a thread of silver'),
        ('gold', w3['grokkert'] + 0.07, 0.55, -11, 'his name: his eyes open'),
        ('granite_high', w3['grokkert'] + 0.5, 0.3, -16, 'his mother smiles'), ('granite_low', w3['grokkert'] + 0.64, 0.3, -16, 'his father smiles'),
    ]
    koto = [  # [midi, time, vel, technique, dB, pan, why]
        (74, w1['loved'] + 0.05, 0.4, None, -17, 0.2, 'loved'), (76, w1['loved'] + 0.45, 0.38, None, -17, 0.25, 'each other'),
        (79, w1['loved'] + 0.85, 0.4, None, -17, 0.3, 'very'), (81, w1['much'] - 0.05, 0.42, 'yuri', -17, 0.3, 'much'),
        (81, w2['asked'] + 0.02, 0.42, 'sararin', -17, 0.25, 'the arch rises'),
        (69, LINES['N03'] - 0.45, 0.38, 'sararin', -18, 0.3, 'the years go by'),
        (74, w4['begins'] + 0.35, 0.45, 'yuri', -16, -0.1, 'the story begins'),
    ]
    bells = [(587.3, 2.52, 0.35, -17, -0.25, 'the sun'), (880.0, w2['wife'] + 0.12, 0.4, -17, 0.1, 'his wife')]
    spec = {'dur': 31.5, 'lufs': -16.0, 'sfx_ref_lufs': -20.0,
            'voice': [{'file': sel[l]['file'], 't': round(t0 - sel[l]['lead'], 3)} for l, t0 in LINES.items()],
            'beds': [],
            'sfx': [{'file': f, 't': round(t, 3), 'db': d, 'why': why} for f, t, d, why in sfx],
            'stones': [{'name': n, 't': round(t, 3), 'vel': v, 'db': d, 'seed': i, 'why': why} for i, (n, t, v, d, why) in enumerate(stones)],
            'koto': [{'note': m, 't': round(t, 3), 'vel': v, 'technique': tech, 'db': d, 'pan': p, 'seed': i, 'why': why} for i, (m, t, v, tech, d, p, why) in enumerate(koto)],
            'bells': [{'freq': f, 't': round(t, 3), 'vel': v, 'db': d, 'pan': p, 'dur': 7.0, 'why': why} for f, t, v, d, p, why in bells]}
    json.dump(spec, open(os.path.join(ROOT, 'renders/v2/v2c_audio.json'), 'w'), indent=1)
    print(len(spec['sfx']), 'sfx,', len(stones), 'stones,', len(koto), 'koto,', len(bells), 'bells; no bed')


if __name__ == '__main__':
    main()
