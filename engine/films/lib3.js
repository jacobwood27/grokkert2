// lib3: actors for the rest of the film.
//  - RockActor: a rock painted in its own small sim layer, placed in the world by a pose each frame, so it can hop, roll,
//    tumble, lean, squash and travel in and out of frame while staying a real painted thing. It covers what is behind it.
//  - Ribbon: a gift of paint streaming through the air from one body to another (an overlay that travels, then is gone).
//  - painting helpers for skies, hills, water, ground, flower fields and trees in one consistent hand.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { rng, lerp, clamp01, ellipse, chaikin, catmull, arcLengths } from '../shapes.js';
import { ease, between, blinkAt, rockShape, fill } from './lib2.js';
import { paintedFace, marks } from '../chars/marks.js';

// the family, exactly as the opening painted them (local coords: base centre at 0,0)
export function rockPolyPts(w, h, seed) {
  const R = rng('rockshape', seed), pts = [];
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + (i / 17) * Math.PI, rr = 1 + (R() - 0.5) * 0.08;
    pts.push([Math.cos(a) * w * 0.5 * rr, -8 + Math.sin(a) * h * rr * (1 - 0.1 * Math.cos(a))]);
  }
  pts.push([w * 0.47, 0], [-w * 0.47, 0]);
  return pts;
}
export function grokPolyPts(w, h, seed = 1300) {
  const R = rng('grokshape', seed), pts = [], n = 9;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI, rr = 1 + (R() - 0.5) * 0.1;
    pts.push([Math.cos(a) * w * 0.5 * rr, -6 + Math.sin(a) * h * rr]);
  }
  pts.push([w * 0.46, 0], [-w * 0.46, 0]);
  return pts;
}
export const MOTHER = { w: 205, h: 170, poly: rockPolyPts(205, 170, 650), body: { stone: 0.2, enji: 0.06, too: 0.025, ai: 0.02 }, light: { too: 0.06, enji: 0.05 },
  shadow: { ai: 0.12, enji: 0.06 }, seed: 650 };
export const FATHER = { w: 250, h: 205, poly: rockPolyPts(250, 205, 600), body: { stone: 0.25, ai: 0.05, enji: 0.03 }, light: { too: 0.06, enji: 0.05 },
  shadow: { ai: 0.12, enji: 0.06 }, seed: 600 };
// Grokkert as a small boy: rock paints in zones, gold veins on his flanks, a thread of silver on his crown
export const GROK_KID = { w: 122, h: 92, poly: grokPolyPts(122, 92), body: { stone: 0.15, too: 0.03, enji: 0.015 }, seed: 1300,
  accents: [[-0.25, -0.24, 0.17, { taisha: 0.8 }], [0.27, -0.37, 0.16, { turq: 0.8 }], [-0.31, -0.61, 0.08, { turq: 0.35 }], [0.21, -0.09, 0.08, { taisha: 0.4 }]],
  veins: [{ pts: [[-0.41, -0.5], [-0.3, -0.33], [-0.34, -0.17], [-0.25, -0.04]], pig: { gold: 1.5 }, r: 2.7 },
          { pts: [[0.23, -0.7], [0.36, -0.48], [0.31, -0.28], [0.39, -0.11]], pig: { gold: 1.3 }, r: 2.3 },
          { pts: [[-0.11, -0.89], [0.03, -0.93], [0.15, -0.87]], pig: { silver: 1.3 }, r: 1.9 }] };
export const ROCK_KID = [[-0.5, 0], [-0.53, -0.34], [-0.4, -0.78], [-0.1, -0.99], [0.22, -0.95], [0.44, -0.66], [0.52, -0.3], [0.5, 0]];

// ---------------------------------------------------------------------------------------------------------------------------
// RockActor
// o: { w, h, shape, body, body2, light, shadow, veins: [{pts (local, fractions of w,h), pig, r}], t0, seed, pigments, blushAt: [[t, amt]] }
// pose: { x, y (world base centre), rot (about the centre of mass), sx, sy, a (opacity 0..1) }
export class RockActor {
  constructor(film, o) {
    this.o = o;
    const { w, h } = o;
    this.w = w; this.h = h;
    this.poly = o.poly ? o.poly.map(p => [...p]) : rockShape({ x: 0, y: 0, w, h }, o.shape);   // local coords, base centre at 0,0
    const m = Math.max(w, h) * 0.25 + 24;
    this.L = new SimLayer(film, { region: [-w * 0.62 - m, -h - m, w * 0.62 + m, m], density: 1, paperSeed: o.seed ?? 5,
      pigments: o.pigments || ['stone', 'enji', 'ai', 'too', 'taisha', 'turq', 'gold', 'silver'], params: { swirl: 0.2, pin: 0.9, ...(o.params || {}) }, start: o.start ?? 0 });
    this.L.settle = 6;
    if (o.t0 !== undefined) this.paint(o.t0, o.dur ?? 0.8);
  }
  // one loaded stroke over the crown, the body in two strokes, light and shadow dropped in wet, then (dry) the veins
  paint(t0, dur = 0.8) {
    const { w, h, o } = this, L = this.L, poly = this.poly, s = o.seed ?? 5, k = dur / 0.8;
    const arc = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; arc.push([Math.cos(a) * w * 0.36, -16 * h / 200 + Math.sin(a) * h * 0.7]); }
    L.stroke({ pts: arc, t0, dur: 0.42 * k, r: h * 0.28, water: 0.36, pig: o.body, seed: s, taper: [0.05, 0.05], mask: poly, bristle: 0.2 });
    for (let i = 0; i < 2; i++) {
      const y = -h * (0.42 - i * 0.3);
      const pts = i % 2 ? [[w * 0.6, y], [-w * 0.6, y + 4]] : [[-w * 0.6, y], [w * 0.6, y - 3]];
      L.stroke({ pts, t0: t0 + (0.3 + i * 0.12) * k, dur: 0.22 * k, r: h * 0.21, water: 0.36, pig: o.body2 || o.body, seed: s + 1 + i, taper: [0.03, 0.03], mask: poly });
    }
    if (o.light) L.drop({ at: [-w * 0.2, -h * 0.72], t: t0 + 0.62 * k, r: w * 0.2, water: 0.06, pig: o.light, seed: s + 5, mask: poly });
    if (o.shadow) L.drop({ at: [w * 0.24, -h * 0.22], t: t0 + 0.68 * k, r: w * 0.24, water: 0.06, pig: o.shadow, seed: s + 6, mask: poly });
    (o.accents || []).forEach(([u, v, r, pig], i) => L.drop({ at: [u * w, v * h], t: t0 + (0.7 + i * 0.04) * k, r: r * w, water: 0.05, pig, seed: s + 20 + i, mask: poly }));
    L.dry(t0 + 0.85 * k, 0.3, 40);
    (o.veins || []).forEach((v, i) => L.stroke({ pts: v.pts.map(([u, vv]) => [u * w, vv * h]), t0: t0 + (1.0 + i * 0.1) * k, dur: 0.24 * k, r: v.r ?? 2.4,
      water: 0.12, pig: v.pig, seed: s + 40 + i, taper: [0.25, 0.4], mask: poly, bristle: 0 }));
    if ((o.veins || []).length) L.dry(t0 + (1.1 + o.veins.length * 0.1) * k, 0.3, 40);
    (o.blushAt || []).forEach(([t, amt]) => this.blush(t, amt));
  }
  blush(t, amt, seed = 90) {
    const { w, h, L } = this;
    [-0.25, 0.25].forEach((dx, k) => {
      const at = [dx * w, -h * 0.4];
      L.drop({ at, t: t - 0.22 + k * 0.05, r: w * 0.1, water: 0.35, pig: {}, seed: seed + k });
      L.drop({ at, t: t + k * 0.05, r: w * 0.05, water: 0.05, pig: { enji: amt }, seed: seed + 5 + k });
    });
  }
  // local point -> world under a pose
  pivot() { return [0, -this.h * 0.45]; }
  xf(p) {
    const piv = this.pivot(), sx = p.sx ?? 1, sy = p.sy ?? 1;
    // keep the base on the ground when squashed: the pivot sits at the centre of the squashed body
    return { pivot: piv, offset: [p.x - piv[0], p.y - this.h * 0.45 * sy - piv[1]], rot: p.rot || 0, sx, sy };
  }
  toWorld(p, [x, y]) {
    const X = this.xf(p), c = Math.cos(X.rot), s = Math.sin(X.rot), ux = (x - X.pivot[0]) * X.sx, uy = (y - X.pivot[1]) * X.sy;
    return [X.pivot[0] + X.offset[0] + ux * c - uy * s, X.pivot[1] + X.offset[1] + ux * s + uy * c];
  }
  render(S, comp, t, p) {
    this.L.advanceTo(t);
    if ((p.a ?? 1) <= 0.001) return;
    if (p.additive) this.L.renderInto(S, comp, layerInv(this.xf(p)), p.a ?? 1);           // a transparent stain: no need to cover anything
    else this.L.renderOver(S, comp, layerInv(this.xf(p)), { amt: p.a ?? 1, poly: this.poly, polyAmt: p.fill ?? 1 });
  }
  // the face, drawn through the same pose (it tilts and squashes with the body). st: {alpha, open, lookX, lookY, happy, mouth, sad}
  face(S, p, st, seed = 960, geo = { ey: 0.58, dx: 0.13, er: 0.035 }) {
    if (!st || st.alpha <= 0.001) return;
    // painted marks (engine/chars/marks.js): the eyes, lids, brows and mouth are real watercolour marks laid on through the pose
    const { w, h } = this, er = w * geo.er, y = -h * geo.ey + (st.lookY || 0) * er * 0.9, dx = w * geo.dx, lx = (st.lookX || 0) * er * 2.0, X = this.xf(p);
    paintedFace(S, this.L.film, { L2W: pt => this.toWorld(p, pt), rot: X.rot, psx: X.sx, psy: X.sy, eyes: [[-dx + lx, y], [dx + lx, y]], er,
      mouth: [(st.lookX || 0) * er * 1.6, -h * geo.ey + h * 0.2], st: { ...st, alpha: st.alpha * (p.a ?? 1) }, k: Math.abs(seed) % 7 });
  }
}

