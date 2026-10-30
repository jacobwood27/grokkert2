// v2 test B — the opening line, painted the way a watercolorist paints: wet sky, colors dropped in, mountains into mist,
// a lake that takes their reflections, a cherry tree, two rocks. Then it lives: petals fall, the water glints, the rocks wake and blush.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse, chaikin, noise1 } from '../shapes.js';

const DUR = 14.0, VOICE_T = 4.0;
let L = null, WORDS = {};
const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const between = (t, a, b) => ease((t - a) / (b - a));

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
  // ---- 1. the sky: clear water first (the paper darkens and shines), then color into it: blue high, rose, gold low ----
  for (let i = 0; i < 6; i++) {
    const y = 5 + i * 118;
    const pts = [[-160, y + 10 * (R() - 0.5)], [480, y + 16 * (R() - 0.5)], [1100, y + 16 * (R() - 0.5)], [1650, y + 16 * (R() - 0.5)], [2080, y + 10 * (R() - 0.5)]];
    Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.15 + i * 0.1, dur: 0.42, r: 88, water: 0.7, pig: {}, seed: 100 + i, taper: [0.02, 0.02], bristle: 0 });
  }
  const band = (y, amp, pig, t0, r, seed, dir) => {
    const pts = []; for (let k = 0; k <= 8; k++) pts.push([lerp(-160, 2080, k / 8), y + amp * Math.sin(k * 1.3 + seed)]);
    Lr.stroke({ pts: dir < 0 ? pts.reverse() : pts, t0, dur: 0.55, r, water: 0.3, pig, seed, taper: [0.03, 0.03], bristle: 0.1 });
  };
  band(40, 20, { ai: 0.26, turq: 0.06 }, 0.7, 95, 201, 1);
  band(175, 26, { ai: 0.12, enji: 0.08 }, 0.85, 70, 202, -1);
  band(300, 22, { enji: 0.2, too: 0.04 }, 1.0, 75, 203, 1);
  band(420, 18, { too: 0.28, enji: 0.08 }, 1.15, 80, 204, -1);
  band(560, 12, { too: 0.08, enji: 0.04 }, 1.3, 70, 205, 1);
  // two soft clouds, rose into the blue
  Lr.stroke({ pts: [[1180, 190], [1420, 150], [1700, 162], [1880, 130]], t0: 1.4, dur: 0.33, r: 34, water: 0.3, pig: { enji: 0.14, ai: 0.06 }, seed: 206, taper: [0.3, 0.5] });
  Lr.stroke({ pts: [[80, 230], [300, 205], [520, 220]], t0: 1.5, dur: 0.28, r: 28, water: 0.3, pig: { enji: 0.12, ai: 0.05 }, seed: 207, taper: [0.3, 0.5] });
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
  Lr.reserve(polyMo, 4.3, T_MO - 0.02); Lr.reserve(polyFa, 4.3, T_FA - 0.02);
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
  paintRock(Lr, ROCKS.mo, polyMo, T_MO, 650, { stone: 0.2, enji: 0.06, too: 0.025, ai: 0.02 });
  paintRock(Lr, ROCKS.fa, polyFa, T_FA, 600, { stone: 0.25, ai: 0.05, enji: 0.03 });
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

// petals: falling from the canopy, fluttering, a few settling on the water
const PETALS = Array.from({ length: 40 }, (_, i) => {
  const R = rng('petal', i);
  return { t0: 10.8 + R() * 3.0, x0: 1200 + R() * 700, y0: 380 + R() * 320, vx: -30 - R() * 50, vy: 45 + R() * 35, ph: R() * 6.28, sz: 7 + R() * 6, seed: 900 + i };
});

// ?sim.gran=0.2&sim.level=0.5 ... override sim params for quick look tests
function simOverrides() {
  const o = {};
  for (const [k, v] of new URLSearchParams(location.search)) if (k.startsWith('sim.')) o[k.slice(4)] = parseFloat(v);
  return o;
}

