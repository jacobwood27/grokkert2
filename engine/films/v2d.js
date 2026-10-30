// v2 — the first ~30 seconds, painted the way a watercolorist paints. N01: the world and the two rocks; N02: the nagging and the
// proposal (a straw shimenawa rope, like the Wedded Rocks at Futami); N03: a gust of petals for the years, then a drop of water lifts
// the green and Grokkert blooms in rock paint; N04: the title, brushed into the sky, and a seal.
import { SimLayer } from '../brush.js';
import { RockActor, MOTHER, FATHER, hop } from './lib3.js';
let MO = null, FA = null;
import { rng, lerp, clamp01, ellipse, chaikin, noise1, catmull, arcLengths } from '../shapes.js';
import { paintedFace } from '../chars/marks.js';
import { flutter, drawPetals, falling, snow, fireflies, dragonfly } from '../chars/particles.js';

const DUR = 31.5;
const LINES = { N01: 4.0, N02: 13.2, N03: 19.4, N04: 26.2 };        // when each narration line starts
const VOICE_T = LINES.N01;
let L = null, G2 = null, FILM = null;
const WORDS = {};                                                    // WORDS.N02.asked = absolute time of that word
const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const between = (t, a, b) => ease((t - a) / (b - a));
const GROK = { x: 930, y: 985, w: 122, h: 92 };

// rocks (world coords): bottom-center, width, height
const ROCKS = { fa: { x: 780, y: 905, w: 250, h: 205 }, mo: { x: 1060, y: 912, w: 205, h: 170 } };
const SUN = [560, 372];
const SHORE = [[-160, 835], [200, 846], [500, 838], [800, 850], [1100, 842], [1400, 826], [1650, 805], [1850, 790], [2080, 782]];

function rockPolyPts(r, seed) {
  const R = rng('rockshape', seed), pts = [];
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + (i / 17) * Math.PI;       // top half (from left to right over the top)
    const rr = 1 + (R() - 0.5) * 0.08;
    pts.push([r.x + Math.cos(a) * r.w * 0.5 * rr, r.y - 8 + Math.sin(a) * r.h * rr * (1 - 0.1 * Math.cos(a))]);
  }
  pts.push([r.x + r.w * 0.47, r.y], [r.x - r.w * 0.47, r.y]);
  return pts;
}

const mixPig = (a, b, u) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = lerp(a[n] || 0, b[n] || 0, u); return o; };
// a wash laid in overlapping rows inside a shape, graded from the first row's pigment to the last's (a mountain into mist)
function fill(Lr, poly, { t0, dur, r, water, pig, pigLast = pig, waterLast = water, seed, gap = 1.05, wobble = 6, bristle = 0.25, rowDur = 0.4 }) {
  const ys = poly.map(p => p[1]), xs = poly.map(p => p[0]);
  const yA = Math.min(...ys) + r * 0.45, yB = Math.max(...ys) - r * 0.25;
  const rows = Math.max(1, Math.ceil((yB - yA) / (r * gap)) + 1);
  const xa = Math.min(...xs) - r, xb = Math.max(...xs) + r;
  for (let i = 0; i < rows; i++) {
    const u = rows === 1 ? 0 : i / (rows - 1), y = lerp(yA, yB, u);
    const mid = [lerp(xa, xb, 0.5), y + wobble * Math.sin(i * 1.9 + seed)];
    const pts = i % 2 === 0 ? [[xa, y], mid, [xb, y]] : [[xb, y], mid, [xa, y]];
    Lr.stroke({ pts, t0: t0 + (dur - rowDur) * u, dur: rowDur, r, water: lerp(water, waterLast, u), pig: mixPig(pig, pigLast, u), seed: seed + i,
      taper: [0.02, 0.02], mask: poly, bristle });
  }
}
const ridgePoly = (pts, bottom) => [...pts, [pts[pts.length - 1][0], bottom], [pts[0][0], bottom]];

function paintRock(Lr, rk, poly, t0, seed, body) {
  const R = rng('rockpaint', seed), cx = rk.x, top = rk.y - rk.h;
  // one loaded stroke over the crown, following the form; then the body; warm light and cool shadow dropped in wet
  const arc = [];
  for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; arc.push([cx + Math.cos(a) * rk.w * 0.36, rk.y - 18 + Math.sin(a) * rk.h * 0.7]); }
  Lr.stroke({ pts: arc, t0, dur: 0.42, r: rk.h * 0.27, water: 0.38, pig: body, seed, taper: [0.05, 0.05], mask: poly, bristle: 0.2 });
  for (let i = 0; i < 2; i++) {
    const y = rk.y - rk.h * (0.42 - i * 0.3);
    const pts = i % 2 ? [[cx + rk.w * 0.6, y], [cx - rk.w * 0.6, y + 4]] : [[cx - rk.w * 0.6, y], [cx + rk.w * 0.6, y - 3]];
    Lr.stroke({ pts, t0: t0 + 0.3 + i * 0.12, dur: 0.22, r: rk.h * 0.2, water: 0.38, pig: body, seed: seed + 1 + i, taper: [0.03, 0.03], mask: poly });
  }
  Lr.drop({ at: [cx - rk.w * 0.2, top + rk.h * 0.28], t: t0 + 0.62, r: rk.w * 0.2, water: 0.06, pig: { too: 0.06, enji: 0.05 }, seed: seed + 5, mask: poly });
  Lr.drop({ at: [cx + rk.w * 0.24, rk.y - rk.h * 0.22], t: t0 + 0.68, r: rk.w * 0.24, water: 0.06, pig: { ai: 0.12, enji: 0.06 }, seed: seed + 6, mask: poly });
  Lr.drop({ at: [cx - rk.w * 0.3, rk.y - rk.h * 0.12], t: t0 + 0.72, r: rk.w * 0.13, water: 0.05, pig: { kusa: 0.05, ai: 0.02 }, seed: seed + 7, mask: poly });
  Lr.dry(t0 + 0.85, 0.4, 40);
  // its shadow on the bank, laid once the rock has dried
  Lr.stroke({ pts: [[cx - rk.w * 0.56, rk.y - 3], [cx, rk.y + 7], [cx + rk.w * 0.62, rk.y + 2]], t0: t0 + 1.0, dur: 0.25, r: 14, water: 0.3,
    pig: { ai: 0.28, enji: 0.12, kusa: 0.05 }, seed: seed + 9, taper: [0.2, 0.3], soft: 0.4 });
}

