"""The score kit for "The Happy Rock": Grokkert's stone theme, its removal plan, and the boy's koto.

Key: D, yo scale (D E G A B). Tempo: quarter = 72 BPM, so an eighth note is exactly 10 frames at
24 fps and a sixteenth is 5 frames. Every stone is one pitch:

    granite_low  D4  root   (Grokkert's body; stays to the end)
    granite_high A4  fifth  (Grokkert's body; stays to the end)
    iron         E4         (given away in spring: the compass)
    turquoise    G4         (given away in summer: the pendant)
    gold         B4         (softened at age three; the rest given away in autumn: the ingots)
    silver       D5         (given away in autumn with the gold)

Grokkert's theme (2/4, eighth-note grid; times at 72 BPM):

    | D4 (q)    A4 (e)   B4 (e)   | D5 (q)    G4 (e)   E4 (e)   | D4 (h, rings) |
      granite   granite  gold       silver    turq.    iron       granite
      0.000     0.833    1.250      1.667     2.500    2.917      3.333 s

Removed stones leave rests; nothing is ever re-voiced. The first two notes, D4-A4 (both granite), are
"Grok-kert": they and the landing D4 survive every gift.

Functions:
    render_theme(removed=(), bpm=72, mallet='medium', soften=None, ...) -> stereo float array
    render_boy_figure(...), render_racing_ostinato(...), render_meeting(...)
    render_koto(events, bpm, ...)      generic koto part renderer (string damping, sararin, awase)
    render_demos(out_dir)              writes every demo WAV into audio/kit and returns their list
"""
from __future__ import annotations

import math
import os

import numpy as np

import instruments as I

SR = I.SR
BPM = 72.0
FPS = 24

STONE_PITCH = {'granite_low': 'D4', 'granite_high': 'A4', 'iron': 'E4',
               'turquoise': 'G4', 'gold': 'B4', 'silver': 'D5'}

# (onset in eighth notes, stone, velocity). Two bars of 2/4 and a landing.
THEME = (
    (0, 'granite_low', 0.80),     # GROK-      (quarter)
    (2, 'granite_high', 0.64),    # -kert      (eighth)
    (3, 'gold', 0.70),            #            (eighth)
    (4, 'silver', 0.84),          # the peak   (quarter)
    (6, 'turquoise', 0.66),       #            (eighth)
    (7, 'iron', 0.60),            #            (eighth)
    (8, 'granite_low', 0.74),     # home       (half, let ring)
)
THEME_RHYTHM = 'q e e | q e e | h'

# Stereo layout of the stone row (seen from the audience): low stones left, high stones right.
STONE_PAN = {'granite_low': -0.30, 'iron': -0.18, 'turquoise': -0.06,
             'granite_high': 0.06, 'gold': 0.18, 'silver': 0.30}

VERSIONS = {
    'theme_full': (),
    'theme_minus_iron': ('iron',),
    'theme_minus_iron_turquoise': ('iron', 'turquoise'),
    'theme_granite_only': ('iron', 'turquoise', 'gold', 'silver'),
}

# Which scene removes which stone (beat numbers and times from docs/ADAPTATION.md).
REMOVAL_PLAN = (
    dict(beat=2, time='0:35', scene='Birth', stones='granite_low alone',
         plan='the first stone-chime note of the film: the theme\'s opening D4'),
    dict(beat=3, time='0:55', scene='Special', stones='assemble: granite_low, silver, granite_high, then '
         'iron + turquoise + gold', plan='each "but not too" quality rings one stone; at "wonderful" the '
                                          'full theme plays for the first time'),
    dict(beat=4, time='1:20', scene='First gift (age 3)', stones='gold softened',
         plan='"some of his gold": from here on gold is struck with the soft mallet at half velocity '
              '(render_theme(soften={"gold": 0.5}))'),
    dict(beat=8, time='2:55', scene='Spring: the compass', stones='iron removed',
         plan='iron rings once, alone, as its red flows into the needle; theme_minus_iron from then on'),
    dict(beat=10, time='3:55', scene='Summer: the pendant', stones='turquoise removed',
         plan='turquoise rings once as it pools into the pendant; theme_minus_iron_turquoise after'),
    dict(beat=11, time='4:30', scene='Autumn: the ingots', stones='gold and silver removed',
         plan='gold and silver ring together once as they harden into ingots; theme_granite_only after'),
    dict(beat=12, time='5:10', scene='Fading', stones='granite only',
         plan='theme_granite_only, softer and slower each season (soft mallet, 60-66 BPM); the last '
              'note of the film\'s music is a single granite_low'),
    dict(beat=13, time='5:30', scene='Blessed', stones='none', plan='silence before the first drop'),
    dict(beat=15, time='6:15', scene='White / heaven', stones='none', plan='no music at all'),
)


