"""Place the score (stone chimes, koto, rin from audio/) on the film timeline -> gen/audio/bus_score.wav.

The theme loses a stone with each gift (docs/AUDIO_KIT.md): full -> minus iron -> minus turquoise -> granite only.
Heaven has no music. Levels are set against the voice bus by measurement.
"""
import json, os, sys
import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'audio'))
from instruments import stone, koto, rin, pan as ipan, room          # noqa: E402
from score import render_theme, render_boy_figure, render_racing_ostinato, render_koto, STONE_PAN, VERSIONS  # noqa: E402

SR = 48000
THEME_LEAD = 0.100        # render_theme's first strike


def st(x):
    return x if x.ndim == 2 else np.stack([x, x], axis=1)


def place(bus, x, t, gain=1.0):
    x = st(x).astype(np.float32)
    i = int(round(t * SR))
    if i < 0:
        x, i = x[-i:], 0
    j = min(len(bus), i + len(x))
    if j > i:
        bus[i:j] += x[:j - i] * gain


def strike(name, vel=0.7, mallet='soft', seed=0, wet=0.18):
    return room(ipan(stone(name, velocity=vel, mallet=mallet, seed=seed), STONE_PAN[name]), wet=wet, seed=seed)


def main():
    TL = json.load(open(os.path.join(ROOT, 'gen', 'timeline.json')))
    S = {s['id']: s for s in TL['scenes']}
    C = lambda sid, k: S[sid]['cues'][k]
    bus = np.zeros((int(TL['dur'] * SR) + SR * 8, 2), np.float32)
    cues = []

    def theme(t, removed=(), gain=1.0, **kw):
        place(bus, render_theme(removed=removed, **kw), t - THEME_LEAD, gain)
        cues.append((round(t, 2), 'theme', list(removed)))

    def one(t, name, vel=0.7, mallet='soft', gain=1.0, seed=0):
        place(bus, strike(name, vel, mallet, seed), t, gain)
        cues.append((round(t, 2), name, mallet))

    # prologue: the parents' two granite notes; a bell when the rope is tied; the full theme at his birth
    one(C('s00_open', 'bloom') + 3.3, 'granite_low', 0.6, seed=1)
    one(C('s00_open', 'bloom') + 4.1, 'granite_high', 0.5, seed=2)
    one(C('s00_open', 'wife') + 0.3, 'granite_low', 0.45, seed=3)
    one(C('s00_open', 'wife') + 0.7, 'granite_high', 0.4, seed=4)
    place(bus, room(rin(880.0, 0.55, seed=1, dur=9.0), wet=0.2), C('s01_wedding', 'rope') + 2.7, 0.55)
    cues.append((round(C('s01_wedding', 'rope') + 2.7, 2), 'rin', ''))
    theme(C('s02_birth', 'world') - 0.05, (), 0.9, mallet='soft')
    one(C('s02_birth', 'title') + 2.0, 'gold', 0.55, seed=5)
    # special: each quality rings its stone; the full theme at "wonderful"
    one(C('s03_special', 'pounds') + 0.05, 'granite_low', 0.55, 'medium', seed=6)
    one(C('s03_special', 'hard'), 'granite_low', 0.8, 'hard', seed=7)
    one(C('s03_special', 'shiny') + 0.1, 'silver', 0.6, seed=8)
    one(C('s03_special', 'angular') + 0.1, 'granite_high', 0.65, 'medium', seed=9)
    for k, nm in enumerate(['iron', 'turquoise', 'gold', 'silver']):
        one(C('s03_special', 'veins') + k * 0.35, nm, 0.55, seed=10 + k)
    theme(C('s03_special', 'wonderful') + 0.1, (), 0.85, mallet='soft')
    # first gift: gold softened from here on
    one(C('s04_gift', 'gave') + 0.2, 'gold', 0.6, seed=14)
    theme(S['s04_gift']['t1'] - 4.3, (), 0.7, mallet='soft', soften={'gold': 0.5})
    # lucky: sparse
    one(C('s05_lucky', 'guilty') + 0.4, 'iron', 0.45, seed=15)
    one(C('s05_lucky', 'decided') + 0.3, 'granite_low', 0.5, seed=16)
    # racing: koto ostinato with the theme on top
    ost = render_racing_ostinato()
    t = C('s06_racing', 'v1') - 0.6
    while t < S['s06_racing']['t1'] - 1.0:
        place(bus, ost, t, 0.55)
        t += 8.0
    cues.append((round(C('s06_racing', 'v1') - 0.6, 2), 'racing ostinato', ''))
    theme(C('s06_racing', 'v1') + 0.1, (), 0.6, soften={'gold': 0.5}, bpm=90)
    theme(C('s06_racing', 'v5') + 0.1, (), 0.6, soften={'gold': 0.5}, bpm=90)
    # be like Grokkert
    theme(C('s07_belike', 'happy') + 0.4, (), 0.7, mallet='soft', soften={'gold': 0.5})
    # spring: silence, then iron rings alone as it leaves; the boy's koto; the first hole in the theme
    one(C('s08_spring', 'compass') + 0.25, 'iron', 0.7, 'medium', seed=17)
    place(bus, render_boy_figure(), C('s08_spring', 'beam') + 0.1, 0.6)
    cues.append((round(C('s08_spring', 'beam') + 0.1, 2), 'boy koto', ''))
    theme(C('s08_spring', 'runoff') + 0.6, VERSIONS['theme_minus_iron'], 0.75, mallet='soft', soften={'gold': 0.5})
    theme(C('s09_waiting', 'mist') + 0.2, VERSIONS['theme_minus_iron'], 0.55, mallet='soft', soften={'gold': 0.5}, bpm=60)
    # summer
    place(bus, render_boy_figure(seed=2), C('s10_summer', 'sat') + 0.2, 0.45)
    one(C('s10_summer', 'pendant') + 0.25, 'turquoise', 0.7, 'medium', seed=18)
    theme(C('s10_summer', 'leave') + 0.2, VERSIONS['theme_minus_iron_turquoise'], 0.7, mallet='soft', soften={'gold': 0.5})
    # autumn
    one(C('s11_autumn', 'ingots') + 0.25, 'gold', 0.7, 'medium', seed=19)
    one(C('s11_autumn', 'ingots') + 0.3, 'silver', 0.65, 'medium', seed=20)
    theme(C('s11_autumn', 'smiled') + 0.3, VERSIONS['theme_granite_only'], 0.75, mallet='soft')
    # fading: granite only, softer and slower
    theme(S['s12_fading']['t0'] + 2.2, VERSIONS['theme_granite_only'], 0.55, mallet='soft', bpm=64)
    theme(C('s12_fading', 'smile') + 0.4, VERSIONS['theme_granite_only'], 0.45, mallet='soft', bpm=60)
    # blessed: the last note of the film's music is a single granite_low
    one(C('s13_blessed', 'end:G02') + 0.6, 'granite_low', 0.4, seed=21)
    # rain, white, tear: no music. Credits: the open fifth once more
    theme(C('s17_credits', 'in') + 2.5, VERSIONS['theme_granite_only'], 0.5, mallet='soft', bpm=60)

    bus = bus[:int(TL['dur'] * SR)]
    os.makedirs(os.path.join(ROOT, 'gen', 'audio'), exist_ok=True)
    sf.write(os.path.join(ROOT, 'gen', 'audio', 'bus_score_raw.wav'), bus, SR, subtype='FLOAT')
    json.dump(cues, open(os.path.join(ROOT, 'gen', 'audio', 'score_cues.json'), 'w'), indent=0)
    print(f'score: {len(cues)} cues, peak {np.abs(bus).max():.3f}')


if __name__ == '__main__':
    main()