function paint(Lr) {
  const R = rng('v2b');
  // ---- 1. the sky: the paper wetted in broad patches (some left dry: those stay white, and read as cloud), cerulean dropped in
  //      high, rose and peach clouds lower, all meeting wet-in-wet ----
  const wetPatch = (pts, t0, r, seed) => Lr.stroke({ pts, t0, dur: 0.3, r, water: 0.7, pig: {}, seed, taper: [0.15, 0.15], bristle: 0 });
  wetPatch([[-160, 40], [300, 70], [700, 30], [1100, 80], [1500, 40], [2080, 60]], 0.15, 120, 100);
  wetPatch([[-160, 300], [250, 280], [520, 330]], 0.3, 90, 101);
  wetPatch([[820, 250], [1200, 230], [1650, 280], [2080, 250]], 0.38, 95, 102);
  wetPatch([[-160, 480], [500, 450], [1000, 490], [1500, 460], [2080, 490]], 0.46, 85, 103);
  const drift = (pts, t0, r, pig, seed, dur = 0.34, water = 0.32) => Lr.stroke({ pts, t0, dur, r, water, pig, seed, taper: [0.25, 0.35], bristle: 0.05 });
  // cerulean, deep at the very top, in pieces
  drift([[-160, -10], [200, 20], [520, -5], [760, 30]], 0.62, 80, { ai: 0.34, turq: 0.14 }, 201);
  drift([[980, 10], [1300, -10], [1650, 30], [2080, 0]], 0.72, 85, { ai: 0.3, turq: 0.16 }, 202);
  drift([[1100, 150], [1350, 120], [1560, 160]], 0.84, 46, { ai: 0.22, turq: 0.1 }, 203);
  drift([[40, 160], [260, 135], [420, 170]], 0.9, 40, { ai: 0.2, turq: 0.08 }, 204);
  // rose clouds, and where they touch the blue they turn lavender
  drift([[-160, 280], [150, 250], [420, 300], [640, 270]], 1.0, 52, { enji: 0.26, too: 0.04 }, 205);
  drift([[760, 230], [1050, 205], [1380, 250], [1700, 225], [2080, 255]], 1.08, 56, { enji: 0.24, too: 0.05, ai: 0.02 }, 206);
  drift([[300, 120], [560, 100], [760, 125]], 1.16, 34, { enji: 0.2, ai: 0.06 }, 207);
  // peach glow around the sun's place, gold low over the hills
  drift([[-160, 420], [300, 400], [700, 440], [1100, 410], [1600, 440], [2080, 420]], 1.24, 70, { too: 0.26, enji: 0.07 }, 208);
  drift([[-160, 540], [600, 520], [1300, 545], [2080, 525]], 1.34, 60, { too: 0.12, enji: 0.05 }, 209);
  // a few drops of pure blue and rose flicked in while it is wet: they bloom
  [[180, 60, { ai: 0.6, turq: 0.2 }], [1480, 40, { ai: 0.55, turq: 0.25 }], [900, 230, { enji: 0.6 }], [300, 290, { enji: 0.55, too: 0.1 }], [1750, 240, { enji: 0.5, ai: 0.1 }]]
    .forEach(([x, y, pig], i) => Lr.drop({ at: [x, y], t: 1.45 + i * 0.05, r: 16, water: 0.2, pig, seed: 220 + i }));
  Lr.dry(1.85, 0.45, 40);
  // ---- 2. the sun, laid on the dry sky in one circling stroke ----
  const sun = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2.15 - 1.3; sun.push([SUN[0] + Math.cos(a) * 24, SUN[1] + Math.sin(a) * 24]); }
  Lr.stroke({ pts: sun, t0: 2.32, dur: 0.38, r: 36, water: 0.3, pig: { enji: 0.5, too: 0.22, shu: 0.12 }, seed: 210, taper: [0.02, 0.02], rough: 0.25, bristle: 0, loadEnd: 1 });
  // ---- 3. far mountains, pale, their feet dissolved into mist ----
  const far1 = [[-160, 540], [40, 500], [180, 462], [300, 478], [430, 432], [560, 462], [700, 492], [850, 470], [1000, 505], [1150, 530], [1260, 560]];
  const far2 = [[900, 565], [1050, 522], [1200, 482], [1340, 452], [1470, 470], [1600, 422], [1760, 455], [1900, 440], [2080, 470]];
  fill(Lr, ridgePoly(far1, 604), { t0: 2.55, dur: 0.5, r: 24, water: 0.4, waterLast: 0.5, pig: { ai: 0.075, enji: 0.05, turq: 0.012 }, pigLast: {}, seed: 300 });
  fill(Lr, ridgePoly(far2, 604), { t0: 2.7, dur: 0.5, r: 24, water: 0.4, waterLast: 0.5, pig: { ai: 0.065, enji: 0.055, turq: 0.012 }, pigLast: {}, seed: 320 });
  Lr.dry(3.2, 0.4, 40);
  // ---- 4. near mountains, deeper, the same way ----
  const near1 = [[-160, 580], [20, 545], [150, 520], [280, 540], [420, 510], [560, 550], [700, 578], [820, 604]];
  const near2 = [[1080, 606], [1200, 572], [1330, 548], [1450, 560], [1580, 530], [1740, 556], [1900, 540], [2080, 560]];
  fill(Lr, ridgePoly(near1, 616), { t0: 3.55, dur: 0.45, r: 20, water: 0.4, waterLast: 0.48, pig: { ai: 0.22, enji: 0.1, sumi: 0.012 }, pigLast: { ai: 0.015 }, seed: 340 });
  fill(Lr, ridgePoly(near2, 616), { t0: 3.65, dur: 0.45, r: 20, water: 0.4, waterLast: 0.48, pig: { ai: 0.2, enji: 0.105, sumi: 0.012 }, pigLast: { ai: 0.015 }, seed: 360 });
  // masking fluid keeps the two rocks as white paper until they are named
  const polyMo = rockPolyPts(ROCKS.mo, 650), polyFa = rockPolyPts(ROCKS.fa, 600);
  const T_MO = 6.6, T_FA = 8.05;
  // ---- 5. the cherry tree: one calligraphic stroke up from the ground, then its branches ----
  const trunk = [[1760, 1170], [1722, 1000], [1742, 880], [1682, 760], [1600, 662], [1512, 592], [1432, 540]];
  Lr.dry(4.1, 0.35, 40);
  Lr.stroke({ pts: trunk, t0: 4.45, dur: 0.55, r: 25, water: 0.26, pig: { sumi: 1.3, enji: 0.14 }, seed: 700, taper: [0.02, 0.4], loadEnd: 0.7, bristle: 0.85, soft: 0.1 });
  Lr.stroke({ pts: trunk.slice(0, 5).map(([x, y]) => [x + 9, y + 4]), t0: 4.55, dur: 0.42, r: 12, water: 0.22, pig: { sumi: 1.8, ai: 0.1 }, seed: 701, taper: [0.05, 0.5], bristle: 0.7 });
  const branches = [[[1682, 760], [1780, 690], [1862, 640], [1930, 628]], [[1600, 662], [1640, 560], [1700, 470], [1742, 428]],
    [[1512, 592], [1420, 602], [1330, 582], [1262, 600]], [[1432, 540], [1372, 480], [1300, 450]], [[1640, 560], [1560, 500], [1500, 440]],
    [[1742, 880], [1830, 850], [1900, 856]]];
  branches.forEach((b, i) => Lr.stroke({ pts: b, t0: 4.7 + i * 0.05, dur: 0.25, r: i < 3 ? 10 : 7, water: 0.22, pig: { sumi: 1.4, enji: 0.1 }, seed: 710 + i, taper: [0.04, 0.75], bristle: 0.6 }));
  Lr.dry(5.2, 0.3, 40);
  // ---- 6. the lake: pale and streaked, warm near the far shore; the sun's reflection dropped in while it is wet ----
  const lake = [[-160, 604], [2080, 604], ...SHORE.slice().reverse()];
  fill(Lr, lake, { t0: 5.45, dur: 0.4, r: 26, water: 0.42, pig: { enji: 0.025, ai: 0.02 }, pigLast: { ai: 0.075, turq: 0.03 }, seed: 400, bristle: 0.65, wobble: 3, rowDur: 0.3 });
  for (let i = 0; i < 7; i++) {
    const y = 622 + i * 24, w = 70 - i * 7 + R() * 20, x = SUN[0] + (R() - 0.5) * 16;
    Lr.stroke({ pts: [[x - w / 2, y], [x + w / 2, y + 1]], t0: 5.72 + i * 0.03, dur: 0.1, r: 10 - i * 0.7, water: 0.2, pig: { enji: 0.4, too: 0.22 }, seed: 420 + i, taper: [0.3, 0.3] });
  }
  Lr.stroke({ pts: [[-160, 622], [300, 628], [820, 624]], t0: 5.68, dur: 0.22, r: 14, water: 0.3, pig: { ai: 0.1, enji: 0.05 }, seed: 430, taper: [0.1, 0.3], mask: lake });
  Lr.stroke({ pts: [[2080, 624], [1600, 630], [1080, 625]], t0: 5.72, dur: 0.22, r: 14, water: 0.3, pig: { ai: 0.1, enji: 0.05 }, seed: 431, taper: [0.1, 0.3], mask: lake });
  // ---- 7. the bank: warm greens, a shadow dropped into it ----
  const bank = [...SHORE, [2080, 1170], [-160, 1170]];
  fill(Lr, bank, { t0: 5.8, dur: 0.4, r: 54, water: 0.5, pig: { kusa: 0.13, too: 0.2 }, pigLast: { kusa: 0.2, too: 0.1, ai: 0.05, enji: 0.03 }, seed: 500, rowDur: 0.3 });
  [[150, 1060, { kusa: 0.2, ai: 0.05 }], [1720, 930, { kusa: 0.18, ai: 0.04 }], [1250, 1040, { ai: 0.07, enji: 0.04 }]]
    .forEach(([x, y, pig], i) => Lr.drop({ at: [x, y], t: 6.12 + i * 0.03, r: 80, water: 0.08, pig, seed: 510 + i }));
  Lr.dry(6.22, 0.35, 40);
  // ---- 8. the rocks, painted as they are named ----
  // (the parents are painted in their own layers, so they can move: see init)
}

