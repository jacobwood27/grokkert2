// Props and pigment effects, painted with the same washes and strokes as everything else.
import { ellipse, chaikin, catmull, arcLengths, lerp, clamp01, smooth, noise1, rng } from './shapes.js';

const J = (p, d, k, a = 1) => [p[0] + noise1(d * 1.7 + k * 2.9, 301) * a, p[1] + noise1(d * 1.3 + k * 3.3, 302) * a];

// partial polyline up to fraction t of its length
export function partial(pts, t) {
  const P = catmull(pts, 2), L = arcLengths(P), tot = L[L.length - 1];
  const out = [];
  for (let i = 0; i < P.length; i++) { if (L[i] <= t * tot) out.push(P[i]); else break; }
  return out.length >= 2 ? out : P.slice(0, 2);
}

// Shimenawa: a twisted straw rope slung between two points, drawn on progress p (0..1); shide hang from it.
export function shimenawa(S, a, b, sag, p, d, { shide = 1, scale = 1 } = {}) {
  if (p <= 0) return;
  const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) + Math.sin(t * Math.PI) * sag]); }
  const path = partial(pts, p);
  const w = 7 * scale;
  S.wash({ strokes: [{ pts: path.map((q, k) => J(q, d, k, 0.8)), w, seed: 900 + d, start: 'taper', end: p < 1 ? 'blunt' : 'taper', wobble: 0.2 }] },
    { mix: { too: 0.55, stone: 0.35, taisha: 0.05 }, dens: 0.3, soft: 1.2, edge: [1.5, 0.8, 0.5], edgeScale: [20, 6, 3], rim: 1.0, rimW: 1.1, gran: 0.4, seed: 910 });
  // the twist: short diagonal strokes along the rope
  const L = arcLengths(path), tot = L[L.length - 1], tw = [];
  for (let s = 6; s < tot - 4; s += 11 * scale) {
    const i = L.findIndex(v => v >= s); if (i < 1) continue;
    const q = path[i], q0 = path[i - 1];
    const dx = q[0] - q0[0], dy = q[1] - q0[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    tw.push({ pts: [J([q[0] - nx * w * 0.9 - dx / l * 4, q[1] - ny * w * 0.9 - dy / l * 4], d, i), J([q[0] + nx * w * 0.9 + dx / l * 4, q[1] + ny * w * 0.9 + dy / l * 4], d, i + 50)],
      w: 1.1 * scale, seed: 920 + i, start: 'taper', end: 'taper', load: 0.9, dry: 0.3 });
  }
  S.ink(tw, { mix: { sumi: 0.7, taisha: 0.3 }, dens: 0.8, bleed: 0.3, kasure: 0.6, seed: 930 });
  S.ink([{ pts: path.map((q, k) => J([q[0], q[1] + w * 0.95], d, k + 100, 0.8)), w: 1.2 * scale, seed: 940 + d, start: 'taper', end: 'taper', dry: 0.5 }],
    { dens: 0.85, bleed: 0.4, kasure: 1, seed: 941 });
  // shide: zigzag paper streamers (paper white, a thin ink edge)
  if (shide > 0) {
    for (const t of [0.3, 0.5, 0.7]) {
      const k = Math.floor(t * (path.length - 1));
      if (t > p) continue;
      const q = path[k];
      const sway = Math.sin(d * 0.9 + t * 7) * 3 * scale;
      const len = 58 * scale * clamp01((p - t) * 6) * shide;
      if (len < 3) continue;
      const z = [];
      const steps = 4;
      for (let i = 0; i <= steps; i++) { const y = q[1] + w + (len * i) / steps; z.push([q[0] + (i % 2 ? 9 : -3) * scale + sway * (i / steps), y]); }
      const poly = [];
      z.forEach(pt => poly.push([pt[0] - 5 * scale, pt[1]]));
      z.slice().reverse().forEach(pt => poly.push([pt[0] + 5 * scale, pt[1] + 3 * scale]));
      S.knockout([poly], { soft: 0.6, thr: 0.45, amt: 1 });
      S.ink([{ pts: z.map((pt, i) => J([pt[0] - 5 * scale, pt[1]], d, i + 200)), w: 0.8 * scale, seed: 950 + k, start: 'taper', end: 'taper', dry: 0.3 },
             { pts: z.map((pt, i) => J([pt[0] + 5 * scale, pt[1] + 3 * scale], d, i + 220)), w: 0.8 * scale, seed: 960 + k, start: 'taper', end: 'taper', dry: 0.3 }],
        { dens: 0.75, bleed: 0.4, kasure: 0.5, seed: 970 });
    }
  }
}