// a stroke's footprint as a polygon (a polyline thickened by half-width hw)
export function thickPoly(pts, hw) {
  const L = [], R = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d, nx = -ty * hw, ny = tx * hw;
    const e = i === 0 ? -hw : i === pts.length - 1 ? hw : 0;
    L.push([p[0] + nx + tx * e, p[1] + ny + ty * e]); R.unshift([p[0] - nx + tx * e, p[1] - ny + ty * e]);
  });
  return [...L, ...R];
}

// ---------------------------------------------------------------------------------------------------------------------------
// motion helpers
// a hop from a to b between t0 and t1 with height hh: a small crouch just before take-off, a stretch in the air, a squash on
// landing that settles with a damped wobble. Returns {x, y, sx, sy, rot}.
export function hop(t, t0, t1, a, b, hh = 40, tilt = 0.12) {
  const u = clamp01((t - t0) / (t1 - t0));
  // a thrown arc: steady across, rising and falling under a constant pull (a parabola), not eased at either end
  const x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u) - 4 * hh * u * (1 - u);
  let s = 0;
  if (t < t0) s = -0.1 * ease(1 - (t0 - t) / 0.13);                                                   // gathering himself
  else if (t < t1) {                                              // the crouch springs open over a few frames; stretched along the flight, round at the top
    const st = 0.075 * (hh > 20 ? 1 : 0.5) * Math.pow(Math.abs(1 - 2 * u), 1.5);
    s = lerp(-0.1, st, ease((t - t0) / 0.07));
  } else { const v = t - t1; s = -0.15 * Math.exp(-v * 8) * Math.cos(v * 24); }                    // the landing: a squash, and a wobble
  const dir = Math.sign(b[0] - a[0]) || 1;
  return { x, y, sx: 1 - s * 0.8, sy: 1 + s, rot: dir * tilt * Math.sin(Math.PI * u) };
}
// the squash-and-wobble after a landing, v seconds later
export function settle(v) { const s = -0.15 * Math.exp(-v * 8) * Math.cos(v * 24); return { sx: 1 - s * 0.8, sy: 1 + s }; }
// a string of hops through keys [[t_land, x, y], ...] (the first key is the start): each hop takes off a beat (dwell) after the
// previous landing, so the body crouches and settles on the ground between hops, and heights vary a little, the way a living thing moves
export function hops(t, keys, hh = 36, dwell = 0.12) {
  if (t <= keys[0][0]) return { x: keys[0][1], y: keys[0][2], sx: 1, sy: 1, rot: 0 };
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, xa, ya] = keys[i], [tb, xb, yb] = keys[i + 1];
    if (t <= tb) {
      const t0 = i === 0 ? ta : ta + Math.min(dwell, (tb - ta) * 0.3);
      const h = hh * Math.min(1, Math.abs(xb - xa) / 120 + 0.3) * (0.85 + 0.3 * ((i * 0.618) % 1));
      if (t < t0) { const st = settle(t - ta), c = hop(t, t0, tb, [xa, ya], [xb, yb], h); return { x: xa, y: ya, rot: 0, sx: st.sx * c.sx, sy: st.sy * c.sy }; }
      return hop(t, t0, tb, [xa, ya], [xb, yb], h);
    }
  }
  const k = keys[keys.length - 1];
  return { x: k[1], y: k[2], rot: 0, ...settle(t - k[0]) };
}
// rolling along the ground from a to b (a wheel of radius r): rot = distance / r
export function roll(t, t0, t1, a, b, r, e = ease) {
  const u = e(clamp01((t - t0) / (t1 - t0)));
  const x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u);
  return { x, y, rot: (x - a[0]) / r, sx: 1, sy: 1 };
}
// a ring of colour going out over the page, like a ripple in water (Grokkert calling): a wet band of pigment, darker at its outer edge
// where the water pushed the colour, fading and thinning as it widens. r: radius (the ring is flattened to ry = 0.42 r, lying on the ground)
export function callRing(S, cx, cy, r, a, seed, { mix = { taisha: 0.7, enji: 0.4 }, w = 7, flat = 0.42 } = {}) {
  if (a <= 0.01) return;
  // (a wide wet stroke round the ellipse: the washer fills polygons whole, holes and all)
  const n = 96, ring = ellipse(cx, cy, r, r * flat, n), outer = ellipse(cx, cy, r + w * 0.5, (r + w * 0.5) * flat, n);
  S.wash({ strokes: [{ pts: [...ring, ring[0], ring[1]], w: w * 0.5, seed, start: 'blunt', end: 'blunt', wobble: 0.3 }], strokeOpts: { rough: 0.5 } },
    { mix, dens: 0.34 * a, soft: 1.6, edge: [1.2, 0.5, 0.25], edgeScale: [30, 8, 3], rim: 1.3, rimW: 0.9, mottle: 0.35, mottleScale: 60, gran: 0.35, seed });
  S.ink([{ pts: [...outer, outer[0]], w: 0.9, seed: seed + 1, start: 'blunt', end: 'blunt', dry: 0.5 }], { mix, dens: 0.35 * a, bleed: 0.6, bleedW: 2, rough: 0.2, kasure: 0.6, seed: seed + 2 });
}
// grass along the bottom of the picture: tufts at uneven spacing, each a fan of blades of different heights (a few tall stems with a
// seed head), bending in a wind that travels across the picture in gusts rather than all together in step. mix: the blades' colour
const GUSTS = Array.from({ length: 60 }, (_, i) => { const R = rng('gusts', i); return [i * 2.1 + R() * 1.6, 0.4 + R() * 0.7, 0.5 + R() * 0.6]; });   // [time, strength, width]
const gustAt = t => GUSTS.reduce((a, [g, k, w]) => a + k * Math.exp(-(((t - g) / w) ** 2)), 0);
export function grassTufts(S, t, { seed = 1, mix = { kusa: 0.9, ai: 0.2 }, dens = 0.9, alpha = 1, y = 1172, x0 = -150, x1 = 2070, scale = 1 } = {}) {
  if (alpha <= 0.01) return;
  const R = rng('tufts', seed), main = [], light = [], heads = [];
  for (let x = x0 + R() * 40; x < x1; x += (46 + R() * 120) * scale) {
    const n = 3 + Math.floor(R() * 5), tall = R() < 0.3, lean0 = (R() - 0.5) * 0.5;
    for (let b = 0; b < n; b++) {
      const bx = x + (R() - 0.5) * 16 * scale, h = (tall && b === 0 ? 100 + R() * 50 : 26 + R() * 70) * scale, lean = lean0 + (b - (n - 1) / 2) * 0.16 + (R() - 0.5) * 0.12;
      const wv = 0.55 * Math.sin(0.9 * t - bx / 420 + seed) + 0.28 * Math.sin(2.3 * t - bx / 170 + b) + 0.5 * gustAt(t - bx / 700 + seed * 0.37), bend = wv * (5 + h * 0.2);
      const tip = [bx + Math.sin(lean) * h + bend, y - Math.cos(lean) * h], mid = [bx + Math.sin(lean) * h * 0.55 + bend * 0.3, y - Math.cos(lean) * h * 0.55];
      const st = { pts: [[bx, y], mid, tip], w: (1.6 + R() * 1.4) * scale, seed: seed * 100 + main.length + light.length, start: 'blunt', end: 'taper', dry: 0.2 };
      (R() < 0.3 ? light : main).push(st);
      if (tall && b === 0) heads.push(ellipse(tip[0], tip[1] + 4, 2.4 * scale, 6 * scale, 8));
    }
  }
  const lightMix = Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, v * 0.6])); lightMix.too = (lightMix.too || 0) + 0.15;
  S.ink(main, { mix, dens: dens * alpha, bleed: 0.3, bleedW: 1.2, rough: 0.12, kasure: 0.25, seed: seed * 7 });
  S.ink(light, { mix: lightMix, dens: dens * 0.8 * alpha, bleed: 0.3, bleedW: 1.2, rough: 0.12, kasure: 0.3, seed: seed * 7 + 1 });
  if (heads.length) S.wash({ polys: heads }, { mix: { too: 0.5, taisha: 0.2, kusa: 0.2 }, dens: 0.35 * alpha, soft: 0.8, seed: seed * 7 + 2 });
}
// one of his colours leaving him: soft round lifts over the accents whose pigment passes `which` (e.g. p => p.taisha), timed from t
export function liftAccents(actor, spec, which, t, { dur = 1.6, amt = 0.7, grow = 1.45 } = {}) {
  (spec.accents || []).forEach(([u, v, r, pig]) => { if (!which(pig)) return; const R = r * spec.w * grow;
    actor.L.lift({ poly: ellipse(u * spec.w, v * spec.h, R, R * 0.92, 28), t, dur, amt, soft: R * 0.45 }); });
}
// breathing: a slow, tiny squash so a rock at rest is never quite still
export const breathe = (t, ph = 0, amt = 0.012) => ({ sx: 1 - amt * Math.sin(t * 1.7 + ph), sy: 1 + amt * Math.sin(t * 1.7 + ph) });