// ---- 9. "who loved each other very much": the tree blossoms (and the rocks blush, in init) ----
function blossoms(Lr, t0) {
  const masses = [[1330, 500, 150], [1560, 470, 170], [1740, 450, 150], [1830, 640, 125], [1480, 600, 105], [1260, 610, 85], [1640, 330, 110], [1930, 820, 80]];
  masses.forEach(([cx, cy, sz], ci) => {
    const R = rng('bloom', ci), n = Math.round(sz / 4.2);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + ci, r = sz * Math.sqrt((i + 0.5) / n) * (0.85 + 0.3 * R());
      const x = cx + Math.cos(a) * r * 1.2, y = cy + Math.sin(a) * r * 0.72;
      const warm = R(), dx = 6 + R() * 8, dy = (R() - 0.5) * 8;
      Lr.stroke({ pts: [[x - dx, y - dy], [x + dx, y + dy]], t0: t0 + ci * 0.11 + (i / n) * 0.55, dur: 0.07, r: 12 + R() * 12, water: 0.65,
        pig: { enji: 0.38 + 0.3 * R(), too: warm > 0.7 ? 0.06 : 0, ai: warm < 0.2 ? 0.06 : 0 }, seed: 800 + ci * 50 + i, taper: [0.2, 0.2], bristle: 0 });
    }
    for (let k = 0; k < 3; k++) Lr.drop({ at: [cx + (R() - 0.5) * sz, cy + (R() - 0.3) * sz * 0.5], t: t0 + 0.5 + ci * 0.11 + k * 0.05, r: 12 + R() * 8, water: 0.06,
      pig: { enji: 1.0, ai: 0.12 }, seed: 890 + ci * 5 + k });
  });
}


// ?sim.gran=0.2&sim.level=0.5 ... override sim params for quick look tests
function simOverrides() {
  const o = {};
  for (const [k, v] of new URLSearchParams(location.search)) if (k.startsWith('sim.')) o[k.slice(4)] = parseFloat(v);
  return o;
}


// ---- N02: the proposal. A branch of the cherry grows out over them in one stroke and flowers along its length: an arch ----
const ARCH = [[1575, 650], [1490, 612], [1390, 566], [1270, 520], [1140, 488], [1000, 472], [870, 474], [760, 494], [675, 530], [615, 584], [585, 650], [578, 712]];
const ARCH_PATH = catmull(ARCH, 3, false), ARCH_L = arcLengths(ARCH_PATH);
function archAt(u) {
  const s = clamp01(u) * ARCH_L[ARCH_L.length - 1];
  let i = 1; while (i < ARCH_L.length - 1 && ARCH_L[i] < s) i++;
  const a = ARCH_PATH[i - 1], b = ARCH_PATH[i], k = clamp01((s - ARCH_L[i - 1]) / Math.max(1e-6, ARCH_L[i] - ARCH_L[i - 1]));
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { p: [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], t: [(b[0] - a[0]) / d, (b[1] - a[1]) / d] };
}
const archEase = x => 1 - Math.pow(1 - clamp01(x), 1.6);      // it shoots out, then slows as it reaches over them
function arch(Lr) {
  const t0 = WORDS.N02.asked + 0.05, dur = 1.0, R = rng('arch');
  const grownAt = u => { let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (archEase(m) < u) lo = m; else hi = m; } return t0 + dur * lo; };
  Lr.stroke({ pts: ARCH, t0, dur, r: 8.5, water: 0.24, pig: { sumi: 1.4, enji: 0.1 }, seed: 1200, taper: [0.03, 0.85], loadEnd: 0.7, bristle: 0.6, ease: archEase });
  // twigs: a few reaching up, a few weeping down near the tip
  [[0.3, -1, 38], [0.45, -1, 30], [0.58, 1, 26], [0.7, -1, 28], [0.82, 1, 34], [0.9, 1, 30]].forEach(([u, side, len], i) => {
    const { p, t } = archAt(u), nx = -t[1] * side, ny = t[0] * side;
    const q1 = [p[0] + nx * len * 0.5 + t[0] * len * 0.3, p[1] + ny * len * 0.5 + t[1] * len * 0.3 + (side > 0 ? len * 0.2 : 0)];
    const q2 = [p[0] + nx * len + t[0] * len * 0.4, p[1] + ny * len + t[1] * len * 0.4 + (side > 0 ? len * 0.5 : -len * 0.1)];
    Lr.stroke({ pts: [p, q1, q2], t0: grownAt(u) + 0.05, dur: 0.16, r: 3.2, water: 0.2, pig: { sumi: 1.3, enji: 0.1 }, seed: 1210 + i, taper: [0.05, 0.9], bristle: 0.5 });
  });
  // blossoms follow the growing branch, pale to deep pink, heavier toward the tip where it bows over them
  for (let c = 0; c < 13; c++) {
    const u = 0.22 + c * 0.062, { p, t } = archAt(u), tc = grownAt(Math.min(1, u + 0.04)) + 0.08;
    const n = 10 + Math.round(u * 8), sz = 22 + u * 26;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + c, r = sz * Math.sqrt((i + 0.5) / n);
      const x = p[0] + Math.cos(a) * r * 1.1, y = p[1] + Math.sin(a) * r * 0.8 + (u > 0.8 ? r * 0.5 : -3);
      Lr.stroke({ pts: [[x - 5, y - 2], [x + 5, y + 2]], t0: tc + i * 0.012, dur: 0.06, r: 9 + R() * 8, water: 0.6,
        pig: { enji: 0.4 + 0.3 * R(), too: R() > 0.75 ? 0.05 : 0, ai: R() < 0.15 ? 0.05 : 0 }, seed: 1230 + c * 20 + i, taper: [0.2, 0.2], bristle: 0 });
    }
    if (c % 3 === 1) Lr.drop({ at: [p[0] + 3, p[1] + 2], t: tc + 0.18, r: 7, water: 0.05, pig: { enji: 1.0, ai: 0.1 }, seed: 1480 + c });
  }
  // she blushes again; so does he
  blush(Lr, 'mo', WORDS.N02.wife + 0.75, 0.2, 1230);
  blush(Lr, 'fa', WORDS.N02.wife + 0.9, 0.14, 1240);
}
function blush(Lr, key, t, amt, seed) { (key === 'mo' ? MO : FA).blush(t, amt, seed); }

