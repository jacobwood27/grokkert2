# The Happy Rock

A six-minute animated watercolour film of *The Happy Rock*, a short story by David Vasko (`the_happy_rock.md`). Every frame is painted
by a wet-paper simulation in the browser: pigment moves in water, edges dry into dark rims, and stone pigments settle into the grain.

## The film

- **Latest cut:** v6, at full resolution (1920×1080, 60 fps, 5:56, −16 LUFS), with captions, a poster and a contact sheet in
  `deliver/v6/`. It has the fixes after v5: the rain artefact, a reworked heaven, redrawn people and a painterly dissolve. The
  video is attached to the GitHub release rather than kept in git.
- **Rendering v6:** `renders/v6/render_mac.sh` renders and assembles it on a Mac, one scene at a time (about 4 h). On the render box,
  `renders/v6/render_all.sh` renders it, then `renders/v6/assemble.sh` writes `deliver/v6/`.
- **v5:** the half-resolution review cut, in `deliver/v5/`.

## Layout

| path | what it holds |
|---|---|
| `engine/` | The WebGL watercolour engine: `sim.js` (water, pigment and drying), `brush.js`, `composite.js`, `film.js`, `hands.js` |
| `engine/films/` | One file per scene (`v2d`, `s02`–`s14`), shared painting helpers (`lib2.js`, `lib3.js`), and experiments (`k*`, `x_*`) |
| `engine/chars/` | The drawn humans (`drawn.js`) and their gait (`motion.js`) |
| `tools/` | The headless renderer (`run.mjs`, `server.mjs`), scene rendering, the sound mix, assembly and checks |
| `audio/` | The synth instruments and score from v1 |
| `gen/` | Paid generations kept so they never need re-running: voice lines, sound effects, music, and the v1 background plates |
| `docs/` | Production notes: `PLAYBOOK.md` (what the production learned), `EXPERIMENTS.md`, `NIGHT_NOTES.md`, `SPEND.csv` |
| `ref/` | The reference watercolours |
| `renders/` | Render queue scripts and the sound-cue specs for each version |

## Running it

```bash
cd tools && npm install
```

```bash
node tools/server.mjs
```

Then open `http://localhost:8766/engine/index.html?film=s07_spring` to watch a scene paint live.

Render one scene to lossless segments, at half resolution:

```bash
SCALE=0.5 OUTDIR=renders/half tools/render_scene.sh s07_spring 23.8
```

The soundtrack is built by `tools/sound_full.py` (the cue list) and `tools/test_audio.py` (the mix), which needs numba and
`numpy<1.27`; `deliver/v5/README.md` has the exact commands. API keys for the generation scripts (`tts.py`, `sfx.py`, `fal.py`) come from
the environment, and every paid call is logged in `docs/SPEND.csv`.