// ---------------------------------------------------------------------------------------------------------------------------
// Ribbon: color streaming from a to b along a curve (overlay). mix: pigment mix; t0 start, dur travel time
export function ribbon(S, t, { from, to, via, t0, dur, mix, width = 7, tail = 0.45, seed = 1, dens = 0.9, sparkle = 0 }) {
  const u = (t - t0) / dur;
  if (u <= 0 || u >= 1 + tail) return;
  const P = catmull([from, ...(via || []), to], 4, false), Ls = arcLengths(P), T = Ls[Ls.length - 1];
  const head = clamp01(u), tl = clamp01(u - tail);
  const at = s => { const x = s * T; let i = 1; while (i < Ls.length - 1 && Ls[i] < x) i++; const k = (x - Ls[i - 1]) / Math.max(1e-6, Ls[i] - Ls[i - 1]);
    return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k)]; };
  const pts = [];
  for (let k = 0; k <= 24; k++) {
    const s = lerp(tl, head, k / 24), p = at(s);
    const wob = Math.sin(s * 23 + t * 9 + seed) * width * 0.35;
    pts.push([p[0], p[1] + wob]);
  }
  const fade = u > 1 ? 1 - (u - 1) / tail : 1;
  const poly = thickPoly(pts, width).map((q, i, arr) => q);
  // taper both ends of the ribbon
  const n = pts.length, taper = pts.map((_, i) => Math.sin(Math.PI * Math.min(1, (i + 1) / n)) ** 0.6);
  const Lp = [], Rp = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const hw = width * taper[i], nx = -(b[1] - a[1]) / d * hw, ny = (b[0] - a[0]) / d * hw;
    Lp.push([p[0] + nx, p[1] + ny]); Rp.unshift([p[0] - nx, p[1] - ny]);
  });
  S.wash({ polys: [[...Lp, ...Rp]] }, { mix, dens: dens * fade, soft: 1.4, edge: [1.4, 0.6, 0.3], edgeScale: [20, 6, 2], rim: 0.9, rimW: 1.0, mottle: 0.4, gran: 0.1, seed });
  if (sparkle > 0) {
    const R = rng('sparkle', seed + Math.floor(t * 20));
    const dots = [];
    for (let i = 0; i < 6; i++) { const p = at(lerp(tl, head, R())); dots.push(ellipse(p[0] + (R() - 0.5) * width * 3, p[1] + (R() - 0.5) * width * 3, 1.6, 1.6, 6)); }
    S.wash({ polys: dots }, { mix, dens: sparkle * fade, soft: 0.5, edge: [0.3, 0.1, 0.1], seed: seed + 3 });
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// painting helpers (all take a SimLayer and a start time; return the time they finish)
const mixPig = (a, b, u) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = lerp(a[n] || 0, b[n] || 0, u); return o; };

// a painter's sky: broad wet patches (dry gaps stay white), deep color high, clouds lower, a glow near the horizon
export function paintSky(Lr, t0, { top = { ai: 0.34, turq: 0.14 }, cloud = { enji: 0.24, too: 0.05 }, low = { too: 0.22, enji: 0.07 }, horizon = 520, seed = 100,
  x0 = -160, x1 = 2080, drops = true } = {}) {
  const R = rng('sky', seed), W = x1 - x0, X = u => x0 + u * W;
  const wet = (pts, t, r, s) => Lr.stroke({ pts, t0: t, dur: 0.3, r, water: 0.7, pig: {}, seed: s, taper: [0.15, 0.15], bristle: 0 });
  wet([[X(0), 40], [X(0.2), 70], [X(0.4), 30], [X(0.6), 80], [X(0.8), 40], [X(1), 60]], t0, 120, seed);
  wet([[X(0), horizon * 0.58], [X(0.18), horizon * 0.54], [X(0.3), horizon * 0.63]], t0 + 0.15, 90, seed + 1);
  wet([[X(0.43), horizon * 0.48], [X(0.6), horizon * 0.44], [X(0.8), horizon * 0.54], [X(1), horizon * 0.48]], t0 + 0.23, 95, seed + 2);
  wet([[X(0), horizon * 0.92], [X(0.3), horizon * 0.87], [X(0.55), horizon * 0.94], [X(0.8), horizon * 0.88], [X(1), horizon * 0.94]], t0 + 0.31, 85, seed + 3);
  const drift = (pts, t, r, pig, s) => Lr.stroke({ pts, t0: t, dur: 0.34, r, water: 0.32, pig, seed: s, taper: [0.25, 0.35], bristle: 0.05 });
  drift([[X(0), -10], [X(0.11), 20], [X(0.25), -5], [X(0.37), 30]], t0 + 0.47, 80, top, seed + 10);
  drift([[X(0.47), 10], [X(0.62), -10], [X(0.78), 30], [X(1), 0]], t0 + 0.57, 85, top, seed + 11);
  drift([[X(0.53), horizon * 0.29], [X(0.64), horizon * 0.23], [X(0.74), horizon * 0.31]], t0 + 0.69, 46, mixPig(top, {}, 0.35), seed + 12);
  drift([[X(0.08), horizon * 0.31], [X(0.18), horizon * 0.26], [X(0.26), horizon * 0.33]], t0 + 0.75, 40, mixPig(top, {}, 0.4), seed + 13);
  drift([[X(0), horizon * 0.54], [X(0.14), horizon * 0.48], [X(0.26), horizon * 0.58], [X(0.36), horizon * 0.52]], t0 + 0.85, 52, cloud, seed + 14);
  drift([[X(0.4), horizon * 0.44], [X(0.54), horizon * 0.39], [X(0.69), horizon * 0.48], [X(0.84), horizon * 0.43], [X(1), horizon * 0.49]], t0 + 0.93, 56, cloud, seed + 15);
  drift([[X(0), horizon * 0.81], [X(0.2), horizon * 0.77], [X(0.4), horizon * 0.85], [X(0.6), horizon * 0.79], [X(0.8), horizon * 0.85], [X(1), horizon * 0.81]], t0 + 1.09, 70, low, seed + 16);
  if (drops) [[0.1, 0.12, top], [0.72, 0.08, top], [0.45, 0.45, cloud], [0.16, 0.56, cloud], [0.86, 0.46, cloud]].forEach(([u, v, pig], i) =>
    Lr.drop({ at: [X(u), horizon * v], t: t0 + 1.3 + i * 0.05, r: 16, water: 0.2, pig: Object.fromEntries(Object.entries(pig).map(([k, v2]) => [k, v2 * 2])), seed: seed + 20 + i }));
  Lr.dry(t0 + 1.7, 0.45, 40);
  return t0 + 2.15;
}

