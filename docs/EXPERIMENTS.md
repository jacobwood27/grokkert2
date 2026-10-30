# Five experiments (Sep 29)

Each is small and separate from the film; nothing in the delivered film changed. Clips are in `renders/exp/`.

## 1. Every frame repainted
`renders/exp/boil/boil_compare.mp4`: a 2×2 comparison on 6 s of scene 3.

- **How it works:** a pass in the final composite. Each new drawing:
  - shifts every paint edge by a pixel or two along a smooth noise field that moves with the painting
  - gives the pigment new grain and mottling
  - optionally puts a new sheet of paper under it

  Motion is untouched unless you also hold the drawings.
- **To use it:** URL flags on any scene, e.g. `?boil=2&boilTex=0.15`, plus `steps=12` to hold drawings and `boilPaper=40` for a new sheet each drawing.
- **The variants:**
  - A: the film now
  - B: repainted 12× a second, smooth motion
  - C: held drawings, 12 a second
  - D: C plus a new sheet each drawing
- **Measured:** B adds a repaint jump every 5th frame on top of the smooth motion (frame-to-frame change 1.6 against 0.7). C and D are nearly still between drawings, with jumps of about 3.
- **My take:** B keeps the fluidity and adds hand-made life. It would apply to the whole film for the cost of a re-render (about 3 h).

## 2. Felt pen, then drops of pigment
`renders/exp/pen_and_drops.mp4` (16 s), from `engine/films/x_pen.js`.

1. A felt pen draws the opening's picture line by line in 4.5 s: an even, dark, slightly trembling line.
2. Each area is wetted with clear water, and color is dropped in to bloom out to the edge of the wet. The sky gets bands of blue, rose and peach that merge wet-in-wet.
3. Everything dries with tide lines.

- **Masking:** clouds stay paper. Blossoms, rocks and flowers keep clean paper under masking fluid until their turn, so their colors stay pure.
- **My take:** it's a different film, lighter and more storybook. It could be the whole film's style, or the style of one part, such as the album page or the heaven memories.

## 3. The rain that washes the painting away
`renders/exp/rain_washout.mp4` (18 s), from `engine/films/x_rain.js`.

The simulation already had re-dissolving and gravity; the film's rain never used them. Now:
- **Each drop:** clear water that re-wets the dried paint and pushes it to its rim, leaving a pale bloom with a ring.
- **The storm:** drops multiply from under one a second to about forty.
- **The flood:** sheets of water flood the soaked page, the board "tilts", and the whole painting runs down and rinses to white.

**Engine finding:** the swirl that animates fresh washes quietly loses paint at the edges of anything that stays wet for a long time. Painting never showed it, but rain does. It's switched off while it rains.

**My take:** this should replace the film's rain (scene 12 is about a 20-minute re-render).

## 4. New humans: painted cut-out puppets
`renders/exp/boy_puppet.mp4` (13 s), from `engine/chars/puppet.js` and `engine/films/x_boy.js`.

- **Painting:** every body part is painted once as real watercolor in its own small layer, the way the rocks are. That's the head with hair and tuft, the indigo top with red sash, the ochre shorts, and skin limbs; the far limbs are a shade deeper.
- **The skeleton:**
  - The walk plants each foot on the ground and reaches it with two-bone IK, so feet never slide. The hips bob and the arms swing against the legs.
  - The gait follows distance, so it shrinks as he slows.
  - Actions (walk, look, crouch and reach, stand, wave, turn, run) blend over 0.3 s. The turn is a paper flip.
- **To bring it to the film:** a teen and a man in the same system, then the acting in scenes 7, 9, 10 and 11. That's a moderate project.

## 5. A watercolor game engine
`engine/films/x_game.js`. It's playable live in the Browser pane at `http://localhost:8766/engine/index.html?film=x_game&mode=custom&scale=0.5` while the preview server runs. (`node tools/server.mjs` with `PORT=8766` starts it again.)

