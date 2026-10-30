"""Place ambience beds and foley on the film timeline -> gen/audio/bus_amb.wav, gen/audio/bus_sfx.wav.

Beds crossfade at scene boundaries; foley is placed on the same cues the picture uses.
"""
import json, os
import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
SFX = os.path.join(ROOT, 'gen', 'sfx')


def load(name):
    y, sr = sf.read(os.path.join(SFX, name + '.wav'), always_2d=True, dtype='float32')
    if y.shape[1] == 1:
        y = np.repeat(y, 2, axis=1)
    return y


def fade(x, fi=0.03, fo=0.03):
    x = x.copy()
    a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, a)[:, None]
    if b: x[-b:] *= np.linspace(1, 0, b)[:, None]
    return x


def place(bus, x, t, gain=1.0, rate=1.0):
    if rate != 1.0:                    # simple varispeed for round-robin variation
        n = int(len(x) / rate)
        idx = np.clip((np.arange(n) * rate).astype(int), 0, len(x) - 1)
        x = x[idx]
    i = int(round(t * SR))
    if i < 0:
        x, i = x[-i:], 0
    j = min(len(bus), i + len(x))
    if j > i:
        bus[i:j] += fade(x)[:j - i] * gain


def peak_time(x):
    return int(np.argmax(np.abs(x).max(axis=1))) / SR


def hit(bus, name, t, gain=1.0, lead=0.03, rate=1.0):
    """place so the sound's peak lands just before the event"""
    x = load(name)
    place(bus, x, t - peak_time(x) / rate - lead, gain, rate)


def bed(bus, name, t0, t1, gain, xf=1.5):
    """loop a bed from t0 to t1 with crossfades"""
    x = load(name)
    n = len(x)
    ov = int(xf * SR)
    t = t0
    while t < t1:
        seg = x.copy()
        seg[:ov] *= np.linspace(0, 1, ov)[:, None]
        seg[-ov:] *= np.linspace(1, 0, ov)[:, None]
        rem = int((t1 + xf - t) * SR)
        if rem < len(seg):
            seg = seg[:max(rem, ov + 1)]
            seg[-ov:] *= np.linspace(1, 0, ov)[:, None]
        place(bus, seg, t, gain)
        t += (n - ov) / SR


