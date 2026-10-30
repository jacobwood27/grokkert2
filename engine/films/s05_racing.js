// Scene 5 — "with singular focus, he raced through his life." One page of an album, four small paintings in its corners, one per
// season. The camera flies from one to the next as each paints itself, and Grokkert is already there, busy helping; he grows a little
// each season:
//  spring: a pebble child's kite is caught in a blossoming cherry. Grokkert hops over and bumps the trunk; the blossom showers down and
//    the kite comes fluttering down to the child
//  summer: a stream runs down toward us; Grokkert sits in the middle of it as a stepping stone, and an old mossy rock crosses from one
//    bank to the other by way of his crown, then turns and bows
//  autumn: he pushes a fallen cosmos back upright
//  winter: deep snow at dusk; he ploughs a path through it, and a line of tiny pebbles follows him home to a lit window
// At the end the camera pulls back and the whole page of his life is there.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, loadWords, simOverrides, cameraPath, blinkAt, fill } from './lib2.js';
import { RockActor, GROK_KID, rockPolyPts, hop, hops, breathe, flowerMass, foliage, paintTree } from './lib3.js';
import { flutter, drawPetals, falling, snow } from '../chars/particles.js';
import { marks } from '../chars/marks.js';
import { kite } from '../props.js';

const DUR = 15.5;
const LINES = { N12: 2.0 };
let W = null, L = null, G = [], OLD = null, KID = null, TINY = [];
// quadrant centres (world): spring TL, summer TR, autumn BR, winter BL
const Q = { sp: [480, 290], su: [1440, 290], au: [1440, 830], wi: [480, 830] };
const T = { sp: 0.9, su: 3.5, au: 6.8, wi: 9.8, out: 12.2 };        // when the camera arrives at each

const sizes = [1.1, 1.25, 1.4, 1.55];
function grok(i) { const k = sizes[i]; return { ...GROK_KID, w: 122 * k, h: 92 * k, poly: GROK_KID.poly.map(([x, y]) => [x * k, y * k]), seed: 1300 + i }; }
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };

// each little painting: clear water laid over the sky's patch and the ground's patch, colour dropped into the wet so it runs soft,
// a line of white paper left between them for the horizon, and the edges left ragged and open (a vignette on the page)
function vignette(Lr, [cx, cy], t0, sky, ground, seed, horizon = 40) {
  const R = rng('vig', seed), w = 430, k2 = p => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, v * 1.9]));
  const wet = (pts, t, r, s) => Lr.stroke({ pts, t0: t, dur: 0.16, r, water: 0.72, pig: {}, seed: s, taper: [0.3, 0.3], bristle: 0 });
  wet([[cx - w, cy - 190], [cx - w * 0.3, cy - 205], [cx + w * 0.3, cy - 185], [cx + w, cy - 200]], t0, 64, seed);
  wet([[cx + w * 0.95, cy - 95], [cx + w * 0.3, cy - 82], [cx - w * 0.3, cy - 100], [cx - w * 0.95, cy - 88]], t0 + 0.06, 62, seed + 1);
  for (let k = 0; k < 6; k++) Lr.drop({ at: [cx - w * 0.85 + k * w * 0.34, cy - 205 + (k % 2) * 34 + R() * 20], t: t0 + 0.16 + k * 0.025, r: 46 + R() * 16, water: 0.3, pig: k2(sky), seed: seed + 10 + k });
  wet([[cx - w, cy + horizon + 55], [cx, cy + horizon + 45], [cx + w, cy + horizon + 60]], t0 + 0.2, 62, seed + 2);
  wet([[cx + w * 0.95, cy + horizon + 150], [cx, cy + horizon + 160], [cx - w * 0.95, cy + horizon + 145]], t0 + 0.26, 58, seed + 3);
  for (let k = 0; k < 6; k++) Lr.drop({ at: [cx - w * 0.85 + k * w * 0.34, cy + horizon + 70 + (k % 2) * 70 + R() * 20], t: t0 + 0.34 + k * 0.025, r: 44 + R() * 14, water: 0.3, pig: k2(ground), seed: seed + 20 + k });
}

// ---- spring
// spring: he hops to the foot of the cherry, under the kite, crouches and jumps: his crown knocks the kite free and the blossom showers
// down; he lands with the kite on his head, hops over beside the child and tips it into its arms
const SP = { kid: [Q.sp[0] + 70, Q.sp[1] + 128], trunk: [Q.sp[0] - 150, Q.sp[1] + 128], kite0: [Q.sp[0] - 95, Q.sp[1] - 118], under: 1.2, jump: 1.42, bump: 1.73,
  down: 2.05, give1: 2.5, land: 2.78 };
