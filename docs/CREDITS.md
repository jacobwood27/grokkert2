# Credits and licenses

## Film

**The Happy Rock.** Story by David Vasko. Adapted, directed, painted, and scored by Claude (Anthropic, Opus 5.5) for David Vasko.

## Generated assets

| Asset | Service / model | Notes |
|---|---|---|
| Background plates (riverbank at dusk/night/dawn, moss garden, village field, montage scroll, creek in four seasons) | Seedream 5 Pro (ByteDance) via fal.ai | Prompted with one fixed style paragraph and the creek painting as a style reference; recomposited as pigment density on the engine's procedural washi. Files in `gen/plates/`, prompts in `tools/plates.py`, receipts in `gen/receipts/` |
| Look-test plates (A/B) | Seedream 5 Pro; Nano Banana 2 (Google) via fal.ai | The Nano Banana 2 plate was not used in the film |
| Voices | ElevenLabs, model eleven_v4 | Narrator/Voice: "Grandfather Joe"; Grokkert: "Joshua"; Grokkert at 3: "VALF"; boy at 7: "Teddy Twinkle"; boy at 15: "Toru"; the man: "Liam"; parent rock: "Victoria". Script in `docs/script.json` |
| Sound effects and ambience (42) | ElevenLabs sound-generation API | Prompts in `tools/sfx.py`; files in `gen/sfx/` |

## Made in code (no third-party media)

- **Watercolor engine** (`engine/`): Kubelka–Munk pigment compositing, procedural washi, washes, sumi strokes, metal paint, and wet effects (bloom reveal, mist, rain lift, tear).
- **Characters, props, transitions, and effects:** all engine-painted.
- **Score** (`audio/`): struck-stone modal synthesis, a Karplus–Strong koto, and a rin bell, all synthesized from nothing. No samples.

## Fonts (bundled in `assets/fonts/`)

- **Nanum Brush Script:** title and credits. SIL Open Font License 1.1 (`OFL-NanumBrushScript.txt`).
- **Cormorant Garamond:** credits text. SIL Open Font License 1.1 (`OFL-CormorantGaramond.txt`).
- **Yuji Syuku** (`assets/fonts/brushtitle/YujiSyuku-Regular.ttf`): the letterforms the brush paints for the v2 title and credits. Copyright 2021 The Yuji Project Authors (Kinuta Font Factory). SIL Open Font License 1.1 (`assets/fonts/brushtitle/OFL-YujiSyuku.txt`).
- **Hershey Script (single stroke)** (`assets/fonts/stroke/HersheyScript1.svg`): the pen paths used for an earlier cursive version of the v2 title (no longer in the film).
  The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S. National Bureau of Standards.
  The format of the font data in this distribution was originally created by James Hurt, Cognition, Inc., 900 Technology Park Drive,
  Billerica, MA 01821. SVG conversion by Windell H. Oskay (Evil Mad Scientist), after Marty McGuire's "Hershey Fonts in SVG".

## Software

- Chromium (headless, via Playwright) and WebGL2 for rendering; FFmpeg for encoding.
- Python with NumPy, SciPy, librosa, soundfile, and numba for audio; openai-whisper for transcription checks.

## Spend

Every paid call is logged in `docs/SPEND.csv`.