// ---- the garden. Every flower keeps its spot of white paper (masking fluid) through the green washes, so its color blooms clean ----
const SHRUBS = [{ x: 330, y: 985, w: 200, h: 88, kind: 'azalea', n: 28 }, { x: 1440, y: 965, w: 230, h: 92, kind: 'azalea', n: 30 },
  { x: 75, y: 860, w: 160, h: 125, kind: 'kerria', n: 20 }, { x: 1885, y: 1005, w: 170, h: 100, kind: 'azalea', n: 22 },
  { x: 540, y: 1118, w: 230, h: 76, kind: 'azalea', n: 24 }, { x: 1290, y: 1125, w: 250, h: 76, kind: 'azalea', n: 24 },
  { x: 215, y: 1080, w: 270, h: 130, kind: 'camellia', n: 11 }, { x: 800, y: 1150, w: 260, h: 70, kind: 'azalea', n: 20 },
  { x: 1620, y: 1120, w: 240, h: 80, kind: 'azalea', n: 22 }, { x: 1080, y: 1165, w: 240, h: 60, kind: 'azalea', n: 16 },
  { x: 250, y: 1085, w: 620, h: 170, kind: 'azalea', n: 70 }, { x: 1690, y: 1070, w: 600, h: 180, kind: 'azalea', n: 70 },
  { x: 110, y: 950, w: 280, h: 120, kind: 'azalea', n: 26 }, { x: 1560, y: 940, w: 300, h: 110, kind: 'azalea', n: 26 }];