- **Controls:** arrow keys (or A/D, W/Space) to hop and leap. Click to drop color onto the page.
- **The world:** a scroll of panels that paint themselves as you arrive, cycling spring, summer, autumn and winter. Each has something to find: a tree, a lantern, a torii or hydrangeas.
- **Life:** flowers bloom where Grokkert lands, each with a soft synthesized koto pluck.
- **Measured on this 8 GB M2, 960×540, GPU-synced:** about 32–35 ms a frame (about 30 fps) while three panels paint at once, and much less once they've dried. There's a one-time hitch of about 1 s when a new panel's textures are allocated.
- **Next steps if you like it:**
  - a continuous world (one scrolling simulation instead of panels)
  - panels created in the background to remove the hitch
  - Grokkert giving color to things he meets
  - publishing it as a shareable page

---

# Round two (Sep 29, after your notes)

## Every frame painted from scratch
`renders/exp/repaint_from_scratch.mp4`, from `engine/films/x_repaint.js`.

- **What happens:** 12 times a second, the whole of scene 3 is painted again from nothing on a fresh sheet of paper, from the first wet sky to the last flower. Each drawing is a new "hand": every stroke lands a few pixels elsewhere with new seeds, so edges, blooms and granulation all come out different. Grokkert and his neighbour are painted into the same sheet where they are at that moment.
- **What carries over:** nothing; even the camera holds for each drawing.
- **Cost:** each drawing is about 12–17 s of simulation. That's fine for a clip, but about 60× the cost of the film's normal rendering.

## The rain, rebuilt: only rain
`renders/exp/rain_washout3.mp4`.

- **No flood, no board tilt.** The drops go from under one a second to about 1,100 a second over 9 s, hold the full downpour for 3.4 s, then ease off.
- **The paper responds:**
  - The soaked sheet stops holding the drops' edges, so they spread and merge.
  - Standing water re-dissolves dried paint, then carries some of it away. That's a new, small "rinse" term in the simulation (`engine/sim.js`, the `rinse` parameter).
  - The paint drains as the rain wets it, and what's left dries into pale tide lines on white.

## People, after The Tale of the Princess Kaguya
`renders/exp/boy_kaguya.mp4`, from `engine/chars/drawn.js` and `engine/films/x_drawn.js`. There's also a lab view of the boy alone on paper in `engine/films/x_drawn_lab.js`.

### What the research found
The research compiled Japanese production interviews, Takahata's press interviews, and measurements taken from Studio Ghibli's free-use stills.

- **Two tracings per drawing.** Because a broken line can't be flood-filled, every character drawing had a separate paint line, and the colour was laid to that rather than to the visible line. That's why the paint misses the line here and overlaps it there.
- **Drawn small, projected large.**
  - Osamu Tanabe drew many cuts on sheets about half the usual size.
  - The pencil line, magnified hundreds of times, reads as charcoal or brush.
  - There was no clean-up: key drawings went to screen as drawn.
- **The line.**
  - Dark grey, not black. Contours are broken into separate strokes that never close.
  - The near cheek and temple are often left undrawn.
  - Strokes swell and taper, with the weight on undersides (jaw, sleeve bottoms, hem).
  - Takahata wanted breaks in the line, blank space and unsteady movement so the viewer completes the picture.
- **Colour.**
  - Character fills are pale, flat and nearly textureless, and skin is almost the paper's value.
  - The only darks are the hair.
  - Colour was chosen per shot against the real background. Real watercolour was mostly refused for the characters; the watercolour texture lives in Kazuo Oga's backgrounds.
- **Motion.**
  - 24 fps, mostly held drawings (twos), with ones for fast action.
  - Naturalism came from live reference and from retiming the drawings rather than adding more.
  - The line only "lives" when a new drawing replaces it, and its boil is used for emotion.

Sources are listed in the research notes. Most useful: the 2014 Web Anime Style interviews with producer Yoshiaki Nishimura and production desk Toshio Yoshikawa, and Takahata's Den of Geek and Wired interviews.

