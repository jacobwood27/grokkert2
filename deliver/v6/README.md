# The Happy Rock (v6, full resolution)

v5's film rendered at full resolution and full simulation density, with the fixes made after v5. This is the cut for YouTube.

| file | what it is |
|---|---|
| `the_happy_rock.mp4` | The film: 1920×1080, 60 fps, H.264 (BT.709, TV range), AAC 256 kb/s, 5 min 56 s. |
| `the_happy_rock.srt` | English captions. |
| `poster.png`, `contact_sheet.png` | A still, and 30 frames across the film. |

There is no phone copy this time.

**What changed since v5:**
- **Full resolution:** 1920×1080 with the paper simulated at full density (v5 was 960×540 at half density).
- **Rain:** the white hook artefact is gone. The wash now breaks into crisper blooms where v5 was a soft blur.
- **Heaven:** the camera pushes slowly in, and faint warm blooms rise on the page as the Voice speaks.
- **The people:** the farmer in the time-lapse is solid, no longer see-through.
- **The dissolves:** the next painting soaks into the paper through soft, uneven blooms (`tools/dissolve_masks.py`).

**Known:**
- At 1080p, the autumn camera zoom (about 1.6×) shows blocky falling leaves and robe mottle. Fixing it means simulating that scene at a
  higher density, which roughly doubles its render time.
- A faint seam on the man's robe, already in v5.

**Checked:** 5:56.3 (21,378 frames), −16.0 LUFS integrated, true peak −1.4 dBFS, loudness range 7.5 LU (`loudness.txt`). No
single-frame pops or hard cuts (`tools/framecheck.py`, in `framecheck.txt`). It flags 17 near-still 3-second stretches: the calm
dialogue hold in scene 3, the quiet summer opening, two in the rain, and 13 in heaven, which is mostly white paper and a slow push.

**Rebuild:** on the Mac, `caffeinate -is renders/v6/render_mac.sh > renders/v6/render_mac.log 2>&1` renders every scene into
`renders/v6/final/` and assembles this folder (about 4 h, 10 GB free). On the render box: `renders/v6/render_all.sh`, then
`renders/v6/assemble.sh`. The soundtrack is `renders/v6/full_audio.wav`, made from `renders/v6/full_audio.json` as in
`deliver/v5/README.md`.