const IRIS = [{ x: 150, y: 868, n: 8 }, { x: 330, y: 872, n: 7 }, { x: 1320, y: 846, n: 6 }, { x: 1565, y: 832, n: 5 }];
const circlePts = (x, y, r, n = 10) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r]);
function gardenPlan(t0) {
  const F = [];
  SHRUBS.forEach((sh, si) => {
    const R = rng('flower', si), azalea = sh.kind === 'azalea';
    for (let i = 0; i < sh.n; i++) {
      const a = i * 2.39996 + si + (R() - 0.5) * 0.9, rr = Math.min(0.95, Math.sqrt((i + 0.5) / sh.n) * (0.8 + 0.35 * R()));
      const x = sh.x + Math.cos(a) * rr * sh.w * 0.5 + (azalea ? 0 : 18) + (R() - 0.5) * 10, y = sh.y + Math.sin(a) * rr * sh.h * 0.45 - 10 + (R() - 0.5) * 8;
      const c = R(), white = c < 0.1;
      const cam = sh.kind === 'camellia';
      const v = R();
      const pig = white && !cam ? null : azalea ? (c < 0.4 ? { enji: 0.75 + 0.3 * R(), ai: 0.04 } : c < 0.6 ? { enji: 0.45, shu: 0.12, too: 0.06 } : c < 0.8 ? { ai: 0.3, enji: 0.35 } : { enji: 0.3 })
        : cam ? { shu: 0.35, enji: 0.6 } : { too: 0.75, shu: 0.05 };
      F.push({ x, y, r: cam ? 16 + R() * 4 : (azalea ? 10.5 : 7) + R() * 6, t: t0 + 0.2 + si * 0.07 + i * 0.007, pig, heart: cam });
    }
  });
  const W = rng('wild');
  for (let i = 0; i < 34; i++) {
    const x = 40 + W() * 1840, y = 1020 + W() * 125, c = W();
    if (x > 560 && x < 1300 && y < 1095) continue;           // the ground right in front of the family stays quiet
    F.push({ x, y, r: 3.5 + W() * 3, t: t0 + 0.75 + i * 0.012, pig: c < 0.35 ? { too: 0.7 } : c < 0.6 ? { ai: 0.3, enji: 0.14 } : c < 0.85 ? { enji: 0.55 } : null });
  }
  return F;
}
let GARDEN = [];
function greens(Lr, t0) {
  SHRUBS.forEach((sh, si) => {
    const R = rng('shrub', si);
    if (sh.kind === 'camellia') {
      for (let i = 0; i < 26; i++) {                           // glossy leaves, each one a pressed stroke of the brush
        const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 26), x = sh.x + Math.cos(a) * r * sh.w * 0.55, y = sh.y + Math.sin(a) * r * sh.h * 0.5;
        const ang = a * 0.7 + (R() - 0.5), l = 18 + R() * 10;
        Lr.stroke({ pts: [[x - Math.cos(ang) * l, y - Math.sin(ang) * l], [x + Math.cos(ang) * l, y + Math.sin(ang) * l]], t0: t0 + 0.05 + i * 0.006, dur: 0.05,
          r: 9 + R() * 3, water: 0.2, pig: { kusa: 0.55, ai: 0.25, sumi: 0.05 }, seed: 1560 + i, taper: [0.5, 0.5], bristle: 0.2 });
      }
      return;
    }
    const ng = Math.round(18 * Math.max(1, sh.w * sh.h / (200 * 88)) ** 0.8);
    for (let i = 0; i < ng; i++) {
      const a = i * 2.39996 + si, r = Math.sqrt((i + 0.5) / ng);
      const x = sh.x + Math.cos(a) * r * sh.w * 0.5, y = sh.y + Math.sin(a) * r * sh.h * 0.5 - (1 - r) * sh.h * 0.2;
      Lr.stroke({ pts: [[x - 8, y + 3], [x + 8, y - 3]], t0: t0 + si * 0.02 + i * 0.002, dur: 0.06, r: 16 + R() * 14, water: 0.3,
        pig: { kusa: 0.45 + 0.2 * R(), ai: 0.1 + 0.1 * R(), too: 0.05 * R() }, seed: 1500 + si * 30 + i, taper: [0.2, 0.2], bristle: 0 });
    }
  });
}
function blades(Lr, t0) {
  IRIS.forEach((g, gi) => {
    const R = rng('iris', gi);
    for (let i = 0; i < g.n; i++) {
      const x = g.x + (i - g.n / 2) * 14 + R() * 8, h = 80 + R() * 70, lean = (R() - 0.5) * 50 + (i - g.n / 2) * 7;
      Lr.stroke({ pts: [[x, g.y], [x + lean * 0.3, g.y - h * 0.5], [x + lean, g.y - h]], t0: t0 + gi * 0.07 + i * 0.025, dur: 0.12, r: 5.6, water: 0.22,
        pig: { kusa: 0.5, ai: 0.16, too: 0.05 }, seed: 1600 + gi * 20 + i, taper: [0.08, 0.95], bristle: 0.3 });
    }
  });
}
function flowers(Lr) {
  for (const [i, f] of GARDEN.entries()) {
    if (!f.pig) { Lr.drop({ at: [f.x, f.y + 1], t: f.t, r: f.r * 0.25, water: 0.03, pig: { too: 0.5, kusa: 0.2 }, seed: 1790 + i }); continue; }
    const R = rng('petal-drop', i), a = R() * 6.28;
    if (f.heart) {       // a camellia: five petals cupped around a gold heart
      for (let k = 0; k < 5; k++) Lr.drop({ at: [f.x + Math.cos(a + k * 1.2566) * f.r * 0.45, f.y + Math.sin(a + k * 1.2566) * f.r * 0.42], t: f.t + k * 0.015,
        r: f.r * 0.6, water: 0.2, pig: f.pig, seed: 2100 + i * 5 + k, rough: 1 });
    } else {
      Lr.drop({ at: [f.x, f.y], t: f.t, r: f.r * 1.0, water: 0.36, pig: f.pig, seed: 1700 + i, rough: 1 });
      for (const k of [0, 1, 2]) Lr.drop({ at: [f.x + Math.cos(a + k * 2.1) * f.r * 0.5, f.y + Math.sin(a + k * 2.1) * f.r * 0.45], t: f.t + 0.02 + k * 0.02,
        r: f.r * 0.62, water: 0.34, pig: f.pig, seed: 2100 + i * 3 + k, rough: 1 });
      // a flick of the loaded brush: a few spatters around the bloom
      if (R() < 0.35) Lr.drop({ at: [f.x + (R() - 0.5) * f.r * 4, f.y + (R() - 0.5) * f.r * 2.5], t: f.t + 0.05, r: 2 + R() * 2.5, water: 0.1, pig: f.pig, seed: 2400 + i });
    }
    if (f.heart) Lr.drop({ at: [f.x, f.y], t: f.t + 0.25, r: f.r * 0.3, water: 0.04, pig: { too: 0.9 }, seed: 1760 + i });
    else if (f.pig.enji > 0.5) Lr.drop({ at: [f.x + 1, f.y - 1], t: f.t + 0.2, r: f.r * 0.22, water: 0.03, pig: { enji: 0.9, ai: 0.12 }, seed: 1780 + i });
  }
  // irises: violet falls and standards over the water, a touch of gold at the heart
  const t0 = GARDEN.length ? GARDEN[0].t + 0.2 : 10.6;
  IRIS.forEach((g, gi) => {
    const R = rng('irisf', gi);
    for (let i = 0; i < Math.ceil(g.n / 2); i++) {
      const x = g.x + (i * 2 - g.n / 2) * 14 + R() * 10, y = g.y - 105 - R() * 40, tf = t0 + gi * 0.09 + i * 0.05, s = 1 + 0.2 * R();
      Lr.stroke({ pts: [[x, y + 18], [x, y]], t0: tf - 0.06, dur: 0.06, r: 1.8, water: 0.15, pig: { kusa: 0.45, ai: 0.1 }, seed: 1800 + gi * 10 + i });
      [[-9, 5, 10, 0.5, 0.26], [9, 4, 9.5, 0.46, 0.3], [-3, -9, 7, 0.36, 0.22], [4, -10, 7, 0.4, 0.2]].forEach(([dx, dy, r, ai, en], k) =>
        Lr.drop({ at: [x + dx * s, y + dy * s], t: tf + k * 0.02, r: r * s, water: 0.25, pig: { ai, enji: en }, seed: 1820 + gi * 40 + i * 5 + k }));
      Lr.drop({ at: [x, y + 2], t: tf + 0.14, r: 2.6, water: 0.04, pig: { too: 0.9 }, seed: 1990 + gi * 10 + i });
    }
  });
}