export default {
  dur: DUR,
  async init(film) {
    const sel = await (await fetch('/gen/voices/selected.json')).json();
    const v = sel.N01;
    for (const x of v.words) { const w = x[0].toLowerCase().replace(/[^a-z]/g, ''); if (!(w in WORDS)) WORDS[w] = VOICE_T - v.lead + x[1]; }
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 7,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paint(L);
    blossoms(L, (WORDS.loved ?? 9.5) + 0.05);
    // the blush: pink dropped into their cheeks on "loved" (the paint does the acting)
    const tl = (WORDS.loved ?? 9.5) + 0.3;
    for (const [key, rk] of Object.entries(ROCKS)) {
      const ex = key === 'fa' ? [-0.2, 0.2] : [-0.22, 0.2];
      for (const [k, dx] of ex.entries()) {
        const at = [rk.x + dx * rk.w * 1.25, rk.y - rk.h * 0.42], tt = tl + k * 0.08 + (key === 'mo' ? 0.1 : 0);
        L.drop({ at, t: tt - 0.25, r: rk.w * 0.1, water: 0.35, pig: {}, seed: 940 + k });
        L.drop({ at, t: tt, r: rk.w * 0.05, water: 0.05, pig: { enji: 0.45 }, seed: 950 + k + (key === 'mo' ? 5 : 0) });
      }
    }
  },
  scenes: [{
    id: 'v2b', t0: 0, paperSeed: 7,
    camera: (u, t) => { const k = ease(clamp01((t - 0.5) / 9.5)), k2 = clamp01((t - 10) / 4); return { x: lerp(960, 975, k), y: lerp(470, 610, k) + 8 * k2, zoom: 1.02 + 0.09 * k + 0.015 * k2 }; },
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t);
      L.renderInto(S, ctx.comp);
      // glints on the lake: short lifts of paint that drift and shimmer
      if (t > 6.6) {
        const R = rng('glint');
        const polys = [];
        for (let i = 0; i < 22; i++) {
          const y = 618 + R() * 170, x = ((R() * 2300 + t * (8 + R() * 10)) % 2300) - 200, len = 30 + R() * 90;
          const life = 0.5 + 0.5 * Math.sin(t * (0.8 + R()) + R() * 6);
          if (life < 0.35) continue;
          const th = 1.2 + 1.6 * life;
          polys.push([[x, y], [x + len * 0.5, y - th], [x + len, y], [x + len * 0.5, y + th * 0.6]]);
        }
        S.knockout(polys, { soft: 0.8, thr: 0.4, amt: 0.45 * clamp01((t - 6.6) / 1.0), edge: [1.5, 0.6, 0.3], edgeScale: [30, 8, 3] });
      }
      // the rocks' eyes: ink, opened on their words
      const wLovely = WORDS.lovely ?? 3.6, wWonder = WORDS.wonderful ?? 5.5, wLoved = WORDS.loved ?? 7.5, wMuch = WORDS.much ?? 8.8;
      const happy = t > wMuch + 0.15;
      const eyes = (rk, open, lookX, seed) => {
        const tw = rk === ROCKS.mo ? 7.8 : 9.3;
        if (t < tw) return;
        const alpha = clamp01((t - tw) / 0.25);
        const y = rk.y - rk.h * 0.58, dx = rk.w * 0.13, er = rk.w * 0.035;
        const strokes = [], holes = [];
        for (const sx of [-1, 1]) {
          const cx = rk.x + sx * dx + lookX * er * 1.2;
          if (happy) strokes.push({ pts: [[cx - er * 1.4, y + 2], [cx, y - er * 1.1], [cx + er * 1.4, y + 2]], w: 2.4, seed: seed + sx, start: 'taper', end: 'taper', dry: 0.2 });
          else if (open < 0.5) strokes.push({ pts: [[cx - er * 1.3, y], [cx, y + er * 0.5], [cx + er * 1.3, y]], w: 2.2, seed: seed + sx, start: 'taper', end: 'taper', dry: 0.2 });
          else {
            strokes.push({ pts: [[cx, y - er * 0.55], [cx, y + er * 0.55]], w: er, seed: seed + sx + 3, start: 'blunt', end: 'blunt', dry: 0 });
            holes.push(ellipse(cx - er * 0.3, y - er * 0.4, er * 0.3, er * 0.3, 10));
          }
        }
        S.ink(strokes, { dens: 1.6 * alpha, bleed: 0.4, bleedW: 1.2, rough: 0.1, kasure: 0.2, core: 0.1, seed });
        if (holes.length) S.knockout(holes, { soft: 0.5, thr: 0.5, amt: 0.95 * alpha, edge: [0.3, 0.1, 0.1] });
      };
      eyes(ROCKS.mo, between(t, 7.85, 8.05), lerp(0.1, -0.8, between(t, 8.1, 8.7)), 960);
      eyes(ROCKS.fa, between(t, 9.35, 9.55), lerp(0.2, 0.8, between(t, 9.4, 9.9)), 970);
      // petals
      const pet = [];
      for (const p of PETALS) {
        const u = t - p.t0;
        if (u < 0) continue;
        let x = p.x0 + p.vx * u + 22 * Math.sin(u * 2.2 + p.ph), y = p.y0 + p.vy * u;
        if (y > 640 && p.seed % 3 === 0) { y = 640 + (y - 640) * 0.0; }          // a few settle on the water
        if (y > 1150 || x < -150) continue;
        const a = u * 3 + p.ph, s = p.sz * (0.6 + 0.4 * Math.abs(Math.sin(u * 2.5 + p.ph)));
        pet.push(chaikin([[x - s * Math.cos(a), y - s * Math.sin(a)], [x + s * 0.5 * Math.sin(a), y - s * 0.5 * Math.cos(a)],
          [x + s * Math.cos(a), y + s * Math.sin(a)], [x - s * 0.5 * Math.sin(a), y + s * 0.5 * Math.cos(a)]], 2, true));
      }
      if (pet.length) S.wash({ polys: pet }, { mix: { enji: 1, too: 0.08 }, dens: 0.26, soft: 0.7, edge: [0.8, 0.4, 0.2], edgeScale: [10, 4, 2], rim: 0.8, rimW: 0.8, gran: 0.2, seed: 990 });
    },
  }],
};