def eighth_seconds(bpm=BPM):
    return 30.0 / bpm


def theme_times(bpm=BPM, removed=()):
    """Grid onset times (s) of the theme's notes that remain after removing stones."""
    return [e * eighth_seconds(bpm) for e, s, _ in THEME if s not in removed]


def _note_rng(tag, i, seed):
    return I._rng('score', tag, i, seed)


def _place(buf, x, start):
    s = int(round(start * SR))
    buf[s:s + len(x)] += x[:max(0, len(buf) - s)]


def render_stems(bpm=BPM, mallet='medium', soften=None, seed=0, humanize=True, tail=6.0):
    """One stereo stem per theme note (before the room): {index: (stone, onset_s, stem)}.

    Each note's timing, velocity, and strike seed depend only on its index, so removing a stone
    leaves every other note sample-identical.
    """
    soften = soften or {}
    stems = {}
    last = THEME[-1][0] * eighth_seconds(bpm)
    n = int((last + 0.2 + tail) * SR)
    for i, (e, name, vel) in enumerate(THEME):
        rng = _note_rng('theme', i, seed)
        t = e * eighth_seconds(bpm)
        if humanize:
            t += 0.004 * float(np.clip(rng.standard_normal(), -1.5, 1.5)) + (0.02 if i == len(THEME) - 1 else 0.0)
            vel = vel * (1.0 + 0.03 * float(np.clip(rng.standard_normal(), -2, 2)))
        m = mallet
        if name in soften:
            vel, m = vel * soften[name], 'soft'
        x = I.stone(name, vel, m, seed=seed * 101 + i)
        buf = np.zeros(n)
        _place(buf, x, t + 0.1)
        stems[i] = (name, t + 0.1, I.pan(buf, STONE_PAN[name]))
    return stems


def render_theme(removed=(), bpm=BPM, mallet='medium', soften=None, room_wet=0.16, seed=0,
                 humanize=True, tail=6.0, return_onsets=False, trim=True):
    """Grokkert's theme with some stones removed (their notes become rests). Stereo float64.

    removed: stones to leave out, e.g. ('iron',) after the compass
    soften:  {stone: factor} plays that stone with the soft mallet at factor x velocity
    The output starts 0.1 s before the first strike.
    """
    for s in removed:
        if s not in I.STONES:
            raise ValueError(f'unknown stone {s!r}')
    stems = render_stems(bpm, mallet, soften, seed, humanize, tail)
    mix = sum(st for (name, _, st) in stems.values() if name not in removed)
    out = I.room(mix, wet=room_wet, t60=0.8, seed=seed)
    if trim:
        out = _trim_tail(out)
    if return_onsets:
        return out, [t for (name, t, _) in stems.values() if name not in removed]
    return out


def _trim_tail(x, floor_db=-90.0, fade=0.3):
    """Cut the trailing near-silence (below floor_db re peak) and fade the last `fade` s to zero."""
    a = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    thr = a.max() * 10 ** (floor_db / 20.0)
    idx = np.nonzero(a > thr)[0]
    end = min(len(x), (idx[-1] + 1 if len(idx) else len(x)) + int(0.05 * SR))
    y = x[:end].copy()
    n = min(len(y), int(fade * SR))
    w = 0.5 * (1 + np.cos(np.linspace(0, np.pi, n)))
    y[-n:] *= w[:, None] if y.ndim == 2 else w
    return y


# --------------------------------------------------------------------------------------------
# Koto parts
# --------------------------------------------------------------------------------------------

_STRING_OF = {}
for _i, _m in enumerate(I.KOTO_TUNING, start=1):
    _STRING_OF.setdefault(_m, _i)
_STRING_OF[62] = 5                       # D4 is on strings 1 and 5; melody uses 5, bass can ask for 1


