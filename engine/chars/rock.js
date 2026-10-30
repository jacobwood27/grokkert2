// Rock characters. Local coordinates: origin at the ground-contact center, +x right, -y up (world is y-down).
import { chaikin, ellipse, noise1, mulberry32, hashStr, catmull, arcLengths, lerp, clamp01 } from '../shapes.js';

export const GROKKERT = {
  name: 'grokkert',
  seed: 11,
  ctrl: [[-104, 0], [-116, -46], [-111, -128], [-88, -196], [-42, -244], [16, -257], [70, -237], [104, -188],
         [118, -118], [113, -52], [97, 0]],
  chaikin: 2,
  body: { mix: { stone: 1.0, sumi: 0.035 }, dens: 0.3 },
  shade: { mix: { stone: 0.55, sumi: 0.16, ai: 0.07 }, dens: 0.3 },
  veins: {
    iron: { mix: { taisha: 1 }, dens: 1.25, w: 8, path: [[-58, -4], [-80, -22], [-98, -52], [-106, -86], [-104, -118]] },
    turq: { mix: { turq: 1 }, dens: 1.45, w: 9.5, path: [[30, -252], [62, -232], [88, -204], [106, -166], [116, -130]] },
    gold: { metal: 'gold', w: 3.4, path: [[46, -250], [58, -214], [76, -180], [70, -134], [86, -92], [80, -44], [90, -8]] },
    silver: { metal: 'silver', flecks: [[-70, -104, 2.6], [-60, -186, 2.2], [-90, -152, 2], [-20, -214, 2.3], [-6, -58, 2.1],
      [40, -96, 1.9], [-42, -30, 2.5], [96, -118, 1.7], [-98, -86, 2.1], [8, -226, 1.6], [-30, -120, 1.5]] },
  },
  eyes: { l: [-36, -150], r: [28, -151], rx: 11.5, ry: 14.5 },
  mouth: [[-20, -121], [-2, -113], [16, -121]],
  outline: [[0.015, 0.35], [0.385, 0.70], [0.735, 0.975]],
  outlineW: [0.75, 0.55, 1.3],
  facet: [[-84, -206], [-72, -168], [-66, -128]],
  texture: [[[62, -96], [84, -56], [98, -18]], [[80, -190], [96, -150], [106, -112]]],
  shadowRx: 128,
};

function bodyPoly(def) {
  return chaikin(def.ctrl, def.chaikin ?? 2, true, 0.2);
}

