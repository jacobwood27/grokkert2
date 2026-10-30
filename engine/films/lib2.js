// Shared pieces for the v2 concept films: narration timing, eased motion, clean rock silhouettes, washes laid in rows,
// and faces that act on the words. Everything here aims for smooth, deliberate results: no random jitter in shapes,
// eased timing everywhere, clean ink.
import { lerp, clamp01, ellipse, chaikin } from '../shapes.js';

export const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const ease5 = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const between = (t, a, b) => ease((t - a) / (b - a));
export const blinkAt = (t, times) => times.reduce((o, b) => o * (1 - ease(1 - Math.abs(t - b - 0.06) / 0.07)), 1);

// word times for narration lines placed at absolute times: W.N01.lovely = seconds
export async function loadWords(lines) {
  const sel = await (await fetch('/gen/voices/selected.json')).json();
  const W = {};
  for (const [id, t0] of Object.entries(lines)) {
    const v = sel[id], d = (W[id] = {});
    for (const x of v.words) { const w = x[0].toLowerCase().replace(/[^a-z]/g, ''); if (!(w in d)) d[w] = t0 - v.lead + x[1]; }
    d._end = t0 - v.lead + v.dur;
  }
  return W;
}

// how open a speaker's mouth is (0..1) while they say a line, from the recorded voice's loudness (gen/voices/mouth.json); lines: {id: t0}
export async function loadMouth(lines) {
  const [sel, env] = await Promise.all([fetch('/gen/voices/selected.json').then(r => r.json()), fetch('/gen/voices/mouth.json').then(r => r.json())]);
  const fns = {};
  for (const [id, t0] of Object.entries(lines)) if (env[id]) {
    const e = env[id], s0 = t0 - sel[id].lead;
    fns[id] = t => { const x = (t - s0) * e.fps, i = Math.floor(x); return i < 0 || i >= e.env.length - 1 ? 0 : lerp(e.env[i], e.env[i + 1], x - i); };
  }
  return (id, t) => (fns[id] ? fns[id](t) : 0);
}

// ?sim.gran=0.2 ... override sim params for quick look tests
export function simOverrides() {
  const o = {};
  for (const [k, v] of new URLSearchParams(location.search)) if (k.startsWith('sim.')) o[k.slice(4)] = parseFloat(v);
  return o;
}

// monotone cubic interpolation (no overshoot) through (xs, ys)
export function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = clamp01((x - xs[i]) / h), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}
// keys: [t, x, y, zoom]
export function cameraPath(keys) {
  const T = keys.map(k => k[0]);
  const fx = monotone(T, keys.map(k => k[1])), fy = monotone(T, keys.map(k => k[2])), fz = monotone(T, keys.map(k => k[3]));
  return t => ({ x: fx(t), y: fy(t), zoom: fz(t) });
}

// rock silhouettes: a smooth dome on a flat base through designed control points (fractions of w and h), rounded by chaikin.
// r = { x, y (bottom center), w, h }
export const ROCK_GIRL = [[-0.5, 0], [-0.55, -0.2], [-0.52, -0.5], [-0.36, -0.82], [-0.1, -0.99], [0.18, -0.98], [0.4, -0.8], [0.52, -0.5], [0.53, -0.18], [0.49, 0]];
export const ROCK_BOY = [[-0.5, 0], [-0.54, -0.26], [-0.47, -0.62], [-0.3, -0.9], [-0.04, -1.0], [0.26, -0.96], [0.45, -0.74], [0.54, -0.42], [0.53, -0.12], [0.5, 0]];
export const ROCK_BABY = [[-0.5, 0], [-0.52, -0.38], [-0.36, -0.82], [-0.06, -1.0], [0.26, -0.92], [0.46, -0.6], [0.5, 0]];
export function rockShape(r, ctrl) {
  const top = chaikin(ctrl.map(([u, v]) => [r.x + u * r.w, r.y + v * r.h]), 2, false);
  return top;                                        // open curve from bottom-left over the crown to bottom-right; the base closes it
}