def _expand(events, step_s, seed):
    """Events -> individual plucks: dicts(t, midi, vel, tech, opts, string)."""
    plucks = []
    for j, ev in enumerate(events):
        step, pitch, vel = ev[0], ev[1], ev[2]
        tech = ev[3] if len(ev) > 3 else None
        opts = dict(ev[4]) if len(ev) > 4 else {}
        rng = _note_rng('koto-event', j, seed)
        t = step * step_s + 0.004 * float(np.clip(rng.standard_normal(), -1.5, 1.5))
        vel = vel * (1.0 + 0.04 * float(np.clip(rng.standard_normal(), -2, 2)))
        pitches = list(pitch) if isinstance(pitch, (tuple, list)) else [pitch]
        pitches = [I.note_to_midi(p) for p in pitches]
        string_override = opts.pop('string', None)
        if tech == 'sararin':                    # sweep up to the highest pitch; others struck with it
            target = max(pitches)
            for off, m, v in I.sararin_plucks(target, vel):
                plucks.append(dict(t=t - I.SARARIN_LEAD + off, midi=m, vel=v, tech=None, opts={},
                                   string=_STRING_OF[m]))
            for m in pitches:
                if m != target:
                    plucks.append(dict(t=t - 0.006, midi=m, vel=vel * 0.9, tech=None, opts={},
                                       string=string_override or _STRING_OF[m]))
            continue
        for k, m in enumerate(sorted(pitches)):  # awasezume: the lower string a few ms first
            plucks.append(dict(t=t - 0.008 * (len(pitches) - 1 - k), midi=m, vel=vel, tech=tech,
                               opts=opts, string=string_override or _STRING_OF[m]))
    for idx, p in enumerate(plucks):             # seeds depend on the pluck, not on the loop cycle
        p['idx'] = idx
    return plucks


LOOP_PREROLL = 0.02    # a loop file starts 20 ms before its first beat (early plucks stay inside)


def render_koto(events, bpm=BPM, unit=0.25, seed=0, cycle_beats=None, pan_pos=-0.12, room_wet=0.14):
    """Render koto events on a grid. unit is the step in beats (0.25 = sixteenth notes).

    events: (step, pitch or (pitches...), velocity[, technique[, opts]]); technique None, 'oshide',
            'yuri' or 'sararin'. A string that is plucked again is stopped at the new pluck (the
            plectrum lands on it), which is how a real koto part sounds.
    cycle_beats: if set, the part is rendered as a seamless loop of that many beats.
    Returns stereo float64.
    """
    step_s = unit * 60.0 / bpm
    plucks = _expand(events, step_s, seed)
    if cycle_beats:
        L = cycle_beats * 60.0 / bpm
        plucks = [dict(p, t=p['t'] + c * L) for c in range(3) for p in plucks]
    plucks.sort(key=lambda p: p['t'])
    t0 = min(p['t'] for p in plucks)
    shift = max(0.0, -t0) + 0.05
    for i, p in enumerate(plucks):          # when does this string get plucked again?
        nxt = next((q['t'] for q in plucks[i + 1:] if q['string'] == p['string']), None)
        p['dur'] = None if nxt is None else max(nxt - p['t'], 0.03)
    parts = []
    for p in plucks:
        x = I.koto(p['midi'], p['vel'], p['tech'], seed=seed * 1009 + p['idx'], dur=p['dur'], **p['opts'])
        spread = (p['string'] - 7) / 6.0 * 0.08
        parts.append((p['t'] + shift, I.pan(x, pan_pos + spread)))
    n = max(int(round(t * SR)) + len(x) for t, x in parts) + SR // 10
    mix = np.zeros((n, 2))
    for t, x in parts:
        s = int(round(t * SR))
        mix[s:s + len(x)] += x
    if cycle_beats:
        L = int(round(cycle_beats * 60.0 / bpm * SR))
        s = int(round((shift - LOOP_PREROLL) * SR))
        full = I.room(mix, wet=room_wet, t60=0.8, seed=seed)
        return full[s + L:s + 2 * L]                 # the middle cycle: its end flows into its start
    out = I.room(mix, wet=room_wet, t60=0.8, seed=seed)
    return _trim_tail(out)


# The boy's figure: short-short-LONG (the rock's rhythm turned around), sixteenths at 72 BPM.
# Its long notes land off the beat, between the stones' strikes; it ends on the rock's D.
BOY_FIGURE = (
    (0, 'G4', 0.60), (1, 'A4', 0.56), (2, 'B4', 0.72),
    (4, 'A4', 0.58), (5, 'B4', 0.60), (6, 'D5', 0.78),
    (8, 'E5', 0.66), (9, 'D5', 0.58), (10, 'B4', 0.70),
    (12, 'G4', 0.72, 'oshide', dict(bend=2.0, at=0.12, rise=0.18)),     # pluck G4, press up to A4
    (16, ('D4', 'D5'), 0.80, 'sararin'),                                # sweep E4 G4 A4 B4 -> D5, thumb on D4
)

