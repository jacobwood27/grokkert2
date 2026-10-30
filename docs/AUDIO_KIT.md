# AUDIO_KIT.md: the score kit for *The Happy Rock*

Instruments built in code for Direction A (see `docs/ADAPTATION.md`, and `docs/STYLE.md` §12): a set of struck stones for Grokkert, a koto for the humans, and a rin for the wedding. There are no samples, SoundFonts, downloaded audio, or paid calls. Nothing here has been heard by me; everything below is measured, and the last sections say what that leaves unchecked.

## 1. Run it

```sh
python3 audio/instruments.py --demos      # about 50 s on the M2; writes audio/kit/
```

- **Output:** 27 WAVs in `audio/kit/` (48 kHz, 24-bit PCM), one spectrogram PNG per demo in `audio/kit/spectrograms/` plus `stones_overview_hard.png`, and every number in `audio/kit/measurements.json`. The command exits non-zero if any check fails.
- **Normalization:** every demo is scaled so its true peak (4× oversampled) is −1.0 dBTP. Sample peaks come out between −1.01 and −1.20 dBFS. The theme versions share one gain (see §4).
- **Needs:** Python 3.11 with numpy, scipy, soundfile, librosa, and matplotlib; ffmpeg for `ebur128`. numba is optional: without it the koto string loop runs in pure Python and a full run takes minutes instead of seconds.
- **Deterministic:** two separate runs produced bit-identical files (27 of 27 md5 matches).