// soft layered hills fading into mist at their feet
export function paintHills(Lr, t0, ranges, bottom, { seed = 300 } = {}) {
  ranges.forEach((rg, i) => fill(Lr, [...rg.pts, [rg.pts[rg.pts.length - 1][0], bottom + i * 12], [rg.pts[0][0], bottom + i * 12]],
    { t0: t0 + i * 0.4, dur: 0.45, r: 22, water: 0.4, waterLast: 0.5, pig: rg.pig, pigLast: rg.pigLast || { ai: 0.01 }, seed: seed + i * 20 }));
  Lr.dry(t0 + ranges.length * 0.4 + 0.2, 0.3, 40);
  return t0 + ranges.length * 0.4 + 0.5;
}

// flowers: masses of loose wet blooms (each a few drops that merge), on white paper, with greens laid between them
// every bloom keeps its spot of white paper (masking fluid) from reserveFrom until it opens, so its color is never muddied by the greens under it
export function flowerMass(Lr, cx, cy, w, h, t0, { n = 30, colors, greens = { kusa: 0.45, ai: 0.12, too: 0.04 }, seed = 1, dur = 0.6, greenFirst = true, reserveFrom = 0, lateAfter = 4 } = {}) {
  const R = rng('mass', seed);
  const cols = colors || [{ enji: 0.8, ai: 0.04 }, { enji: 0.45, shu: 0.12, too: 0.06 }, { ai: 0.3, enji: 0.35 }, { enji: 0.32 }];
  if (greenFirst) for (let i = 0; i < Math.round(n * 0.6); i++) {
    const a = i * 2.39996 + seed, r = Math.sqrt((i + 0.5) / (n * 0.6));
    const x = cx + Math.cos(a) * r * w * 0.5, y = cy + Math.sin(a) * r * h * 0.5;
    Lr.stroke({ pts: [[x - 7, y + 3], [x + 7, y - 3]], t0: t0 + (i / n) * dur * 0.4, dur: 0.05, r: 11 + R() * 9, water: 0.28, pig: greens, seed: seed * 100 + i, taper: [0.3, 0.3], bristle: 0 });
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + seed + (R() - 0.5), rr = Math.min(0.95, Math.sqrt((i + 0.5) / n) * (0.8 + 0.35 * R()));
    const x = cx + Math.cos(a) * rr * w * 0.5, y = cy + Math.sin(a) * rr * h * 0.45, pig = cols[Math.floor(R() * cols.length)];
    const t = t0 + dur * 0.35 + (i / n) * dur * 0.65, r = 9 + R() * 8, b = R() * 6.28;
    const spot = Array.from({ length: 10 }, (_, k) => [x + Math.cos(k / 10 * 6.2832) * r * 0.95, y + Math.sin(k / 10 * 6.2832) * r * 0.9]);
    // a bloom that opens soon keeps white paper under masking fluid; one that opens much later has its spot blotted clean just
    // before it opens (so no white holes sit in the painting while it waits)
    if (reserveFrom !== null && reserveFrom < t) {
      if (t - reserveFrom <= (lateAfter ?? 4)) Lr.reserve(spot, reserveFrom, t - 0.01);
      else Lr.lift({ poly: spot, t: t - 0.16, dur: 0.12, amt: 0.88, soft: 3 });
    }
    Lr.drop({ at: [x, y], t, r, water: 0.34, pig, seed: seed * 1000 + i, rough: 1 });
    for (const k of [0, 1]) Lr.drop({ at: [x + Math.cos(b + k * 2.3) * r * 0.5, y + Math.sin(b + k * 2.3) * r * 0.45], t: t + 0.02 + k * 0.02, r: r * 0.62, water: 0.32, pig, seed: seed * 1000 + 500 + i * 2 + k, rough: 1 });
    if (R() < 0.3) Lr.drop({ at: [x + (R() - 0.5) * r * 4, y + (R() - 0.5) * r * 2.5], t: t + 0.05, r: 2 + R() * 2.5, water: 0.1, pig, seed: seed * 1000 + 900 + i });
  }
  return t0 + dur;
}

// a tree: one calligraphic stroke for the trunk, branches that taper; returns branch tips for foliage
export function paintTree(Lr, t0, trunk, branches, { r = 20, ink = { sumi: 1.4, enji: 0.12 }, seed = 700 } = {}) {
  Lr.stroke({ pts: trunk, t0, dur: 0.5, r, water: 0.26, pig: ink, seed, taper: [0.02, 0.45], loadEnd: 0.7, bristle: 0.85, soft: 0.1 });
  branches.forEach((b, i) => Lr.stroke({ pts: b, t0: t0 + 0.3 + i * 0.05, dur: 0.25, r: i < 3 ? r * 0.42 : r * 0.3, water: 0.22, pig: ink, seed: seed + 10 + i, taper: [0.04, 0.8], bristle: 0.6 }));
  return t0 + 0.35 + branches.length * 0.05;
}

// foliage clusters (blossom or leaves): dabs that merge wet
export function foliage(Lr, masses, t0, { colors, dur = 0.5, seed = 800, water = 0.62, size = [11, 22] } = {}) {
  masses.forEach(([cx, cy, sz], ci) => {
    const R = rng('fol', seed + ci), n = Math.round(sz / 4.2);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + ci, r = sz * Math.sqrt((i + 0.5) / n) * (0.85 + 0.3 * R());
      const x = cx + Math.cos(a) * r * 1.2, y = cy + Math.sin(a) * r * 0.72;
      const c = colors[Math.floor(R() * colors.length)], dx = 6 + R() * 8, dy = (R() - 0.5) * 8;
      Lr.stroke({ pts: [[x - dx, y - dy], [x + dx, y + dy]], t0: t0 + ci * 0.09 + (i / n) * dur, dur: 0.07, r: size[0] + R() * (size[1] - size[0]), water,
        pig: c, seed: seed * 10 + ci * 50 + i, taper: [0.2, 0.2], bristle: 0 });
    }
  });
}

// a flowing creek: a band of pale blue washes with a few darker ripple strokes (drybrush), on a gentle curve
export function paintCreek(Lr, t0, path, width, { pig = { ai: 0.1, turq: 0.05 }, deep = { ai: 0.22, turq: 0.06 }, seed = 400 } = {}) {
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) / 1.5 * width * 0.38;
    Lr.stroke({ pts: path.map(([x, y]) => [x, y + off]), t0: t0 + i * 0.06, dur: 0.55, r: width * 0.2, water: 0.5, pig: i === 2 ? deep : pig, seed: seed + i, taper: [0.05, 0.05], bristle: 0.5 });
  }
  return t0 + 0.8;
}