# The racing ostinato: 90 BPM sixteenths grouped 3+3+2, three bars (12 beats = 8.000 s) that loop.
# D (bar 1) -> G (bar 2) -> E/A (bar 3); a light bass pluck on each downbeat.
RACING_BPM = 90.0
_R_HALVES = (
    (('A4', 'D5', 'E5'), ('A4', 'D5', 'E5'), ('A4', 'D5')),
    (('A4', 'D5', 'E5'), ('A4', 'D5', 'E5'), ('B4', 'D5')),
    (('G4', 'B4', 'D5'), ('G4', 'B4', 'D5'), ('G4', 'B4')),
    (('G4', 'B4', 'D5'), ('G4', 'B4', 'D5'), ('A4', 'B4')),
    (('E4', 'A4', 'B4'), ('E4', 'A4', 'B4'), ('E4', 'A4')),
    (('E4', 'A4', 'B4'), ('G4', 'A4', 'B4'), ('D5', 'E5')),
)


def racing_events():
    ev, step = [], 0
    for h, groups in enumerate(_R_HALVES):
        for g in groups:
            for k, p in enumerate(g):
                accent = k == 0
                ev.append((step, p, 0.52 if accent else 0.32))
                step += 1
    ev += [(0, 'D4', 0.46, None, dict(string=1)), (16, 'G3', 0.46), (32, 'A3', 0.46)]
    return ev


def render_boy_figure(seed=0, bpm=BPM):
    return render_koto(BOY_FIGURE, bpm=bpm, seed=seed)


def render_racing_ostinato(seed=0, bpm=RACING_BPM):
    """A seamless 3-bar loop (12 beats: 8.000 s at 90 BPM)."""
    return render_koto(racing_events(), bpm=bpm, seed=seed, cycle_beats=12)


def _mix(*parts):
    """parts: (start_s, stereo array, gain). Returns their sum."""
    n = max(int(round(s * SR)) + len(x) for s, x, _ in parts)
    out = np.zeros((n, 2))
    for s, x, g in parts:
        k = int(round(s * SR))
        if k < 0:
            x, k = x[-k:], 0
        out[k:k + len(x)] += g * x
    return out


def render_meeting(seed=0):
    """Grokkert's theme and the boy's figure together, as at the creek: same key, same bar."""
    theme = render_theme(seed=seed)                   # its first strike is at 0.1 s
    boy = render_koto(BOY_FIGURE, seed=seed + 7)      # its first pluck is at 0.05 s
    return _trim_tail(_mix((0.0, theme, 1.0), (0.05, boy, 0.55)))


def render_racing_with_theme(seed=0):
    """The racing ostinato twice, with the theme (soft gold, age 3 on) at 90 BPM riding each pass."""
    loop = render_racing_ostinato(seed)               # beat 1 at LOOP_PREROLL
    theme = render_theme(bpm=RACING_BPM, soften={'gold': 0.5}, seed=seed)   # first strike at 0.1 s
    L = len(loop) / SR
    two = np.concatenate([loop, loop])
    lag = LOOP_PREROLL - 0.1
    out = _mix((0.0, two, 0.8), (lag, theme, 0.8), (L + lag, theme, 0.8))
    return I._fade_in(_trim_tail(out), 0.015)


def _fade_tail(x, seconds):
    n = int(seconds * SR)
    x = x.copy()
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    return x


# --------------------------------------------------------------------------------------------
# Demo set
# --------------------------------------------------------------------------------------------

KOTO_TECHNIQUE_DEMO = (          # (start s, midi, technique, opts, label)
    (0.1, 'A4', None, {}, 'plain pluck, A4'),
    (2.1, 'G4', 'oshide', dict(bend=2.0), 'oshide: G4 pressed up a whole tone to A4'),
    (4.1, 'A4', 'oshide', dict(bend=1.0), 'oshide: A4 pressed up a semitone'),
    (6.1, 'D5', 'yuri', {}, 'yuri: slow pressing vibrato on D5'),
    (9.1, 'D5', 'sararin', {}, 'sararin: sweep E4 G4 A4 B4 landing on D5'),
)