const SP_H = 92 * 1.1;                                                                // (his height in this vignette)
const spGrok = t => {
  const gy = SP.trunk[1], xu = SP.kite0[0] + 8;
  if (t < SP.jump - 0.14) return hops(t, [[0.25, Q.sp[0] + 360, gy], [0.75, Q.sp[0] + 170, gy], [SP.under, xu, gy]], 38);
  if (t < SP.down + 0.1) return hop(t, SP.jump, SP.down, [xu, gy], [xu, gy], 124, 0);
  return hops(t, [[SP.down, xu, gy], [SP.give1, SP.kid[0] - 100, gy]], 26);
};
// ---- summer: the stream comes down toward us between two banks
const SU = { cross: [3.85, 4.4, 4.85, 5.4], left: [Q.su[0] - 255, Q.su[1] + 150], right: [Q.su[0] + 250, Q.su[1] + 150], mid: [Q.su[0] - 5, Q.su[1] + 158] };
const streamAt = u => [lerp(Q.su[0] + 45, Q.su[0] - 12, u), lerp(Q.su[1] + 22, Q.su[1] + 225, u), lerp(22, 175, Math.pow(u, 1.2))];   // centre x, y, half-width
// ---- winter: the path home
// (the little ones wait at the left, deep in snow; he starts just ahead of them and ploughs toward the house in three pushes)
const WI = { y: Q.wi[1] + 132, x0: Q.wi[0] - 330, g0: Q.wi[0] - 185, x1: Q.wi[0] + 110, home: [Q.wi[0] + 300, Q.wi[1] + 64] };
const pushes = [[9.95, 10.45], [10.65, 11.15], [11.35, 11.85]];
const wiGrokX = t => { let x = WI.g0; const step = (WI.x1 - WI.g0) / pushes.length;
  pushes.forEach(([a, b]) => { x += step * smooth((t - a) / (b - a)); }); return x; };
const kidX = (i, t) => Math.max(WI.x0 - i * 30, wiGrokX(t - 0.35 - i * 0.14) - 118 - i * 34);