### What the new boy does with it
- **Two tracings:** the paint and the line are each displaced by their own smooth fields, so paper slivers and overlaps appear by themselves.
- **The line:** broken contours with lifts on the top side, a swell-and-taper pressure on every stroke, heavy undersides, some strokes given a lighter second pass, dark grey.
- **Drawn small, enlarged:** the line is drawn on a half-resolution sheet with its own paper tooth, then enlarged.
- **Opaque layers:** far, middle and near. Each covers what's behind it (the painting, and his own farther parts, both paint and line), so the figure is pale but opaque, the way the film's characters are.
- **Proportions and face:** a child of about 4.5 heads, with a big dark bowl of hair, dark oval eyes without whites, tiny brows, one mouth stroke and a soft blush.
- **Clothes:**
  - a pale blue kimono with a dot pattern that moves with the cloth, and a red obi
  - sleeves, hem and hair tuft follow the body on a damped spring (lag and a little overshoot)
- **Timing:** held drawings, 24 a second while he walks or runs and 12 while he stands, looks and crouches. Each drawing is a fresh line.
- **Boil follows his feeling:** stronger while he's lost, calm when he's helped.

## Round two: what was delivered
- **The rain:** `renders/exp/rain_washout3.mp4`, 16.6 s at full resolution; you liked it.
  - Per your note, the falling streaks are now removed from the code (`x_rain.js`); the drops on the page and the sound carry the rain.
  - Not re-rendered yet.
- **The Kaguya-style boy:** `renders/exp/boy_kaguya_half.mp4`, 13 s at half resolution; rendered in 3 min.
- **Every frame painted from scratch:** `renders/exp/repaint_from_scratch_half.mp4`, 8 s at half resolution.
  - Each drawing is about 2.5–7 s of simulation at half resolution, against 20–35 s at full.
  - A one-frame lag of the paper grain behind each new painting is fixed in the code (not re-rendered).
- **Half-resolution previews:** add `scale=0.5` to any render. Add `simdensity=0.5` too where the simulation dominates (the repaint, the rain); the paint then simulates at half resolution with its wet-in-wet spread kept the same.

---

# Character movement: the boy comes to Grokkert (Sep 29)
`renders/exp/approach_v5.mp4` (the smooth version) and `renders/exp/approach_compare.mp4` (smooth vs. held drawings), from `engine/films/x_approach.js`.

## What was wrong with the old walk
- **The bob was upside down:** the body dropped at mid-step, when a real walker is at the top of the step.
- **Stride never changed with speed:** only the cadence did, so slowing down looked like slow motion.
- **The legs couldn't quite reach the ground:** they stayed locked straight.
- **Starts and stops weren't planned:** feet could freeze mid-stride.

## The new walk (`engine/chars/motion.js`, the `Walker` class)
- **Footstep planning:** the body follows a smooth path that starts and ends at rest. Footsteps are planned along it: step length and cadence both grow with speed, the first step is short, and the last steps close the feet together.
- **A real foot roll:** heel strike, roll to flat, the heel lifting, push-off from the toe with the heel about 50° up. The swing foot moves fastest mid-swing and clears the ground by bending the knee. Feet never slide; a numerical check confirms it.
- **Hips follow the legs:** the pelvis is as high as the legs allow. It's lowest just after each contact and highest past mid-step, and it comes down to meet the reaching foot, so the weight passes from foot to foot with no bump. A frame-by-frame scan of every pose channel found no jumps.
- **Arms:** they swing against the legs, driven by where the feet actually are, through a loose spring. So they swing a beat late, the elbow bends on the forward swing, and when he stops they swing once more and settle.
- **Torso:** it leans into acceleration and with speed.