// Daiza: a carved wooden stand that cradles a prized stone
export function daiza(S, x, y, w, d) {
  const h = w * 0.13;
  const top = chaikin([[x - w / 2, y - h * 0.2], [x - w * 0.42, y - h * 0.5], [x + w * 0.42, y - h * 0.5], [x + w / 2, y - h * 0.2],
    [x + w * 0.46, y + h * 0.55], [x + w * 0.3, y + h * 0.7], [x - w * 0.3, y + h * 0.7], [x - w * 0.46, y + h * 0.55]], 2, true);
  S.wash({ polys: [top] }, { mix: { taisha: 0.45, sumi: 0.55 }, dens: 0.42, soft: 1, edge: [2, 1, 0.5], edgeScale: [40, 10, 3], rim: 1.0, rimW: 1.2,
    mottle: 0.4, pool: 0.4, gran: 0.4, streak: 0.6, streakAng: 0, streakLen: 60, seed: 1001 });
  const legs = [[x - w * 0.36, y + h * 0.6], [x - w * 0.12, y + h * 0.7], [x + w * 0.12, y + h * 0.7], [x + w * 0.36, y + h * 0.6]];
  S.ink(legs.map((p, k) => ({ pts: [J(p, d, k), J([p[0] + (k < 2 ? -3 : 3), p[1] + h * 0.55], d, k + 9)], w: 3.4, seed: 1010 + k, start: 'press', end: 'blunt', dry: 0.3 })),
    { mix: { sumi: 0.8, taisha: 0.2 }, dens: 1.0, bleed: 0.4, kasure: 0.6, seed: 1020 });
  S.ink([{ pts: top.slice(Math.floor(top.length * 0.5)).map((p, k) => J(p, d, k + 30)), w: 1.6, seed: 1030, start: 'taper', end: 'taper', dry: 0.5 },
         { pts: [J([x - w * 0.4, y + h * 0.1], d, 40), J([x, y + h * 0.18], d, 41), J([x + w * 0.4, y + h * 0.1], d, 42)], w: 1.0, seed: 1031, dry: 0.6, start: 'taper', end: 'taper' }],
    { mix: { sumi: 0.9, taisha: 0.1 }, dens: 1.0, bleed: 0.4, kasure: 1, seed: 1032 });
}

// Compass: an iron-red needle in a ring (amt 0..1 = how much has formed)
export function compass(S, x, y, r, amt, d, { angle = -0.4, alpha = 1, tilt = 0.42 } = {}) {
  // a small round compass seen from above at a slant (tilt: the face's height/width): an iron-red case washed round a pale face,
  // the rim drawn in as it forms, then a needle, red to the north and dark to the south, on a pin
  if (amt <= 0.01) return;
  const ry = r * tilt, k = clamp01(amt * 1.6), rim = ellipse(x, y, r, ry, 48), face = ellipse(x, y - ry * 0.04, r * 0.74, ry * 0.72, 40);
  const band = [...rim, rim[0], ...face.slice().reverse(), face[face.length - 1]];
  S.wash({ polys: [band] }, { mix: { taisha: 0.9, too: 0.2 }, dens: 0.55 * k * alpha, soft: 0.8, edge: [0.9, 0.4, 0.2], edgeScale: [10, 4, 2], rim: 1.1, rimW: 0.8,
    gran: 0.8, flocc: 0.3, seed: 1100 + d });
  S.knockout([face], { soft: 0.7, thr: 0.45, amt: 0.75 * k * alpha, edge: [0.4, 0.2, 0.1], seed: 1102 });
  S.wash({ polys: [face] }, { mix: { too: 0.5, stone: 0.2 }, dens: 0.05 * k * alpha, soft: 1.5, seed: 1103 });
  S.ink([{ pts: rim.slice(0, Math.max(2, Math.floor(rim.length * k))).concat(k >= 1 ? [rim[0]] : []).map((p, i) => J(p, d, i, 0.5)),
    w: 1.1, seed: 1104, start: 'taper', end: 'taper', dry: 0.3 }], { mix: { sumi: 0.7, taisha: 0.5 }, dens: 0.9 * alpha, bleed: 0.4, kasure: 0.4, seed: 1101 });
  const m = clamp01((amt - 0.35) / 0.65);
  if (m <= 0) return;
  const c = Math.cos(angle), sn = Math.sin(angle), L = r * 0.66, W = r * 0.12;
  const tip = [x + c * L, y + sn * L * tilt], tail = [x - c * L, y - sn * L * tilt], side = [-sn * W, c * W * tilt];
  S.wash({ polys: [[tip, [x + side[0], y + side[1]], [x - side[0], y - side[1]]]] }, { mix: { shu: 1, enji: 0.2 }, dens: 0.85 * m * alpha, soft: 0.5, edge: [0.6, 0.3, 0.1],
    edgeScale: [8, 3, 2], rim: 0.9, rimW: 0.7, seed: 1110 });
  S.wash({ polys: [[tail, [x + side[0], y + side[1]], [x - side[0], y - side[1]]]] }, { mix: { sumi: 0.8, ai: 0.2 }, dens: 0.6 * m * alpha, soft: 0.5, edge: [0.6, 0.3, 0.1],
    edgeScale: [8, 3, 2], seed: 1111 });
  S.wash({ polys: [ellipse(x, y, r * 0.07, ry * 0.1, 8)] }, { mix: { sumi: 1 }, dens: 0.7 * m * alpha, soft: 0.4, seed: 1112 });
}