// a wash laid in overlapping rows inside a shape, graded from the first row's pigment to the last's
const mixPig = (a, b, u) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = lerp(a[n] || 0, b[n] || 0, u); return o; };
// fadeFrom: past this fraction of the rows the pigment thins to nothing (clear water below), so a wash can end in mist, never at a line
export function fill(Lr, poly, { t0, dur, r, water, pig, pigLast = pig, waterLast = water, seed, gap = 1.05, wobble = 0, bristle, rowDur = 0.4, x0, x1, rough, fadeFrom = 1, yTo }) {
  const ys = poly.map(p => p[1]), xs = poly.map(p => p[0]);
  const yA = Math.min(...ys) + r * 0.45, yB = yTo ?? Math.max(...ys) - r * 0.25;     // yTo: rows stop here; the shape may reach further
  const rows = Math.max(1, Math.ceil((yB - yA) / (r * gap)) + 1);
  const xa = x0 ?? Math.min(...xs) - r, xb = x1 ?? Math.max(...xs) + r;
  for (let i = 0; i < rows; i++) {
    const u = rows === 1 ? 0 : i / (rows - 1), y = lerp(yA, yB, u);
    const mid = [lerp(xa, xb, 0.5), y + wobble * Math.sin(i * 1.9 + seed)];
    const pts = i % 2 === 0 ? [[xa, y], mid, [xb, y]] : [[xb, y], mid, [xa, y]];
    const fk = u <= fadeFrom ? 1 : Math.pow(Math.max(0, 1 - (u - fadeFrom) / Math.max(1e-6, 1 - fadeFrom)), 2);
    const pg = mixPig(pig, pigLast, Math.min(1, u / Math.max(fadeFrom, 1e-6))); for (const k in pg) pg[k] *= fk;
    const st = { pts, t0: t0 + (dur - rowDur) * u, dur: rowDur, r, water: lerp(water, waterLast, u), pig: pg, seed: seed + i,
      taper: [0.02, 0.02], mask: poly };
    if (bristle !== undefined) st.bristle = bristle;
    if (rough !== undefined) st.rough = rough;
    Lr.stroke(st);
  }
}
export function fillV(Lr, poly, { t0, dur, r, water, pig, pigLast = pig, seed, gap = 0.8, rowDur = 0.3 }) {
  const ys = poly.map(p => p[1]), xs = poly.map(p => p[0]);
  const xA = Math.min(...xs) + r * 0.4, xB = Math.max(...xs) - r * 0.4, y0 = Math.min(...ys) - r, y1 = Math.max(...ys) + r;
  const cols = Math.max(1, Math.ceil((xB - xA) / (r * gap)) + 1);
  for (let i = 0; i < cols; i++) {
    const u = cols === 1 ? 0 : i / (cols - 1), x = lerp(xA, xB, u);
    Lr.stroke({ pts: i % 2 ? [[x, y1], [x, y0]] : [[x, y0], [x, y1]], t0: t0 + (dur - rowDur) * u, dur: rowDur, r, water, pig: mixPig(pig, pigLast, u), seed: seed + i,
      taper: [0.02, 0.02], mask: poly });
  }
}
export const ridgePoly = (pts, bottom) => [...pts, [pts[pts.length - 1][0], bottom], [pts[0][0], bottom]];

// two drops of pink into a rock's cheeks: clear water first, then the color blooms into it
export function blush(Lr, rk, t, amt, seed, { ex = [-0.22, 0.2], y = 0.42, pig = 'enji' } = {}) {
  ex.forEach((dx, k) => {
    const at = [rk.x + dx * rk.w * 1.25, rk.y - rk.h * y];
    Lr.drop({ at, t: t - 0.22 + k * 0.06, r: rk.w * 0.1, water: 0.35, pig: {}, seed: seed + k });
    Lr.drop({ at, t: t + k * 0.06, r: rk.w * 0.05, water: 0.05, pig: { [pig]: amt }, seed: seed + 5 + k });
  });
}