// ---- N03: a drop of clear water lands between them, the green lifts off the paper, and Grokkert blooms in rock paint ----
function grokPolyPts(r, seed) {
  // rounder than his parents, with a few facets: angular, but not too angular
  const R = rng('grokshape', seed), pts = [], n = 9;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI, rr = 1 + (R() - 0.5) * 0.1;
    pts.push([r.x + Math.cos(a) * r.w * 0.5 * rr, r.y - 6 + Math.sin(a) * r.h * rr]);
  }
  pts.push([r.x + r.w * 0.46, r.y], [r.x - r.w * 0.46, r.y]);
  return pts;
}
const GROK_POLY = grokPolyPts(GROK, 1300);
function birth(Lr, Gl) {
  const w = WORDS.N03, tD = w.welcomed - 0.05, g = GROK;
  Lr.drop({ at: [g.x, g.y - g.h * 0.45], t: tD, r: 60, water: 0.5, pig: {}, seed: 1300, rough: 0.6 });
  Lr.lift({ poly: GROK_POLY, t: tD + 0.08, dur: 0.55, amt: 0.99, soft: 5 });                    // clean paper for him: nothing shows through
  Lr.dry(tD + 1.3, 0.45, 40);
  const t1 = tD + 0.4;
  for (let i = 0; i < 4; i++) {
    const y = g.y - g.h * (0.82 - i * 0.24);
    Gl.stroke({ pts: [[g.x - g.w * 0.6, y], [g.x + g.w * 0.6, y + 2]], t0: t1 + i * 0.04, dur: 0.14, r: 17, water: 0.2, pig: {}, seed: 1320 + i, taper: [0.02, 0.02], mask: GROK_POLY, bristle: 0 });
    Gl.stroke({ pts: [[g.x + g.w * 0.6, y + 2], [g.x - g.w * 0.6, y]], t0: t1 + 0.18 + i * 0.05, dur: 0.16, r: 16, water: 0.2, pig: { stone: 0.3, too: 0.05, enji: 0.03 },
      seed: 1330 + i, taper: [0.02, 0.02], mask: GROK_POLY, bristle: 0.2 });
  }
  Gl.stroke({ pts: [[g.x - g.w * 0.3, g.y - g.h * 0.97], [g.x + g.w * 0.3, g.y - g.h * 0.99]], t0: t1 + 0.34, dur: 0.1, r: 12, water: 0.2, pig: { stone: 0.28, too: 0.05, enji: 0.03 },
    seed: 1336, taper: [0.02, 0.02], mask: GROK_POLY, bristle: 0.2 });                                 // (up to the crown: no bare paper left in his outline)
  Gl.dry(t1 + 0.38, 0.1, 12);
  // his light and shade, dropped into the damp body (so he reads as a solid little stone, not a stain)
  Gl.drop({ at: [g.x - g.w * 0.18, g.y - g.h * 0.7], t: t1 + 0.4, r: g.w * 0.2, water: 0.06, pig: { too: 0.05, enji: 0.03 }, seed: 1338, mask: GROK_POLY });
  Gl.drop({ at: [g.x + g.w * 0.24, g.y - g.h * 0.22], t: t1 + 0.44, r: g.w * 0.24, water: 0.06, pig: { ai: 0.07, stone: 0.08 }, seed: 1339, mask: GROK_POLY });
  Gl.drop({ at: [g.x - 30, g.y - 22], t: t1 + 0.5, r: 20, water: 0.05, pig: { taisha: 0.8 }, seed: 1340, mask: GROK_POLY });
  Gl.drop({ at: [g.x + 33, g.y - 34], t: t1 + 0.62, r: 18, water: 0.05, pig: { turq: 0.8 }, seed: 1341, mask: GROK_POLY });
  Gl.drop({ at: [g.x - 38, g.y - 56], t: t1 + 0.72, r: 10, water: 0.04, pig: { turq: 0.35 }, seed: 1342, mask: GROK_POLY });
  Gl.drop({ at: [g.x + 26, g.y - 8], t: t1 + 0.76, r: 10, water: 0.04, pig: { taisha: 0.4 }, seed: 1343, mask: GROK_POLY });
  Gl.dry(t1 + 0.85, 0.2, 40);
  // veins of gold, and a thread of silver, drawn with the tip on the damp stone
  Gl.stroke({ pts: [[g.x - 50, g.y - 46], [g.x - 36, g.y - 30], [g.x - 42, g.y - 16], [g.x - 30, g.y - 4]], t0: t1 + 1.05, dur: 0.3, r: 2.7, water: 0.14,
    pig: { gold: 1.5 }, seed: 1350, taper: [0.2, 0.4], mask: GROK_POLY, bristle: 0 });
  Gl.stroke({ pts: [[g.x + 28, g.y - 64], [g.x + 44, g.y - 44], [g.x + 38, g.y - 26], [g.x + 48, g.y - 10]], t0: t1 + 1.22, dur: 0.26, r: 2.3, water: 0.12, pig: { gold: 1.3 },
    seed: 1351, taper: [0.3, 0.4], mask: GROK_POLY, bristle: 0 });
  Gl.stroke({ pts: [[g.x - 14, g.y - 82], [g.x + 4, g.y - 86], [g.x + 18, g.y - 80]], t0: t1 + 1.34, dur: 0.14, r: 1.9, water: 0.12, pig: { silver: 1.3 }, seed: 1352,
    taper: [0.3, 0.3], mask: GROK_POLY, bristle: 0 });
  Gl.dry(t1 + 1.55, 0.4, 40);
  // they glow; so does he
  blush(Lr, 'mo', w.grokkert + 0.5, 0.12, 1360);
  blush(Lr, 'fa', w.grokkert + 0.62, 0.1, 1370);
  [-1, 1].forEach((sx, k) => {
    const at = [g.x + sx * g.w * 0.27, g.y - g.h * 0.36];
    Gl.drop({ at, t: w.grokkert + 0.55 + k * 0.05, r: 8, water: 0.3, pig: {}, seed: 1380 + k });
    Gl.drop({ at, t: w.grokkert + 0.75 + k * 0.05, r: 4.5, water: 0.05, pig: { enji: 0.3 }, seed: 1385 + k });
  });
}

// ---- petals: a gentle fall from the canopy once it blooms, and a gust for the passing years ----
const PETALS = Array.from({ length: 70 }, (_, i) => {
  const R = rng('petal', i);
  return { t0: 10.8 + R() * 19.5, x0: 1200 + R() * 700, y0: 380 + R() * 320, vx: -30 - R() * 50, vy: 45 + R() * 35, ph: R() * 6.28, sz: 7 + R() * 6, seed: 900 + i };
});
const GUST = Array.from({ length: 120 }, (_, i) => {
  const R = rng('gust', i);
  return { t0: LINES.N03 - 0.4 + R() * 1.3, x0: 1980 + R() * 260, y0: 220 + R() * 780, vx: -650 - R() * 380, vy: -50 + R() * 110, ph: R() * 6.28, sz: 6 + R() * 7,
    amp: 20 + R() * 40, seed: 2000 + i };
});
const gustAt = t => between(t, LINES.N03 - 0.4, LINES.N03 + 0.2) * (1 - between(t, LINES.N03 + 1.4, LINES.N03 + 2.6));
function petalPoly(x, y, s, a) {
  return chaikin([[x - s * Math.cos(a), y - s * Math.sin(a)], [x + s * 0.5 * Math.sin(a), y - s * 0.5 * Math.cos(a)],
    [x + s * Math.cos(a), y + s * Math.sin(a)], [x - s * 0.5 * Math.sin(a), y + s * 0.5 * Math.cos(a)]], 2, true);
}

// ---- the camera: one continuous move, a monotone spline through a few keys (t, x, y, zoom) ----
const CAM = [[0, 960, 470, 1.02], [0.5, 960, 470, 1.02], [10, 975, 610, 1.11], [13.2, 972, 624, 1.13], [18.2, 958, 655, 1.19], [21.0, 945, 705, 1.26],
  [24.6, 935, 736, 1.32], [26.3, 912, 598, 1.09], [28.6, 905, 578, 1.075], [29.3, 904, 580, 1.075], [31.5, 930, 872, 1.9]];
function monotone(xs, ys) {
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
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = clamp01((x - xs[i]) / h), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}
const camX = monotone(CAM.map(k => k[0]), CAM.map(k => k[1])), camY = monotone(CAM.map(k => k[0]), CAM.map(k => k[2])),
  camZ = monotone(CAM.map(k => k[0]), CAM.map(k => k[3]));