// Pendant: a turquoise teardrop on a thin cord
export function pendant(S, x, y, r, amt, d, { cord = 1, alpha = 1, cordTo = null } = {}) {
  if (amt <= 0.01) return;
  const drop = chaikin([[x, y - r * 1.5], [x + r * 0.75, y - r * 0.2], [x + r * 0.55, y + r * 0.75], [x, y + r], [x - r * 0.55, y + r * 0.75], [x - r * 0.75, y - r * 0.2]], 2, true);
  S.wash({ polys: [drop.map((p, i) => J(p, d, i, 0.5))] }, { mix: { turq: 1 }, dens: 1.1 * amt * alpha, soft: 0.8, edge: [1, 0.5, 0.3], edgeScale: [14, 5, 2],
    rim: 1.3, rimW: 0.9, gran: 0.9, flocc: 0.5, pool: 0.5, seed: 1200 });
  S.knockout([ellipse(x - r * 0.25, y - r * 0.15, r * 0.14, r * 0.22, 10)], { soft: 0.5, thr: 0.5, amt: 0.8 * amt });
  if (cord > 0) {
    const to = cordTo || [[x - r * 2.2, y - r * 5], [x + r * 2.2, y - r * 5]];
    S.ink([{ pts: [to[0], [x - r * 0.3, y - r * 2.2], [x, y - r * 1.5]], w: 0.8, seed: 1210, start: 'taper', end: 'taper', dry: 0.2 },
           { pts: [[x, y - r * 1.5], [x + r * 0.3, y - r * 2.2], to[1]], w: 0.8, seed: 1211, start: 'taper', end: 'taper', dry: 0.2 }],
      { mix: { sumi: 0.9, taisha: 0.2 }, dens: 0.8 * cord * alpha, bleed: 0.3, kasure: 0.3, seed: 1212 });
  }
}

// Ingots: two small trapezoid bars, gold and silver
export function ingots(S, x, y, w, amt, d, { alpha = 1 } = {}) {
  if (amt <= 0.01) return;
  const bar = (cx, cy, s) => [[cx - w * 0.5 * s, cy], [cx + w * 0.5 * s, cy], [cx + w * 0.38 * s, cy - w * 0.36 * s], [cx - w * 0.38 * s, cy - w * 0.36 * s]];
  const g = bar(x - w * 0.3, y, 1), sv = bar(x + w * 0.35, y + w * 0.05, 0.9);
  S.metal({ polys: [g] }, { gold: amt * alpha, soft: 0.6, seed: 1300 });
  S.metal({ polys: [sv] }, { silver: amt * alpha, soft: 0.6, seed: 1301 });
  S.ink([g, sv].map((b, k) => ({ pts: [...b, b[0]].map((p, i) => J(p, d, i + k * 10, 0.5)), w: 1.1, seed: 1310 + k, start: 'taper', end: 'taper', dry: 0.35 })),
    { dens: 0.9 * amt * alpha, bleed: 0.4, kasure: 0.6, seed: 1320 });
}