// ink eyes (and a mouth): st = { alpha, open 0..1, lookX, lookY, happy, mouth 0..1 }; geo = { ey, dx, er } as fractions of the rock
export function drawFace(S, rk, st, geo, seed, style = {}) {
  if (!st || st.alpha <= 0.001) return;
  const rot = st.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
  const R = ([x, y]) => (rot ? [rk.x + (x - rk.x) * cr - (y - rk.y) * sr, rk.y + (x - rk.x) * sr + (y - rk.y) * cr] : [x, y]);
  const er = rk.w * geo.er, y = rk.y - rk.h * geo.ey + (st.lookY || 0) * er * 0.8, dx = rk.w * geo.dx, alpha = st.alpha;
  const mix = style.mix || { sumi: 1 }, lw = style.lw ?? 3.0;
  const strokes = [], holes = [];
  for (const sx of [-1, 1]) {
    const cx = rk.x + sx * dx + (st.lookX || 0) * er * 2.0;
    if (st.happy) strokes.push({ pts: [[cx - er * 1.4, y + 2], [cx, y - er * 1.1], [cx + er * 1.4, y + 2]], w: lw, seed: seed + sx, start: 'taper', end: 'taper', dry: 0 });
    else if (st.open < 0.5) strokes.push({ pts: [[cx - er * 1.3, y], [cx, y + er * 0.5], [cx + er * 1.3, y]], w: lw * 0.85, seed: seed + sx, start: 'taper', end: 'taper', dry: 0 });
    else {
      strokes.push({ pts: [[cx, y - er * 0.55], [cx, y + er * 0.55]], w: er, seed: seed + sx + 3, start: 'blunt', end: 'blunt', dry: 0 });
      holes.push(ellipse(cx - er * 0.3, y - er * 0.4, er * 0.3, er * 0.3, 10));
    }
  }
  strokes.forEach(s => { s.pts = s.pts.map(R); });
  S.ink(strokes, { mix, dens: (style.dens ?? 1.6) * alpha, bleed: 0.3, bleedW: 1.0, rough: 0.04, kasure: 0, core: 0.1, striate: 0, seed });
  if (holes.length) S.knockout(holes.map(h => h.map(R)), { soft: 0.5, thr: 0.5, amt: 0.95 * alpha, edge: [0.2, 0.1, 0.05] });
  if (st.mouth > 0.02) {
    const mx = rk.x + (st.lookX || 0) * er * 1.6, my = rk.y - rk.h * geo.ey + rk.h * 0.2;
    S.wash({ polys: [ellipse(mx, my, er * 1.05, er * (0.18 + 0.85 * st.mouth), 16).map(R)] }, { mix: { sumi: 1, enji: 0.25 }, dens: 1.1 * alpha, soft: 0.4,
      edge: [0.2, 0.1, 0.05], edgeScale: [10, 4, 2], rim: 0.3, rimW: 0.6, seed: seed + 20 });
  }
}

// a rock that moves as a whole (its own sim layer): pose = { dx, dy, sx, sy, rot } about its base centre
export function posed(rk, pose) {
  return { pivot: [rk.x, rk.y], offset: [pose.dx || 0, pose.dy || 0], rot: pose.rot || 0, sx: pose.sx || 1, sy: pose.sy || 1 };
}
export function posePoint(rk, pose, [x, y]) {
  const c = Math.cos(pose.rot || 0), s = Math.sin(pose.rot || 0), ux = (x - rk.x) * (pose.sx || 1), uy = (y - rk.y) * (pose.sy || 1);
  return [rk.x + (pose.dx || 0) + ux * c - uy * s, rk.y + (pose.dy || 0) + ux * s + uy * c];
}
// the rock as the face sees it after the pose (position and size; the tilt is passed on as st.rot)
export function posedRock(rk, pose) {
  return { x: rk.x + (pose.dx || 0), y: rk.y + (pose.dy || 0), w: rk.w * (pose.sx || 1), h: rk.h * (pose.sy || 1) };
}

// the standard acting for the opening line: each rock wakes after it is painted, she looks to him when he is named,
// he looks to her once awake; both smile on "much"
export function n01Faces(t, W, { moWake, faWake, moBlinks = [], faBlinks = [] }) {
  const w = W.N01, happy = t > w.much + 0.15;
  const mo = t < moWake ? null : { alpha: clamp01((t - moWake) / 0.25), open: between(t, moWake + 0.05, moWake + 0.25), lookY: 0, happy, mouth: 0,
    lookX: lerp(0.15, -0.8, between(t, w.wonderful, w.wonderful + 0.6)) };
  const fa = t < faWake ? null : { alpha: clamp01((t - faWake) / 0.25), open: between(t, faWake + 0.05, faWake + 0.25), lookY: 0, happy, mouth: 0,
    lookX: lerp(0.2, 0.8, between(t, faWake + 0.1, faWake + 0.6)) };
  if (mo) mo.open *= blinkAt(t, moBlinks);
  if (fa) fa.open *= blinkAt(t, faBlinks);
  return { mo, fa };
}
