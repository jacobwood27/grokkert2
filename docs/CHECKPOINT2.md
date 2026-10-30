# Checkpoint 2: style frames and animatic

## What to look at

- `renders/styleframes/sf_sheet.png`: 16 full-resolution frames from the real engine, one or two per beat. The individual PNGs are next to it.
- `renders/animatic/animatic_v1.mp4`: the whole film at 960×540 (7:01), timed to the recorded voices, with a first-pass mix of score, ambience, and foley. The picture is the real renderer at half resolution, not boards. Motion is blocked and will be refined.
- `renders/look/test_v2.mp4`: the 5.5 s look test from earlier (full size), plus `test_v2_phone.mp4`.

## How it's made (final pipeline)

- **Backgrounds.** Painted plates from Seedream 5 Pro, all generated against one creek painting as a style reference. They're converted to pigment density and recomposited on the engine's own washi paper. The paper texture lives on the painting, and the engine can bloom, lift, or rain them away.
- **Everything that moves:**
  - characters, veins, and gifts
  - the ink flows
  - the bloom, mist, and wash transitions
  - the rain, the white room, and the tear

  All of it is painted every frame by a custom WebGL2 watercolor engine: Kubelka–Munk pigments, granulation on a procedural washi tooth, dried dark rims, blooms, tide lines, sumi strokes with dry-brush breaks and fiber bleed, gold and silver paint that catches light, and linework redrawn 12 times a second.
- **Sound:** ElevenLabs voices; a score synthesized in code (stone chimes for Grokkert that lose a stone with each gift, koto for the humans, a rin at the wedding); ElevenLabs foley and ambience; everything placed from one timeline and mixed by measurement to −14 LUFS.

## Casting

These were picked by measured pitch and each voice's description. I can't listen, so please do.

| Role | Voice |
|---|---|
| Narrator, and the Voice in heaven | Grandfather Joe |
| Grokkert | Joshua |
| Grokkert at 3 | VALF |
| Boy at 7 | Teddy Twinkle |
| Boy at 15 | Toru |
| Boy as a man | Liam |
| Parent rock | Victoria |

## Known issues I will fix without being asked

- Motion is blocked, not polished: walk cycles, the boy's hands, and contacts need a pass; the racing montage vignettes are small.
- The child's compass is hidden by Grokkert in a few frames of the beam (draw order, already fixed in source).
- The rain blooms should have darker, more crinkled rims. The rain should be the loudest sustained sound; right now the man's gushing thanks is.
- The ghost stain in the white room pops in at the cut instead of surfacing slowly out of the white.
- The boy's clothes are still boxy (a garment pass: curved contours, a few fold strokes, tapered trousers).
- The deep push into the paper at the end needs a macro paper layer (finer fibers) so 10–12x still looks like washi.
- The credits text is a placeholder.
- Final render at 1920×1080, then QC (frame checks, strips, crops, phone test, loudness, captions).

## Spend so far (cap $40)

| Item | Used |
|---|---|
| fal | 13 images, about $0.93 |
| ElevenLabs voices | 104 takes, 6,244 credits |
| ElevenLabs sound effects | 42 generations, 290 s |
| **ElevenLabs total** | **about 18k credits, roughly $4–6 depending on plan** |
| **Total** | **roughly $6** |