// ---------------------------------------------------------------------------------------------------------------------------
// refinement-pass helpers: a lighter ground, Kiyomizu-style blossom banks, and garden things (pine, lantern, weeping cherry)

// point at fraction s of a polyline's length
export function alongPath(P, s) {
  const Ls = arcLengths(P), T = Ls[Ls.length - 1], x = clamp01(s) * T;
  let i = 1; while (i < Ls.length - 1 && Ls[i] < x) i++;
  const k = (x - Ls[i - 1]) / Math.max(1e-6, Ls[i] - Ls[i - 1]);
  return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k)];
}
// a band along a centre line as a list of small convex quads (masking fluid wants simple shapes)
export function bandQuads(pts, w0, w1 = w0, step = 60) {
  const P = catmull(pts, step, false), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    const wa = lerp(w0, w1, i / (P.length - 1)) / 2, wb = lerp(w0, w1, (i + 1) / (P.length - 1)) / 2, ex = (b[0] - a[0]) / d * 6, ey = (b[1] - a[1]) / d * 6;
    out.push([[a[0] + nx * wa - ex, a[1] + ny * wa - ey], [b[0] + nx * wb + ex, b[1] + ny * wb + ey], [b[0] - nx * wb + ex, b[1] - ny * wb + ey], [a[0] - nx * wa - ex, a[1] - ny * wa - ey]]);
  }
  return out;
}

// a band along a centre line as one polygon of at most 40 points (lifts accept any simple polygon)
export function bandPoly(pts, w0, w1 = w0) {
  const P = catmull(pts, 1e9, false).length > 1 ? pts : pts, n = Math.min(19, Math.max(2, P.length * 3));
  const C = catmull(pts, 8, false), Lt = [], Rt = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), p = alongPath(C, u), q = alongPath(C, Math.min(1, u + 0.01)), o = alongPath(C, Math.max(0, u - 0.01));
    const d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, nx = -(q[1] - o[1]) / d, ny = (q[0] - o[0]) / d, w = lerp(w0, w1, u) / 2;
    Lt.push([p[0] + nx * w, p[1] + ny * w]); Rt.unshift([p[0] - nx * w, p[1] - ny * w]);
  }
  return [...Lt, ...Rt];
}

// a painted meadow: long, loose, overlapping strokes of pale greens laid across the ground, bluer and paler far away, warmer
// near, sunlight dropped into the wet, and slivers of paper left white between strokes. `keep` shapes stay clean paper.
export function paintMeadow(Lr, t0, { top = 640, bottom = 1170, x0 = -160, x1 = 2080, seed = 900, dur = 0.9, rows = 8, water = 0.44,
  far = { kusa: 0.07, ai: 0.05, turq: 0.015 }, near = { kusa: 0.13, too: 0.07, ai: 0.015 }, light = { too: 0.16 }, gap = 0, keep = [], keepUntil, mask } = {}) {
  const R = rng('meadow', seed), H = bottom - top;
  for (const poly of keep) Lr.reserve(poly, t0 - 0.05, keepUntil ?? t0 + dur + 0.6);
  let i = 0;
  for (let k = 0; k < rows; k++) {
    // (rows overlap well: two wet rows meeting along a hairline contact level into each other as a pale box)
    const u = rows === 1 ? 0 : k / (rows - 1), y = top + H * (0.62 * u + 0.38 * u * u), r = (H / rows) * (0.67 + 0.58 * u);
    let x = x0 - R() * 260;
    while (x < x1 + 60) {
      const len = 380 + R() * 620, xb = x + len, jy = (R() - 0.5) * r * 0.3;
      const pig = mixPig(far, near, u), v = 0.7 + R() * 0.6;
      for (const n in pig) pig[n] *= v;
      if (R() < 0.25) pig.ai = (pig.ai || 0) + 0.03;
      else if (R() < 0.3) pig.too = (pig.too || 0) + 0.06;
      Lr.stroke({ pts: [[x, y + jy], [x + len * 0.5, y + jy + (R() - 0.5) * r * 0.4], [xb, y + jy + (R() - 0.5) * r * 0.3]],
        t0: t0 + dur * 0.8 * u + R() * dur * 0.15, dur: 0.12 + R() * 0.08, r, water, pig, seed: seed * 10 + i++, taper: [0.1, 0.14], bristle: 0.5, rough: 0.8, ...(mask ? { mask } : {}) });
      x = xb + (R() < gap ? 25 + R() * 70 : -r * (0.4 + R() * 0.6));
    }
  }
  if (Object.keys(light).length) for (let k = 0; k < 8; k++) Lr.drop({ at: [x0 + 100 + R() * (x1 - x0 - 200), top + H * (0.15 + R() * 0.7)], t: t0 + dur * 0.95 + k * 0.03, r: 45 + R() * 60, water: 0.3, pig: light, seed: seed * 10 + 900 + k, ...(mask ? { mask } : {}) });
  return t0 + dur + 0.2;
}

export const BANK_PINKS = [{ enji: 0.32 }, { enji: 0.5, ai: 0.04 }, { enji: 0.26, ai: 0.16 }, { enji: 0.16 }, { enji: 0.24, shu: 0.04, too: 0.04 }];
export const BANK_GREENS = [{ kusa: 0.3, ai: 0.07 }, { kusa: 0.22, too: 0.08 }, { kusa: 0.2, turq: 0.06 }];
export const scalePig = (p, k) => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, v * k]));
// Kiyomizu-style banks of flowering shrubs and trees: big loose wet dabs of pinks and violets with greens and a touch of blue
// between them, merging where they touch, paper left white here and there. pts: the bank's centre line; depth: its thickness
export function bloomBank(Lr, t0, pts, { depth = 120, n = 70, dur = 0.8, seed = 1, colors = BANK_PINKS, greens = BANK_GREENS, blue = { ai: 0.16, turq: 0.03 },
  size = [16, 34], water = 0.5, pGreen = 0.34, pBlue = 0.06, strength = 1, reserveFrom = null } = {}) {
  const R = rng('bank', seed), P = catmull(pts, 6, false);
  for (let i = 0; i < n; i++) {
    const s = (i + R()) / n, [px, py] = alongPath(P, s), x = px + (R() - 0.5) * 40, y = py + (R() - 0.5) * depth, q = R();
    const pig = scalePig(q < pGreen ? greens[Math.floor(R() * greens.length)] : q < pGreen + pBlue ? blue : colors[Math.floor(R() * colors.length)], strength);
    const rr = size[0] + R() * (size[1] - size[0]), a = R() * Math.PI, dx = Math.cos(a) * rr * 0.6, dy = Math.sin(a) * rr * 0.35, tt = t0 + dur * s * 0.85 + R() * dur * 0.1;
    // a flower dab keeps clean paper under masking fluid until it is painted, so its color stays bright over the greens
    if (reserveFrom !== null && q >= pGreen) Lr.reserve(ellipse(x, y, rr * 0.8, rr * 0.62, 10, a), reserveFrom, tt - 0.01);
    Lr.stroke({ pts: [[x - dx, y - dy], [x + dx, y + dy]], t0: tt, dur: 0.06, r: rr, water, pig, seed: seed * 1000 + i, taper: [0.2, 0.2], bristle: 0, rough: 1 });
    if (R() < 0.35) Lr.drop({ at: [x + (R() - 0.5) * rr * 2.5, y + (R() - 0.5) * rr * 1.5], t: tt + 0.05, r: 2 + R() * 3, water: 0.1, pig, seed: seed * 1000 + 500 + i });
  }
  return t0 + dur;
}

