# STYLE.md — "Iwa-e" (岩絵, rock painting)

The shared style bible for *The Happy Rock* (Direction A, "Rock Paint"). Every agent and every scene follows it. When something here conflicts with a craft default, this file wins; when it conflicts with the user, the user wins.

## 1. What the style is

Hand-painted watercolor and sumi ink on washi, animated. In nihonga the mineral paints are *iwa-enogu*, "rock paints"; this film is painted from its hero. Grokkert's veins are the only rich pigments in the world, and they leave him one gift at a time until the page is white.

- **Learn from:** sumi-e (economy of stroke, *ma* / empty space, splashed-ink *haboku* for mist), nihonga (mineral color, gold and silver paint, *tarashikomi* pooling), Sengai's playful figures (a person in six strokes), and *The Tale of the Princess Kaguya* (line and wash made by one hand; washes that miss their line; drawing that gets rougher with speed and feeling; lots of paper).
- **Never copy:** Kaguya's characters, frames, or scenes; Ghibli faces; any specific historical painting's composition.

## 2. Native powers (use all five; the strongest at the peak)

1. **Pigment is matter.** Color is a substance that flows like ink through water, pools, and can leave a body.
2. **Water is an agent.** Wet-in-wet blooms, backruns, lifting. Water can undo a watercolor: that is the death.
3. **Paper is light.** Unpainted washi is light, sky, water glare, and finally heaven.
4. **The line breathes.** Sumi line boils at 12 drawings/s; it roughens at speed and in emotion.
5. **Stillness.** A finished painting is allowed to be looked at.

## 3. Frame, paper, composition

- 1920×1080, 24 fps, 16:9. Characters and line on twos (12 drawings/s); camera, water, and paint dynamics on ones.
- **Paper:** warm washi, base `#F1EBDD` (never pure white), kozo fibers visible up close, uneven formation, a tooth that catches granulating pigment. **Paper texture lives in world space**: it moves and scales with the painting under the camera. Never a screen overlay.
- **Composition:** asymmetric, with large empty areas. At least ~40% of most frames is near-bare paper. Subjects sit low; horizons high or absent. Rocks are shot at rock eye level; humans are giants who enter as feet and knees and stoop into frame.
- Key moments: the subject fills ≥ 1/3 of frame height. Establishing paintings may keep figures small.

## 4. Palette (pigments)

Pigments are simulated (Kubelka–Munk), not hex fills. Hexes are approximate masstones on white.

| Pigment | Masstone | Behavior | Who owns it |
|---|---|---|---|
| Sumi (carbon ink) | `#1F1C1B` → dilute `#8C8782` | staining, strong fiber bleed | the world: line, tone, mist |
| Rock gray (sumi + ochre) | `#7D766E` | mild granulation | rocks |
| Ai (indigo) | `#2F4A6B` → pale `#C9D3DA` | staining, smooth | water, sky, humans' clothes |
| Kusa (grass green) | pale `#A7B28A` | soft | seasons: moss, reeds, leaves |
| Tōō (gamboge yellow) | pale `#E2C27A` | transparent | autumn light, sparingly, never beside gold |
| **Taisha (red iron oxide)** | `#9C4B2D` | heavy granulation | **Grokkert → the compass** |
| **Turquoise (mineral)** | `#3E9F9B` | granular, semi-opaque | **Grokkert → the pendant** |
| **Kindei (gold paint)** | `#C8A24A` + glint | metallic flakes | **Grokkert → the neighbor, the ingots** |
| **Gindei (silver paint)** | `#AEB0B2` + glint | metallic flakes | **Grokkert → the ingots** |
| Enji (carmine) | `#A1323F` | transparent | rare: the red flower-circle on his test; a child's flushed cheek, faintly |
| Shu (vermilion seal) | `#C23B22` | opaque | the title seal and credits only |

- **The rule:** Grokkert's four minerals are the most saturated marks on screen. Everything else stays muted (≈ ≤ 35% saturation), except his gifts after they leave him.
- **Arc:** a sumi world + his color (birth) → warmth where his gifts land → seasonal washes at the creek (spring pale green, summer deeper green-blue, autumn ochre) → drained to sumi as he fades → water → bare paper.

## 5. Line (sumi)

- Weights at 1080p: hero outlines 3–6 px, mid (props, near landscape) 2–3 px, far 1–1.5 px or lineless.
- Lines are broken, not closed. A wash misses its line by 2–8 px, always a little (misregistration).
- Strokes have a pressed start, a body with bristle texture, dry-brush breaks (*kasure*) as the ink runs out, and a feathered bleed into the fibers where the brush paused.
- **Boil:** line and moving washes are redrawn per drawing (12/s) with seeded jitter (≈1 px on heroes). Static backgrounds never boil.
- Speed and emotion roughen the line (the racing montage, the rain): more kasure, looser paths.

