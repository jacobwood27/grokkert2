# Playbook: what this production learned

## Look

- **Edges carry the medium.** Adding noise to a blurred mask only moves the edge inside the blur band, so edges stayed straight. Displacing the lookup of the coverage mask at three scales (≈7 px at 90 px, 2 px at 18 px, 0.8 px at 3.5 px) gave real watercolor edges.
- **Rims must be thin and strong.** A 1.3–1.6 px dried rim at +150–250% pigment reads as watercolor; wide, weak rims read as a drop shadow.
- **Granulation needs a paper structure, not noise.**
  - Value noise at 2–5 px looked like sensor noise.
  - Cellular bumps (Worley at 5 and 11 px) put pigment in a network of valleys, and that reads as real granulation.
  - Keep fibers out of the height map, or they print as white scratches.
- **Gold needs light, not color.** An ochre stripe never reads as metal. A darker base with sheen that follows a moving light and sparse flakes does.
- **Paper texture must live on the painting (world space).** When the camera pushes in, the fibers grow with the painting.
- **Generated plates beat procedural landscapes, if you recomposite them.**
  - Seedream 5 Pro produced genuinely sumi-e plates.
  - Converting them to optical density, D = −ln(C / white), and re-laying them on the engine's washi unifies the paper and lets the engine bloom, lift, and rain them away.
  - Nano Banana 2 gave a photographed Western watercolor with a deckle border: wrong for this style.
- **Keep one composition for recurring places.** Generate every season from one reference plate (the edit endpoint). A plate generated from the look-test composition drifted.
- **Characters must be painted the way the plate paints.**
  - A uniformly dense, granular rock looked like concrete stuck on top.
  - Lost edges on the lit side, a wet-in-wet shadow, pigment pooled at the base, and a heavier line only on the shadow side fixed it.
- **Veins can read as faces.** A red vein under the eyes read as a smirking mouth at thumbnail size. Keep saturated marks away from the mouth zone.
- **Code-drawn humans:**
  - Heads float if you place them a full diameter above the neck.
  - Bare limbs drawn as contour lines need a paper-colored fill (a knockout), or overlapping legs show all four lines.
  - Never `Array.reverse()` in place inside geometry code.

## Motion and structure

- **Cue math:** `smooth(a, b, t)` with a > b silently returns 0. The child never crouched because the beam cue came before his walk finished. Give actions their own hold time in the storyboard data.
- **Draw order is staging.** A prop in a character's hands disappears if a rock painted later reserves paper over it.
- **Transitions belong in pigment space.** Mixing two scenes' pigment through a wet front reads as paint; a pixel crossfade would read as video.
- **One timeline:** storyboard data plus voice takes produces `gen/timeline.json`, with cues anchored to spoken words (Whisper word times minus 40 ms). Picture, captions, score, and foley all read it.

## Sound

- ElevenLabs eleven_v4 honors bracketed direction tags without speaking them.
- Whisper flags British spellings, homophones ("ore"/"awe"), and digits as errors. Check the transcripts before regenerating.
- Set each bus by measured BS.1770 loudness relative to speech: score −11 dB, beds −17, foley −7, with ducking under the voice.

## Operations

- **Renders crash under memory pressure** (8 GB M2, two headless browsers at once). Render in resumable segments, one browser per segment, joined with a lossless concat. Don't run two renders at once.
- **Don't edit the engine while a segmented render runs.** Each new segment loads the current source.
- **Readback:** `toDataURL` JPEG at 1080p cost ~600 ms. Raw `readPixels` POSTed to a local server and piped into ffmpeg costs ~20 ms.
- **zsh doesn't word-split unquoted variables.** Use arrays for ffmpeg input lists.