function paint(Lr) {
  const R = rng('s05');
  // spring: pale blue sky, a blossoming cherry, azaleas along the ground, a stone lantern
  const [sx, sy] = Q.sp;
  vignette(Lr, [sx, sy], -0.6, { ai: 0.2, turq: 0.08, enji: 0.03 }, { kusa: 0.07, too: 0.05 }, 5100);
  Lr.dry(-0.1, 0.2, 40);
  paintTree(Lr, 0.0, [[SP.trunk[0] + 8, SP.trunk[1] + 8], [SP.trunk[0] - 8, sy + 40], [SP.trunk[0] + 6, sy - 40], [SP.trunk[0] - 10, sy - 110]],
    [[[SP.trunk[0] - 4, sy - 40], [sx - 260, sy - 110], [sx - 330, sy - 160]], [[SP.trunk[0] + 2, sy - 60], [sx - 60, sy - 140], [sx + 20, sy - 170]]], { r: 9, seed: 5110 });
  foliage(Lr, [[sx - 280, sy - 170, 70], [sx - 150, sy - 150, 85], [sx - 40, sy - 175, 60], [sx - 210, sy - 90, 55], [sx - 90, sy - 100, 50], [sx - 340, sy - 110, 45]], 0.25,
    { colors: [{ enji: 0.5 }, { enji: 0.32, too: 0.03 }, { enji: 0.2 }, { enji: 0.62, shu: 0.05 }], seed: 5120, size: [8, 15] });
  flowerMass(Lr, sx + 330, sy + 120, 120, 70, 0.4, { n: 12, seed: 5140, dur: 0.4, colors: [{ enji: 0.6, shu: 0.05 }, { enji: 0.4 }, { too: 0.5 }, { enji: 0.75 }] });
  flowerMass(Lr, sx - 300, sy + 175, 250, 60, 0.45, { n: 22, seed: 5150, dur: 0.5, colors: [{ enji: 0.75 }, { enji: 0.45, shu: 0.1 }, { too: 0.55 }, { enji: 0.3, ai: 0.05 }] });
  flowerMass(Lr, sx + 230, sy + 180, 240, 55, 0.55, { n: 20, seed: 5151, dur: 0.5, colors: [{ enji: 0.6 }, { too: 0.65 }, { shu: 0.35, enji: 0.3 }, { ai: 0.3, enji: 0.25 }] });
  flowerMass(Lr, sx + 390, sy + 120, 90, 50, 0.6, { n: 8, seed: 5152, dur: 0.4, colors: [{ enji: 0.55 }, { too: 0.6 }] });
  // summer: deep sky; the stream winding down toward us between green banks; reeds, lily pads, hydrangeas
  const [ux, uy] = Q.su;
  vignette(Lr, [ux, uy], T.su - 0.95, { ai: 0.36, turq: 0.16 }, { kusa: 0.2, too: 0.1 }, 5200, 20);
  Lr.dry(T.su - 0.45, 0.2, 40);
  const sEdge = side => Array.from({ length: 11 }, (_, i) => { const [x, y, w] = streamAt(side > 0 ? 1 - i / 10 : i / 10); return [x + side * w, y]; });
  const streamPoly = [...sEdge(-1), ...sEdge(1)];
  fill(Lr, streamPoly, { t0: T.su - 0.4, dur: 0.35, r: 20, gap: 0.8, water: 0.5, pig: { ai: 0.24, turq: 0.12 }, pigLast: { ai: 0.36, turq: 0.12, sumi: 0.02 }, seed: 5210, rowDur: 0.12 });
  [-1, 1].forEach((side, c) => Lr.stroke({ pts: sEdge(side).map(([x, y]) => [x - side * 4, y]), t0: T.su - 0.05 + c * 0.04, dur: 0.18, r: 5, water: 0.25, pig: { ai: 0.35, kusa: 0.15 }, seed: 5218 + c, taper: [0.3, 0.1] }));
  for (let i = 0; i < 9; i++) { const u = 0.08 + i * 0.1, [x, y, w] = streamAt(u), [x2, y2] = streamAt(u + 0.05), o = (i % 3 - 1) * 0.45 * w;     // light along the flow
    Lr.lift({ poly: [[x + o - 1.5, y], [x2 + o, y2], [x + o + 1.5, y]], t: T.su + 0.05 + i * 0.01, dur: 0.1, amt: 0.65, soft: 1.5 }); }
  [-1, 1].forEach((side, c) => { for (let i = 0; i < 6; i++) { const u = 0.35 + i * 0.1, [x, y, w] = streamAt(u), bx = x + side * (w + 18 + R() * 30), h = 50 + R() * 60, lean = side * (8 + R() * 14);
    Lr.stroke({ pts: [[bx, y + 12], [bx + lean * 0.35, y + 12 - h * 0.55], [bx + lean, y + 12 - h]], t0: T.su - 0.2 + c * 0.05 + i * 0.012, dur: 0.1, r: 2.3, water: 0.2, pig: { kusa: 0.55, ai: 0.18 }, seed: 5230 + c * 9 + i, taper: [0.1, 0.9] }); } });
  [[0.18, -0.35], [0.34, 0.4], [0.5, -0.5]].forEach(([u, off], i) => { const [x, y, w] = streamAt(u);
    Lr.drop({ at: [x + off * w, y + 6], t: T.su - 0.1 + i * 0.05, r: 14 + u * 8, water: 0.2, pig: { kusa: 0.45, ai: 0.1 }, seed: 5250 + i });
    flowerMass(Lr, x + off * w, y, 16, 9, T.su + 0.1 + i * 0.1, { n: 3, seed: 5260 + i, dur: 0.3, greenFirst: false, colors: [{ enji: 0.55 }, { enji: 0.35, too: 0.05 }] }); });
  flowerMass(Lr, ux - 330, uy + 190, 200, 60, T.su + 0.0, { n: 20, seed: 5270, dur: 0.5, colors: [{ ai: 0.5, turq: 0.1 }, { ai: 0.35, enji: 0.3 }, { enji: 0.45, ai: 0.1 }, { turq: 0.35, ai: 0.2 }] });
  flowerMass(Lr, ux + 330, uy + 190, 200, 60, T.su + 0.1, { n: 20, seed: 5271, dur: 0.5, colors: [{ ai: 0.5, turq: 0.1 }, { ai: 0.35, enji: 0.3 }, { enji: 0.4, ai: 0.12 }] });
  // autumn: amber sky, maples in flame, a field of cosmos (one fallen: he rights it)
  const [ax, ay] = Q.au;
  vignette(Lr, [ax, ay], T.au - 0.95, { too: 0.22, shu: 0.06, enji: 0.04 }, { too: 0.16, shu: 0.05, kusa: 0.05 }, 5300);
  Lr.dry(T.au - 0.45, 0.2, 40);
  [[ax - 330, ay + 60], [ax + 300, ay + 50]].forEach(([x, y], i) => Lr.stroke({ pts: [[x, y], [x + 6, y - 110], [x - 4, y - 210]], t0: T.au - 0.4 + i * 0.05, dur: 0.15, r: 7, water: 0.22, pig: { sumi: 1.2, enji: 0.1 }, seed: 5305 + i, taper: [0.05, 0.7] }));
  foliage(Lr, [[ax - 330, ay - 180, 100], [ax + 300, ay - 200, 110], [ax - 40, ay - 230, 70]], T.au - 0.3, { colors: [{ shu: 0.45, enji: 0.25 }, { too: 0.5, shu: 0.15 }, { enji: 0.5, shu: 0.1 }], seed: 5310, size: [12, 22] });
  flowerMass(Lr, ax - 200, ay + 150, 300, 70, T.au + 0.1, { n: 24, seed: 5330, dur: 0.5, colors: [{ enji: 0.55 }, { enji: 0.35, shu: 0.05 }, { enji: 0.25 }, { too: 0.5 }] });
  flowerMass(Lr, ax + 360, ay + 150, 180, 60, T.au + 0.2, { n: 14, seed: 5331, dur: 0.5, colors: [{ too: 0.7 }, { shu: 0.4, too: 0.3 }, { enji: 0.5 }] });
  // winter: dusk; a snowy pine, a little house with a lit window, blue shadows in the snow
  const [wx, wy] = Q.wi;
  vignette(Lr, [wx, wy], T.wi - 0.95, { ai: 0.18, enji: 0.05, sumi: 0.03 }, { ai: 0.05 }, 5400, 60);
  Lr.dry(T.wi - 0.45, 0.2, 40);
  Lr.stroke({ pts: [[wx - 380, wy + 90], [wx - 372, wy - 60], [wx - 385, wy - 230]], t0: T.wi - 0.4, dur: 0.2, r: 8, water: 0.22, pig: { sumi: 1.2, taisha: 0.1 }, seed: 5420, taper: [0.05, 0.6] });
  foliage(Lr, [[wx - 378, wy - 190, 55], [wx - 378, wy - 100, 70], [wx - 378, wy - 10, 85]], T.wi - 0.3, { colors: [{ kusa: 0.45, ai: 0.25, sumi: 0.05 }, { kusa: 0.35, ai: 0.3 }], seed: 5425, size: [9, 16] });
  const [hx, hy] = WI.home;                                                     // the house: warm walls, a dark roof capped with snow, a lit window
  const walls = [[hx - 58, hy], [hx + 58, hy], [hx + 58, hy + 62], [hx - 58, hy + 62]], roof = [[hx - 80, hy + 4], [hx, hy - 48], [hx + 80, hy + 4], [hx + 70, hy + 10], [hx, hy - 34], [hx - 70, hy + 10]];
  fill(Lr, walls, { t0: T.wi - 0.3, dur: 0.12, r: 18, water: 0.3, pig: { taisha: 0.14, too: 0.1, stone: 0.08 }, seed: 5450, rowDur: 0.06 });
  fill(Lr, roof, { t0: T.wi - 0.18, dur: 0.1, r: 10, water: 0.25, pig: { sumi: 0.55, ai: 0.25 }, seed: 5451, rowDur: 0.05 });
  Lr.lift({ poly: [[hx - 74, hy - 2], [hx, hy - 50], [hx + 74, hy - 2], [hx + 62, hy - 2], [hx, hy - 40], [hx - 62, hy - 2]], t: T.wi, dur: 0.1, amt: 0.85, soft: 2 });
  Lr.drop({ at: [hx + 20, hy + 30], t: T.wi - 0.05, r: 12, water: 0.12, pig: { too: 0.95, shu: 0.3 }, seed: 5452 });
  Lr.stroke({ pts: [[hx + 20, hy + 20], [hx + 20, hy + 40]], t0: T.wi + 0.05, dur: 0.04, r: 1.2, water: 0.1, pig: { sumi: 0.9 }, seed: 5453 });
  Lr.stroke({ pts: [[hx + 10, hy + 30], [hx + 30, hy + 30]], t0: T.wi + 0.08, dur: 0.04, r: 1.2, water: 0.1, pig: { sumi: 0.9 }, seed: 5454 });
  Lr.stroke({ pts: [[wx - 330, wy + 175], [wx, wy + 168], [wx + 330, wy + 180]], t0: T.wi - 0.1, dur: 0.25, r: 14, water: 0.3, pig: { ai: 0.1, enji: 0.03 }, seed: 5440, taper: [0.2, 0.2] });
  flowerMass(Lr, WI.home[0] - 100, WI.home[1] + 52, 70, 40, T.wi, { n: 8, seed: 5430, dur: 0.4, colors: [{ shu: 0.35, enji: 0.6 }, { enji: 0.8 }], greens: { kusa: 0.55, ai: 0.25, sumi: 0.05 } });
}