// a stone lantern (kasuga-doro): base, post, fire-box with a warm window, a roof with lifted corners and a jewel on top
export function lantern(Lr, t0, x, y, s = 1, { seed = 1, stone = { stone: 0.42, sumi: 0.08, ai: 0.03 }, dark = { stone: 0.45, sumi: 0.35 }, glow = { too: 0.5, shu: 0.12 },
  moss = { kusa: 0.35, ai: 0.1 } } = {}) {
  const st = (pts, t, r, pig, k, o = {}) => Lr.stroke({ pts: pts.map(([u, v]) => [x + u * s, y + v * s]), t0: t0 + t, dur: 0.07, r: r * s, water: 0.18, pig,
    seed: seed * 20 + k, taper: [0.1, 0.1], bristle: 0.4, ...o });
  st([[-34, -8], [34, -8]], 0, 9, stone, 0);
  st([[-24, -21], [24, -21]], 0.04, 7, stone, 1);
  st([[0, -28], [0, -86]], 0.08, 8, stone, 2);
  st([[-30, -93], [30, -93]], 0.13, 8, stone, 3);
  st([[-20, -104], [-20, -138]], 0.17, 5, stone, 4);
  st([[20, -104], [20, -138]], 0.19, 5, stone, 5);
  Lr.drop({ at: [x, y - 121 * s], t: t0 + 0.23, r: 11 * s, water: 0.12, pig: glow, seed: seed * 20 + 6 });
  st([[-60, -145], [-30, -156], [0, -167], [30, -156], [60, -145]], 0.27, 9, dark, 7, { taper: [0.5, 0.5] });
  st([[-58, -146], [-68, -158]], 0.33, 3, dark, 8); st([[58, -146], [68, -158]], 0.34, 3, dark, 9);
  Lr.drop({ at: [x, y - 178 * s], t: t0 + 0.36, r: 7 * s, water: 0.12, pig: dark, seed: seed * 20 + 10 });
  [[-26, -10], [22, -152], [-12, -95]].forEach(([u, v], k) => Lr.drop({ at: [x + u * s, y + v * s], t: t0 + 0.4 + k * 0.03, r: 6 * s, water: 0.15, pig: moss, seed: seed * 20 + 11 + k }));
  return t0 + 0.5;
}

// a garden pine: a leaning trunk in one stroke, limbs, and flat cloud-pads of dark blue-green needles
export function pine(Lr, t0, trunk, limbs, pads, { r = 14, ink = { sumi: 1.2, enji: 0.08, too: 0.06 }, seed = 1,
  needles = [{ kusa: 0.5, ai: 0.3 }, { kusa: 0.42, ai: 0.2, sumi: 0.04 }, { turq: 0.1, kusa: 0.36, ai: 0.2 }] } = {}) {
  Lr.stroke({ pts: trunk, t0, dur: 0.4, r, water: 0.2, pig: ink, seed, taper: [0.02, 0.5], loadEnd: 0.7, bristle: 0.85 });
  limbs.forEach((l, i) => Lr.stroke({ pts: l, t0: t0 + 0.3 + i * 0.05, dur: 0.18, r: r * 0.36, water: 0.18, pig: ink, seed: seed + 10 + i, taper: [0.05, 0.85], bristle: 0.6 }));
  const R = rng('pine', seed);
  pads.forEach(([cx, cy, w], pi) => {
    const n = Math.round(w / 5.5);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + pi, rr = Math.sqrt((i + 0.5) / n), x = cx + Math.cos(a) * rr * w * 0.5, y = cy + Math.sin(a) * rr * w * 0.16 - (1 - Math.abs(Math.cos(a))) * 4;
      const pig = needles[Math.floor(R() * needles.length)], d = 5 + R() * 6;
      Lr.stroke({ pts: [[x - d, y + d * 0.25], [x + d, y - d * 0.25]], t0: t0 + 0.5 + pi * 0.08 + (i / n) * 0.3, dur: 0.05, r: 7 + R() * 6, water: 0.34, pig, seed: seed * 100 + pi * 40 + i, taper: [0.25, 0.25], bristle: 0.2 });
    }
    Lr.stroke({ pts: [[cx - w * 0.42, cy + w * 0.14], [cx, cy + w * 0.19], [cx + w * 0.42, cy + w * 0.14]], t0: t0 + 0.85 + pi * 0.08, dur: 0.1, r: 5, water: 0.2,
      pig: { ai: 0.25, sumi: 0.08, kusa: 0.2 }, seed: seed * 100 + pi * 40 + 39, taper: [0.4, 0.4] });
  });
  return t0 + 1.0 + pads.length * 0.08;
}

// a weeping cherry. The trunk and arching limbs are painted into the layer; the hanging strands and their blossoms are drawn each
// frame so they sway. Returns { draw(S, t) }.
export const WEEP_PINKS = [{ enji: 1.0, too: 0.04 }, { enji: 1.0, ai: 0.1 }, { enji: 0.8, too: 0.12 }];
export function weepingCherry(Lr, t0, { trunk, limbs, strands = 26, seed = 1, ink = { sumi: 1.3, enji: 0.1 }, len = [150, 340], sway = 12, crown = [], r = 18,
  pinks = WEEP_PINKS, dens = 0.1, bloomsPer = 18, raceme = false, strandInk = 0.3, noStatic = false } = {}) {
  if (trunk) Lr.stroke({ pts: trunk, t0, dur: 0.45, r, water: 0.22, pig: ink, seed, taper: [0.02, 0.5], loadEnd: 0.7, bristle: 0.85 });
  if (!noStatic) limbs.forEach((l, i) => Lr.stroke({ pts: l, t0: t0 + 0.3 + i * 0.06, dur: 0.3, r: r * (i < 2 ? 0.45 : 0.32), water: 0.2, pig: ink, seed: seed + 10 + i, taper: [0.04, 0.85], bristle: 0.6 }));
  if (crown.length) foliage(Lr, crown, t0 + 0.7, { colors: [{ enji: 0.3 }, { enji: 0.45, ai: 0.05 }, { enji: 0.18 }, { kusa: 0.15, enji: 0.1 }], seed: seed + 50, size: [9, 16], dur: 0.4 });
  const R = rng('weep', seed), LP = limbs.map(l => catmull(l, 4, false)), S0 = [];
  for (let i = 0; i < strands; i++) {
    const P = LP[i % LP.length], p = alongPath(P, 0.2 + 0.8 * R()), L = len[0] + R() * (len[1] - len[0]);
    const bl = Array.from({ length: bloomsPer }, () => {
      if (raceme) { const u = Math.pow(R(), 1.3); return { u, dx: (R() - 0.5) * 14 * (1 - u * 0.8), dy: (R() - 0.5) * 6, r: 3 + 5.5 * (1 - u) * (0.7 + 0.5 * R()), c: Math.floor(R() * pinks.length) }; }
      const u = 0.08 + 0.92 * Math.pow(R(), 0.7); return { u, dx: (R() - 0.5) * 16, dy: (R() - 0.5) * 10, r: 4.5 + R() * 4.5 * (0.6 + u * 0.6), c: Math.floor(R() * pinks.length) }; });
    S0.push({ x: p[0], y: p[1], L, ph: R() * 6.28, amp: sway * (0.6 + 0.8 * R()), curl: (R() - 0.5) * 0.6, bl, w: 0.7 + R() * 0.6 });
  }
  return {
    draw(S, t) {
      const lines = [], florets = [];
      const gust = 0.5 + 0.5 * Math.sin(t * 0.37 + seed);
      for (const s of S0) {
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const u = k / 8, w = (Math.sin(t * 0.95 + s.ph) * 0.6 + Math.sin(t * 1.63 + s.ph * 1.3) * 0.25) * (0.6 + 0.6 * gust);
          pts.push([s.x + s.curl * u * s.L * 0.3 + w * s.amp * u * u, s.y + u * s.L - Math.abs(w) * s.amp * 0.15 * u * u]);
        }
        lines.push({ pts, w: s.w, seed: seed * 50 + lines.length, start: 'blunt', end: 'taper', dry: 0.3 });
        for (const b of s.bl) { const p = alongPath(pts, b.u); florets.push([p[0] + b.dx, p[1] + b.dy, b.r, b.c + (b.u * 7 | 0), b.dx * 0.1]); }
      }
      if (strandInk > 0) S.ink(lines, { mix: { sumi: 0.65, enji: 0.35 }, dens: strandInk, bleed: 0.2, bleedW: 1.0, rough: 0.1, kasure: 0.5, seed });
      // each bloom is a painted floret (engine/chars/marks.js), hung on its swaying strand
      const M = marks(Lr.film), grp = raceme ? 'pea' : 'floret';
      florets.forEach(([x, y, r, c, rot]) => M.draw(S, Lr.film.comp, M.pick(grp, c), { x, y, rot, sx: r / 6, sy: (r / 6) * 0.9, a: raceme ? 0.3 : 0.15 }));
    },
  };
}