| File | What it holds |
|---|---|
| `audio/instruments.py` | the instruments, the room, file writing, and the one-command CLI |
| `audio/score.py` | the theme, its versions, the removal plan, the koto figure and ostinato, and the demo renders |
| `audio/measure.py` | the measurements and spectrograms (also runs on any WAV: `python3 audio/measure.py file.wav`; add `--f1 Hz` for a single note's decay and partials) |

## 2. API

All arrays are float at 48 kHz (`instruments.SR`). To use the kit from elsewhere: `sys.path.insert(0, 'audio')`.

### `instruments.py`

- **`stone(name, velocity=0.8, mallet='soft', seed=0)`** returns mono float32: one strike and its natural decay, ending on an exact zero.
  - `name`: `granite_low`, `granite_high`, `iron`, `turquoise`, `gold`, `silver`.
  - `velocity`: 0–1. A harder blow is louder and, through a shorter contact, brighter.
  - `mallet`: `'soft'` (felt or rubber, 1.0 ms contact), `'medium'` (hard rubber or wood, 0.5 ms), or `'hard'` (wood or stone, 0.18 ms). A harder mallet has a shorter contact, drives more high modes, and has a brighter, shorter contact noise.
  - `seed` changes the strike: the exact spot on the slab, the noise, and the high-mode cloud. It never changes the stone's tuning or modes.
  - The stones are level-matched: at velocity 0.8 with the medium mallet, every stone's first 0.5 s has the same K-weighted level (−20 dB). Gold is +0.5 dB and silver −0.5 dB on purpose.
- **`stone_modes(name)`** returns the main modes as `(Hz, T60 s, relative dB)`. `STONES` and `MALLETS` hold every design parameter.
- **`koto(midi_pitch, velocity=0.8, technique=None, seed=0, dur=None, **opts)`** returns mono float32: one pluck.
  - `midi_pitch`: an int or a name like `'A4'`. It is the open string's pitch, so with oshide it is the note before the press.
  - `technique=None`: a plain pluck.
  - `'oshide'`: press left of the bridge after the pluck. Options: `bend=2.0` (semitones; use 1 or 2), `at=0.14` s, `rise=0.16` s.
  - `'yuri'`: slow pressing vibrato, which only raises the pitch. Options: `depth=0.35` semitones, `rate=4.0` Hz, `at=0.25` s.
  - `'sararin'`: a quick sweep up the strings that lands on `midi_pitch` at `SARARIN_LEAD` (0.14 s) into the array. Options: `n_strings=5`, `direction='up'`. The individual plucks are available from `sararin_plucks()`.
  - `dur`: if given, the string is stopped after `dur` seconds, damped over 25 ms, the way a new pluck stops the old note.
  - `KOTO_TUNING` holds the 13 open strings (§6).
- **`rin(freq=880.0, velocity=0.8, seed=0, dur=12.0)`** returns mono float32: a small bowl bell struck on the rim.
- **`room(x, wet=0.16, t60=0.8, predelay=0.012, seed=0)`** returns stereo: a small wooden room, as a deterministic convolution. **`pan(x, position)`** is a constant-power pan from −1 to +1.
- **`write_wav(path, x, peak_db=-1.0)`** normalizes to a true peak of `peak_db` and writes 24-bit PCM. `peak_db=None` keeps the level. `true_peak(x)` and `normalize(x)` are also available.

### `score.py`

- **`render_theme(removed=(), bpm=72, mallet='medium', soften=None, room_wet=0.16, seed=0, humanize=True)`** returns stereo. The first strike is at 0.100 s. `removed` takes stones out and leaves rests in their place. `soften={'gold': 0.5}` plays that stone with the soft mallet at half velocity.
- **`render_koto(events, bpm=72, unit=0.25, seed=0, cycle_beats=None)`** renders a koto part on a grid.
  - Each event is `(step, pitch or (pitches…), velocity[, technique[, opts]])`, where `unit=0.25` makes a step a sixteenth.
  - A string plucked again stops at the new pluck, and a tuple of pitches is an awasezume (the lower string a few ms first).
  - `cycle_beats=12` renders a seamless loop.
- **`render_boy_figure()`**, **`render_racing_ostinato()`**, **`render_meeting()`**, **`render_racing_with_theme()`** render the demos.
- The data: `THEME`, `STONE_PITCH`, `VERSIONS`, `REMOVAL_PLAN`, `BOY_FIGURE`, `racing_events()`. `removal_identity_check()` proves the rests (§4).

```python
import sys; sys.path.insert(0, 'audio')
from instruments import stone, koto, rin, write_wav
from score import render_theme, render_koto, racing_events

write_wav('gold.wav', stone('gold', velocity=0.7, mallet='medium', seed=3))
write_wav('press.wav', koto('G4', 0.7, technique='oshide', bend=2.0))      # G4 pressed up to A4
write_wav('spring.wav', render_theme(removed=('iron',), soften={'gold': 0.5}))
write_wav('faster.wav', render_koto(racing_events(), bpm=100, cycle_beats=12))
```

## 3. Key and scale: D yo (D E G A B), quarter = 72

- **The yo scale** has no semitones. It belongs to Japanese folk and children's songs (min'yō, warabe-uta): bright, plain, and a little innocent, which fits a fairy tale about a happy rock. It also keeps well away from the "zen spa" cliché, which lives in the semitone-laden in-scale (hira-joshi).
- **D is the koto's natural key.** Koto tunings are conventionally written from D; hira-joshi is usually notated D G A B♭ D E♭ G A B♭ D E♭ G A. The yo tuning used here is the same layout with B♭ raised to B and E♭ to E, so a player gets it by moving four bridges. Boy and rock share the key and can meet.
- **Register.** The stones sit between D4 and D5 (294–587 Hz). That keeps their fundamentals above the narrator's voice fundamental and their energy below the 2–4 kHz band that carries consonants. The mix calls for narration ≥ 10 dB above the score.
- **The ending interval.** Granite takes the root and fifth, the scale's most stable notes. When everything else is gone, what remains is an open fifth: neither major nor minor, which fits "I don't know".
- **The tempo is frame-exact.** At 72 BPM an eighth note is exactly 10 frames at 24 fps and a sixteenth is 5 frames, so every strike lands on a frame.

## 4. The stones and Grokkert's theme

### Stone-to-pitch map

| Stone | Pitch (tuning offset) | Degree | Character | Leaves with |
|---|---|---|---|---|
| `granite_low` | D4, 293.2 Hz (−3 c) | root | Grokkert's body; dull, gritty knock, short ring | stays to the end |
| `granite_high` | A4, 440.5 Hz (+2 c) | fifth | Grokkert's body; dull, short | stays to the end |
| `iron` | E4, 328.7 Hz (−5 c) | 2nd | taisha red: warm, slightly dull, a rough "clank" cluster near 4.6–4.9× that dies in 0.3 s | the compass (spring) |
| `turquoise` | G4, 392.2 Hz (+1 c) | 4th | glassy and pure: a bright tink, then an almost single-mode 4.4 s ring | the pendant (summer) |
| `gold` | B4, 493.9 Hz (0 c) | 6th | bell-like, the brightest and longest (4.8 s); its first two overtones are carved onto E6 and E7 | softened at age three; the ingots (autumn) |
| `silver` | D5, 588.7 Hz (+4 c) | octave | high shimmer: its fundamental is two modes 6.5 Hz apart, so it beats 6.5 times a second | the ingots (autumn) |