// Pigment leaving a vein: tendrils of paint flowing like ink through water from `from` points to a target point.
// p: 0..1 progress. Returns nothing; paints wet, soft tendrils of the given pigment mix (or metal).
export function giftFlow(S, from, to, p, d, { mix = { taisha: 1 }, metal = null, n = 5, spread = 60, width = 6, seed = 1400, alpha = 1, bend = [0, 0] } = {}) {
  if (p <= 0 || p >= 1.2) return;
  const R = rng('flow', seed);
  const tendrils = [];
  for (let i = 0; i < n; i++) {
    const a = from[i % from.length];
    const ph = R() * 6.28, amp = spread * (0.4 + R() * 0.8);
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const x = lerp(a[0], to[0], t) + Math.sin(t * Math.PI) * bend[0], y = lerp(a[1], to[1], t) - Math.sin(t * Math.PI) * spread * 0.6 + Math.sin(t * Math.PI) * bend[1];
      const curl = Math.sin(t * 5.5 + ph + p * 3.0) * amp * Math.sin(t * Math.PI);
      pts.push([x + curl * 0.6, y + curl * 0.35]);
    }
    const head = clamp01(p * 1.25 - i * 0.04), tail = clamp01((p - 0.55) * 2.2);
    if (head <= tail + 0.02) continue;
    const L = arcLengths(pts), tot = L[L.length - 1];
    const seg = pts.filter((_, k) => L[k] >= tail * tot && L[k] <= head * tot);
    if (seg.length < 2) continue;
    tendrils.push({ pts: seg, w: width * (0.5 + R() * 0.7), seed: seed + i * 7 + d, start: 'taper', end: 'taper', wobble: 0.6 });
  }
  if (!tendrils.length) return;
  if (metal) {
    S.metal({ strokes: tendrils, strokeOpts: { rough: 0.5, kasure: 0.3 } }, { [metal]: 0.9 * alpha, soft: 1.2, seed: seed + 50 });
  } else {
    S.wash({ strokes: tendrils, strokeOpts: { rough: 0.6 } }, { mix, dens: 0.5 * alpha, soft: 3, edge: [3, 1.5, 0.7], edgeScale: [30, 8, 3], thrSoft: 0.2,
      fiberBleed: 0.6, rim: 0.7, rimW: 1.2, mottle: 0.5, pool: 0.4, gran: 0.6, seed: seed + 60 });
  }
}

// a child's kite: a diamond of vermilion and gamboge on an indigo spar, and a tail of knotted bows
export function kite(S, x, y, rot, s, a, d) {
  if (a <= 0.01) return;
  const c = Math.cos(rot), sn = Math.sin(rot), P = (u, v) => [x + (u * c - v * sn) * s, y + (u * sn + v * c) * s];
  const top = P(0, -30), right = P(22, -6), bot = P(0, 34), left = P(-22, -6), mid = P(0, -6);
  S.wash({ polys: [[top, right, mid, left]] }, { mix: { shu: 1, enji: 0.25 }, dens: 0.6 * a, soft: 0.7, edge: [0.8, 0.4, 0.2], edgeScale: [10, 4, 2], rim: 1.0, rimW: 0.7, gran: 0.4, seed: 5610 + d });
  S.wash({ polys: [[left, mid, right, bot]] }, { mix: { too: 1, shu: 0.1 }, dens: 0.55 * a, soft: 0.7, edge: [0.8, 0.4, 0.2], edgeScale: [10, 4, 2], rim: 1.0, rimW: 0.7, gran: 0.4, seed: 5611 + d });
  S.wash({ polys: [[P(-3, -30), P(3, -30), P(3, 34), P(-3, 34)]] }, { mix: { ai: 1 }, dens: 0.45 * a, soft: 0.6, seed: 5612 + d });
  S.ink([{ pts: [top, right, bot, left, top], w: 0.9, seed: 5613, start: 'blunt', end: 'blunt', dry: 0.3 }, { pts: [top, bot], w: 0.8, seed: 5614, start: 'taper', end: 'taper', dry: 0.3 },
    { pts: [left, right], w: 0.8, seed: 5615, start: 'taper', end: 'taper', dry: 0.3 }], { mix: { sumi: 0.8, taisha: 0.2 }, dens: 0.8 * a, bleed: 0.3, kasure: 0.4, seed: 5616 + d });
  const tail = []; for (let k = 0; k <= 12; k++) { const v = k / 12; tail.push(P(10 * Math.sin(v * 7 + d * 0.3), 34 + v * 58)); }
  S.ink([{ pts: tail, w: 0.6, seed: 5617, start: 'blunt', end: 'taper', dry: 0.3 }], { mix: { sumi: 0.7 }, dens: 0.65 * a, bleed: 0.2, seed: 5618 });
  [4, 8, 12].forEach((k, i) => { const q = tail[k]; S.wash({ polys: [ellipse(q[0], q[1], 5 * s, 2.6 * s, 8)] }, { mix: i % 2 ? { ai: 1 } : { shu: 1 }, dens: 0.6 * a, soft: 0.5, seed: 5620 + i }); });
}