def main():
    TL = json.load(open(os.path.join(ROOT, 'gen', 'timeline.json')))
    S = {s['id']: s for s in TL['scenes']}
    C = lambda sid, k: S[sid]['cues'][k]
    T0 = lambda sid: S[sid]['t0']
    T1 = lambda sid: S[sid]['t1']
    N = int(TL['dur'] * SR) + SR * 4
    amb = np.zeros((N, 2), np.float32)
    fx = np.zeros((N, 2), np.float32)
    rain = np.zeros((N, 2), np.float32)

    # ---- beds (gain is linear; the master sets the final level) ----
    bed(amb, 'amb_river_dusk', C('s00_open', 'bloom') - 0.3, T1('s00_open') + 0.8, 0.35)
    bed(amb, 'amb_night', T0('s01_wedding'), T1('s01_wedding') + 0.8, 0.35)
    bed(amb, 'amb_dawn', T0('s02_birth'), T1('s02_birth') + 0.4, 0.33)
    bed(amb, 'amb_garden', T0('s04_gift'), T1('s04_gift') + 0.5, 0.3)
    bed(amb, 'amb_field', T0('s05_lucky'), T1('s07_belike') + 0.5, 0.26)
    bed(amb, 'amb_creek_spring', T0('s08_spring'), T1('s09_waiting') + 1.0, 0.36)
    bed(amb, 'amb_creek_summer', T0('s10_summer'), T1('s10_summer') + 1.0, 0.3)
    bed(amb, 'amb_creek_autumn', T0('s11_autumn'), T1('s11_autumn') + 1.0, 0.32)
    bed(amb, 'amb_creek_winter', T0('s12_fading'), C('s14_rain', 'rain') + 2.0, 0.3)
    # the rain builds, then drips away into nothing
    # the rain has its own bus: it is the one stretch of pure sound, and the loudest sustained moment of the film
    place(rain, load('amb_rain_light'), C('s14_rain', 'rain') - 1.2, 0.5)
    bed(rain, 'amb_rain_heavy', C('s14_rain', 'rain') + 5.0, C('s14_rain', 'dry') + 0.5, 0.9, xf=2.5)
    ramp0, ramp1 = int((C('s14_rain', 'rain') + 5.0) * SR), int((C('s14_rain', 'flow') + 2.0) * SR)
    rain[ramp0:ramp1] *= np.linspace(0.45, 1.0, ramp1 - ramp0)[:, None]
    place(rain, load('amb_drip'), C('s14_rain', 'dry') - 0.3, 0.6)
    # credits: the creek returns, very faintly
    bed(amb, 'amb_creek_spring', C('s17_credits', 'in') + 1.0, T1('s17_credits'), 0.12, xf=3.0)
    # the white room: no bed. During the long pause, the silence is "loud": a faint high tone
    lp0, lp1 = C('s15_white', 'longpause'), C('s15_white', 'longpause') + 4.5
    tt = np.arange(int((lp1 - lp0) * SR)) / SR
    env = np.sin(np.pi * tt / (lp1 - lp0)) ** 2
    tone = (0.004 * env * np.sin(2 * np.pi * 7040 * tt) + 0.002 * env * np.sin(2 * np.pi * 7052 * tt)).astype(np.float32)
    place(amb, np.stack([tone, tone * 0.9], axis=1), lp0, 1.0)

    # ---- foley ----
    hit(fx, 'sfx_drop_paper', C('s00_open', 'drop') + 0.05, 0.9)
    place(fx, load('sfx_bloom_wet'), C('s00_open', 'bloom') - 0.1, 0.5)
    for k, (dt, r) in enumerate([(0, 1.0), (0.55, 1.08), (1.1, 0.95)]):
        hit(fx, 'sfx_stone_knock', C('s00_open', 'nag') + dt + 0.12, 0.7, rate=r)
    hit(fx, 'sfx_stone_settle', C('s00_open', 'ask') + 0.1, 0.35)
    place(fx, load('sfx_bloom_wet'), T0('s01_wedding') - 0.2, 0.3)
    place(fx, load('sfx_rope'), C('s01_wedding', 'rope') + 0.1, 0.55)
    place(fx, load('sfx_paper_flutter'), C('s01_wedding', 'shide'), 0.45)
    place(fx, load('sfx_kids_giggle'), C('s01_wedding', 'guests') + 1.2, 0.18)
    place(fx, load('sfx_bloom_wet'), C('s02_birth', 'born') - 0.1, 0.55)
    hit(fx, 'sfx_stone_settle', C('s02_birth', 'name') + 0.15, 0.2, rate=1.3)
    place(fx, load('sfx_brush_stroke'), C('s02_birth', 'title') - 0.05, 0.5)
    place(fx, load('sfx_brush_stroke'), C('s02_birth', 'title') + 0.8, 0.45, rate=0.92)
    place(fx, load('sfx_page_turn'), T0('s03_special') - 0.3, 0.35)
    hit(fx, 'sfx_wood_creak', C('s03_special', 'pounds') + 0.1, 0.5)
    place(fx, load('sfx_brush_stroke'), C('s03_special', 'angular'), 0.4)
    place(fx, load('sfx_gold_flow'), C('s04_gift', 'gave') + 0.1, 0.45)
    hit(fx, 'sfx_stone_knock', C('s04_gift', 'gave') + 2.45, 0.25, rate=1.25)
    hit(fx, 'sfx_stone_settle', C('s05_lucky', 'guilty') + 0.3, 0.3)
    # the racing montage
    place(fx, load('sfx_rake_gravel'), C('s06_racing', 'v1') - 0.3, 0.45)
    place(fx, load('sfx_brush_circle'), C('s06_racing', 'v3') + 0.3, 0.45)
    place(fx, load('sfx_cloth'), C('s06_racing', 'v4') - 1.0, 0.4)
    hit(fx, 'sfx_splash_small', C('s06_racing', 'v4') + 0.25, 0.4)
    for k in range(3):
        hit(fx, 'sfx_stone_knock', C('s06_racing', 'v4') + 0.9 + k * 0.6, 0.18, rate=1.2 + 0.1 * k)
    hit(fx, 'sfx_wood_crack', C('s06_racing', 'v5') + 1.0, 0.55)
    place(fx, load('sfx_kids_giggle'), C('s06_racing', 'v6') + 1.0, 0.12)
    place(fx, load('sfx_tin_phone'), C('s06_racing', 'v7') + 0.7, 0.4)
    place(fx, load('sfx_kids_giggle'), C('s07_belike', 'happy') + 0.2, 0.3)
    # spring
    place(fx, load('sfx_footsteps_child'), C('s08_spring', 'human') - 0.4, 0.4)
    place(fx, load('sfx_sniffles'), C('s08_spring', 'human') + 1.4, 0.35)
    place(fx, load('sfx_sniffles'), C('s08_spring', 'human') + 5.2, 0.28, rate=0.96)
    place(fx, load('sfx_iron_flow'), C('s08_spring', 'compass') + 0.2, 0.5)
    hit(fx, 'sfx_compass', C('s08_spring', 'compass') + 2.7, 0.45)
    place(fx, load('sfx_footsteps_child'), C('s08_spring', 'heard') + 0.1, 0.3)
    place(fx, load('sfx_run_child'), C('s08_spring', 'runoff') + 0.3, 0.45)
    # summer
    place(fx, load('sfx_footsteps_teen'), C('s10_summer', 'back') - 0.6, 0.35)
    hit(fx, 'sfx_sit_cloth', C('s10_summer', 'sat') + 0.1, 0.4)
    place(fx, load('sfx_murmur'), C('s10_summer', 'talked') + 0.2, 0.12)
    place(fx, load('sfx_turq_flow'), C('s10_summer', 'pendant') + 0.2, 0.45)
    hit(fx, 'sfx_glass_chime', C('s10_summer', 'pendant') + 2.2, 0.35)
    place(fx, load('sfx_footsteps_teen'), C('s10_summer', 'leave'), 0.3)
    # autumn
    place(fx, load('sfx_footsteps_man'), C('s11_autumn', 'man') - 1.2, 0.35)
    hit(fx, 'sfx_kneel', C('s11_autumn', 'man') + 1.5, 0.35)
    place(fx, load('sfx_gold_flow'), C('s11_autumn', 'ingots') + 0.2, 0.45)
    hit(fx, 'sfx_metal_ingots', C('s11_autumn', 'ingots') + 2.8, 0.4)
    hit(fx, 'sfx_metal_ingots', C('s11_autumn', 'ingots') + 3.9, 0.3, rate=1.06)
    # the first drop after the silence is the loudest foley in the film; the tear is its quiet echo
    hit(fx, 'sfx_drop_paper', C('s14_rain', 'drop1'), 1.0)
    hit(fx, 'sfx_drop_paper', C('s16_tear', 'land'), 0.7, rate=0.93)
    place(fx, load('sfx_bloom_wet'), C('s16_tear', 'land') + 0.05, 0.18)

    L = int(TL['dur'] * SR)
    os.makedirs(os.path.join(ROOT, 'gen', 'audio'), exist_ok=True)
    sf.write(os.path.join(ROOT, 'gen', 'audio', 'bus_amb_raw.wav'), amb[:L], SR, subtype='FLOAT')
    sf.write(os.path.join(ROOT, 'gen', 'audio', 'bus_sfx_raw.wav'), fx[:L], SR, subtype='FLOAT')
    sf.write(os.path.join(ROOT, 'gen', 'audio', 'bus_rain_raw.wav'), rain[:L], SR, subtype='FLOAT')
    print('amb peak', float(np.abs(amb).max()), 'sfx peak', float(np.abs(fx).max()))


if __name__ == '__main__':
    main()