def render_demos(out_dir):
    """Write every demo into out_dir; return a list of dicts describing each file (for measure.py)."""
    os.makedirs(out_dir, exist_ok=True)
    done = []

    def write(name, x, normalize=True, **meta):
        I.write_wav(os.path.join(out_dir, name), x, peak_db=-1.0 if normalize else None)
        done.append(dict(file=name, **meta))
        print(f'  wrote {name}  ({len(x) / SR:.2f} s)', flush=True)

    # 1. stones, dry and mono
    for name in I.STONE_NAMES:
        f1 = I._stone_identity(name)['f1']
        for mallet in ('soft', 'hard'):
            write(f'stone_{name}_{mallet}.wav', I.stone(name, 0.8, mallet, seed=0),
                  kind='stone', stone=name, mallet=mallet, f1=f1)
    # the whole set in pitch order, medium mallet, one second apart
    order = sorted(I.STONE_NAMES, key=lambda s: I._stone_identity(s)['f1'])
    buf = np.zeros(int((len(order) + 5) * SR))
    for k, name in enumerate(order):
        x = I.stone(name, 0.8, 'medium', seed=0)
        _place(buf, x, 0.1 + k * 1.0)
    write('stones_in_pitch_order.wav', _trim_tail(buf[:, None].repeat(2, axis=1)), kind='sequence',
          note=' '.join(f'{s} ({STONE_PITCH[s]})' for s in order),
          intended_onsets_s=[round(0.1 + k * 1.0, 3) for k in range(len(order))])

    # 2. the theme and its removals: one shared gain so surviving notes stay identical across files
    versions = {}
    for vname, removed in VERSIONS.items():
        versions[vname] = render_theme(removed=removed, return_onsets=True)
    versions['theme_gold_softened'] = render_theme(soften={'gold': 0.5}, return_onsets=True)
    gain = 10 ** (-1.0 / 20.0) / I.true_peak(versions['theme_full'][0])
    for vname, (x, onsets) in versions.items():
        y = x * gain
        y *= min(1.0, 10 ** (-1.0 / 20.0) / I.true_peak(y))      # never above -1 dBTP
        write(f'{vname}.wav', y, normalize=False, kind='theme', shared_gain_db=round(20 * math.log10(gain), 2),
              intended_onsets_s=[round(t, 3) for t in onsets])
    identity = removal_identity_check()

    # 3. the humans
    write('koto_boy_figure.wav', render_boy_figure(), kind='koto',
          intended_onsets_s=[round(0.05 + e[0] * 60.0 / BPM / 4 -
                                   (I.SARARIN_LEAD if len(e) > 3 and e[3] == 'sararin' else 0.0), 3)
                             for e in BOY_FIGURE])
    write('koto_racing_ostinato_loop.wav', render_racing_ostinato(), kind='koto_loop', loop_seam=True)
    tech = []
    for start, pitch, technique, opts, label in KOTO_TECHNIQUE_DEMO:
        tech.append((start - (I.SARARIN_LEAD if technique == 'sararin' else 0.0),
                     I.pan(I.koto(pitch, 0.8, technique, seed=3, **opts), -0.1), 1.0))
    write('koto_techniques.wav', _trim_tail(I.room(_mix(*tech), wet=0.14)), kind='koto',
          intended_onsets_s=[round(t - (I.SARARIN_LEAD if tq == 'sararin' else 0.0), 3)
                             for t, _, tq, *_ in KOTO_TECHNIQUE_DEMO],
          note='; '.join(f'{t:.1f} s {lab}' for t, _, _, _, lab in KOTO_TECHNIQUE_DEMO))
    for m in ('D4', 'A4', 'D5'):
        write(f'koto_note_{m}.wav', I.koto(m, 0.8, seed=0), kind='koto_note',
              f1=I.midi_to_hz(I.note_to_midi(m)))

    # 4. meetings
    write('meeting_theme_and_boy.wav', render_meeting(), kind='mix')
    write('racing_ostinato_with_theme.wav', render_racing_with_theme(), kind='mix')

    # 5. the wedding bell
    write('rin_A5.wav', I.rin(880.0, 0.8, seed=0, dur=16.0), kind='rin', f1=880.0)
    return done, dict(removal_identity=identity)


def removal_identity_check(seed=0):
    """Do the surviving stones sound exactly the same after a removal? Renders each version twice
    (fresh, untrimmed) and compares: full - (removed stones alone) vs the version itself."""
    out = {}
    full = render_theme(seed=seed, trim=False)
    for vname, removed in VERSIONS.items():
        if not removed:
            continue
        version = render_theme(removed=removed, seed=seed, trim=False)
        only_removed = render_theme(removed=tuple(s for s in I.STONES if s not in removed), seed=seed, trim=False)
        n = min(len(full), len(version), len(only_removed))
        err = float(np.max(np.abs(full[:n] - only_removed[:n] - version[:n])))
        out[vname] = dict(max_abs_error=err, relative_db=round(20 * math.log10(err / np.max(np.abs(full)) + 1e-300), 1))
    return out
