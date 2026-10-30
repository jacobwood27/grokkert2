// Things that drift, fall and fly, made of painted marks (engine/chars/marks.js), each moving the way the real thing moves. All are pure
// functions of time.
//  - a falling leaf glides side to side like a pendulum: it drops fastest through the middle of each glide and slows (even lifts) at the
//    ends, tilts into its glide, and now and then turns over (its width closing to an edge and opening again)
//  - a petal is lighter: quicker flutter, more spin, more drift on the air
//  - snow is lifted paper (white), irregular flakes in three depths: far flakes small, slow and faint
//  - fireflies wander on slow loops and pulse; dragonflies dart between hover points and hover, wings a blur
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { marks } from './marks.js';

const TAU = Math.PI * 2;
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };

// leaves or petals falling through a box. o: { box: [x0, y0, x1, y1] (where they fall), n, group ('maple' | 'leaf' | 'petal'), seed,
//   wind (px/s), fall (px/s), size, life (s: how long each takes to cross), alpha, tStart (they begin falling from this time) }
export function falling(S, film, t, o) {
  const M = marks(film), R = rng('fall', o.seed ?? 1), [x0, y0, x1, y1] = o.box, n = o.n ?? 20, petal = o.group === 'petal';
  const H = y1 - y0, alpha = o.alpha ?? 1;
  for (let i = 0; i < n; i++) {
    const vy = (o.fall ?? (petal ? 55 : 70)) * (0.7 + 0.6 * R()), life = (H + 80) / vy, ph0 = R() * life, f = (petal ? 0.55 : 0.35) * (0.7 + 0.6 * R());
    const A = (petal ? 22 : 38) * (0.6 + 0.8 * R()), k = petal ? 0.35 : 0.6, wind = (o.wind ?? 20) * (0.6 + 0.8 * R()), phi = R() * TAU, phi2 = R() * TAU;
    const size = (o.size ?? 1) * (0.7 + 0.5 * R()), spin = (petal ? 1.2 : 0.35) * (R() - 0.5), flip = (petal ? 0.9 : 0.35) * (0.6 + 0.8 * R());
    const xs = x0 - 60 + R() * (x1 - x0 + 120), variant = Math.floor(R() * 99), tilt = petal ? 0.5 : 0.7;
    const since = t - (o.tStart ?? -1e9);
    if (since <= 0) continue;
    const age = ((t + ph0) % life + life) % life;
    if (since < age) continue;                                                 // not yet born (they begin from tStart)
    const th = TAU * f * age + phi;
    const x = xs + wind * age + A * Math.sin(th) - wind * life * 0.5;
    const y = y0 - 40 + vy * age + vy * k * Math.sin(2 * th) / (2 * TAU * f);
    const rot = tilt * Math.cos(th) + spin * age + phi2;
    const sy = Math.cos(TAU * flip * age + phi2);                               // turning over: edge-on and back
    const sx = size, syv = size * (Math.abs(sy) < 0.28 ? 0.28 * Math.sign(sy || 1) : sy);
    const fade = smooth(age / 0.4) * smooth((life - age) / 0.6);
    M.draw(S, film.comp, M.pick(o.group, variant), { x, y, rot, sx, sy: syv, a: alpha * fade * (0.55 + 0.45 * Math.abs(sy)) });
  }
}

// snow: flakes of paper white lifted out of the painting, irregular, in three depths
export function snow(S, t, o) {
  const [x0, y0, x1, y1] = o.box, n = o.n ?? 90, R = rng('snow', o.seed ?? 1), a = o.alpha ?? 1, polys = [[], [], []];
  if (a <= 0.01) return;
  for (let i = 0; i < n; i++) {
    const layer = i % 3, sz = [1.6, 2.6, 3.8][layer] * (0.7 + 0.6 * R()), vy = [28, 45, 70][layer] * (0.8 + 0.4 * R());
    const life = (y1 - y0 + 40) / vy, age = ((t + R() * life) % life + life) % life, sw = [8, 16, 26][layer] * (0.6 + 0.8 * R()), f = 0.2 + 0.3 * R(), phi = R() * TAU;
    const x = x0 + R() * (x1 - x0) + sw * Math.sin(TAU * f * age + phi) + (o.wind ?? 8) * age, y = y0 - 20 + vy * age;
    const m = 7, pts = Array.from({ length: m }, (_, k) => { const ang = k / m * TAU, rr = sz * (0.75 + 0.5 * R()); return [x + Math.cos(ang) * rr, y + Math.sin(ang) * rr]; });
    polys[layer].push(pts);
  }
  polys.forEach((P, layer) => P.length && S.knockout(P, { soft: [0.9, 0.7, 0.5][layer], thr: 0.4, amt: a * [0.55, 0.75, 0.9][layer], edge: [0.6, 0.3, 0.15], seed: 30 + layer }));
}

