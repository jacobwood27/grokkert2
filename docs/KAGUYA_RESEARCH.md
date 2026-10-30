# How The Tale of the Princess Kaguya draws and moves people: research notes for our renderer

This research is a subagent's summary. It draws on the Japanese production interviews (Web Anime Style, 2014), Takahata's press interviews and the 2019 exhibition texts, analyses by others, and measurements of Studio Ghibli's free-use stills. Staff statements are paraphrased; see the links.

## The findings that matter most
- **The line**
  - It is Osamu Tanabe's pencil line, drawn small and projected large. Frame sizes of 40–80 were used against Ghibli's usual 150, so the grain reads as charcoal or brush.
  - Keys go to screen without clean-up. Line thickness and darkness were tuned per cut.
- **The look of the line**
  - Colour: dark grey, about RGB 77/76/78, not black. Only pupils and close-up hair are near-black.
  - Widths at 1080: interior 1–2 px, contours 2–5, accents up to about 8.
  - Contours are broken into separate strokes. The near cheek and temple are often undrawn; faces are bounded by the hair.
- **Two tracings per drawing.** A rough line can't be flood-filled, so a separate paint line was drawn. The colour misses the visible line here and overlaps it there.
- **Colour**
  - Fills are pale, flat and nearly textureless. Skin is almost paper, about (246,228,230) on paper of about (234,230,230).
  - The only darks are the hair. Garments are pastels.
  - There is no form shading: only blush, soft world-anchored cast shadows, and one grade per shot.
  - Colour was set per cut over the real background. Watercolour texture lives in Kazuo Oga's backgrounds; skies are mostly paper, and nature shots fade to paper at the edges.
- **Motion**
  - 24 fps, not all on ones: fast action on ones, most acting on twos.
  - Naturalism comes from reference footage and from retiming drawings rather than adding them.
  - The line lives only when a drawing changes, and boil is used for emotion. The escape run was frantic, dry-brushed and nearly monochrome.
- **Intent:** broken or vigorous lines, blank space and unsteady movement, so the viewer completes the picture (Takahata, Den of Geek 2015).

## Rules for a procedural renderer
Rules 1, 2, 5, 7 and 11 have the most impact.

1. **Two tracings.** Fill a paint contour with its own smooth noise (0.5–1.5 px amplitude, 40–150 px wavelength). Draw the visible strokes with an independent field (1–4 px, 30–120 px). Reseed per drawing. Expect paper gaps on 10–25% of the perimeter.
2. **Broken contours.**
   - Draw each form as 2–4 strokes covering 60–85% of it (faces 40–70%).
   - Put 3–12% gaps on the lit or top side and at the near cheek. Stop 1–3 widths short of T-junctions, and lift once in any run longer than 0.25H.
   - Never close a region with one stroke.
3. **Stroke width.** w(s) = w0 · min(1, s/a)^γ · min(1, (1−s)/b)^γ · (1 + k·noise), with a = 0.08–0.2, b = 0.15–0.35, γ = 0.6–0.8 and k = 0.15–0.25. Make 15–30% of strokes blunt at their heavy end.
4. **Weight hierarchy.** Interior 1–2 px, contours 2–3.5 px, accents 3.5–6 px (undersides, overlaps, sleeve bottoms, hems). Keep a face to 6–12 marks.
5. **Draw small and enlarge.** Render the line at output ÷ M, with M = 1.5–2 (up to 3.75 at emotional peaks), on a paper tooth of 1–2 texels, then upsample.
6. **Line tone.**
   - Grey core about #2E2D30–#4D4C4E; near-black for pupils only.
   - Per-shot density 0.55–1.0.
   - Dry edges. Give 20–30% of long strokes a second pass: offset 0.5–2 px, 60–80% opacity.
7. **Fills.**
   - Colours: skin about #F6E4E6 (tanned #EAD0B9); hair #303134–#4D4D54; garments pastel at L* 70–88.
   - Texture: ±3–6% density variation, no granulation, 0–0.1 edge darkening, 1–3 px feathered edges.
   - Patterns are outline-free paint shapes in cloth space.
8. **Shading.** No form shading. Blush is feathered with no outline. Cast shadows are soft and world-anchored.
9. **Faces.**
   - Toddler and child: dark ovals with no whites, one mouth stroke, blush.
   - Boys and men: whites with round pupils, thick tapered brows.
   - Small on screen: two dots and one tick.
10. **Proportions.** Child 4–4.5 heads, adult 6.5–7, elderly 5–5.5 and stout. The hair mass is 1.3–2× the skull.
11. **Timing.**
    - Twos by default; threes for slow acting; ones for fast action and cloth.
    - Hold at 60 fps: twos for 5 frames, ones alternating 2 and 3. The camera may move every frame.
    - Reseed the line per drawing only.
12. **Boil follows emotion.** Calm 0.3–0.8 px, stirred 0.8–1.5, turmoil 1.5–3, frantic 3–8. Fill boil is at most 40% of line boil.
13. **Follow-through.** Sleeves, hems and hair lag 1–3 drawings and overshoot 10–25% (damping ζ 0.5–0.7). Hair splits into strands at speed.
14. **Unity.**
    - One paper and one line renderer for everything.
    - Nature shots fade 2–3 edges to paper, and skies stay paper.
    - Shift fills 5–15% toward the local background colour.
15. **Frantic mode.** Bigger M, scribbled multi-pass contours, dry brush, and colour drained except one accent.

## Sources
- **Web Anime Style, 2014.** Interviews with producer Yoshiaki Nishimura and production desk Toshio Yoshikawa: https://animestyle.jp/2014/02/05/6834/ · …/06/6843/ · …/07/6850/ · …/12/6859/ · …/13/6866/ · …/14/6871/ · …/17/6876/
- **Takahata.**
  - Den of Geek (2015): https://www.denofgeek.com/movies/isao-takahata-interview-the-tale-of-the-princess-kaguya/
  - SciFiNow: https://www.scifinow.co.uk/interviews/isao-takahata-on-classic-nature-of-the-tale-of-princess-kaguya/
  - Asahi, Yomiuri, Wired and AP pieces, compiled on GhibliWiki: https://www.nausicaa.net/wiki/The_Tale_of_Princess_Kaguya_(impressions)
- **Production notes:**
  - https://web.archive.org/web/20150120112515/http://kaguyahime-monogatari.jp/prono.html
  - English: https://www.scifijapan.com/godzilla-toho/studio-ghiblis-the-tale-of-the-princess-kaguya-production-notes
- **Takahata exhibition:** https://www.ctv.co.jp/takahata-ten/highlight.html
- **Analysis:**
  - Kennell, MediaCommons: https://mediacommons.org/imr/content/line-outer-space-takahata-isao%E2%80%99s-films
  - Animation Studies blog: https://blog.animationstudies.org/?p=4488
  - BFI: https://bfidatadigipres.github.io/anime/2022/05/03/tale-of-the-princess-kaguya/
- **Studio Ghibli free-use stills:** https://www.ghibli.jp/works/kaguyahime/
- **Non-photorealistic rendering references:**
  - Bénard et al. 2012, Active Strokes
  - Noris et al. 2011, temporal noise control
  - Curtis et al. 1997, watercolour
  - Montesdeoca et al. 2017 / MNPR