// state: {x, y, scale, tilt, squash, look:[x,y], blink, happy, smile, drawing, boil, veins:{iron,turq,gold,silver}, pale, alpha, width}
export function drawRock(S, def, st) {
  if ((st.alpha ?? 1) <= 0.001) return;
  const sc = st.scale ?? 1;
  const sq = st.squash ?? 0;
  const sx = sc * (1 + sq), sy = sc * (1 - sq);
  const ct = Math.cos(st.tilt ?? 0), sn = Math.sin(st.tilt ?? 0);
  const X = (lx, ly) => [st.x + (lx * sx) * ct - (ly * sy) * sn, st.y + (lx * sx) * sn + (ly * sy) * ct];
  const drawing = st.drawing ?? 0;
  const boil = st.boil ?? 1;
  const seed = def.seed * 1000 + drawing * 7;
  const R = mulberry32(hashStr(def.name + ':' + drawing));
  const jit = (p, amp, k) => [p[0] + noise1(drawing * 1.7 + k * 3.1, def.seed + 1) * amp, p[1] + noise1(drawing * 1.3 + k * 2.3, def.seed + 2) * amp];
  const base = bodyPoly(def);
  const bj = base.map((p, k) => jit(p, 1.1 * boil / sc, k));
  const poly = bj.map(p => X(p[0], p[1]));
  const vein = st.veins || { iron: 1, turq: 1, gold: 1, silver: 1 };
  const pale = st.pale ?? 0;
  const alpha = st.alpha ?? 1;
  const local = [st.x, st.y];

  // 1. mostly reserve paper under the rock (exact silhouette, no halo) so he sits in the wash rather than on it
  const grow = st.grow ?? 1;
  const G = grow < 1 ? { at: X(0, -60), r: grow * 300 * sc, soft: 18 * sc, speed: 260 * sc, wet: 0.9 } : undefined;
  if (st.knock !== 0) S.knockout([poly], { soft: 1.2 * sc, thr: 0.5, amt: (st.knock ?? 0.8) * alpha * Math.min(1, grow * 1.5) });
  // 2. contact shadow
  S.wash({ polys: [ellipse(...X(4, 5), def.shadowRx * sc, 12 * sc, 40)] }, {
    mix: { sumi: 0.9, ai: 0.1 }, dens: 0.09 * alpha, soft: 6 * sc, edge: [6 * sc, 2 * sc, 0.8], edgeScale: [50 * sc, 12 * sc, 3.5],
    thrSoft: 0.2, rim: 0.3, rimW: 2, gran: 0.2, mottle: 0.4, seed: seed + 1, local, thr: 0.45, grow: G });
  // 3. body wash (saves the clip mask for the veins)
  const bodyDens = def.body.dens * (1 - 0.45 * pale) * alpha;
  const hl = def.highlight ? [def.highlight.map((p, k) => X(...jit(p, 1.0 * boil / sc, k + 500)))] : undefined;
  S.wash({ polys: [poly], subtract: hl }, {
    mix: def.body.mix, dens: bodyDens, soft: 1.1 * sc, edge: [3.2 * sc, 1.3 * sc, 0.6], edgeScale: [55 * sc, 13 * sc, 3.2],
    rim: 0.9, rimW: 1.3 * sc, mottle: 0.5, mottleScale: 60 * sc, pool: 0.35, tide: 0.3, gran: 0.2, flocc: 0.12,
    seed: seed + 2, local, saveClip: true, streak: 0.2, streakAng: -1.2, streakLen: 45 * sc, grow: G,
    bokashi: { from: X(-80, -240), angle: 1.05 + (st.tilt ?? 0), len: 300 * sc, a: 0.22, b: 1.25 } });
  // 4. shade glaze on the side away from the light (misregistered a little)
  const shadePoly = bj.map(p => X(p[0] + 3, p[1] + 2));
  S.wash({ polys: [shadePoly] }, {
    mix: def.shade.mix, dens: def.shade.dens * (1 - 0.35 * pale) * alpha, soft: 5 * sc, edge: [5 * sc, 2 * sc, 0.8],
    edgeScale: [50 * sc, 12 * sc, 3.2], thrSoft: 0.2, fiberBleed: 0.4, rim: 0.3, rimW: 2 * sc, mottle: 0.6, mottleScale: 40 * sc,
    pool: 0.5, gran: 0.25, seed: seed + 3, local, clip: true, grow: G,
    bokashi: { from: X(-20, -120), angle: 0.55 + (st.tilt ?? 0), len: 150 * sc, a: 0.0, b: 1.15 } });
  // pigment pooled where the wash dried last: a darker band along the base
  S.wash({ polys: [bj.map(p => X(p[0], Math.min(p[1] * 0.25 + 4, 2)))].map(pp => pp) }, {
    mix: def.shade.mix, dens: 0.16 * (1 - 0.4 * pale) * alpha, soft: 3 * sc, edge: [4 * sc, 1.6 * sc, 0.7], edgeScale: [40 * sc, 10 * sc, 3],
    thrSoft: 0.15, rim: 1.2, rimW: 1.2 * sc, mottle: 0.5, pool: 0.4, gran: 0.3, seed: seed + 4, local, clip: true, grow: G,
    bokashi: { from: X(0, -60), angle: Math.PI / 2 + (st.tilt ?? 0), len: 60 * sc, a: 0.0, b: 1.2 } });
  // texture strokes (axe-cut shunpo) on the shaded planes: dry brush, light ink, clipped to the body
  if (def.texture) S.ink(def.texture.map((pth, k) => ({ pts: pth.map((p, j) => X(...jit(p, 0.7 * boil / sc, k * 10 + j + 300))),
      w: 4.2 * sc, seed: seed + 310 + k, start: 'press', end: 'taper', load: 0.7, dry: 1.0, wobble: 0.35 })),
    { dens: 0.2 * (1 - 0.5 * pale) * alpha, bleed: 0.3, bleedW: 1.4 * sc, rough: 0.35, bristles: 12, kasure: 1, striate: 0.8, clip: true, seed: seed + 320 });
  // 5. mineral veins (clipped to the body)
  for (const [name, v] of Object.entries(def.veins)) {
    const amt = vein[name] ?? 1;
    if (v.path) {
      const pts = v.path.map((p, k) => X(...jit(p, 0.8 * boil / sc, k + 40)));
      if (amt > 0.01 && !v.metal) {
        S.wash({ strokes: [{ pts, w: v.w * sc * (0.55 + 0.45 * amt), seed: seed + 50 + name.length, start: 'taper', end: 'taper', wobble: 0.5 }],
          strokeOpts: { rough: 0.5 } }, { mix: v.mix, dens: v.dens * 0.55 * amt * alpha, soft: 1.6 * sc, edge: [2.5 * sc, 1.2 * sc, 0.6],
          edgeScale: [30 * sc, 8 * sc, 3], thrSoft: 0.12, fiberBleed: 0.5, rim: 0.9, rimW: 1.1 * sc, mottle: 0.5, mottleScale: 25 * sc,
          pool: 0.4, gran: 0.9, flocc: 0.45, seed: seed + 55, clip: true, local });
        S.ink([{ pts, w: v.w * sc * 0.28 * (0.5 + 0.5 * amt), seed: seed + 57, start: 'taper', end: 'taper', load: 0.9, dry: 0.5, wobble: 0.6 }],
          { mix: v.mix, dens: v.dens * 0.9 * amt * alpha, bleed: 0.8, bleedW: 1.5 * sc, rough: 0.4, bristles: 5, kasure: 0.6, clip: true, seed: seed + 60 });
      }
      if (amt > 0.01 && v.metal) {
        S.wash({ strokes: [{ pts, w: v.w * sc * 1.15, seed: seed + 68, start: 'taper', end: 'taper', wobble: 0.5 }] },
          { mix: { too: 0.4, taisha: 0.12, sumi: 0.05 }, dens: 0.14 * amt * alpha, soft: 1.5 * sc, edge: [2 * sc, 1 * sc, 0.5], edgeScale: [30 * sc, 8 * sc, 3],
            rim: 0.6, gran: 0.4, seed: seed + 69, clip: true, local });
        S.metal({ strokes: [{ pts, w: v.w * sc * (0.5 + 0.5 * amt), seed: seed + 70, start: 'taper', end: 'taper', wobble: 0.45 }],
          strokeOpts: { rough: 0.4, bristles: 6, kasure: 0.5 } }, { [v.metal]: Math.min(1, amt * 1.1) * alpha, clip: true, seed: seed + 71, local });
      }
      if (amt < 0.99) { // a pale scar where the vein was
        S.knockout([ribbonPoly(pts, v.w * sc * 0.7)], { soft: 2 * sc, thr: 0.45, amt: 0.55 * (1 - amt) * alpha, rough: 0.25 });
      }
    }
    if (v.flecks && amt > 0.01) {
      const polys = v.flecks.map(([fx, fy, r], k) => ellipse(...X(...jit([fx, fy], 0.6, k + 80)), r * sc * 1.1, r * sc * 0.9, 10, k));
      S.metal({ polys }, { [v.metal]: amt * alpha, soft: 0.6, clip: true, seed: seed + 90, local });
    }
  }
  // 6. broken sumi outline, slightly outside the wash
  const outlineSrc = catmull(bj.map(p => [p[0] * 1.012, p[1] * 1.008 - 0.5]), 1.5, true);
  const L = arcLengths(outlineSrc), tot = L[L.length - 1];
  const strokes = [];
  const ow = def.outlineW || [1, 1, 1];
  def.outline.forEach(([a, b], k) => {
    const pts = outlineSrc.filter((_, i) => L[i] >= a * tot && L[i] <= b * tot).map(p => X(p[0], p[1]));
    const rv = st.reveal === undefined ? 1 : Math.min(1, Math.max(0, st.reveal * 3 - k));
    if (pts.length > 2 && rv > 0) strokes.push({ pts, raw: false, w: 2.1 * ow[k] * sc, seed: seed + 100 + k,
      start: k === 2 ? 'press' : 'taper', end: 'taper', load: 0.75 + 0.25 * ow[k], dry: 0.75 - 0.2 * ow[k], wobble: 0.4, spacing: 2, reveal: rv });
  });
  if (def.facet && (st.reveal ?? 1) >= 1) strokes.push({ pts: def.facet.map((p, k) => X(...jit(p, 0.8, k + 120))), w: 1.4 * sc, seed: seed + 130,
    start: 'taper', end: 'taper', load: 0.8, dry: 0.6, wobble: 0.3 });
  S.ink(strokes, { dens: (1.15 - 0.4 * pale) * alpha, bleed: 0.55, bleedW: 1.8 * sc, rough: 0.28, bristles: 8, kasure: 1, pool: 0.3, seed: seed + 140 });
  // 6b. age marks: cracks, moss, lichen
  const bx = base.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
  const bw = bx[2] - bx[0], bh = bx[3] - bx[1];
  const cracks = [...(def.cracks || []), ...(st.cracks || [])];
  if (cracks.length) S.ink(cracks.map((c, k) => ({ pts: c.map(([u, v], j) => X(...jit([u * bw, v * bh], 0.6, k * 7 + j + 600))), w: 1.2 * sc,
    seed: seed + 610 + k, start: 'press', end: 'taper', load: 0.9, dry: 0.5, wobble: 0.5 })),
    { dens: 0.9 * alpha, bleed: 0.4, bleedW: 1.0 * sc, kasure: 1, clip: true, seed: seed + 620 });
  const moss = def.moss || st.moss;
  if (moss) {
    const amt = typeof moss === 'number' ? moss : 1;
    const top = base.filter(p => p[1] < bx[1] + bh * 0.3);
    const patches = [[-0.28, 0.1, 0.16, 0.05], [0.12, 0.05, 0.12, 0.04], [0.34, 0.2, 0.08, 0.035]].map(([u, v, rw, rh]) =>
      ellipse(...X(bx[0] + (u + 0.5) * bw, bx[1] + v * bh), rw * bw * sc * amt, rh * bh * sc * (0.6 + 0.4 * amt) + 2, 14));
    S.wash({ polys: patches },
      { mix: { kusa: 1, sumi: 0.1 }, dens: 0.14 * amt * alpha, soft: 3 * sc, edge: [3 * sc, 1.2 * sc, 0.6], edgeScale: [30 * sc, 8 * sc, 3], thrSoft: 0.2,
        fiberBleed: 0.5, rim: 0.6, mottle: 0.6, pool: 0.4, gran: 0.4, seed: seed + 630, clip: true, local });
    const dots = [];
    for (let k = 0; k < 7; k++) { const p = top[(k * 3) % top.length]; dots.push({ pts: [X(p[0] + (k % 3 - 1) * 6, p[1] + 5 + (k % 2) * 6), X(p[0] + (k % 3 - 1) * 6 + 3, p[1] + 8 + (k % 2) * 6)],
      w: 2.4 * sc, seed: seed + 640 + k, start: 'press', end: 'blunt', load: 1, dry: 0.2 }); }
    S.ink(dots, { mix: { sumi: 0.7, kusa: 0.5 }, dens: 1.0 * amt * alpha, bleed: 0.6, bleedW: 1.4 * sc, kasure: 0.5, seed: seed + 650 });
  }
  if (def.dimple) S.ink([{ pts: def.dimple.map((p, k) => X(...jit(p, 0.5, k + 660))), w: 1.1 * sc, seed: seed + 661, start: 'taper', end: 'taper', dry: 0.4 }],
    { dens: 0.7 * alpha, bleed: 0.4, kasure: 0.6, clip: true, seed: seed + 662 });
  if ((st.blush ?? 0) > 0.01 && def.eyes) {
    const E = def.eyes, b = st.blush;
    const cheeks = [ellipse(...X(E.l[0] - E.rx * 0.6, E.l[1] + E.ry * 2.0), E.rx * 1.7 * sc * (0.6 + 0.4 * b), E.ry * 0.9 * sc * (0.6 + 0.4 * b), 18),
                    ellipse(...X(E.r[0] + E.rx * 0.6, E.r[1] + E.ry * 2.0), E.rx * 1.7 * sc * (0.6 + 0.4 * b), E.ry * 0.9 * sc * (0.6 + 0.4 * b), 18)];
    S.wash({ polys: cheeks }, { mix: { enji: 1, too: 0.1 }, dens: 0.16 * b * alpha, soft: 4 * sc, edge: [3 * sc, 1.2 * sc, 0.6], edgeScale: [30 * sc, 8 * sc, 3],
      thrSoft: 0.25, fiberBleed: 0.6, rim: 0.4, mottle: 0.5, pool: 0.4, gran: 0.2, seed: seed + 700, clip: true, local });
  }
  // 7. face
  if (def.eyes && (st.face ?? 1) > 0) drawEyes(S, def, st, X, sc, seed, alpha * (st.face ?? 1));
}