// ---- acting: where each of them looks, when they smile or talk, keyed to the narration ----
const blinkAt = (t, times) => times.reduce((o, b) => o * (1 - ease(1 - Math.abs(t - b - 0.06) / 0.07)), 1);
const nagMouth = t => clamp01(0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 4.4 + 1.4 * Math.sin(t * 2 * Math.PI * 1.3)));
// where the parents are: she scoots over and bumps him (twice) while she nags; he wobbles and gives ground; on "he asked" he hops
// back to her and they lean together
function poseMo(t) {
  const w = WORDS.N02, H = { x: 1060, y: 912 };
  let x = H.x, rot = 0, sx = 1, sy = 1;
  if (t > w.nagging - 0.1) x = lerp(1060, 1032, clamp01((t - w.nagging + 0.1) / 0.35));
  const bump = tb => Math.max(0, Math.sin(Math.PI * clamp01((t - tb) / 0.3)));
  const b = bump(w.on - 0.05) + bump(w.part - 0.05);
  x -= 16 * b; rot = -0.07 * b;
  if (t > w.he) x = lerp(x, 1022, clamp01((t - w.he) / 0.5));
  rot += -0.05 * clamp01((t - w.wife) / 0.4) * (1 - clamp01((t - WORDS.N03.a) / 1.0));
  const q = 0.06 * b; sx = 1 + q; sy = 1 - q;
  return { x, y: H.y, rot, sx, sy };
}
function poseFa(t) {
  const w = WORDS.N02, H = { x: 780, y: 905 };
  let x = H.x, rot = 0;
  const wob = tb => { const u = t - tb; return u > 0 && u < 0.7 ? Math.sin(u * 18) * Math.exp(-u * 5) : 0; };
  rot = -0.09 * (wob(w.on + 0.12) + wob(w.part + 0.12));
  x -= 10 * clamp01((t - w.on - 0.1) / 0.3) + 8 * clamp01((t - w.part - 0.1) / 0.3);
  let p = { x, y: H.y, rot, sx: 1, sy: 1 };
  if (t > w.he - 0.1) { const h = hop(t, w.he - 0.1, w.he + 0.4, [x, H.y], [808, H.y], 34, 0.1); p = t < w.he + 0.4 ? h : { x: 808, y: H.y, rot: 0, sx: 1, sy: 1 }; }
  p.rot += 0.05 * clamp01((t - w.wife) / 0.4) * (1 - clamp01((t - WORDS.N03.a) / 1.0));
  return p;
}

function face(who, t) {
  const W1 = WORDS.N01, W2 = WORDS.N02, W3 = WORDS.N03;
  const happy1 = t > W1.much + 0.15 && t < LINES.N02 + 0.15;
  if (who === 'mo') {
    if (t < 7.8) return null;
    const s = { alpha: clamp01((t - 7.8) / 0.25), open: between(t, 7.85, 8.05), lookX: lerp(0.1, -0.8, between(t, 8.1, 8.7)), lookY: 0, happy: happy1, mouth: 0 };
    if (t > W2.after + 0.3 && t < W2.part + 0.5) s.mouth = nagMouth(t) * between(t, W2.after + 0.3, W2.after + 0.4) * (1 - between(t, W2.part + 0.35, W2.part + 0.5));
    if (t > W2.wife + 0.1) s.happy = true;
    if (t > W3.they - 0.1) { s.happy = false; s.lookX = lerp(-0.8, -0.35, between(t, W3.they - 0.1, W3.they + 0.3)); s.lookY = 0.75 * between(t, W3.they - 0.1, W3.they + 0.3); }
    if (t > W3.grokkert + 0.35) s.happy = true;
    s.open *= blinkAt(t, [9.2, 15.9, 22.6]);
    return s;
  }
  if (who === 'fa') {
    if (t < 9.3) return null;
    const s = { alpha: clamp01((t - 9.3) / 0.25), open: between(t, 9.35, 9.55), lookX: lerp(0.2, 0.8, between(t, 9.4, 9.9)), lookY: 0, happy: happy1, mouth: 0 };
    if (t > LINES.N02) s.lookX = lerp(0.8, -0.75, between(t, W2.much, W2.much + 0.3));        // he looks away while she nags
    if (t > W2.he - 0.2) s.lookX = lerp(-0.75, 0.85, between(t, W2.he - 0.2, W2.he + 0.15));  // then turns to her
    if (t > W2.asked - 0.05 && t < W2.wife + 0.45) s.mouth = 0.55 * nagMouth(t * 0.7 + 0.3);
    if (t > W2.wife + 0.3) s.happy = true;
    if (t > W3.they) { s.happy = false; s.lookX = lerp(0.85, 0.35, between(t, W3.they, W3.they + 0.35)); s.lookY = 0.75 * between(t, W3.they, W3.they + 0.35); }
    if (t > W3.grokkert + 0.5) s.happy = true;
    s.open *= blinkAt(t, [10.4, 14.7, 21.8]);
    return s;
  }
  // Grokkert: opens his eyes on his name, looks up at his mother, his father, then out at us
  const t0 = W3.grokkert + 0.05;
  if (t < t0) return null;
  const s = { alpha: clamp01((t - t0) / 0.2), open: between(t, t0 + 0.05, t0 + 0.25), lookY: lerp(-0.6, 0, between(t, t0 + 2.2, t0 + 2.6)), happy: false, mouth: 0,
    lookX: 0.7 * between(t, t0 + 0.45, t0 + 0.7) - 1.4 * between(t, t0 + 1.2, t0 + 1.45) + 0.7 * between(t, t0 + 2.2, t0 + 2.6) };
  s.open *= blinkAt(t, [t0 + 1.0, t0 + 3.3, t0 + 5.4]);
  return s;
}
const FACE_GEO = { mo: { ey: 0.58, dx: 0.13, er: 0.035 }, fa: { ey: 0.58, dx: 0.13, er: 0.035 }, gk: { ey: 0.56, dx: 0.17, er: 0.05 } };
// a stroke's footprint as a polygon (a polyline thickened by half-width hw)
function thickPoly(pts, hw) {
  if (pts.length === 2) { const [a, b] = pts, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * hw, ny = (b[0] - a[0]) / d * hw;
    return [[a[0] + nx - (b[0] - a[0]) / d * hw, a[1] + ny - (b[1] - a[1]) / d * hw], [b[0] + nx + (b[0] - a[0]) / d * hw, b[1] + ny + (b[1] - a[1]) / d * hw],
      [b[0] - nx + (b[0] - a[0]) / d * hw, b[1] - ny + (b[1] - a[1]) / d * hw], [a[0] - nx - (b[0] - a[0]) / d * hw, a[1] - ny - (b[1] - a[1]) / d * hw]]; }
  const L = [], Rr = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / d * hw, ny = (b[0] - a[0]) / d * hw;
    L.push([p[0] + nx, p[1] + ny]); Rr.unshift([p[0] - nx, p[1] - ny]);
  });
  return [...L, ...Rr];
}
// the baby's face: painted marks (engine/chars/marks.js), like every other face
function drawFace(S, rk, st, geo, seed) {
  if (!st) return;
  const er = rk.w * geo.er, y = rk.y - rk.h * geo.ey + (st.lookY || 0) * er * 0.8, dx = rk.w * geo.dx, lx = (st.lookX || 0) * er * 2.0;
  paintedFace(S, FILM, { L2W: p => p, eyes: [[rk.x - dx + lx, y], [rk.x + dx + lx, y]], er, mouth: [rk.x + (st.lookX || 0) * er * 1.6, rk.y - rk.h * geo.ey + rk.h * 0.2 + (st.lookY || 0) * er * 0.6],
    st, k: seed % 7 });
}

