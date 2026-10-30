# The Happy Rock (v5, half-resolution review cut)

v4 with the notes of Sep 30, painted once (no per-drawing repaint): everything moves at 60 fps.

| file | what it is |
|---|---|
| `the_happy_rock.mp4` | The film: 960×540, 60 fps, H.264 (BT.709, TV range), AAC 256 kb/s, 5 min 56 s. |
| `the_happy_rock_phone.mp4` | The same film, smaller file. |
| `the_happy_rock.srt` | English captions. |
| `poster.png`, `contact_sheet.png` | A still, and 30 frames across the film. |

**What changed since v4** (details in `docs/EXPERIMENTS.md`, "Pass four"):
- **No repainting:** the film is painted once, and everything moves smoothly again.
- **The compass has a reason:** the boy reads the needle and runs the way it points, to his mother, who is out looking for him. She
  kneels and he runs into her arms.
- **The kite:** Grokkert jumps up and knocks the kite out of the cherry with his crown. He lands with it on his head and brings it to
  the child.
- **The people are redrawn:**
  - no stray lines across the faces;
  - softer, painted hair;
  - a sash that wraps round the body with a knot at the back.
- **Different people in the time-lapse:**
  - an old woman with a cane;
  - a farmer in a straw hat;
  - a little girl with a flower in her hair;
  - a monk with a staff;
  - a young woman with long hair.
- **The winter tree beside Grokkert** is bare, with a little snow on its limbs.
- **Heaven:** the squiggle is now the kite.
- **Close-ups:** eyes and painted marks are smooth, no longer blocky.

**Checked:** 5:56.3 (21,378 frames), −16.0 LUFS integrated, true peak −1.4 dBFS; no single-frame pops or hard cuts (tools/framecheck.py). It flags 11 near-still 3-second stretches: the quiet summer opening, "closed his eyes", the page drying, heaven (8 of them) and a calm dialogue hold in scene 3 whose motion (petals, swaying strands, mouths) measures the same as v3's. Checked by eye: the kite jump, the boy's reunion with his mother, the seated teen, the five passers-by, the winter tree, the kite in heaven.

**Rebuild:** `SPEC_OUT=renders/v5/full_audio.json python3 tools/sound_full.py`,
`python3 tools/test_audio.py renders/v5/full_audio.json renders/v5/full_audio.wav`, then `renders/v5/render_all.sh`.
