# Night notes: building the rest of The Happy Rock (v2)

A running log of what I did overnight, why, and what you might want to try differently. Newest items are at the bottom of each section.

## Your requests from the evening, and what I did

1. **Grokkert's eyes sat behind the coloring.** His gold and silver are metal paint, and the compositor lays metal over everything else, including the ink of his eyes. Now every character's eyes are drawn on clean paper: whatever paint or metal is under them is lifted first, then the ink goes on.
2. **More color and beauty; use the canvas.**
   - The opening sky is painted the way your Kiyomizu reference is: broad wet patches with some paper left dry (white cloud), cerulean dropped in high, rose clouds lower, and a peach glow.
   - The foreground corners are flower fields. White "buds" sit there from the start (paper kept clean under masking fluid), and on "loved each other very much" they bloom into magenta, rose, coral and violet masses with green between them.
3. **Title font.** It's now **Yuji Syuku** (OFL, a Japanese brush-calligraphy face with upright Roman letters). Its letters are thinned to center lines and painted stroke by stroke with the brush, following each letter's own thick and thin (`tools/title_font_strokes.py`). The seal is gone. An alternative worth a look is **Yuji Mai**: bolder and more playful, with a curly R. Both are in `assets/fonts/candidates/`.
4. **Real movement.**
   - Characters are now painted in their own small paint layers. They move as whole bodies through the world: hop, roll, tumble, travel, and enter and leave frame. They cover what's behind them the way opaque paint would (`RockActor` in `engine/films/lib3.js`), and faces are drawn through the same pose.
   - The humans (boy, teen, man) use the v1 rig with jitter off, so they walk, crouch, sit and run smoothly at 60 fps.

## Engine changes (all backward compatible)

- **Paint only where wet.** The simulation only computes the part of the paper that's wet or was touched in the last few seconds, and rests completely when nothing is wet. Renders of the opening got about 25% faster, and calm scenes are much faster. The picture is the same apart from the swirl pattern re-seeding after a rest.
- **Render cache.** A layer's paint is only re-rendered when its paint changed.
- **Opaque moving layers:** `blitOver` in `engine/composite.js`.
- **Lifting paint** (a damp brush and blotting paper) and a per-point brush radius, which is how the title letters get their thick and thin.

## Found in the project

Ten concept experiments, `engine/films/k1..k10` plus `lib2.js`, appeared yesterday evening. Their renders are in `renders/v2/concept_k*.mp4`. I didn't write them; it looks like a parallel session. I didn't modify them, and I reuse `lib2.js` helpers (camera paths, fills, faces) and its `layerInv`. My shared-engine changes keep them working.

## Constraints I hit

- **The machine has 8 GB of memory.** Two browser renders at once (or a render plus a test) risk a crash, so I test and render one at a time. Each render runs in segments of about 370 frames, saved lossless, and the film is encoded once at the end so no seams show.

## The film, scene by scene (v2)

Each scene is its own film module in `engine/films/` and its own render. The scenes are joined by 0.8 s dissolves, so the old painting fades off the paper as the next one begins to paint itself. Total is about 5 min 57 s.