// ---- overlays
// the kite: a paper diamond on two sticks, red and yellow with a blue band, a tail of little bows
// where the kite is: caught in the blossom until his crown knocks it free; it tumbles onto his head as he comes down and rides there
// while he hops over, then he tips it off into the child's arms
function kitePose(t) {
  const [x0, y0] = SP.kite0;
  if (t < SP.bump) return { x: x0, y: y0, rot: -0.5 + 0.03 * Math.sin(t * 5) };
  const gp = spGrok(t), top = [gp.x - 6, gp.y - SP_H * (gp.sy ?? 1) - 22];
  if (t < SP.give1 + 0.05) {
    const u = clamp01((t - SP.bump) / 0.2), e = u * u * (3 - 2 * u), wob = 0.14 * Math.sin((t - SP.bump) * 10) * (1 - clamp01((t - SP.bump) / 0.7));
    return { x: lerp(x0, top[0], e), y: lerp(y0, top[1], e), rot: lerp(-0.5, 1.1, e) + wob };
  }
  const u = clamp01((t - SP.give1 - 0.05) / (SP.land - SP.give1 - 0.05)), e = u * u * (3 - 2 * u), [x1, y1] = [SP.kid[0] + 26, SP.kid[1] - 34];
  return { x: lerp(top[0], x1, e), y: lerp(top[1], y1, e) - 34 * Math.sin(Math.PI * u), rot: lerp(1.1, -0.25, e) };
}
// the blossom shaken loose when he bumps the trunk: a burst from the crown, drifting down
const BLOSSOM = Array.from({ length: 34 }, (_, i) => { const R = rng('blossom05', i); return { x: Q.sp[0] - 330 + R() * 330, y: Q.sp[1] - 200 + R() * 120, v: 45 + R() * 55, d: R() * 0.25, s: 4 + R() * 3.5 }; });
function blossom(S, t) {
  const u0 = t - SP.bump; if (u0 <= 0) return;
  const pet = [];
  BLOSSOM.forEach((b, i) => { const u = u0 - b.d; if (u <= 0) return; const fl = flutter(u, 5700 + i, { vy: b.v, A: 14 });
    const y = b.y + b.v * u + fl.dy; if (y > Q.sp[1] + 175) return;
    pet.push([b.x + fl.dx + 25 * u, y, b.s, fl.rot, fl.turn, i]); });
  drawPetals(S, FILM, pet, 0.85 * (1 - between(t, T.su - 0.6, T.su)));
}
// the cosmos, fallen and then righted (an overlay stem and flower that rotates about its root)
function cosmos(S, t) {
  const [ax, ay] = Q.au, root = [ax + 170, ay + 95], tp = T.au + 1.3, u = t - tp;
  let ang = -1.35;
  if (u > 0) { const k = Math.min(1, u / 0.55), e = 1 - Math.pow(1 - k, 3); ang = lerp(-1.35, 0, e) + (u > 0.55 ? 0.16 * Math.exp(-(u - 0.55) * 4) * Math.sin((u - 0.55) * 14) : 0); }
  const bend = 0.12 * Math.sin(ang * 2);
  const tip = [root[0] + Math.sin(ang) * 120, root[1] - Math.cos(ang) * 120];
  const mid = [root[0] + Math.sin(ang + bend) * 60 + 5, root[1] - Math.cos(ang + bend) * 60];
  S.ink([{ pts: [root, mid, tip], w: 2.2, seed: 5500, start: 'blunt', end: 'taper', dry: 0.2 }], { mix: { kusa: 0.8, ai: 0.2 }, dens: 1, bleed: 0.3, bleedW: 1.2, rough: 0.1, seed: 5500 });
  marks(FILM).draw(S, FILM.comp, 'cosmos', { x: tip[0], y: tip[1], rot: ang, sx: 1.25, sy: 1.25 * (0.75 + 0.25 * Math.cos(ang)) });
}
// ripples round a stone in the stream: light lines on the water that widen and fade, more when something lands
function ripples(S, x, y, w, t, bumps) {
  const band = Array.from({ length: 15 }, (_, j) => { const th = Math.PI * j / 14; return [x - Math.cos(th) * w * 0.72, y - 6 + Math.sin(th) * 16]; });
  S.wash({ polys: [[...band, ...band.slice().reverse().map(([px, py]) => [px, py + 12])]] }, { mix: { ai: 0.6, turq: 0.5 }, dens: 0.11, soft: 2.2, edge: [0.8, 0.4, 0.2], rim: 0.4, seed: 5879 });
  const rings = [];
  for (let k = 0; k < 3; k++) { const u = ((t * 0.6 + k / 3) % 1); rings.push([u, 0.35 * (1 - u)]); }
  bumps.forEach(tb => { const u = (t - tb) / 0.9; if (u > 0 && u < 1) rings.push([u * 0.9, 0.9 * (1 - u)]); });
  const lines = rings.filter(r => r[1] > 0.02).map(([u, a], i) => { const rx = w * (0.75 + 0.55 * u), ry = rx * 0.14;
    return { pts: Array.from({ length: 13 }, (_, j) => { const th = Math.PI * (0.08 + 0.84 * j / 12); return [x + Math.cos(th) * rx, y + 6 + Math.sin(th) * ry]; }), w: 1.0, a, i }; });
  lines.forEach(l => S.ink([{ pts: l.pts, w: l.w, seed: 5880 + l.i, start: 'taper', end: 'taper', dry: 0.4 }], { mix: { ai: 0.6, turq: 0.3 }, dens: 0.45 * l.a, bleed: 0.4, bleedW: 1.5, seed: 5881 + l.i }));
}
// the path he ploughs through the snow: a trench with blue shadow in it and banked snow along its lips, and spray thrown ahead
function trench(S, t, gx) {
  const x = gx - 60; if (x <= WI.x0 + 5) return;
  const y = WI.y, n = 12, edge = s => Array.from({ length: n + 1 }, (_, j) => { const u = j / n; return [lerp(WI.x0 - 10, x, u), y + s * (9 + 5 * Math.sin(u * 9 + s) + 3 * Math.sin(u * 23))]; });
  S.wash({ polys: [[...edge(-1), ...edge(1).reverse()]] }, { mix: { ai: 0.8, enji: 0.14, stone: 0.2 }, dens: 0.09, soft: 3.2, edge: [0.9, 0.4, 0.2], edgeScale: [20, 6, 2], rim: 0.3, rimW: 0.8, mottle: 0.4, seed: 5890 });
  const lip = s => Array.from({ length: 9 }, (_, j) => [lerp(WI.x0, x, j / 8), y + s * (13 + 2 * Math.sin(j * 1.7))]);
  S.knockout([[...lip(-1), ...lip(-1).reverse().map(([a, b]) => [a, b - 3])], [...lip(1), ...lip(1).reverse().map(([a, b]) => [a, b + 3])]], { soft: 1.0, thr: 0.4, amt: 0.8, edge: [0.4, 0.2, 0.1], seed: 5891 });
  const R = rng('spray', Math.floor(t * 12));
  const moving = pushes.some(([a, b]) => t > a && t < b);
  if (moving) S.knockout(Array.from({ length: 7 }, () => ellipse(gx + 92 + R() * 36, y - 8 - R() * 30, 2 + R() * 3, 2 + R() * 3, 7)), { soft: 0.8, thr: 0.4, amt: 0.9, edge: [0.3, 0.1, 0.05], seed: 5892 });
}