Notes on the choices:

- **Silver doubles a degree.** A five-note scale can't give six stones six different pitch classes, so silver takes the upper octave of the root. Its fast beating shimmers on the most consonant interval, so it reads as sparkle rather than a wrong note. It is also the theme's peak, which the ingots take away.
- **Gold's overtones are tuned.** A plain free-free slab's overtones are at 2.756× and 5.404×, which fall between notes. Gold's are carved to 2.670× and 5.339×, which land exactly on E6 and E7, notes of the scale. Gold is the one stone whose overtones agree with the song; that is my design reason for it sounding the most beautiful.
- **The tuning offsets (±5 cents) are deliberate.** Chipped stones are never perfectly in tune. A unison against the koto (tuned exactly) beats at most about 1.4 Hz (silver's D5).
- **How a stone is built.** Free-free bar modes are perturbed per stone (granite ±3.5%, iron 2.2%, silver 1.5%, turquoise 0.8%). Each bending mode is split into a slightly beating doublet. Each stone gets its own:
  - weak extra (torsion/width) modes
  - cloud of 50–110 fast-dying high modes, which is the gritty "tick"
  - decay law, T60 ∝ f^−p, where p is 0.85 for granite, 0.3–0.65 for the ringing stones, and 1.0 for iron

  The strike position is weighted by the bar's mode shapes, and the mallet contact is a smooth, skewed force pulse convolved with everything. A band-passed contact noise sits on top. No partial is placed above 18.5 kHz.

### The theme

Two bars of 2/4 and a landing. The rhythm is long-short-short twice, then home: `TA ti-ti | TA ti-ti | TA`.

```
            bar 1                               | bar 2                               | bar 3
beat        1              2            2&      | 1             2            2&       | 1
note        D4  quarter    A4  eighth   B4 eighth | D5 quarter    G4 eighth    E4 eighth  | D4 half, let ring
stone       granite_low    granite_high gold    | silver        turquoise    iron     | granite_low
time (s)    0.000          0.833        1.250   | 1.667         2.500        2.917    | 3.333
frame @24   0              20           30      | 40            60           70       | 80
velocity    0.80           0.64         0.70    | 0.84          0.66         0.60     | 0.74
```

- **Shape.** It rises a fifth, a step, then a minor third to the top (D4 A4 B4 D5). It comes down by the same three intervals in mirror (fifth, third, step: D5 G4 E4 D4). What goes up comes back down.
- **The first two notes are "GROK-kert."** Both are granite, and so is the landing, so the head and the ending survive every gift.
- **Times** are the grid. In the demo files the first strike is at 0.100 s. Each note is humanized by up to ±6 ms (seeded per note, never per version), and the last note comes 20 ms late, a breath before landing. Detected onsets are within 4 ms of these planned times.
- **At other tempi**, `render_theme(bpm=…)` rescales the grid. At 90 BPM an eighth is 8 frames.

### The versions: removed notes become rests

```
                             1    .    2    &   | 1    .    2    &   | 1
theme_full                   D4   -    A4   B4  | D5   -    G4   E4  | D4
theme_minus_iron             D4   -    A4   B4  | D5   -    G4   .   | D4
theme_minus_iron_turquoise   D4   -    A4   B4  | D5   -    .    .   | D4
theme_granite_only           D4   -    A4   .   | .    -    .    .   | D4
                    ( - = the note before still ringing;  . = a rest where a given-away stone used to ring )
```

- **The gifts eat the song from its tail toward his name.** Iron's E goes first, then turquoise's G, then the gold and silver peak. What is left is "Grok-kert … … home" on two plain stones.
- **Nothing is ever re-voiced, and this is checked.** Every note's timing, velocity, and strike seed depend only on its index. For each version, the full theme minus the removed stones equals that version to within 1.8 × 10⁻¹⁶ (−315 dB).
- **One gain for all versions.** The four versions (and `theme_gold_softened`) share a single gain (−0.7 dB) instead of being normalized one by one, so a removal never makes the remaining stones louder. The loudest peak is granite, present in every version, so all of them still peak at −1.0 dBTP.
- **Demo settings.** The demos use the medium mallet and a small room (wet 0.16, T60 0.8 s). The stones are spread by pitch from −0.30 (granite_low) to +0.30 (silver).

## 5. Removal plan (beats and times from `docs/ADAPTATION.md`)

| Beat | ~Time | Scene | Stones | Plan |
|---|---|---|---|---|
| 2 | 0:35 | Birth | `granite_low` alone | The film's first stone note is the theme's opening D4. |
| 3 | 0:55 | Special | assemble | Each "but not too" rings one stone: "hard" granite_low, "shiny" silver, "angular" granite_high, "veins of precious ore" iron + turquoise + gold. At "wonderful" the full theme plays for the first time. |
| 4 | 1:20 | First gift (age 3) | gold softened | From here on, gold is struck with the soft mallet at half velocity: `soften={'gold': 0.5}` (demo: `theme_gold_softened.wav`). |
| 6 | 2:05 | Racing | theme rides the koto | The ostinato, with the theme at 90 BPM on top (gold still soft). |
| 8 | 2:55 | Spring: the compass | **iron removed** | Iron rings once, alone, as its red flows into the needle. `theme_minus_iron` after. |
| 10 | 3:55 | Summer: the pendant | **turquoise removed** | Turquoise rings once as it pools into the pendant. `theme_minus_iron_turquoise` after. |
| 11 | 4:30 | Autumn: the ingots | **gold and silver removed** | Gold and silver ring together once as they harden. `theme_granite_only` after. |
| 12 | 5:10 | Fading | granite only | `theme_granite_only`, softer and slower each season (soft mallet, 60–66 BPM). The last note of the film's music is a single `granite_low`. |
| 13–16 | 5:30– | Blessed, the rain, white | none | Silence before the first drop. Heaven has no music at all. |

The demo versions for iron and turquoise keep gold at full strength so each file shows exactly one removal. In the film, keep `soften={'gold': 0.5}` on from beat 4.

Every gifted pitch is already in the boy's koto figure (E5, G4, B4, D5). After each gift the koto can lean on that note, so the gift is heard arriving with the human, but never inside the stones' rest.

## 6. The humans: koto

**Tuning** (13 strings, yo on D): 1 D4 · 2 G3 · 3 A3 · 4 B3 · 5 D4 · 6 E4 · 7 G4 · 8 A4 · 9 B4 · 10 D5 · 11 E5 · 12 G5 · 13 A5. String 1 doubles string 5; the melody uses 5 and bass plucks can ask for 1.

**The string.** Each pluck is a waveguide string with a fractional (4-point Lagrange) delay, so pitch is exact and can bend while the string rings. Its parts:
- **Tuning:** each pluck starts about +6 cents sharp and settles within 0.1 s. After that, all 12 open-string pitches measured between −0.04 and +2.3 cents of A = 440 (mostly +0.4 to +0.9) as the two polarizations beat around the target.
- **Loss:** a one-pole loop filter that sets both the fundamental's decay and the 10th harmonic's.
- **Two polarizations:** one rings 1.6× longer and 0.9 cents sharper, giving the double decay and slow beat of a real string.
- **Plectrum:** a tsume attack (a sharp triangle near the end of the string, a little noise, and a brightness that follows velocity) plus a short plectrum click.
- **Resonance:** a faint sympathetic ring from the other open strings, and a paulownia body of 12 broad, low-Q resonances (112 Hz – 3.6 kHz).
- **Measured decay (T60 of the fundamental):** 3.7 s at D4, 2.3 s at A4, 1.9 s at D5.

### The boy's figure

2/4, quarter = 72, sixteenths (0.208 s = 5 frames). The rhythm is short-short-LONG, the rock's long-short-short turned around: youthful where Grokkert is settled. The boy's long notes land off the beat, between the stones' strikes.

| Step | Time (s) | Frame | Note(s) | Value | Velocity | Technique |
|---|---|---|---|---|---|---|
| 0 | 0.000 | 0 | G4 | 16th | 0.60 | |
| 1 | 0.208 | 5 | A4 | 16th | 0.56 | |
| 2 | 0.417 | 10 | B4 | 8th | 0.72 | |
| 4 | 0.833 | 20 | A4 | 16th | 0.58 | |
| 5 | 1.042 | 25 | B4 | 16th | 0.60 | |
| 6 | 1.250 | 30 | D5 | 8th | 0.78 | |
| 8 | 1.667 | 40 | E5 | 16th | 0.66 | |
| 9 | 1.875 | 45 | D5 | 16th | 0.58 | |
| 10 | 2.083 | 50 | B4 | 8th | 0.70 | |
| 12 | 2.500 | 60 | G4 → A4 | quarter | 0.72 | oshide: press at +0.12 s, reach A4 at +0.30 s |
| 15.3 | 3.193 | 77 | E4 G4 A4 B4 | sweep | 0.36–0.57 | sararin, 0.14 s |
| 16 | 3.333 | 80 | D5 + D4 | half, let ring | 0.80 | the sweep lands on D5; the thumb takes D4 (awasezume) |

In `koto_boy_figure.wav` the first pluck is at 0.05 s and the sound lasts about 6 s including the ring.

**How the two meet.** The figure has the same key and the same bar length as the theme, so the two can be layered bar for bar (`meeting_theme_and_boy.wav`, koto at −5 dB). They meet in unison on A4 (0.833 s) and G4 (2.5 s), where the koto then bends up away from the turquoise stone, and on the final D (3.333 s).

### The racing ostinato

- **Grid:** 90 BPM sixteenths (0.167 s = 4 frames), grouped 3+3+2 in every half bar for forward lean, accents on each group's first note (velocities 0.52 and 0.32).
- **Length:** three bars = 12 beats = exactly 8.000 s (192 frames).

```
bar 1 (D):   [A4 D5 E5][A4 D5 E5][A4 D5]  [A4 D5 E5][A4 D5 E5][B4 D5]    bass D4 on 1
bar 2 (G):   [G4 B4 D5][G4 B4 D5][G4 B4]  [G4 B4 D5][G4 B4 D5][A4 B4]    bass G3 on 1
bar 3 (E/A): [E4 A4 B4][E4 A4 B4][E4 A4]  [E4 A4 B4][G4 A4 B4][D5 E5]    bass A3 on 1
```

- **The file loops seamlessly.** It is the middle of three rendered cycles, so the tails of the previous cycle are already in its first bar. Beat 1 is at 0.020 s. The seam's sample step is 0.08× the file's 99.9th-percentile step, and nothing reaches above 19.5 kHz across the wrap (−100.3 dB).
- **It combines with the stones.** `render_theme(bpm=90)` sits on the same grid (`racing_ostinato_with_theme.wav`: two loops with the theme, gold softened, riding each).
- **For an accelerating montage,** render successive 12-beat loops at rising tempi with `render_koto(racing_events(), bpm=…, cycle_beats=12)`.

## 7. The rin, and the sho that was dropped

**Rin** (`rin_A5.wav`, 880 Hz, the key's fifth):
- **Modes:** 1 : 2.71 : 5.08 : 8.02 : 11.5 : 15.6, each a pair from the bowl's two orientations, so the fundamental beats about 1.3 times a second.
- **Decay:** measured T60 13.7 s.
- **Strike:** a leather-wrapped stick; the ring centroid is 1.2 kHz.

**Sho: not delivered.** The brief said to skip it if it measured as synthetic, and both attempts did:
1. **Additive** (24 harmonics per reed, a breath swell, detuned pipes, breath noise): the spectrogram was a static comb of parallel partials that start and stop together, over a separate hiss floor (harmonic-to-noise ratio 10.6 dB).
2. **A free-reed model** (the tongue opening a slot, turbulence riding the flow pulses, a quarter-wave pipe): still a static comb, noisier (HNR 7.1 dB), and its brightness fell as it got louder (correlation −0.36), the opposite of a real reed.

For the one wedding moment, use a recorded sho, a Lyria cue, or the rin alone.

## 8. Measured numbers

### Per stone

Velocity 0.8, seed 0, dry and mono. How to read the columns:
- **T60:** decay of the fundamental's third-octave band (Schroeder, −5 to −35 dB).
- **EDT:** broadband early decay (0 to −10 dB, ×6), hard mallet.
- **Centroid:** over the whole note.
- **Ring centroid:** 0.3–1.3 s after the strike, when the strike's noise has gone.
- **>2 kHz in attack:** the peak of the band above 2 kHz in the first 30 ms, relative to the file's peak.
- **Loudness:** of the peak-normalized demo file, which is why percussive hard strikes read low.

| Stone | f1 (Hz) | Main mode ratios | T60 of f1, designed / measured | EDT | Centroid soft / hard | Ring centroid soft / hard | >2 kHz in attack, soft / hard | Loudness soft / hard |
|---|---|---|---|---|---|---|---|---|
| granite_low | 293.2 | 1 : 2.70 : 5.23 : 8.73 | 1.55 / 1.44 s | 1.28 s | 318 / 401 Hz | 293 / 293 Hz | −20.0 / −6.3 dB | −19.8 / −27.6 LUFS |
| granite_high | 440.5 | 1 : 2.79 : 5.43 : 9.29 | 1.30 / 1.26 s | 1.18 s | 451 / 567 Hz | 440 / 441 Hz | −20.5 / −6.9 dB | −19.1 / −28.7 LUFS |
| iron | 328.7 | 1 : 2.72 : 5.34 : 8.73 | 2.30 / 2.47 s | 1.80 s | 342 / 505 Hz | 329 / 330 Hz | −20.7 / −6.3 dB | −20.0 / −26.9 LUFS |
| turquoise | 392.2 | 1 : 2.75 : 5.32 : 8.99 | 4.40 / 4.37 s | 4.26 s | 398 / 474 Hz | 394 / 414 Hz | −18.1 / −5.7 dB | −15.7 / −22.6 LUFS |
| gold | 493.9 | 1 : 2.67 : 5.34 : 8.94 | 4.80 / 4.85 s | 3.41 s | 532 / 1151 Hz | 527 / 1069 Hz | −17.0 / −2.5 dB | −18.0 / −23.8 LUFS |
| silver | 588.7 | 1 : 2.81 : 5.57 : 9.01 | 3.20 / 3.17 s | 2.74 s | 598 / 1322 Hz | 593 / 993 Hz | −17.9 / −1.9 dB | −18.1 / −26.1 LUFS |

| Stone | Strongest partials in the first 0.4 s, hard mallet: Hz (dB re strongest) |
|---|---|
| granite_low | 98 (−34, the support thump), 293 (0), 792 (−7), 1014 (−22), 1532 (−18), 2559 (−18), 2825 (−35), 4038 (−30) |
| granite_high | 440 (0), 646 (−15), 1228 (−9), 1666 (−23), 2138 (−22), 2392 (−21), 2935 (−29), 4093 (−19) |
| iron | 328 (0), 653 (−23), 686 (−22), 895 (−12), 1518 (−12), 1569 (−14), 1754 (−11), 2868 (−22) |
| turquoise | 392 (0), 962 (−35), 1080 (−11), 2088 (−13), 3527 (−23), 4296 (−38), 5229 (−28), 6265 (−46) |
| gold | 494 (0), 1318 (−1), 2636 (−4), 4072 (−31), 4416 (−12), 4555 (−31), 5588 (−30), 6591 (−20) |
| silver | 585 (0), 1533 (−18), 1650 (−1), 3271 (−6), 3948 (−16), 4848 (−22), 5292 (−10), 7950 (−22) |

- **Distinct decays and brightness.**
  - Ringing times split into three groups: granite 1.26–1.44 s, iron 2.5 s, and turquoise, silver and gold 3.2–4.9 s.
  - Ring brightness separates dull from bright. Granite's and iron's rings are just their fundamentals. Turquoise's is 1.06× its fundamental (pure), silver's 1.69×, and gold's 2.16× (bell-like).
- **Distinct timbres.** The closest pair is granite_low and iron. Their MFCC distance is 36.4 (soft) and 44.9 (hard); two strikes of the same stone are at most 6.8 and 8.2 apart. They also differ by a whole tone and by 1.7× in decay.
- **Not sine tones.** The main modes are inharmonic: they fall between the harmonics of f1 (only iron has a weak extra mode near the octave, at 1.99×), and gold's land on scale notes. With a hard mallet, the band above 2 kHz in the attack comes within 2–7 dB of the peak, and there is a dense noise-and-mode continuum from 1 to 18 kHz (see `spectrograms/stones_overview_hard.png`). Soft strikes are mellow: the first overtone is 12–20 dB down, over a felt thud.

### Per demo file

| File | Length | Loudness | LRA | True peak | Sample peak | Centroid | Onset error (max) |
|---|---|---|---|---|---|---|---|
| stones_in_pitch_order.wav | 9.94 s | −20.9 LUFS | 11.6 LU | −1.0 dBTP | −1.06 dBFS | 577 Hz | 4 ms |
| theme_full.wav | 8.47 s | −17.9 LUFS | 15.6 LU | −1.0 dBTP | −1.10 dBFS | 573 Hz | 4 ms |
| theme_minus_iron.wav | 8.47 s | −18.5 LUFS | 15.4 LU | −1.0 dBTP | −1.10 dBFS | 597 Hz | 4 ms |
| theme_minus_iron_turquoise.wav | 7.12 s | −18.7 LUFS | 8.1 LU | −1.0 dBTP | −1.10 dBFS | 636 Hz | 3 ms |
| theme_granite_only.wav | 5.42 s | −20.3 LUFS | 3.9 LU | −1.0 dBTP | −1.10 dBFS | 471 Hz | 3 ms |
| theme_gold_softened.wav | 8.40 s | −18.5 LUFS | 14.9 LU | −1.0 dBTP | −1.10 dBFS | 557 Hz | 8 ms |
| koto_boy_figure.wav | 8.35 s | −14.3 LUFS | 16.3 LU | −1.0 dBTP | −1.04 dBFS | 683 Hz | 12 ms |
| koto_racing_ostinato_loop.wav | 8.00 s | −15.5 LUFS | 1.5 LU | −1.0 dBTP | −1.01 dBFS | 657 Hz | |
| koto_techniques.wav | 13.71 s | −18.4 LUFS | 5.0 LU | −1.0 dBTP | −1.01 dBFS | 785 Hz | 4 ms |
| koto_note_D4.wav | 5.44 s | −22.9 LUFS | 24.4 LU | −1.0 dBTP | −1.04 dBFS | 406 Hz | |
| koto_note_A4.wav | 4.36 s | −22.8 LUFS | 23.7 LU | −1.0 dBTP | −1.14 dBFS | 768 Hz | |
| koto_note_D5.wav | 3.72 s | −19.7 LUFS | 21.5 LU | −1.0 dBTP | −1.01 dBFS | 785 Hz | |
| meeting_theme_and_boy.wav | 8.31 s | −16.3 LUFS | 15.3 LU | −1.0 dBTP | −1.10 dBFS | 625 Hz | |
| racing_ostinato_with_theme.wav | 16.00 s | −17.4 LUFS | 2.0 LU | −1.0 dBTP | −1.02 dBFS | 636 Hz | |
| rin_A5.wav | 16.00 s | −18.5 LUFS | 26.6 LU | −1.0 dBTP | −1.03 dBFS | 1218 Hz | |

`koto_techniques.wav` plays a plain A4 at 0.1 s, G4 oshide to A4 at 2.1 s, A4 oshide up a semitone at 4.1 s, D5 yuri at 6.1 s, and a sararin landing on D5 at 9.1 s. Loudness is from ffmpeg's `ebur128`; the demos are peak-normalized, not loudness-matched. In the film mix (−14 LUFS integrated, narration ≥ 10 dB above the score) the score will sit far below these levels.

### Checks (all pass on the final run; `measure.py` fails the command if one doesn't)

- **Clipping:** every file is at −1.0 dBTP true peak, with sample peaks from −1.01 to −1.20 dBFS.
- **Clicks, aliasing, and modes near 20 kHz:** the highest energy above 19.5 kHz in any file is −99.7 dB relative to that file's peak. For the loop this is measured across the wrap point. No synthesized partial is placed above 18.5 kHz, and every instrument ends with an elliptic guard low-pass (flat to 18 kHz, −100 dB from 19.5 kHz).
- **Edges and cut-offs:** every one-shot file starts and ends on an exact zero, and its last 10 ms are at least 85.7 dB below its peak. No tail is cut off.
- **DC offset:** at most 6 × 10⁻⁸ (24-bit rounding).
- **Timing:** detected onsets are within 4 ms of the plan in the theme files, and within 12 ms in the koto figure (a sararin is scored by its first pluck).
- **Rests:** removals are exact to −315 dB. **Determinism:** two runs produced bit-identical files.
- **Spectrograms:** I looked at the stones, all theme versions, the koto figure, the techniques, the ostinato, the meeting, the racing mix, and the rin.
  - Two problems they revealed were fixed: the first stones' overtones were far too weak (granite's first overtone was 38 dB down: a "sine toy"), and a gold overtone rang off the scale.
  - A suspected pluck thump turned out to be a measurement artifact. A properly windowed spectrum puts the koto attack's content below 150 Hz at −54 to −67 dB.

## 9. What I could not verify

- **Anything by ear.** I can't say whether the stones sound like stone rather than metal or glass, whether gold really is the most beautiful, whether the koto passes as a koto (let alone a good one), whether the oshide and yuri curves are idiomatic, or whether the rin sounds like a rin rather than a synth bell. I measured the physics I designed, not the quality of the result.
- **Whether the theme is gentle and memorable,** and whether its rhythm stays recognizable with notes missing. The design argument is that the head (D4–A4) and the landing are granite and survive, the rests keep the grid, and the audience hears the full theme several times first. A listener has to confirm it.
- **Loudness balance between stones** is matched by K-weighted level over each strike's first 0.5 s, not by ear. The long ringers (turquoise, gold) will feel bigger over time.
- **Koto idiom.** The yo tuning derived from hira-joshi, the oshide timing and depth, the yuri rate, and the sararin's direction and speed are my reading of koto practice; a koto player should review them. The figures were not written with a player.
- **Space and playback.** The room is a generic small wooden room, not a considered space for the film. On phone speakers, granite_low's 293 Hz fundamental is near the roll-off; its knock and 792 Hz overtone should carry it, but I have not checked on a device.
- **The mix.** I have not mixed the kit against the narration takes in `gen/voices/lines/`, so masking against the voice (and a Whisper check of the voice over the score) is untested.

## 10. If a listener says it sounds synthetic

- **Stones:** record a few real strikes on any stone slab (slate, granite, a river rock) with a phone, and use the recorded first 50 ms as the attack in place of the noise burst and mode cloud, keeping the modal ring. The attack is where synthetic percussion gives itself away.
- **Koto:** replace the 12-resonance body with a measured body impulse response (tap and record a wooden box or any string instrument's body). A real body response does more for a plucked string than any other single change.
- **Rin:** tune the partial ratios, beat rates, and decays to one recording of a real rin. Bowls differ a lot, and a bell's identity is its exact partials.
- **The theme's space:** convolve with a recorded room impulse response instead of the synthetic room.

## 11. Deliberate choices (a reviewer should not "fix" these)

- Silver sits on the octave, and the stones carry ±5-cent offsets (§4).
- The theme versions share one gain, so `theme_granite_only` is 2.4 LU quieter than `theme_full`: the survivors must not get louder.
- The stone demos are dry and mono, for measurement and so the mixer can place them. The theme, koto, and mix demos have the small room.
- A granite ring is almost a pure fundamental after 0.3 s. That is what "dull" means for a struck bar; granite's character lives in its gritty knock.
- Gold is the only stone with tuned overtones.
- The koto is tuned exactly to A = 440; the stones are not.

## 12. Weaknesses I suspect

- **The soft mallet is quite pure.** If soft strikes sound like sine tones to a listener, use the medium mallet at a low velocity.
- **The koto is a clean model:** one waveguide per note with a synthetic body, and no string noise, nail variety, or left-hand noise. Next to a recording it will probably sound too clean.
- **The theme's rhythm (`TA ti-ti | TA ti-ti | TA`) is common.** Its identity rests on the mirrored contour and on the stones themselves.
- **The rin's beating is very regular:** exactly two modes per pair, at fixed rates.
- **The racing ostinato is dense** (six notes a second). It is "lighter" only in texture and velocity. For more air, thin out the unaccented notes.