| # | file | lines | what happens |
|---|---|---|---|
| 1 | `v2c.js` | N01–N04 | The opening you approved, plus the new sky, flower fields and brush title. |
| 2 | `s02_special.js` | N05–N07 | A spring hillside with a vermilion pagoda and a flowering tree. Grokkert hops in. "Five hundred pounds" is a thump that shakes the camera and throws up petals. A chestnut bonks him. A sunbeam and a butterfly pass. He tumbles end over end. The camera pushes in to his veins. His parents hop in from both sides. |
| 3 | `s03_gift.js` | N08, G01, N09 | A gray neighbor sits in a colorless patch. A ribbon of gold streams from his vein into her, her own veins paint themselves in, and her patch and little tree flower when she smiles. His mouth moves while he talks. |
| 4 | `s04_lucky.js` | N10, N11 | Gray, cracked rocks line a lakeside path. He glints, then sinks with guilt. He decides and bounds off out of frame, and each rock he passes gets a flower and a smile. |
| 5 | `s05_racing.js` | N12 | An album page of four seasons. The camera flies between them. Spring: he rolls a raked spiral. Summer: he's a stepping stone for an old mossy rock. Autumn: he rights a fallen cosmos. Winter: he shelters a bird. He grows each time. It ends on the whole page. |
| 6 | `s06_belike.js` | P01, N13 | Summer hydrangeas. Pebble children hop in and gather. Their mother says her line and they bounce; one side-eyes. |
| 7 | `s07_spring.js` | N14–N16 | The creek in spring. The lost boy walks in crying. Rings of color call to him. He comes, crouches and gets the compass made of Grokkert's iron red, then runs off. |
| 8 | `s09_summer.js` | N17–N19, B02 | The creek in summer. Grokkert waits. The teen comes back, sits on him and talks, gets the turquoise pendant and runs off. (N17, "waiting," is folded into this scene's opening.) |
| 9 | `s10_autumn.js` | N20, M01, M02, N21 | The creek in autumn. The man pleads; gold and silver set into ingots. He backs away bowing. "And Grokkert smiled" in close-up. |
| 10 | `s11_fading.js` | N22, N23 | Time-lapse seasons. Faint passers-by each leave with a thread of his color. He pales and cracks, smiling. |
| 11 | `s12_rain.js` | N24, G02, N25 | Winter dusk and snow. "I have been so blessed." His eyes close. Then the rain: every drop lifts the paint, his last gray drifts away, a wash runs down the page, and it dries white. |
| 12 | `s14_white.js` | N26, V01–V10, G03–G08 | The white. A faint breathing stain where he was. Memories bloom and melt with the Voice (cherry, gold, his parents, the boy's indigo, the four colors he gave). "…I don't know." A clear tear lands and spreads through the paper's fibers as the camera sinks in. Then the title, brushed again, and the credits. |

## Sound (`tools/sound_full.py`, one timeline for the whole film)

- **No ambience beds anywhere.** Between cues there is silence. Every cue has a one-line reason in `renders/v2/final/full_audio.json`.
- **Palette:**
  - the brush, for the big gestures only
  - struck stones: one per rock and one per rock paint (iron, turquoise, gold, silver). They sound when a color blooms into Grokkert and when it leaves him, and in the fading scene they get quieter each time.
  - koto, for feeling and time
  - the bowl bell, for the sun, the wedding, the calling rings and heaven's doorway
  - foley only where a body touches the world
- **The rain in scene 12 is the one deliberate water in the film.** It builds, then drains to true silence before the white.
- **Fixed on the way:** the sound-effect recordings differed by up to 28 dB (the brush was nearly inaudible before). Every effect is now levelled before its cue level applies.
- **Measured:** the program is −16 LUFS integrated. Every scene's narration peaks near −11 LUFS momentary, and the effects sit 8–16 dB under it. I can't listen, so the balance is measured, not heard.

## Paths worth trying next (my suggestions)

1. **The parents in the opening could move for real too.** Scene 2 already has them as moving layers. For "much nagging" she could physically nudge him, and he could scoot over to her for the proposal. It's a small change: swap the opening's baked rocks for the same `RockActor` layers.
2. **Richer composition in scenes 3, 4 and 6.** They're meadow and lake compositions with flowers. They could take a signature element each, the way scene 2 has the pagoda: a stone lantern and a maple for the gift, a torii by the lake for "lucky", a teahouse for "be like Grokkert".
3. **The humans are the v1 sumi rig with the jitter turned off.** They move well (walk, crouch, sit, run), but they're line figures with pale washes. They could be painted through the sim like the rocks, which would be more cohesive but slower. Worth a test on one shot.
4. **Title font:** Yuji Syuku now. Yuji Mai is the bolder, more playful alternative; it's one flag in `tools/title_font_strokes.py`.
5. **Heaven** is a white page with melting memories. An alternative is a single enormous slow bloom of clear water that we fall into.

---

# Refinement pass: every frame a painting, fluidity, timing (Sep 29)

Your brief for this pass was more beauty, more fluidity, and timing and transitions that feel produced. Here is what changed and why.

## Transitions: the film no longer resets to white paper between scenes

- **Scenes arrive already painted.** Each scene paints its world during a few seconds before its first frame, so a dissolve goes from one finished painting into another instead of into a blank page that then paints itself. Three places keep the painting-on-screen on purpose:
  - the opening (the world being painted is the film's first idea)
  - scene 2 (the world grows outward from Grokkert)
  - scene 5 (the album page paints each season as the camera reaches it)
- **Dissolves are 1.0 s** (were 0.8).
- **Match dissolves:**
  - The opening now ends by pushing in on the baby, and scene 2 begins on Grokkert alone on white paper at the same size and place. The world then grows out around him as the camera pulls back.
  - Scene 5 ends by drifting from the whole album page into its summer corner, which dissolves into scene 6's summer garden.
  - **The creek scenes are one place.** Grokkert sits at the same spot in all five, and the camera at the end of each scene matches the start of the next. So during each dissolve only the season changes around him: spring → summer → autumn → the close-up "And Grokkert smiled" → the fading years (starting on that same close-up) → the winter rain.
- **Camera drift carries across the cuts** where scenes are different places (scenes 2 → 3 → 4 drift the same way).

## Beauty: every frame a painting

- **The ground was the biggest problem.** Most scenes had a flat olive field edge to edge. The ground is now painted in long, loose, overlapping strokes of pale greens: bluer far away, warmer near, with sunlight dropped into the wet (`paintMeadow` in `lib3.js`). The color now lives in flowers and trees around a calm center where the characters stand, the way your Kiyomizu painting works.
- **Flowers stay pure.** In scene 3 the flowers had gone brown, because magenta painted over green turns brown. Flowers and blossom banks now keep their spot of paper clean under masking fluid until they're painted, as a watercolorist would.
- **New painted things, each with its own helper in `lib3.js`:**
  - Kiyomizu-style blossom banks
  - a weeping cherry whose strands sway (scene 3)
  - a stone lantern with azaleas and a garden pine (scene 3)
  - wisteria that sways (scene 4)
  - a vermilion torii standing in the lake, with its reflection broken by ripples (scene 4)
  - irises (scene 4 and the summer creek)
  - a thatched teahouse with stepping stones (scene 6)
  - hydrangea bushes in soft blue, lilac and pink (scene 6)
  - a vermilion arched bridge, with its reflection, far up the creek
  - reflections of the far trees in the stream, and glints of light on it
  - a seasonal tree framing the creek from the left: blossom, green, flame, and a snowy pine in winter
- **Scene 5's four seasons** were stacked stripes. Each is now painted the way a watercolor sketch is: clear water first, color dropped in so it feathers, a line of white paper left for the horizon, and ragged open edges.
- **Heaven's memories** were round color spots. Each is now a feathered bloom of color with a small thing painted into it:
  - the cherry and the sun
  - his father and mother on either side of him
  - the boy in his indigo
  - the iron compass, the turquoise pendant, the gold ingots, the thread of silver
- **Clothes:** the boy's indigo is stronger (it comes back in heaven) with pale ochre shorts, and the teen wears a warm peach shirt.

## Timing

- **Narration spacing, measured from the voice files:**
  - Scene 2: "Angular, but not too angular" ran into "He had veins…" with a 0.1 s gap. The last two lines moved 0.5 s and 0.8 s later, and the camera moves keyed to them moved with them.
  - Scene 3: Grokkert's line and "Bless his soul" got a breath more.
  - Scene 5: the montage line is now centered in the montage instead of at its very start.
- **All lines now have gaps of 0.4 s or more,** apart from the planned beats.

## Sound

- **Brush sounds only where paint appears on screen:**
  - the opening
  - scene 2's world growing
  - one brush per season in scene 5
- **Hops and flowers land on their frames:**
  - Scene 4's flower chimes had been on a fixed rhythm. They now sound when each flower actually blooms beside its gray rock.
  - Scene 6's pebble sounds fall on their landings, and the mother's arrival has its own two thumps.
- **The opening's knocks** land on the mother's bumps, and the father's hop back has a landing.
- **After the tear** there were 11 s of total digital silence. One very quiet low bowl bell now rings as the tear spreads, and its decay carries the stillness.
- **Loudness:** the program measures −16.0 LUFS integrated, with an 8.1 LU loudness range.

## What checking the renders changed

`tools/framecheck.py` flags single-frame pops, hard cuts and near-still stretches in every scene render. No scene had a pop or a hard cut. The still stretches were each looked at:
- **Scene 6:** the pebble children stood frozen while their mother spoke. They now fidget: each gives a small excited hop of its own and breathes, and the side-eyed one stays put. She sways as she talks. Each fidget has a very soft sound.
- **Scene 10:** the man froze through his plea and through his joy. Now:
  - He rises into receiving hands as the gift comes.
  - He bows on "Thank you, Grokkert", bounces on his heels through "the best, the most amazing…", and lifts the ingots high on "most amazing".
  - He bows exactly on each of the last three "thank you"s as he backs away. The bows are timed from the voice file's word times.
- **The creek never moved.** Slivers of light now drift down the stream and across it in all five creek scenes (`streamGlints`). They fade out as the rain begins.
- **Deliberate stillness, kept:**
  - Grokkert waiting at the start of the summer creek
  - the held beat after "Bless his soul"
  - the smiling rocks after he bounds away
  - the death scene: "closed his eyes", and the white after the wash
- **The opening's final push-in** sank below the painted part of the page, and a band of white paper showed at the bottom. It now stops inside the painting. Scene 2 starts at the matching framing: the baby and Grokkert are the same size and place on screen across the dissolve (215 px below center in both).
- **Scene 2's ground** was still the old heavy olive fill, with visible bands in the close-ups. It now spreads out from Grokkert in both directions as pale, varied strokes, like the other scenes, and its middle hills are lighter.
- **Heaven's memories:** strokes painted into heaven's slow-drying paper melted away before they could be seen. Each memory is now a soft bloom in the paper, with its small painted thing drawn over it, appearing as the bloom opens and melting away with it.

## Engine and tools

- `SimLayer` takes a `start` time, so a layer can paint before the scene begins.
- `tools/framecheck.py` checks each render, `renders/v2/render_queue*.sh` render the scenes in order, and `tools/scene_sheet.sh` makes test sheets.