## The acting
- **A turning head:** it's a 3D ellipsoid that turns, nods and tilts. Eyes, brows, mouth, blush, ear and the hairline live on its surface, so a head turn shows the face coming around. The eyes jump to a new target first, and the head follows a beat behind.
- **Beats:**
  - he wipes his eyes with his sleeve while walking, and again standing
  - he looks toward us and back over his shoulder, and sniffles
  - when Grokkert's call rings out he's startled, rises onto his toes and his shoulders lift from the sad posture
  - a careful walk over, a settle, a squat (hips back and down, heels up, hands loose over his knees), then a reach
- **Idle:** when he stands still, his weight rocks and he breathes.

## Not yet done
- There are no footstep or cloth sounds in these clips.
- The walk is only side-on.
- Turning the whole body around (not just the head) would need 3/4-view drawings of the body.

# The whole-film pass: the people, the gifts, the rain, the sound (Sep 29)
Every human in the film is now the drawn character (`engine/chars/drawn.js`) walked by the footstep planner (`engine/chars/motion.js`),
acted against the recorded words. Check clips are half resolution: `renders/exp/pass/s07_v3.mp4` … `s11_v3.mp4`.

## New abilities
- **Walker:** running (a flight phase, a lower springier body that is lowest at mid-stance and highest in the air, a heel kick, pumping
  arms; each running step is timed by the speed it will have, so a run from standing doesn't take one enormous first stride), and walking
  backward (toe first, off the heel, shorter steps). The torso's lean now lags the hips' acceleration through a spring (no snap when a
  walk begins to slow).
- **Arms that reach:** `armIK` puts a hand where the acting needs it (cupped to receive, hugging to the chest, rubbing the back of the head,
  lifting a pendant by its cord), relative to the shoulder, so the hands bow and bounce with the body.
- **Turning round:** the body narrows to half width, the head leading through a front view, and opens facing the other way; the feet stay
  where they were and the arms settle to the sides (or the prop is drawn in to the chest) so the mirror doesn't jump.
- **Cloth that behaves:** the hem, sleeves and hair tuft follow the body relative to the hips, plus their inertia and a little air drag,
  so a steady walk or run leaves them hanging (before, a run dragged the hem out behind like a flag).
- **Faces:** an open mouth (lips and a dark inside) driven by each speaker's recorded voice (`gen/voices/mouth.json`: a fast-attack,
  slow-release follower on each line's loudness); tears as pale blue beads and wet tracks; blush that deepens; the face turned toward us
  for the lines that matter (still reads as looking at Grokkert).
- **Who's who:** the teen still wears the boy's colours, deeper (indigo kimono, the same red sash: "unmistakably his boy"); the man wears
  them faded (grey-blue, a brown sash) with his hair tied up. Before, the teen's peach kimono read as bare skin.
- **See-through:** the passers-by in scene 11 are the same drawing at half strength (washes, lines and the knockout all scaled).

## The scenes
- **7, the lost boy:** walks in crying (sleeve to his eyes), stops lost, looks round and over his shoulder, sniffles. Grokkert's call goes
  out as three ripples of wet colour; on the second he startles, finds the rock, rises on his toes, walks over. The red leaves Grokkert by
  his flank (clear of his face), becomes a compass on his crown, and floats down in a slow arc into the boy's cupped hands. He beams and
  hugs it through "Thank you, Grokkert!" (his mouth on his words), bows, looks down: the needle swings round and settles; he turns and runs
  off the way it points. The compass is now a painted object (iron-red case, pale face, a red and dark needle).
- **9, the teen:** walks in, waves at "unmistakably his boy", turns, steps back to Grokkert and sits on his crown, feet dangling (Grokkert
  squashes a little with the weight). He talks with his hands, legs swinging; at "there was a girl" he looks away, blushing, rubbing the back
  of his head, feet still. Turquoise rises into his open palm and sets into the pendant; he lifts it by its cord (it swings, a damped
  pendulum), hops down and runs off with it swinging.
- **10, the man:** walks in tired, head down, and goes down on one knee (the near knee on the ground, the far foot planted). "I work": a hand
  to his chest; "never enough": open hands, his head shaking; "anything you can do?": hands pressed together. The ingots set on Grokkert's
  crown and float into his cupped hands; he rises, lifts them high on "the most amazing", bows, and backs slowly away bowing on each
  "thank you".
- **11, the passers-by:** five people, faint like memories, each walking up out of nothing, holding out cupped hands for a thread of his
  colour, bowing or hopping, and going (backing away, or turning and skipping off) as they fade.
- **12, the rain:** the approved storm (drops only, no streaks), now painted snow before it.
- **Colour leaving him:** soft round lifts over the accents that give (a hard-edged rectangle used to show).
- **14, the memories:** the boy's memory is the drawn boy himself, small, beaming, holding his compass; the gifts are the real props.

## Other moving things
- **Rock hops** (every scene where the rocks hop): a thrown arc now, steady across and a parabola up and down (the old arc eased the
  horizontal travel, so the rocks slid into and out of each hop), stretched along the flight and round at the top, and the crouch springs
  open over a few frames instead of snapping from squashed to round in one.
- **Grokkert's call** (scene 7): the rings are wet brush strokes of iron red that thin and fade as they widen, instead of thin ink lines.
- **Dissolves:** scene 11's last framing now matches scene 12's first, as the other creek scenes already did.

## Sound that follows the picture
- **Footsteps:** every heel strike the walkers planned gets a single step sample (cut from the recorded footsteps), panned where the foot
  lands and pitched by who walks (the man lower and heavier); running steps use the running samples; a thump when the teen hops down, the
  knee going down for the man.
- **Rain:** each early drop that lands on the page is heard where and when it lands (bigger drops louder); the light and heavy rain beds
  follow the storm's own ramp, hold and taper, and a few drips as it stops.
- **Hits:** one-shots are placed by their measured peak, so the clink lands on the frame the compass or ingots land in the hands.

# Pass three: the notes of Sep 29 night (every frame repainted, the montage, the rain into heaven, new voices)

## Every drawing repainted (`engine/hands.js`)
What hand-repainted animation changes from frame to frame (Petrov's paint on glass, Loving Vincent's oils, watercolour animation
painted on a new sheet for every frame): the composition, the big shapes and the values hold; the sheet is new (so the paper's grain and
where the pigment settles into it are new), wet edges, blooms and granulation form in new places, strokes land a little elsewhere, and
no two mixes match, so hue and value drift. Your note on the first experiment was that the colours stayed too constant.
- **Hands:** every paint layer (the scene's and each rock's) is painted by four hands at once: the same strokes, each hand with its own
  small offsets, stroke widths, water and paper, and its own mixes (each pigment's share drifts about 11%, the whole mix's strength about
  6%; broad washes drift less, since a whole sky pulsing lighter and darker is tiring to watch). Each drawing, 12 a second, shows one
  hand, never the same hand twice running. `?hands=4`.
- **Held drawings:** everything painted is a drawing held for 1/12 s, while the camera glides on every frame. `?hold=12`.
- **Everything else follows:** the paper under the whole frame changes with each drawing; painted marks (eyes, petals, leaves, florets)
  take another of their paintings each drawing; the people are painted anew each drawing (their washes' own texture, and a drift in
  every mix and its strength).
- **Cost:** about 0.45 s a frame at half resolution with `simdensity=0.5` (the four hands' simulations at half resolution cost about what
  one did at full).

## The people, less of a puppet
- Standing legs are straight (the knees were bent about 20° when standing, as if about to sit); now just soft.
- The trunk stretches a little as the body rises and settles as it comes down onto a foot.
- A limb that moved fast since the last drawing drags a thin smear of its paint across the space it swept.
- Limb widths vary a little from drawing to drawing.

## Scene by scene
- **Opening:** baby Grokkert is a solid stone now (his layer covered nothing behind it, so his parents showed through him; and his paint
  stopped short of his crown). A thin white ring round every moving rock is gone (the cover now stops just inside the outline).
- **Scene 4:** flowers burst open all round each gray rock the moment he bounds past (three drifts, from the side he came from), where he
  lands too, and the rocks blush; many more flowers everywhere.
- **Scene 5, rebuilt:** spring: a pebble child's kite caught in a blossoming cherry; he bumps the trunk, blossom showers down, the kite
  comes down to the child. Summer: the stream runs toward us, he sits in the middle of it, and the old rock crosses from bank to bank by
  way of his crown and bows. Autumn: the cosmos (kept). Winter: he ploughs a path through deep snow and a line of tiny pebbles follows him
  home to a lit window.
- **The creek, as the boy grows up:** a sapling beside Grokkert grows into a tree; across the water a hut, then houses, then a little
  village with lit windows; a path worn to his spot; the far trees fill out; the bridge (which stood in the middle of the stream) is now
  over a brook coming down from the hills, side-on: planks at first, then a vermilion arch.
- **Grokkert's call:** no rings: a trail of watercolour blooms (rose, coral, warm gold) opens across the grass from his foot to the boy in
  three pulses, each a touch of clear water with colour dropped in. The grass under each bloom is blotted off first (painted onto the
  green, the first render's blooms went brown, like stains); sizes vary so they don't read as a row of stepping stones.
- **The compass:** the iron in him answers: specks of iron rise out of him in six streams, three round each side, nested like the lines a
  magnet draws in iron filings, arching over his crown; each filing is a short dark dash lying along its line (filings line up with the
  field) and they settle into a ring there, which becomes the compass, its needle spinning and slowing; the camera comes close for it.
  (The first try, a red swirl fed by a stream from his flank, read as a rope halo and a stick.)
- **The rain into heaven:** the camera comes close to Grokkert as he closes his eyes; the rain falls where we're looking and takes the
  world away round him, and leaves him; the page dries white; heaven begins on that same frame (a cut, no dissolve) and draws back.
- **Scene 4, timing:** the flowers were opening 0.6 to 1.9 s after he had bounded past (they were timed to a slower walk than his hops);
  now each gray rock's flowers open as he goes over it, and the camera keeps up so every burst is seen. The bursts are separate small
  flowers of clear colour, each on a spot blotted clean, with a darker eye (the first render's drops ran together while wet into a dark
  maroon pool for a moment, like a stain).
- **Scene 6:** the hydrangeas are painted as a painter does them: each head a pale wash of its colour with florets flooded into it wet, then
  crisper florets on the shaded side once it has dried a little, a light lifted on the upper left, and now and then a white head; the
  garden floor has drifts of clear-coloured wildflowers and white ones in every gap.
- **Flowers everywhere:** the creek's meadow flowers by season are painted in clear, strong colours (poppy red, cornflower, gold, violet,
  pink; camellias in the snow), and the blooms that keep arriving during scenes 7, 9 and 10 no longer lay green under themselves first
  (paint on dried green goes olive, and colour on that goes to mud).
- **The brook and its bridge:** the brook reads as water now: it comes out from under a bush on the far bank, runs pale and soft under the
  arch and down into the creek, on a bed blotted clean so it stays blue; a worn path comes up to the bridge from either side.
- **Grass:** tufts at uneven spacing, some tall stems with seed heads, bending in gusts that travel across the picture (it was a fence of
  evenly spaced blades all swaying in step).

## Voices (ElevenLabs eleven_v4; about 3,300 characters including auditions; logged in docs/SPEND.csv)
- **God:** Brian, deep and comforting (it was the narrator's voice).
- **Old Grokkert** (his last words before the rain, and all of heaven): Bill, wise and older.
- **Baby Grokkert:** A-Chan (a child voice; designing a new one was refused by the service's safety filter, so I chose among library
  voices by pitch and accent; the other auditions are in gen/voices/audition/).
- **"...I don't know"** directed as quiet and searching; of three takes, the one whose pitch falls least at the end.
- The heaven dialogue re-laid with its tuned pauses (it runs 3.8 s shorter); mouths follow the new voices.

## Sound
- The rain beds follow the number of drops actually landing each second (the rain seemed to come on before the drops did); every early
  drop is heard where it lands; they thin into a patter.
- New cues for the new montage (the bump, the blossom, the kite, the crossing, the snow).

## Found in the renders, and fixed
- **A pale box with white flecks in one hand's meadow** (scene 4 all the way through, and the rain scene): it looked like a tiny grey
  caption flickering on every fourth drawing. Traced by halving the paint events until one stroke made it: two meadow rows, both wet,
  touching along a hairline in that hand (that hand had painted both rows thinner), level their water into each other only where their
  ragged edges meet, and the wash between leaves a pale rectangle with specks of bare paper. The four hands now keep a broad wash's width
  (a hand's stroke-width drift is scaled down for wide strokes), and the meadow's rows overlap a little more, so rows either overlap
  well or leave a clean sliver of paper. Checked: all four hands of scene 4 and of the rain scene, no boxes.
- **Brush dabs clipped:** each dab was drawn in a box 1.25 times its radius, but its ragged edge reaches about 1.5 times (1.6 or more for
  rough drops), so edges were cut straight wherever they bulged. The box now reaches as far as the edge can.
- **The title and the credits:** each hand's jitter pooled the heavy ink differently: letters came out patchy and one hand had a black
  blot on the second p, so the title flickered. The title is now painted on a layer of its own, once, exactly as written: words must
  hold still to be read.
- **Scene 5:** the kite appeared a moment before the blossoming tree it's caught in; it now appears with the tree.
- **Sound:** scene 4's hops and flower chimes follow the new timing; the iron sound starts as the filings rise.

# Pass four: the notes after v4 (Sep 30)

- **No repainting:** the whole film is painted once again (`?hands` and `?hold` off): everything moves at 60 fps. The drawn people keep
  their 12-a-second line, and their colours no longer drift from drawing to drawing.
- **Why the boy needs the compass:** the story never says (the compass is our telling of how Grokkert helped). Shown now: he reads the
  needle, runs off the way it points, and there is his mother, out looking for him; she kneels, opens her arms, and he runs into them as
  the narrator says "Another soul helped." A narration line could say it too (a paid voice call, not made).
- **The kite:** Grokkert hops under it, crouches and jumps; his crown knocks it out of the blossom (which showers down), he lands with it
  on his head, hops over to the child and tips it into its arms.
- **The people, reworked** (`engine/chars/drawn.js`):
  - The neck lines started from points inside the face (chords of the jaw), so a head turned toward us had an X across its chin. They
    now start on the jaw's outline.
  - Hair is a wash that pools darker at its edges, with the light caught on the crown, and lighter, broken outlines. There is no longer
    a stiff tuft on the teen.
  - The sash is a band that curves round the waist, with a small soft knot at the back, in a softer red with thin broken edges.
  - The kimono's dots stay on the cloth.
  - There are fewer doubled lines.
- **The passers-by** are five different people:
  - an old woman bent over her cane;
  - a farmer in a wide straw hat;
  - a little girl with a flower in her hair, who skips away;
  - a monk with a shaven head and a tall staff;
  - a young woman with her long hair down her back.

  They are more solid than before. The drawn human gained `hairStyle: 'long' | 'bald'`, `hat: 'kasa'`, `flower` and
  `prop: 'cane' | 'staff'`.
- **The winter tree beside him:** bare, with fine twigs and a line of snow on its limbs (the white ovals are gone).
- **Heaven:** the thread of silver (a squiggle) is now the kite, for "glad I was able to help those around me".
- **Eyes and other painted marks:** the sheet they're painted on is kept at full density, so they're smooth in close-ups (at half
  density they were blocky when the camera came close).