let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 19, start: -1.2,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.4, ...simOverrides() } });
    paint(L);
    for (let i = 0; i < 4; i++) G.push(new RockActor(film, { ...grok(i), t0: -0.6 + [0, T.su, T.au, T.wi][i] - 0.4 * (i > 0), dur: 0.4, start: -1.2 }));
    OLD = new RockActor(film, { w: 70, h: 52, poly: rockPolyPts(70, 52, 505), body: { stone: 0.32, sumi: 0.05 }, shadow: { ai: 0.1 }, seed: 505, t0: T.su - 0.8, dur: 0.4, start: -1.2 });
    OLD.L.drop({ at: [0, -46], t: T.su - 0.2, r: 14, water: 0.1, pig: { kusa: 0.35, too: 0.1 }, seed: 506, mask: OLD.poly });
    KID = new RockActor(film, { w: 46, h: 36, poly: rockPolyPts(46, 36, 530), body: { stone: 0.2, enji: 0.08, too: 0.04 }, seed: 530, t0: -0.5, dur: 0.4, start: -1.2 });
    const cols = [{ stone: 0.2, too: 0.06 }, { stone: 0.18, ai: 0.07 }, { stone: 0.2, enji: 0.08 }, { stone: 0.24, kusa: 0.04 }];
    TINY = cols.map((c, i) => new RockActor(film, { w: 32 + (i % 2) * 5, h: 25 + (i % 3) * 3, poly: rockPolyPts(32 + (i % 2) * 5, 25 + (i % 3) * 3, 540 + i), body: c, seed: 540 + i, t0: T.wi - 0.7, dur: 0.4, start: -1.2 }));
  },
  scenes: [{
    id: 's05', t0: 0, paperSeed: 19,
    camera: cameraPath([[0, Q.sp[0] - 20, Q.sp[1] + 10, 1.95], [T.su - 0.55, Q.sp[0] + 60, Q.sp[1], 1.9], [T.su + 0.1, Q.su[0], Q.su[1] + 10, 1.9], [T.au - 0.55, Q.su[0], Q.su[1] + 30, 1.9],
      [T.au + 0.1, Q.au[0], Q.au[1], 1.9], [T.wi - 0.55, Q.au[0] - 60, Q.au[1], 1.9], [T.wi + 0.1, Q.wi[0], Q.wi[1], 1.9], [T.out, Q.wi[0] + 40, Q.wi[1] - 20, 1.85],
      [T.out + 1.2, 960, 560, 1.0], [T.out + 1.9, 975, 545, 1.02], [DUR, Q.su[0] - 60, Q.su[1] + 50, 1.5]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      const all = t > T.out;                                                        // the whole page: everyone where they ended up
      // ---- spring: the kite in the cherry
      if (t < T.su + 0.2 || all) {
        const kp = kitePose(t);
        if (t <= SP.bump || t >= SP.land + 0.1 || all) kite(S, kp.x, kp.y, kp.rot, 1.0, all ? 1 : smooth((t - 0.35) / 0.3), 0);   // (it appears with the blossom it's caught in)
        blossom(S, t);
        // the child waits under the tree, looking up; when the kite comes down it hops to it, and hops again for joy
        const kidHop = [SP.land + 0.05, SP.land + 0.45].reduce((p, h0) => (t > h0 && t < h0 + 0.36 ? { ...p, ...hop(t, h0, h0 + 0.32, SP.kid, SP.kid, 16, 0) } : p), { x: SP.kid[0], y: SP.kid[1], rot: 0 });
        const kb = breathe(t, 1.3, 0.025); kidHop.sx = (kidHop.sx ?? 1) * kb.sx; kidHop.sy = (kidHop.sy ?? 1) * kb.sy;
        KID.render(S, ctx.comp, t, kidHop);
        const got = t > SP.land - 0.1;
        KID.face(S, kidHop, { alpha: 1, open: blinkAt(t, [0.7, 2.0]), sad: !got && t < SP.bump, happy: got, lookX: got ? 0.5 : -0.7, lookY: got ? 0.2 : -0.9 }, 1030, { ey: 0.6, dx: 0.16, er: 0.05 });
        // Grokkert hops under the kite, crouches, jumps and knocks it free with his crown, lands, hops to the child
        const gp = spGrok(t);
        G[0].render(S, ctx.comp, t, gp);
        G[0].face(S, gp, { alpha: 1, open: blinkAt(t, [0.5, 2.3]), determined: t > 1.0 && t < SP.bump + 0.15, happy: t > SP.down + 0.15, lookX: t < SP.down ? -0.2 : 0.7,
          lookY: t < SP.down ? -0.95 : 0.1 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
        // (the kite rides on his head: drawn over him once it's his)
        if (t > SP.bump && t < SP.land + 0.1 && !all) { const kp2 = kitePose(t); kite(S, kp2.x, kp2.y, kp2.rot, 1.0, 1, 0); }
      }
      // ---- summer: across the stream by way of his crown
      const [ux, uy] = Q.su;
      if ((t > T.su - 0.8 && t < T.au + 0.2) || all) {
        const [c1a, c1b, c2a, c2b] = SU.cross, gy = SU.mid[1];
        const wgt = clamp01(smooth((t - c1b + 0.05) / 0.12) * (1 + 0.4 * Math.exp(-Math.max(0, t - c1b) * 7) * Math.sin(Math.max(0, t - c1b) * 20))) * (1 - smooth((t - c2a) / 0.15));
        const p = { x: SU.mid[0], y: gy, rot: 0, sx: 1.12 * (1 + 0.03 * wgt), sy: 0.84 * (1 - 0.05 * wgt) };
        G[1].render(S, ctx.comp, t, p);
        ripples(S, SU.mid[0], gy - 4, G[1].w * 0.62, t, [c1b, c2a]);
        const top = [SU.mid[0] - 6, gy - G[1].h * 0.84 * (1 - 0.05 * wgt) + 4];
        let op = all ? { x: SU.right[0], y: SU.right[1], rot: 0 } : hops(t, [[c1a, ...SU.left], [c1b, ...top], [c2b, ...SU.right]], 46, c2a - c1b);
        // on the far bank it turns back to him and bows
        const bw = between(t, c2b + 0.25, c2b + 0.5) * (1 - between(t, c2b + 0.9, c2b + 1.2)), faceBack = t > c2b + 0.15;
        if (!all && t > c2b) op = { ...op, rot: -0.28 * bw, sx: (op.sx ?? 1) * (faceBack ? -1 : 1) };
        OLD.render(S, ctx.comp, t, op);
        OLD.face(S, op, { alpha: 1, open: blinkAt(t, [T.su + 0.2]), happy: t > c2b + 0.3, lookX: t < c2b ? 0.8 : -0.8, lookY: t < c1b ? -0.2 : 0.2 }, 1010);
        G[1].face(S, p, { alpha: 1, open: 1, happy: t > c2b + 0.4, lookX: clamp01((op.x - (SU.left[0])) / (SU.right[0] - SU.left[0])) * 1.6 - 0.8, lookY: t > c1b - 0.1 && t < c2a + 0.1 ? -0.8 : -0.2 }, 981, { ey: 0.56, dx: 0.17, er: 0.05 });
      }
      // ---- autumn: he pushes the fallen cosmos back up
      const [ax, ay] = Q.au;
      if ((t > T.au - 0.8 && t < T.wi + 0.2) || all) {
        cosmos(S, t);
        const tp = T.au + 1.3;
        const p = all ? { x: ax + 60, y: ay + 95, rot: 0 } : hops(t, [[T.au - 0.3, ax - 330, ay + 95], [T.au + 0.4, ax - 60, ay + 95], [tp - 0.05, ax + 60, ay + 95]], 40);
        if (t > tp - 0.05 && t < tp + 0.7) p.rot = 0.2 * Math.sin(Math.PI * (t - tp) / 0.75);
        G[2].render(S, ctx.comp, t, p);
        G[2].face(S, p, { alpha: 1, open: 1, determined: t < tp + 0.6, happy: t > tp + 0.8, lookX: 0.8, lookY: -0.3 }, 982, { ey: 0.56, dx: 0.17, er: 0.05 });
        falling(S, FILM, t, { box: [ax - 430, ay - 290, ax + 430, ay + 190], n: 16, group: 'maple', seed: 5800, wind: -15, fall: 70, size: 0.9, alpha: 0.9 });
      }
      // ---- winter: a path home through the snow
      const [wx, wy] = Q.wi;
      if (t > T.wi - 0.8) {
        const gx = all ? WI.x1 : wiGrokX(t), lean = pushes.reduce((a, [p0, p1]) => a + 0.12 * Math.sin(Math.PI * clamp01((t - p0) / (p1 - p0))), 0);
        trench(S, t, all ? WI.x1 : gx);
        // the little ones follow in a line along the path he makes, a beat apart, hop by hop
        TINY.forEach((A, i) => {
          const x = all ? kidX(i, 99) : kidX(i, t), y = WI.y + 8, v = (kidX(i, t + 0.02) - kidX(i, t - 0.02)) / 0.04, moving = !all && v > 5;
          const ph = (t * 3.4 + i * 0.37) % 1;
          const pose = { x, y: y - (moving ? 9 * Math.sin(Math.PI * ph) : 0), rot: 0, sx: 1, sy: moving ? 1 + 0.06 * Math.sin(Math.PI * ph) : 1 };
          A.render(S, ctx.comp, t, pose);
          A.face(S, pose, { alpha: 1, open: blinkAt(t, [T.wi + 0.6 + i * 0.4]), happy: t > pushes[2][1] + 0.3, lookX: 0.8, lookY: -0.2 }, 1040 + i * 7, { ey: 0.6, dx: 0.16, er: 0.05 });
        });
        const p = { x: gx, y: WI.y + 4, rot: lean, sx: 1, sy: 1 };
        G[3].render(S, ctx.comp, t, p);
        G[3].face(S, p, { alpha: 1, open: blinkAt(t, [T.wi + 1.9]), determined: !all && t < pushes[2][1], happy: t > pushes[2][1] + 0.2, lookX: t < pushes[2][1] ? 0.8 : -0.6, lookY: 0.1 }, 983, { ey: 0.56, dx: 0.17, er: 0.05 });
        // the window glows warmer as they get near
        const glow = between(t, pushes[2][0], pushes[2][1] + 0.4);
        if (glow > 0.01) S.wash({ polys: [ellipse(WI.home[0] + 18, WI.home[1] + 34, 26, 20, 16)] }, { mix: { too: 1, shu: 0.2 }, dens: 0.18 * glow, soft: 5, edge: [0.5, 0.2, 0.1], seed: 5895 });
        snow(S, t, { box: [wx - 480, wy - 300, wx + 480, wy + 190], n: 80, seed: 5900, wind: 6 });
      }
    },
  }],
};