## 6. Wash

- Every wash has an irregular edge, a darker dried rim, pigment-specific granulation, and uneven pooling. **No flat fills anywhere.**
- Wet-in-wet (soft edges, nijimi feathering along fibers) for sky, water, mist, and emotional moments. Wet-on-dry (crisp rims) for rocks and objects.
- Bokashi gradations for sky, ground, and shading.

## 7. Characters

**Rocks.** Silhouette first: a rounded-angular polygon with a wash body, mineral veins, a broken sumi outline, and a pale contact shadow. Eyes are sumi dots with two paper-white catchlights, lids for blinks, and a tiny brow stroke when needed. There's no mouth, except a small curve when smiling. Expression comes from the eyes and lids, tilt, lean, and squash (±6%).

- **Grokkert:** warm gray body, a little taller than wide, with a flat facet on his left side.
  - Veins: taisha red runs diagonally across his lower left; a turquoise band crosses his right shoulder; a thin gold vein runs from the crown down center-right; silver flecks are scattered.
  - Eyes sit at ~60% of his height, spaced ~0.28 of his width.
  - Size relative to adult: baby 0.35, child 0.55, adult 1.0. As he gives, he pales and cracks, and ends as mostly line.
- **Mother:** rounder, smoother, lighter warm gray, with a little dimple dent. **Father:** bigger, blockier, darker, with a flat top. They're joined by a twisted straw *shimenawa* rope with white paper *shide* streamers, like the Wedded Rocks at Futami.
- **Neighbor** (the girl rock born with no metals): small, plain, cool gray.
- **Parent rock and pebble kids:** simple silhouettes with dot eyes.

**The boy (human).** Only sumi line and pale ai (indigo) clothes; the paper is his skin. Sengai-like economy: few strokes.

- Identity across ages: a tuft of hair sticking up at the crown, round eyes, and a round face that lengthens with age. Height relative to adult Grokkert's height (H): child ≈ 3H, teen ≈ 4.4H, man ≈ 5H.
- He carries each gift, and the gift is the only saturated thing on him.

## 8. Motion

- Snap, then hold for acting beats. Camera moves are slow and eased (sine in-out).
- Characters on twos; paint dynamics (blooms, flows, rain) always continuous on ones.
- Every scene has at least one hold of ≥ 2 s where only water and air move. The film has at least three painting holds of ≥ 5 s.

## 9. Camera

A 2D camera over painted worlds. Mostly locked off; slow pushes (≤ 8% per shot); a lateral travel for the racing montage; one very long push into the paper fibers in heaven. No shake, no roll, no lens effects.

## 10. Transitions (the medium's own)

| Transition | Meaning | Use |
|---|---|---|
| **Bloom** | Something begins | The next painting blooms out of a wet spot |
| **Lift** | Undoing | Water lifts paint away (the rain) |
| **Mist** | Time passes | Pale wash bands (*kasumi*) drift across |
| **Carry** | Continuity | A pigment rides the creek into the next shot |
| **Paper cut** | A shock, rarely | A hard cut to bare paper |

Never crossfades, wipes, zoom-blurs, or spins.

## 11. Type

- **Title:** "The Happy Rock", brushed in sumi, plus a small shu seal.
- **Credits:** quiet, in sumi on paper.
- No on-screen labels, signs, or captions burned into the picture. Captions ship as `.srt` and as a soft subtitle track.

## 12. Sound palette

- **Score:**
  - **Grokkert's theme:** a set of struck stone chimes (lithophone). Each mineral is a stone. Every gift removes its stone, so the theme loses notes; by the end only two granite stones remain.
  - **Humans:** koto.
  - **Heaven:** no music at all.
- **Foley by material:**
  - paper (brush strokes, the sheet)
  - water (creek, drips, rain on paper)
  - stone (knocks, grinding, settling)
  - straw rope
  - cloth
  - wind in reeds
  - footsteps on pebbles
  - metal (compass needle, ingots)
  - a glassy ring for turquoise
- **Voices:** the Narrator is warm, unhurried, and wry; in heaven the same voice speaks to Grokkert, dry and close, with no room around it. Grokkert's grown voice is heard only in heaven.
- **Silences:** before the compass, before "I have been so blessed", after the rain, and before "I don't know".
- **Mix:** −14 LUFS integrated, true peak ≤ −1 dBTP, narration ≥ 10 dB above the score.
- **Bans:** piano, strings, a generic "zen spa" flute-and-koto bed, risers, whooshes, trailer hits.

## 13. Bans (picture)

- flat fills
- screen-space paper or grain overlays
- pure `#000` or `#FFF`
- digital gradients, glows, bloom lighting, lens flares
- particles and sparkles (except restrained glints on gold and silver)
- camera shake
- crossfades
- text labels
- anime sparkle eyes
- copying Kaguya, Ghibli, or any real painting