// fireflies: warm points of light on slow loops that pulse (lifted paper with a painted warm glow)
export function fireflies(S, film, t, o) {
  const M = marks(film), R = rng('ffly', o.seed ?? 1), [x0, y0, x1, y1] = o.box, n = o.n ?? 12, a = o.alpha ?? 1, lights = [];
  if (a <= 0.01) return;
  for (let i = 0; i < n; i++) {
    const cx = x0 + R() * (x1 - x0), cy = y0 + R() * (y1 - y0), ax = 30 + 60 * R(), ay = 15 + 30 * R(), fx = 0.07 + 0.1 * R(), fy = 0.11 + 0.1 * R(), p1 = R() * TAU, p2 = R() * TAU;
    const x = cx + ax * Math.sin(TAU * fx * t + p1) + 8 * Math.sin(t * 1.9 + p2), y = cy + ay * Math.sin(TAU * fy * t + p2) + 5 * Math.sin(t * 2.7 + p1);
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * (1.4 + R()) + p1), 3);
    if (pulse < 0.03) continue;
    M.draw(S, film.comp, 'glow', { x, y, sx: 1.2 + pulse, sy: 1.2 + pulse, a: a * pulse * 0.6 });
    lights.push(ellipse(x, y, 2.2, 2.2, 8));
  }
  if (lights.length) S.knockout(lights, { soft: 1.2, thr: 0.35, amt: a * 0.8, edge: [0.3, 0.1, 0.05], seed: 41 });
}

// a dragonfly: darts between hover points (quick, eased), hovers with a slight bob; body turned along its way; two pairs of wings, a blur
export function dragonfly(S, film, t, o) {
  const M = marks(film), R = rng('dfly', o.seed ?? 1), pts = o.points, n = pts.length, hover = o.hover ?? 1.1, dart = o.dart ?? 0.32, a = o.alpha ?? 1;
  if (a <= 0.01) return;
  const period = n * (hover + dart), u = ((t + (o.phase ?? 0)) % period + period) % period, k = Math.floor(u / (hover + dart)), v = u - k * (hover + dart);
  const A = pts[k % n], B = pts[(k + 1) % n], e = v < hover ? 0 : smooth((v - hover) / dart);
  const x = lerp(A[0], B[0], e) + (1 - e) * 3 * Math.sin(t * 7.3 + k), y = lerp(A[1], B[1], e) + (1 - e) * 4 * Math.sin(t * 5.1 + k * 2);
  const dir = Math.sign(B[0] - A[0]) || 1, s = o.size ?? 1;
  for (const [ang, off, sc] of [[-0.35, 1, 1], [0.3, -2, 0.9]]) for (const ph of [0, 0.5]) {
    const flap = 0.3 + 0.7 * Math.abs(Math.sin(TAU * 21 * t + ph * Math.PI + ang));
    for (const side of [-1, 1]) M.draw(S, film.comp, 'dfWing', { x: x + dir * off * s, y: y - 1 * s, rot: side * (Math.PI / 2 - 0.25) + ang * side * dir, sx: s * sc * flap, sy: s, a: a * 0.5 });
  }
  M.draw(S, film.comp, 'dfBody', { x, y, rot: 0.08 * Math.sin(t * 3), sx: s * dir, sy: s, a });
}

// a petal's flutter on its way down, added to any path a scene gives it: the glide side to side, the drop fastest mid-glide, the tilt
// into the glide, and the petal turning over now and then
export function flutter(u, seed, { A = 16, f = 0.65, vy = 50, k = 0.35 } = {}) {
  const R = rng('flut', seed), phi = R() * TAU, f2 = f * (0.7 + 0.6 * R()), th = TAU * f2 * u + phi, spin = (R() - 0.5) * 1.4, r0 = R() * TAU;
  const ft = 0.7 + 0.7 * R(), p2 = R() * TAU;
  return { dx: A * Math.sin(th), dy: vy * k * Math.sin(2 * th) / (2 * TAU * f2), rot: r0 + 0.5 * Math.cos(th) + spin * u, turn: Math.cos(TAU * ft * u + p2) };
}
// draw petals: list of [x, y, size (half-length), rot, turn (-1..1: which side shows, and how much of it), id]
export function drawPetals(S, film, list, a = 1) {
  const M = marks(film);
  for (const [x, y, s, rot, turn, id] of list) {
    const sy = Math.abs(turn) < 0.3 ? 0.3 * Math.sign(turn || 1) : turn;
    M.draw(S, film.comp, M.pick('petal', id), { x, y, rot, sx: s / 8, sy: (s / 8) * sy, a: a * (0.55 + 0.45 * Math.abs(turn)) });
  }
}