function ribbonPoly(pts, w) {
  const l = [], r = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
    const t = Math.sin(Math.PI * (i / (pts.length - 1))) * 0.8 + 0.2;
    l.push([pts[i][0] - dy * w * t, pts[i][1] + dx * w * t]); r.push([pts[i][0] + dy * w * t, pts[i][1] - dx * w * t]);
  }
  return [...l, ...r.reverse()];
}

function drawEyes(S, def, st, X, sc, seed, alpha) {
  const E = def.eyes;
  const look = st.look || [0, 0];
  const blink = clamp01(st.blink ?? 0);
  const happy = st.happy ?? 0;
  const strokes = [], holes = [];
  for (const [k, c] of [['l', E.l], ['r', E.r]]) {
    const ex = c[0] + look[0] * 5, ey = c[1] + look[1] * 4;
    if (happy > 0.5) {         // closed happy arcs
      const w = E.rx * 1.25;
      strokes.push({ pts: [X(ex - w, ey + 3), X(ex, ey - E.ry * 0.55), X(ex + w, ey + 3)], w: 2.4 * sc, seed: seed + (k === 'l' ? 201 : 202),
        start: 'taper', end: 'taper', load: 1, dry: 0.2, wobble: 0.2 });
      continue;
    }
    if (blink > 0.82) {        // closed lid line
      const w = E.rx * 1.2;
      strokes.push({ pts: [X(ex - w, ey - 1), X(ex, ey + 3), X(ex + w, ey - 1)], w: 2.3 * sc, seed: seed + (k === 'l' ? 211 : 212),
        start: 'taper', end: 'taper', load: 1, dry: 0.2, wobble: 0.2 });
      continue;
    }
    const ry = E.ry * (1 - blink);
    // the pupil: a short fat vertical stroke makes an ink dot with a living edge
    strokes.push({ pts: [X(ex, ey - ry * 0.42), X(ex, ey + ry * 0.42)], w: E.rx * sc, seed: seed + (k === 'l' ? 221 : 222),
      start: 'blunt', end: 'blunt', load: 1, dry: 0, wobble: 0.05, spacing: 1 });
    // catchlights: two, so the eye isn't dead
    holes.push(ellipse(...X(ex - E.rx * 0.34 + look[0] * 1.5, ey - ry * 0.36), E.rx * 0.33 * sc, E.rx * 0.33 * sc * (1 - blink * 0.5), 14));
    holes.push(ellipse(...X(ex + E.rx * 0.3, ey + ry * 0.3), E.rx * 0.13 * sc, E.rx * 0.13 * sc, 10));
    if (blink > 0.15) strokes.push({ pts: [X(ex - E.rx * 1.2, ey - ry * 0.9), X(ex, ey - ry * 1.15), X(ex + E.rx * 1.2, ey - ry * 0.9)],
      w: 1.8 * sc, seed: seed + 230, start: 'taper', end: 'taper', load: 1, dry: 0.3 });
    if (def.lashes) {
      const side = k === 'l' ? -1 : 1;
      strokes.push({ pts: [X(ex + side * E.rx * 0.8, ey - ry * 0.75), X(ex + side * E.rx * 1.45, ey - ry * 1.2)], w: 1.3 * sc, seed: seed + 231 + (k === 'l' ? 0 : 1),
        start: 'press', end: 'taper', load: 1, dry: 0.3 });
    }
    if (st.brows) {  // worried (+) / angry (-) brow strokes, one per eye
      const side = k === 'l' ? -1 : 1, b = st.brows;
      strokes.push({ pts: [X(ex - side * E.rx * 0.9, ey - E.ry * 1.55 - b * E.ry * 0.5), X(ex + side * E.rx * 1.1, ey - E.ry * 1.6 + b * E.ry * 0.25)],
        w: 1.5 * sc, seed: seed + 233 + (k === 'l' ? 0 : 1), start: 'taper', end: 'taper', load: 1, dry: 0.3 });
    }
  }
  if ((st.smile ?? 0) > 0.05) {
    const m = def.mouth, s = st.smile;
    const pts = [X(m[0][0] * (0.7 + 0.3 * s), m[0][1]), X(m[1][0], m[1][1] + 4 * s), X(m[2][0] * (0.7 + 0.3 * s), m[2][1])];
    strokes.push({ pts, w: 1.9 * sc, seed: seed + 240, start: 'taper', end: 'taper', load: 1, dry: 0.25, wobble: 0.2 });
  }
  S.ink(strokes, { dens: 1.7 * alpha, bleed: 0.35, bleedW: 1.2 * sc, rough: 0.1, bristles: 4, kasure: 0.25, pool: 0.15, core: 0.1, seed: seed + 250 });
  if (holes.length) S.knockout(holes, { soft: 0.6, thr: 0.5, amt: 0.97, rough: 0.05 });
}