export const WISTERIA = [{ ai: 0.5, enji: 0.55 }, { ai: 0.4, enji: 0.35 }, { ai: 0.3, enji: 0.5 }, { ai: 0.25, enji: 0.15 }];

// a torii: two vermilion pillars, the tie beam, a black top beam with lifted ends. Optionally its reflection in still water at
// y (mirrored, paler, broken by ripples)
export function torii(Lr, t0, x, y, h, { seed = 1, red = { shu: 0.6, enji: 0.12 }, black = { sumi: 1.1, enji: 0.05 }, reflect = 0, rippleT } = {}) {
  const w = h * 0.95;
  const parts = (sy, k, pr, pb, water, t) => {
    const Y = v => y + sy * v * h, st = (pts, r, pig, i, o = {}) => Lr.stroke({ pts: pts.map(([u, v]) => [x + u * w, Y(v)]), t0: t + i * 0.05, dur: 0.1, r: r * h, water, pig,
      seed: seed * 20 + k * 10 + i, taper: [0.05, 0.05], bristle: 0.35, ...o });
    st([[-0.36, 0], [-0.34, -0.86]], 0.034, pr, 0); st([[0.36, 0], [0.34, -0.86]], 0.034, pr, 1);
    st([[-0.47, -0.68], [0.47, -0.68]], 0.022, pr, 2);
    st([[0, -0.84], [0, -0.69]], 0.018, pr, 3);
    st([[-0.5, -0.845], [0.5, -0.845]], 0.02, pr, 4);
    st([[-0.62, -0.88], [-0.3, -0.93], [0, -0.945], [0.3, -0.93], [0.62, -0.88]], 0.034, pb, 5, { taper: [0.35, 0.35] });
  };
  parts(1, 0, red, black, 0.16, t0);
  if (reflect > 0) {
    parts(-1, 1, scalePig(red, reflect), scalePig(black, reflect * 0.8), 0.3, t0 + 0.4);
    for (let k = 0; k < 5; k++) Lr.lift({ poly: [[x - w * 0.8, y + h * (0.12 + k * 0.17)], [x + w * 0.8, y + h * (0.12 + k * 0.17)], [x + w * 0.8, y + h * (0.12 + k * 0.17) + 3], [x - w * 0.8, y + h * (0.12 + k * 0.17) + 3]],
      t: rippleT ?? t0 + 1.0, dur: 0.1, amt: 0.6, soft: 2 });
  }
  return t0 + 0.8;
}

// a clump of irises at the water's edge: sword leaves and a few violet flowers with a fleck of yellow
export function iris(Lr, t0, x, y, { n = 7, h = 90, seed = 1, leaf = { kusa: 0.4, ai: 0.2 }, flower = { ai: 0.4, enji: 0.4 } } = {}) {
  const R = rng('iris', seed);
  for (let i = 0; i < n; i++) {
    const dx = (R() - 0.5) * 50, hh = h * (0.6 + 0.5 * R()), lean = (R() - 0.5) * 30;
    Lr.stroke({ pts: [[x + dx, y], [x + dx + lean * 0.4, y - hh * 0.6], [x + dx + lean, y - hh]], t0: t0 + i * 0.03, dur: 0.08, r: 3.2, water: 0.2, pig: leaf, seed: seed * 50 + i, taper: [0.2, 0.95] });
    if (i % 2 === 0) {
      const fx = x + dx + lean * 0.7, fy = y - hh * 0.8;
      Lr.drop({ at: [fx, fy], t: t0 + 0.3 + i * 0.03, r: 8 + R() * 3, water: 0.3, pig: flower, seed: seed * 50 + 20 + i, rough: 1 });
      Lr.drop({ at: [fx + 5, fy + 3], t: t0 + 0.32 + i * 0.03, r: 5, water: 0.25, pig: flower, seed: seed * 50 + 30 + i, rough: 1 });
      Lr.drop({ at: [fx, fy + 2], t: t0 + 0.45 + i * 0.03, r: 2, water: 0.05, pig: { too: 0.6 }, seed: seed * 50 + 40 + i });
    }
  }
  return t0 + 0.6;
}

// hydrangeas: round heads of small florets in blues and violets (each on clean paper), broad dark leaves around and under them
export const HYD_BLUES = [[{ ai: 0.42, turq: 0.32 }, { turq: 0.36, ai: 0.18 }], [{ ai: 0.4, enji: 0.38 }, { ai: 0.24, enji: 0.3 }], [{ enji: 0.55, ai: 0.1 }, { enji: 0.36 }], [{ ai: 0.34, turq: 0.2, enji: 0.1 }, { turq: 0.3, ai: 0.12 }]];
export function hydrangea(Lr, t0, cx, cy, w, h, { n = 8, seed = 1, heads = HYD_BLUES, leaf = [{ kusa: 0.7, ai: 0.3 }, { kusa: 0.62, ai: 0.4, sumi: 0.03 }, { kusa: 0.6, too: 0.14, ai: 0.2 }],
  reserveFrom = null, dur = 0.6, size = [18, 28] } = {}) {
  const R = rng('hyd', seed), pts = [];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, r = Math.sqrt((i + 0.5) / n); pts.push([cx + Math.cos(a) * r * w * 0.5, cy + Math.sin(a) * r * h * 0.5, size[0] + R() * (size[1] - size[0])]); }
  // the leafy mound first: big overlapping dark-green dabs that merge wet
  const nl = Math.round((w * h) / (size[1] * size[1] * 0.9));
  for (let i = 0; i < nl; i++) {
    const a = i * 2.39996 + seed * 0.7, r = Math.sqrt((i + 0.5) / nl), x = cx + Math.cos(a) * r * w * 0.52, y = cy + 10 + Math.sin(a) * r * h * 0.52, s = size[1] * (0.8 + 0.5 * R());
    const b = R() * Math.PI;
    Lr.stroke({ pts: [[x - Math.cos(b) * s * 0.5, y - Math.sin(b) * s * 0.3], [x + Math.cos(b) * s * 0.5, y + Math.sin(b) * s * 0.3]], t0: t0 + (i / nl) * dur * 0.35, dur: 0.05,
      r: s * 0.62, water: 0.34, pig: leaf[Math.floor(R() * leaf.length)], seed: seed * 100 + i, taper: [0.25, 0.4], bristle: 0.1 });
  }
  // the heads: each a soft ball of blue or violet (on clean paper), a second tone dropped into it, a few floret flecks at its edge
  pts.forEach(([x, y, s], i) => {
    const hc = heads[Math.floor(R() * heads.length)], th = t0 + dur * 0.45 + (i / n) * dur * 0.55, yy = y - s * 0.35;
    if (reserveFrom !== null && reserveFrom < th) Lr.reserve(ellipse(x, yy, s * 0.8, s * 0.7, 12), reserveFrom, th - 0.01);
    Lr.drop({ at: [x, yy], t: th, r: s * 0.9, water: 0.28, pig: hc[0], seed: seed * 1000 + i * 10, rough: 1 });
    for (let k = 0; k < 2; k++) { const a = R() * 6.28; Lr.drop({ at: [x + Math.cos(a) * s * 0.35, yy + Math.sin(a) * s * 0.3 - s * 0.1], t: th + 0.03 + k * 0.02, r: s * 0.55, water: 0.3, pig: hc[1], seed: seed * 1000 + i * 10 + 1 + k, rough: 1 }); }
    for (let k = 0; k < 4; k++) { const a = R() * 6.28; Lr.drop({ at: [x + Math.cos(a) * s * 1.05, yy + Math.sin(a) * s * 0.9], t: th + 0.1, r: 2 + R() * 2.2, water: 0.08, pig: hc[k % 2], seed: seed * 1000 + 800 + i * 4 + k }); }
    for (let k = 0; k < 6; k++) { const a = R() * 6.28, d = s * 0.6 * Math.sqrt(R()); Lr.drop({ at: [x + Math.cos(a) * d, yy + Math.sin(a) * d * 0.85], t: th + 0.2 + k * 0.01, r: 1.8 + R() * 1.6, water: 0.04, pig: scalePig(hc[0], 1.3), seed: seed * 1000 + 900 + i * 6 + k }); }
  });
  return t0 + dur;
}

