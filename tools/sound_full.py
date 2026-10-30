"""The whole v2 soundtrack as one timeline: every scene's narration at its offset, and a deliberate cue for each thing that
happens on screen. No ambience beds: between cues there is silence.

  python3 tools/sound_full.py            -> renders/v2/final/full_audio.json (then tools/test_audio.py mixes it)

Palette (kept narrow on purpose):
  brush     the painter's gestures that build each place (only the big ones)
  stones    struck stones: one voice per rock (mother granite_high, father granite_low, Grokkert gold), and one per rock paint
            as it blooms or leaves him (iron, turquoise, gold, silver). His theme loses notes as he gives them away.
  koto      feeling and time: love, the arch, the passing years, the story beginning, the montage
  rin       the bowl bell: the sun, the wedding, the compass finding its way, heaven's doorway
  foley     only where a body touches the world: hops, the thump, footsteps, kneeling, sitting, the drop, the rain
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
X = 1.0                                            # dissolve between scenes
XB = {'s12_rain': 0.0}                             # except: the rain ends on the frame heaven begins on (a cut, no dissolve)
def overlap(i):                                    # the overlap after scene i
    return 0.0 if i >= len(SCENES) - 1 else XB.get(SCENES[i][0], X)
SCENES = [('v2d', 31.5), ('s02_special', 29.0), ('s03_gift', 16.8), ('s04_lucky', 14.2), ('s05_racing', 15.5), ('s06_belike', 11.2),
          ('s07_spring', 23.8), ('s09_summer', 25.5), ('s10_autumn', 29.0), ('s11_fading', 15.6), ('s12_rain', 31.0), ('s14_white', 123.2)]
LINES = {
    'v2d': {'N01': 4.0, 'N02': 13.2, 'N03': 19.4, 'N04': 26.2},
    's02_special': {'N05': 1.8, 'N06a': 8.0, 'N06b': 11.2, 'N06c': 14.5, 'N06d': 17.9, 'N07': 23.2},
    's03_gift': {'N08': 1.8, 'G01': 8.0, 'N09': 14.2},
    's04_lucky': {'N10': 0.9, 'N11': 7.4},
    's05_racing': {'N12': 2.0},
    's06_belike': {'P01': 1.3, 'N13': 6.5},
    's07_spring': {'N14': 1.2, 'N15': 10.0, 'B01': 17.6, 'N16': 21.0},
    's09_summer': {'N17': 1.2, 'N18': 5.9, 'N19': 13.3, 'B02': 19.2},
    's10_autumn': {'N20': 1.2, 'M01': 7.0, 'M02': 16.2, 'N21': 26.0},
    's11_fading': {'N22': 1.2, 'N23': 9.2},
    's12_rain': {'N24': 1.5, 'G02': 5.6, 'N25': 8.4},
    's14_white': {'N26': 4.0, 'V01': 12.08, 'V02': 19.06, 'G03': 27.92, 'V03': 30.13, 'V04': 37.65, 'G04': 42.04, 'V05': 51.38, 'G05': 53.95, 'V06': 59.04,
                  'V07': 64.29, 'G06': 68.6, 'V08': 71.96, 'G07': 75.53, 'V09': 78.08, 'V10': 80.51, 'G08': 95.26},
}


def main():
    sel = json.load(open(os.path.join(ROOT, 'gen/voices/selected.json')))
    offs, t = {}, 0.0
    for i, (sid, dur) in enumerate(SCENES):
        offs[sid] = t
        t += dur - overlap(i)
    total = t
    W = {}                                             # W[line][word] = absolute time
    for sid, lines in LINES.items():
        for lid, lt in lines.items():
            v = sel[lid]; d = W[lid] = {}
            for x in v['words']:
                w = ''.join(c for c in x[0].lower() if c.isalpha())
                d.setdefault(w, offs[sid] + lt - v['lead'] + x[1])
            d['_start'] = offs[sid] + lt; d['_end'] = offs[sid] + lt - v['lead'] + v['dur']
    sfx, stones, koto, bells = [], [], [], []
    B = 'gen/sfx/sfx_brush_stroke.wav'; K = 'gen/sfx/sfx_stone_knock.wav'
    def s_(f, t, db, why): sfx.append({'file': f, 't': round(t, 3), 'db': db, 'why': why})
    def st(n, t, v, db, why): stones.append({'name': n, 't': round(t, 3), 'vel': v, 'db': db, 'seed': len(stones), 'why': why})
    def ko(m, t, v, db, why, tech=None, pan=0.0): koto.append({'note': m, 't': round(t, 3), 'vel': v, 'technique': tech, 'db': db, 'pan': pan, 'seed': len(koto), 'why': why})
    def bl(f, t, v, db, why, pan=0.0): bells.append({'freq': f, 't': round(t, 3), 'vel': v, 'db': db, 'pan': pan, 'dur': 7.0, 'why': why})
    # a one-shot placed so that its loudest moment lands on the event
    PEAK = {}
    def hit(f, t, db, why, **kw):
        if f not in PEAK:
            import soundfile as sf, numpy as np
            x, sr = sf.read(os.path.join(ROOT, f)); x = np.abs(x if x.ndim == 1 else x.mean(1)); k = int(0.01 * sr)
            PEAK[f] = float(np.argmax(np.convolve(x, np.ones(k) / k, mode='same')) / sr)
        sfx.append({'file': f, 't': round(t - PEAK[f], 3), 'db': db, 'why': why, **kw})
    # footsteps, from the walks the animation planned (the scenes write gen/sfx/steps/scene_steps.json): one sample per heel strike,
    # panned where the foot lands, pitched by who is walking (a man's tread is lower and slower than a child's)
    STEPS = json.load(open(os.path.join(ROOT, 'gen/sfx/steps/steps.json')))
    SCENE_STEPS = json.load(open(os.path.join(ROOT, 'gen/sfx/steps/scene_steps.json')))
    def steps(sid, rate, base, why):
        import random; rr = random.Random(sum(map(ord, sid)))
        for k, (tt, x, kind, g) in enumerate(SCENE_STEPS[sid]):
            t = offs[sid] + tt; pn = round(max(-0.7, min(0.7, (x - 960) / 1100)), 2)
            if kind in ('walk', 'run'):
                smp = STEPS[kind][k % len(STEPS[kind])]
                sfx.append({'file': smp['file'], 't': round(t - smp['onset'], 3), 'db': round(base + g + (3 if kind == 'run' else 0) + rr.uniform(-1.5, 1.5), 1),
                            'rate': round(rate * rr.uniform(0.95, 1.05), 3), 'pan': pn, 'why': why})
            elif kind == 'land': hit('gen/sfx/sfx_kneel.wav', t, base + 1 + g, 'he lands, hopping down', pan=pn)
            elif kind == 'kneel': hit('gen/sfx/sfx_kneel.wav', t, base + 2 + g, 'down on one knee', pan=pn)
            elif kind == 'scuff': hit('gen/sfx/sfx_cloth.wav', t, base + g, 'he gets up', pan=pn)

    # ---- the opening (as designed in tools/sound_v2c.py)
    o = offs['v2d']
    op = json.load(open(os.path.join(ROOT, 'renders/v2/v2c_audio.json')))
    for c in op['sfx']: sfx.append({**c, 't': round(o + c['t'], 3)})
    for c in op['stones']: stones.append({**c, 't': round(o + c['t'], 3)})
    for c in op['koto']: koto.append({**c, 't': round(o + c['t'], 3)})
    for c in op['bells']: bells.append({**c, 't': round(o + c['t'], 3)})

    # ---- s02 special
    o = offs['s02_special']; w5, wa, wb, wc, wd, w7 = W['N05'], W['N06a'], W['N06b'], W['N06c'], W['N06d'], W['N07']
    s_(B, o + 0.15, -10, 'the meadow spreads out from him'); s_(B, o + 1.0, -6, 'the tree, one stroke'); s_(B, o + 2.2, -11, 'the hills'); s_(B, o + 3.2, -9, 'the sky')
    s_(K, w5['special'] + 0.25, -13, 'a little hop: special'); ko(76, w5['special'] + 0.15, 0.35, -18, 'the meadow blooms round him', 'sararin')
    st('granite_low', w5['pounds'], 0.95, -6, 'five hundred pounds: the thump'); s_('gen/sfx/sfx_stone_settle.wav', w5['pounds'] + 0.02, -2, 'the thump')
    s_(K, wa['hard'], -6, 'the chestnut bonks him'); s_(K, wa['hard'] + 0.52, -14, 'it bounces'); s_(K, wa['hard'] + 0.85, -18, 'and rolls')
    bl(1320, wb['shiny'] + 0.25, 0.3, -18, 'a glint'); bl(1760, wb['not'] + 0.1, 0.25, -21, 'another glint')
    s_(K, wc['angular'] + 0.9, -9, 'he lands from the tumble')
    st('gold', wd['precious'], 0.4, -14, 'his gold'); st('silver', wd['not'], 0.35, -16, 'his silver')
    s_(K, w7['he'] + 0.1, -14, 'his parents hop in'); s_(K, w7['he'] + 0.55, -14, 'hop'); st('granite_low', w7['he'] + 0.95, 0.4, -14, 'his father arrives')
    st('granite_high', w7['he'] + 0.95, 0.4, -14, 'his mother arrives')
    for i, m in enumerate((74, 76, 79, 81)): ko(m, w7['wonderful'] + i * 0.28, 0.38, -17, 'wonderful', 'yuri' if i == 3 else None, 0.2)

    # ---- s03 gift
    o = offs['s03_gift']; w8, g1, w9 = W['N08'], W['G01'], W['N09']
    for tt in (2.0, 2.45, 2.9, 3.3): s_(K, o + tt, -16, 'a hop along the path')
    st('gold', w8['gave'] + 0.1, 0.45, -12, 'his gold leaves him'); s_('gen/sfx/sfx_gold_flow.wav', w8['gave'] + 0.1, -14, 'the gold ribbon')
    st('gold', w8['gave'] + 1.55, 0.35, -15, 'it arrives in her'); st('turquoise', g1['haveless'] + 0.2, 0.4, -14, 'she smiles')
    ko(79, g1['haveless'] + 0.3, 0.35, -18, 'her patch flowers', 'sararin'); ko(74, w9['bless'], 0.4, -17, 'bless his soul', 'yuri')

    # ---- s04 lucky
    o = offs['s04_lucky']; w10, w11 = W['N10'], W['N11']
    for tt in (0.95, 1.45, 1.95, 2.45): s_(K, o + tt, -16, 'a hop')
    st('gold', w10['lucky'] + 0.05, 0.35, -15, 'his gold glints')
    ko(62, w10['guilty'], 0.35, -16, 'guilty: a low pressed note', 'oshide')
    ko(69, w11['decided'], 0.4, -17, 'he decides', 'sararin')
    td = w11['decided'] + 0.25
    HOP = 0.5                                                           # (as in s04_lucky.js: a bound every HOP seconds)
    passT = lambda x: td + 0.05 if x <= 760 else td + 0.4 + HOP * (x - 760) / 360 - 0.08
    for i in range(1, 6): s_(K, td + 0.4 + i * HOP, -17, 'he bounds along the path')
    for i, x in enumerate((620, 1270, 1560, 1840)): st(['granite_high', 'turquoise', 'granite_high', 'gold'][i], passT(x) + 0.12, 0.3, -17, 'flowers open round a gray rock as he passes, and it smiles')

    # ---- s05 racing: an accelerating koto run, foley for each vignette
    o = offs['s05_racing']
    for tt in (0.9, 3.3, 6.6, 9.6): s_(B, o + tt, -12, 'a season painted on the page')
    for i, m in enumerate((67, 69, 71, 74, 76, 79, 81, 83)): ko(min(m, 81), o + 0.9 + i * 1.45, 0.35 + 0.02 * i, -18, 'the run of his life')
    ko(74, o + 14.1, 0.32, -19, 'into summer', 'yuri')
    # spring: he hops under the kite and jumps; his crown knocks it free and the blossom showers down; he lands with it on his head, hops
    # over to the child and tips it into its arms; the child hops for joy (times as SP in s05_racing.js)
    for tt in (0.75, 1.2): s_(K, o + tt, -16, 'spring: a hop to the tree')
    s_(K, o + 1.42, -14, 'he jumps')
    st('granite_high', o + 1.73, 0.35, -16, 'his crown knocks the kite free'); s_('gen/sfx/sfx_gust.wav', o + 1.73, -19, 'the blossom shaken loose')
    s_('gen/sfx/sfx_paper_flutter.wav', o + 1.76, -17, 'the kite tumbles onto his head')
    s_(K, o + 2.05, -13, 'he lands'); s_(K, o + 2.5, -18, 'a hop over to the child')
    ko(81, o + 2.78, 0.3, -20, 'the child has its kite', 'sararin')
    for tt in (2.83, 3.23): s_(K, o + tt, -22, 'the child hops for joy')
    # summer: the old rock crosses the stream by way of his crown
    s_(K, o + 4.4, -14, 'the old rock lands on his crown'); s_('gen/sfx/sfx_splash_small.wav', o + 4.42, -18, 'the stream laps round him')
    s_(K, o + 5.4, -16, 'and on the far bank'); ko(76, o + 5.75, 0.28, -21, 'it bows its thanks')
    # autumn: the cosmos pushed up
    s_(K, o + 6.8 + 1.3, -12, 'autumn: he pushes the cosmos up')
    # winter: three pushes through deep snow; the little ones follow; the window glows
    for tt in (9.95, 10.65, 11.35): s_('gen/sfx/sfx_cloth.wav', o + tt + 0.1, -16, 'winter: a push through the snow')
    for tt in (10.4, 10.62, 11.1, 11.32, 11.8, 12.0): s_(K, o + tt, -26, 'little hops behind him')
    bl(1320, o + 11.95, 0.25, -21, 'the window glows')
    bl(880, o + 12.3, 0.35, -18, 'the whole page of his life')

    # ---- s06 be like
    o = offs['s06_belike']; p1, n13 = W['P01'], W['N13']
    for i in range(5):
        for k in (1, 2): s_(K, o + 0.3 + i * 0.18 + k * 0.55, -20, 'a pebble lands')
    for tt in (0.9, 1.25): s_(K, o + tt, -14, 'their mother hops in')
    for tt in (2.7, 3.35, 4.0, 3.0): s_(K, o + tt + 0.2, -23, 'a pebble fidgets')
    st('gold', o + 1.0, 0.3, -17, 'his glint'); st('gold', o + 5.4, 0.3, -18, 'a glint')
    for i in range(4): s_(K, p1['happy'] + 0.3 + i * 0.04, -18, 'the pebbles bounce')
    ko(74, n13['if'], 0.33, -18, 'if only', 'yuri')

    # ---- s07 spring: the lost boy
    o = offs['s07_spring']; n14, n15, b1, n16 = W['N14'], W['N15'], W['B01'], W['N16']
    steps('s07_spring', 1.0, -15, "the boy's feet: walking in, walking over, running off")
    s_('gen/sfx/sfx_sniffles.wav', o + 6.25, -17, 'crying as he walks, his sleeve at his eyes'); hit('gen/sfx/sfx_sniffles.wav', o + 10.66, -12, 'the sniffle, standing lost')
    for k, (tt, v) in enumerate(((n15['call'], 0.3), (n15['call'] + 0.35, 0.26), (n15['call'] + 0.7, 0.24))): bl(660 + k * 110, tt, v, -19, 'Grokkert calls: a pulse of blooms across the grass')
    s_('gen/sfx/sfx_glass_chime.wav', o + 16.4, -22, 'the filings close into a ring on his crown')
    st('iron', n15['heard'] - 0.05, 0.45, -12, 'the iron in him stirs'); s_('gen/sfx/sfx_iron_flow.wav', n15['heard'] - 0.05, -14, 'filings stream up round him to his crown')
    hit('gen/sfx/sfx_compass.wav', o + 16.85, -16, 'the compass forms on his crown'); hit('gen/sfx/sfx_compass.wav', o + 17.42, -11, 'it lands in his hands')
    st('iron', n16['soul'], 0.3, -17, 'another soul helped')

    # ---- s09 summer: the teen
    o = offs['s09_summer']; n18, n19, b2 = W['N18'], W['N19'], W['B02']
    steps('s09_summer', 0.9, -15, "the teen's feet: walking in, a step back to the rock, running off")
    st('gold', n18['unmistakably'] + 0.2, 0.3, -17, 'Grokkert knows him')
    hit('gen/sfx/sfx_sit_cloth.wav', o + 13.72, -12, 'he sits on Grokkert')
    st('turquoise', o + 17.35, 0.45, -12, 'turquoise leaves him'); s_('gen/sfx/sfx_turq_flow.wav', o + 17.35, -14, 'the flow')
    hit('gen/sfx/sfx_glass_chime.wav', o + 18.95, -13, 'the pendant sets in his palm')

    # ---- s10 autumn: the man
    o = offs['s10_autumn']; n20, m1, m2, n21 = W['N20'], W['M01'], W['M02'], W['N21']
    steps('s10_autumn', 0.82, -14, "the man's feet: tired, walking in; down on one knee; backing away")
    st('gold', m1['do'] + 0.3, 0.45, -12, 'gold leaves him'); st('silver', m1['do'] + 0.5, 0.4, -13, 'silver leaves him')
    s_('gen/sfx/sfx_gold_flow.wav', m1['do'] + 0.3, -14, 'the flow')
    hit('gen/sfx/sfx_metal_ingots.wav', o + 15.35, -15, 'the ingots set on his crown'); hit('gen/sfx/sfx_metal_ingots.wav', o + 15.92, -10, 'they land in his hands')
    ko(74, n21['smiled'], 0.35, -17, 'and Grokkert smiled', 'yuri')

    # ---- s11 fading: his theme, one stone quieter each time
    o = offs['s11_fading']
    for i, (n, tt) in enumerate((('iron', 1.3), ('gold', 3.7), ('turquoise', 6.2), ('silver', 8.6), ('gold', 11.0))): st(n, o + tt + 2.3, 0.35 - i * 0.04, -14 - i * 1.5, 'a gift, and he pales')
    ko(74, W['N23']['smile'], 0.3, -19, 'with a smile', 'yuri')

    # ---- s12 blessed, and the rain (the only water in the film, and it is the point)
    o = offs['s12_rain']
    # every early drop that lands on the page is heard where it lands (panned across the close framing on Grokkert), bigger drops louder;
    # as they multiply they thin into a patter, and the rain beds rise with the number of drops landing each second (the picture's own
    # count, so the sound can never run ahead of the rain)
    RD = json.load(open(os.path.join(ROOT, 'gen/sfx/steps/rain_drops.json')))
    import random, math; rr = random.Random(12)
    R0, full, end = RD['RAIN0'], RD['RAIN0'] + RD['RAMP'], RD['RAIN0'] + RD['RAMP'] + RD['HOLD'] + RD['TAPER']
    rate = lambda tt: min(RD['rate'], key=lambda p: abs(p[0] - tt))[1]
    for k, (tt, x, y, r) in enumerate(RD['drops']):
        rt = max(1.0, rate(tt)); keep = min(1.0, 7.0 / rt)
        if k > 0 and rr.random() > keep: continue
        hit('gen/sfx/sfx_drop_paper.wav', o + tt, round((-5 if k == 0 else -10) + (r - 30) * 0.12 - 7 * (1 - keep) + rr.uniform(-1.5, 1.5), 1), 'a drop lands',
            pan=round(max(-0.8, min(0.8, (x - RD['cam'][0]) / 520)), 2), rate=round(rr.uniform(0.88, 1.15), 3))
    lvl = lambda rt, a, b: max(-40.0, min(0.0, -40.0 + 40.0 * (math.log(1 + rt) - math.log(1 + a)) / (math.log(1 + b) - math.log(1 + a))))
    envL = [[round(o + p[0], 2), round(lvl(p[1], 8, 160), 1)] for p in RD['rate']]
    envH = [[round(o + p[0], 2), round(lvl(p[1], 70, 650), 1)] for p in RD['rate']]
    rain = [{'file': 'gen/sfx/amb_rain_light.wav', 't0': round(o + R0 + 1.0, 3), 't1': round(o + end + 0.6, 3), 'db': 16, 'fade_in': 0.5, 'fade_out': 1.2, 'env': envL},
            {'file': 'gen/sfx/amb_rain_heavy.wav', 't0': round(o + R0 + 4.0, 3), 't1': round(o + end + 0.6, 3), 'db': 12, 'fade_in': 0.5, 'fade_out': 1.2, 'env': envH},
            {'file': 'gen/sfx/amb_drip.wav', 't0': round(o + end - 0.6, 3), 't1': round(o + end + 3.6, 3), 'db': -8, 'fade_in': 1.0, 'fade_out': 2.0}]

    # ---- s14 white: no music; heaven's doorway, and the tear
    o = offs['s14_white']
    bl(1100, W['N26']['opened'], 0.2, -24, 'white')
    s_('gen/sfx/sfx_drop_paper.wav', o + 102.6 - 0.04, -8, 'a tear lands on the paper')
    bl(440.0, o + 103.8, 0.16, -27, 'the tear spreads through the paper: one low bell, left to fade')
    ko(74, o + 114.5 + 0.8, 0.35, -18, 'the title', 'yuri')

    voice = []
    for sid, lines in LINES.items():
        for lid, lt in lines.items():
            v = sel[lid]; voice.append({'file': v['file'], 't': round(offs[sid] + lt - v['lead'], 3)})
    spec = {'dur': round(total, 3), 'lufs': -16.0, 'sfx_ref_lufs': -20.0, 'voice': voice, 'beds': rain, 'sfx': sfx, 'stones': stones, 'koto': koto, 'bells': bells, 'offsets': offs}
    out = os.path.join(ROOT, os.environ.get('SPEC_OUT', 'renders/v2/final/full_audio.json'))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(spec, open(out, 'w'), indent=1)
    print(f'total {total:.2f}s  voices {len(voice)}  sfx {len(sfx)}  stones {len(stones)}  koto {len(koto)}  bells {len(bells)}')
    for sid in offs: print(f'  {sid:13s} {offs[sid]:8.2f}')


if __name__ == '__main__':
    main()