// ---- N04: the title, written stroke by stroke with a brush (the letterforms of Yuji Syuku) ----
let TITLE = null, LT = null;
function paintTitle(Lr, T, t0, total = 1.75) {
  const len = st => st.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - st.pts[i - 1][0], p[1] - st.pts[i - 1][1]) : 0, 0);
  const L0 = T.strokes.reduce((a, st) => a + len(st), 0), words = new Set(T.strokes.map(st => st.word)).size;
  const gap = 0.006, speed = L0 / (total - 0.14 * (words - 1) - gap * T.strokes.length);
  let t = t0, w = 0;
  T.strokes.forEach((st, i) => {
    if (st.word !== w) { t += 0.14; w = st.word; }
    const dur = Math.max(0.02, len(st) / speed), rs = st.rs.map(r => r * 1.3 + 0.6), r0 = Math.max(...rs);
    Lr.stroke({ pts: st.pts, rs, raw: true, t0: t, dur, r: r0, water: 0.2, pig: { sumi: 2.1, enji: 0.04 }, taper: [0.02, 0.08],
      loadEnd: 0.75, bristle: 0.4, soft: 0.08, ease: x => x, seed: 3400 + i });
    t += dur + gap;
  });
  return t;
}

export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    const sel = await (await fetch('/gen/voices/selected.json')).json();
    for (const [id, t0] of Object.entries(LINES)) {
      const v = sel[id], d = (WORDS[id] = {});
      for (const x of v.words) { const w = x[0].toLowerCase().replace(/[^a-z]/g, ''); if (!(w in d)) d[w] = t0 - v.lead + x[1]; }
    }
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 7,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    // Grokkert is painted in his own small layer: rock paints (iron red, turquoise, gold, silver) the landscape does not use
    G2 = new SimLayer(film, { region: [835, 860, 1030, 1010], density: 1, paperSeed: 7,
      pigments: ['stone', 'taisha', 'turq', 'gold', 'silver', 'sumi', 'enji', 'too'], params: { swirl: 0.15, pin: 0.9, ...simOverrides() } });
    MO = new RockActor(film, { ...MOTHER, t0: 6.6 });
    FA = new RockActor(film, { ...FATHER, t0: 8.05 });
    paint(L);
    blossoms(L, WORDS.N01.loved + 0.05);
    blush(L, 'mo', WORDS.N01.loved + 0.3 + 0.1, 0.45, 950);
    blush(L, 'fa', WORDS.N01.loved + 0.3, 0.45, 940);
    GARDEN = gardenPlan(WORDS.N01.loved + 0.35);
    for (const f of GARDEN) L.reserve(circlePts(f.x, f.y, f.r * 0.9), 5.7, f.pig ? f.t - 0.01 : 99);
    greens(L, 6.27);
    blades(L, 9.28);
    flowers(L);
    arch(L);
    birth(L, G2);
    TITLE = await (await fetch('/gen/title_strokes.json')).json();
    // (the title has a layer of its own, painted once, not by the four hands: words must hold still to be read, and a hand's jitter
    // can pool the heavy ink into a blot)
    LT = new SimLayer(film, { single: true, region: [40, 100, 1340, 300], density: 1, paperSeed: 7,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintTitle(LT, TITLE, LINES.N04 + 0.12);
  },
  scenes: [{
    id: 'v2c', t0: 0, paperSeed: 7,
    camera: (u, t) => ({ x: camX(t), y: camY(t), zoom: camZ(t) }),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      if (t > LINES.N04) { LT.advanceTo(t); LT.renderInto(S, ctx.comp); }
      for (const [A, P, t0] of [[FA, poseFa(t), 8.05], [MO, poseMo(t), 6.6]]) {
        const k = clamp01((t - t0 - 0.9) / 0.4);
        if (k > 0) S.wash({ polys: [ellipse(P.x + 8, P.y + 2, A.w * 0.6, 9, 24)] }, { mix: { ai: 0.3, enji: 0.12, kusa: 0.05 }, dens: 0.5 * k, soft: 3, edge: [0.6, 0.3, 0.1], seed: 1600 });
        A.render(S, ctx.comp, t, P);
      }
      // the baby covers what's behind him (his mother's foot and shadow) as he's painted in: a solid little stone, not a stain
      { const tD = WORDS.N03.welcomed - 0.05, k = clamp01((t - tD - 0.4) / 0.35);
        if (k > 0) S.knockout([GROK_POLY], { soft: 1.0, thr: 0.45, amt: 0.98 * k, edge: [0.5, 0.25, 0.1], seed: 1390 }); }
      G2.advanceTo(t); G2.renderInto(S, ctx.comp);
      const gust = gustAt(t);
      // glints on the lake: short lifts of paint that drift and shimmer
      if (t > 6.6) {
        const R = rng('glint'), polys = [];
        for (let i = 0; i < 22; i++) {
          const y = 618 + R() * 170, x = ((R() * 2300 + t * (8 + R() * 10)) % 2300) - 200, len = 30 + R() * 90;
          const life = 0.5 + 0.5 * Math.sin(t * (0.8 + R()) + R() * 6);
          if (life < 0.35) continue;
          const th = 1.2 + 1.6 * life;
          polys.push([[x, y], [x + len * 0.5, y - th], [x + len, y], [x + len * 0.5, y + th * 0.6]]);
        }
        S.knockout(polys, { soft: 0.8, thr: 0.4, amt: 0.45 * clamp01((t - 6.6) / 1.0), edge: [1.5, 0.6, 0.3], edgeScale: [30, 8, 3] });
      }
      // faces
      MO.face(S, poseMo(t), face('mo', t), 960, FACE_GEO.mo);
      FA.face(S, poseFa(t), face('fa', t), 970, FACE_GEO.fa);
      drawFace(S, GROK, face('gk', t), FACE_GEO.gk, 980);
      // petals: the gentle fall, and the gust of passing years sweeping through from the right
      const pet = [];
      for (const p of PETALS) {
        const u = t - p.t0;
        if (u < 0) continue;
        const x = p.x0 + p.vx * u + 22 * Math.sin(u * 2.2 + p.ph) - gust * 260 * u, y = p.y0 + p.vy * u;
        if (y > 1150 || x < -150) continue;
        { const fl = flutter(u, p.seed, { vy: p.vy }); pet.push([x + fl.dx, y + fl.dy, p.sz, fl.rot, fl.turn, p.seed]); }
      }
      for (const p of GUST) {
        const u = t - p.t0;
        if (u < 0) continue;
        const x = p.x0 + p.vx * u, y = p.y0 + p.vy * u + p.amp * Math.sin(u * 3.1 + p.ph);
        if (x < -200 || y > 1200) continue;
        { const fl = flutter(u * 2.2, p.seed, { A: 8, vy: 20 }); pet.push([x + fl.dx, y + fl.dy, p.sz, fl.rot + u * 3, fl.turn, p.seed]); }
      }
      if (pet.length) drawPetals(S, FILM, pet, 0.85);
    },
  }],
};