// a small thatched teahouse: a thick warm thatch roof with a dark eave line, pale walls between dark posts, a round window,
// and a stone step. (x, y) is the middle of its floor line; s its scale.
export function teahouse(Lr, t0, x, y, s = 1, { seed = 1, thatch = { too: 0.3, enji: 0.08, sumi: 0.12 }, ridge = { sumi: 0.7, too: 0.1 }, post = { sumi: 0.9, enji: 0.05 }, wall = { stone: 0.06, too: 0.03 } } = {}) {
  const P = ([u, v]) => [x + u * s, y + v * s], st = (pts, t, r, pig, k, o = {}) => Lr.stroke({ pts: pts.map(P), t0: t0 + t, dur: 0.08, r: r * s, water: 0.2, pig, seed: seed * 30 + k, taper: [0.1, 0.1], bristle: 0.45, ...o });
  fill(Lr, [P([-120, -118]), P([120, -118]), P([120, 0]), P([-120, 0])], { t0: t0, dur: 0.15, r: 16 * s, water: 0.28, pig: wall, seed: seed * 30 + 1, gap: 0.9, rowDur: 0.08 });
  Lr.dry(t0 + 0.2, 0.25, 50);
  [-118, -40, 40, 118].forEach((u, k) => st([[u, 2], [u, -120]], 0.5 + k * 0.03, 3.2, post, 2 + k, { water: 0.14 }));
  st([[-120, -4], [120, -4]], 0.63, 3.5, post, 6, { water: 0.14 });
  Lr.stroke({ pts: Array.from({ length: 21 }, (_, k) => P([Math.cos(k / 20 * 6.2832) * 24 - 78, Math.sin(k / 20 * 6.2832) * 24 - 62])), t0: t0 + 0.66, dur: 0.12, r: 1.8 * s, water: 0.12, pig: post, seed: seed * 30 + 7 });
  for (let k = 0; k < 5; k++) {
    const v = -124 - k * 21, hw = 170 - k * 24;
    st([[-hw, v], [0, v - 3], [hw, v]], 0.8 + k * 0.03, 13, k === 0 ? scalePig(thatch, 1.25) : thatch, 10 + k, { water: 0.2, bristle: 0.8 });
  }
  Lr.dry(t0 + 1.0, 0.25, 50);
  st([[-78, -226], [0, -232], [78, -226]], 1.3, 7, ridge, 16, { taper: [0.3, 0.3], water: 0.14 });
  st([[-174, -113], [0, -117], [174, -113]], 1.33, 3.5, { sumi: 0.8, ai: 0.1 }, 17, { taper: [0.2, 0.2], water: 0.14 });
  [[-150, -150], [-60, -180], [40, -160], [120, -140], [0, -205]].forEach(([u, v], k) => st([[u, v], [u + 26, v + 4]], 1.36 + k * 0.02, 2, { sumi: 0.5, too: 0.2 }, 20 + k, { water: 0.1, taper: [0.3, 0.6] }));
  Lr.stroke({ pts: [P([-40, 14]), P([40, 14])], t0: t0 + 1.45, dur: 0.06, r: 12 * s, water: 0.15, pig: { stone: 0.22, sumi: 0.04 }, seed: seed * 30 + 18, taper: [0.3, 0.3] });
  return t0 + 1.5;
}

// a vermilion arched bridge in profile (taikobashi): the arched deck, posts and a rail, and optionally its pale reflection
export function archBridge(Lr, t0, x0, x1, y, rise, { seed = 1, red = { shu: 0.6, enji: 0.14 }, dark = { sumi: 0.8, enji: 0.1 }, reflect = 0.35 } = {}) {
  const arc = (k, dy = 0, sy = 1) => Array.from({ length: k + 1 }, (_, i) => { const u = i / k; return [lerp(x0, x1, u), y + sy * (-Math.sin(Math.PI * u) * rise + dy)]; });
  Lr.stroke({ pts: arc(10, 0), t0, dur: 0.15, r: 5, water: 0.16, pig: red, seed: seed * 10, taper: [0.05, 0.05], bristle: 0.3 });
  Lr.stroke({ pts: arc(10, 6), t0: t0 + 0.05, dur: 0.15, r: 3, water: 0.14, pig: dark, seed: seed * 10 + 1, taper: [0.05, 0.05] });
  Lr.stroke({ pts: arc(10, -26), t0: t0 + 0.12, dur: 0.15, r: 2.4, water: 0.14, pig: red, seed: seed * 10 + 2, taper: [0.05, 0.05] });
  for (let k = 0; k <= 6; k++) { const u = k / 6, x = lerp(x0, x1, u), yy = y - Math.sin(Math.PI * u) * rise;
    Lr.stroke({ pts: [[x, yy], [x, yy - 27]], t0: t0 + 0.2 + k * 0.015, dur: 0.04, r: 1.9, water: 0.12, pig: red, seed: seed * 10 + 3 + k }); }
  if (reflect > 0) {
    Lr.stroke({ pts: arc(10, 0, -1).map(([px, py]) => [px, py + 2 * 0 + 12]), t0: t0 + 0.35, dur: 0.15, r: 5, water: 0.3, pig: scalePig(red, reflect), seed: seed * 10 + 12, taper: [0.1, 0.1], bristle: 0.7 });
    Lr.stroke({ pts: arc(10, -26, -1).map(([px, py]) => [px, py + 12]), t0: t0 + 0.4, dur: 0.15, r: 2.4, water: 0.28, pig: scalePig(red, reflect * 0.8), seed: seed * 10 + 13, taper: [0.1, 0.1], bristle: 0.8 });
  }
  return t0 + 0.6;
}

// light moving on water: short thin glints lifted toward paper white, drifting down a stream's centre line (dir -1: from the far
// end toward us) and scattered across it, each living a few seconds and fading in and out, so the water flows
export function streamGlints(S, t, path, width, { n = 26, speed = 26, seed = 1, amt = 0.55, dir = -1 } = {}) {
  if (amt <= 0.01) return;
  const P = catmull(path, 8, false), T = arcLengths(P).slice(-1)[0], R = rng('glint', seed), groups = [[], [], []];
  for (let i = 0; i < n; i++) {
    const s0 = R(), off = (R() - 0.5) * width * 0.8, life = 2.5 + R() * 2.5, ph = R() * life, len = 18 + R() * 40;
    const cyc = Math.floor((t + ph) / life), u = ((t + ph) % life) / life, sR = rng('glintc', seed * 1000 + i * 37 + cyc);
    const s = (((s0 + sR() * 0.5 + dir * speed * t / T) % 1) + 1) % 1, o = off * (0.6 + 0.8 * sR()), a = Math.sin(Math.PI * u);
    const p = alongPath(P, s), q = alongPath(P, Math.min(1, s + 0.004)), d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / d, ty = (q[1] - p[1]) / d;
    const cx = p[0] - ty * o, cy = p[1] + tx * o;
    groups[Math.min(2, Math.floor(a * 3))].push(thickPoly([[cx - tx * len / 2, cy - ty * len / 2], [cx + tx * len / 2, cy + ty * len / 2]], 1.2 + a));
  }
  groups.forEach((g, k) => g.length && S.knockout(g, { soft: 0.8, thr: 0.35, amt: amt * (k + 0.5) / 3, edge: [0.3, 0.15, 0.05] }));
}
