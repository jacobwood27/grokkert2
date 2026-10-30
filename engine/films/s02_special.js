// Scene 2 — "Grokkert was special." A spring hillside above the lake, a vermilion pagoda on the far hill, a big flowering tree,
// flowers everywhere. Grokkert hops in and the meadow blooms around him; "five hundred pounds" lands with a thump that shakes the
// painting; a chestnut bonks him ("hard, but not too hard"); a sunbeam and a butterfly ("shiny"); he tumbles end over end
// ("angular"); the camera leans in to his veins; his parents hop in on "wonderful".
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse, chaikin } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, fill, blinkAt } from './lib2.js';
import { RockActor, MOTHER, FATHER, GROK_KID, hop, hops, breathe, paintSky, flowerMass, paintTree, foliage, thickPoly, grassTufts } from './lib3.js';
import { flutter, drawPetals, falling, snow, fireflies, dragonfly } from '../chars/particles.js';
import { marks } from '../chars/marks.js';

const DUR = 29.0;
const LINES = { N05: 1.8, N06a: 8.0, N06b: 11.2, N06c: 14.5, N06d: 17.9, N07: 23.2 };
let W = null, L = null, GK = null, MO = null, FA = null;
const TREE_TIP = [930, 452];
const GROUND = 900;

// the world paints itself outward from him while the camera pulls back: the ground under him first, then the flowers and the
// tree, the hills and the pagoda, and the sky last
function pagoda(Lr, px, pb, t0) {
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const y = pb - i * 30, w = 70 - i * 10, t = t0 + i * 0.07;
    Lr.stroke({ pts: [[px - w * 0.32, y + 2], [px + w * 0.32, y + 2]], t0: t, dur: 0.05, r: 7, water: 0.2, pig: { shu: 0.75, enji: 0.25 }, seed: 2210 + i, rough: 0.4 });
    Lr.stroke({ pts: [[px - w * 0.72, y - 5], [px - w * 0.35, y - 13], [px, y - 16], [px + w * 0.35, y - 13], [px + w * 0.72, y - 5]], t0: t + 0.03, dur: 0.06, r: 3.8,
      water: 0.16, pig: { sumi: 1.0, ai: 0.35 }, seed: 2220 + i, taper: [0.5, 0.5], rough: 0.4 });
  }
  Lr.stroke({ pts: [[px, pb - tiers * 30 - 2], [px, pb - tiers * 30 - 44]], t0: t0 + 0.4, dur: 0.05, r: 1.5, water: 0.1, pig: { sumi: 1.2 }, seed: 2230 });
  for (let k = 0; k < 4; k++) Lr.drop({ at: [px, pb - tiers * 30 - 12 - k * 8], t: t0 + 0.42, r: 2.4, water: 0.05, pig: { sumi: 1.0, too: 0.2 }, seed: 2231 + k });
}
function paint(Lr) {
  // the ground, rows spreading out from where he stands
  // each row goes out both ways from him in two or three overlapping strokes of slightly different pale greens (bluer far, warmer near)
  const rows = [0, 1, -1, 2, -2, 3, 4, 5, 6, -3, -4, -5, -6], Rg = rng('s02ground');
  rows.forEach((k, i) => {
    const y = 900 + k * 42, u = clamp01((y - 650) / 520);
    const base = { kusa: lerp(0.08, 0.15, u), ai: lerp(0.05, 0.015, u), turq: lerp(0.015, 0, u), too: lerp(0.02, 0.08, u) };
    for (const dir of [-1, 1]) {
      const xe = dir < 0 ? -160 : 2080; let x = 960, j = 0;
      for (;;) {
        const len = 380 + Rg() * 520, xb = dir < 0 ? Math.max(xe, x - len) : Math.min(xe, x + len);
        const v = 0.75 + Rg() * 0.5, pig = Object.fromEntries(Object.entries(base).map(([n, q]) => [n, q * v]));
        if (Rg() < 0.25) pig.ai += 0.025; else if (Rg() < 0.3) pig.too += 0.05;
        Lr.stroke({ pts: [[x, y + (Rg() - 0.5) * 8], [(x + xb) / 2, y + (Rg() - 0.5) * 10], [xb, y + (Rg() - 0.5) * 8]], t0: 0.1 + i * 0.07 + Math.abs(x - 960) / 1120 * 0.35,
          dur: Math.max(0.05, 0.35 * Math.abs(xb - x) / 1120), r: 40, water: 0.45, pig, seed: 2260 + i * 20 + (dir > 0 ? 10 : 0) + j++, taper: [0.08, 0.1], bristle: 0.5, rough: 0.8 });
        if (xb === xe) break;
        x = xb - dir * 40;
      }
    }
  });
  Lr.stroke({ pts: [[-160, 1080], [300, 1000], [700, 960], [1100, 930], [1500, 900], [2080, 880]], t0: 1.0, dur: 0.3, r: 30, water: 0.3, pig: { too: 0.07, enji: 0.03 }, seed: 2270, taper: [0.1, 0.6] });
  Lr.dry(1.15, 0.3, 40);
  // the flowering tree on the left, and flowers all around
  paintTree(Lr, 1.3, [[250, 1170], [270, 1000], [300, 860], [330, 720], [380, 600], [430, 520]],
    [[[330, 720], [480, 620], [640, 540], [800, 480], TREE_TIP], [[380, 600], [300, 520], [200, 470]], [[430, 520], [520, 430], [600, 390]], [[300, 860], [180, 800], [80, 790]],
     [[640, 540], [700, 470], [760, 430]]], { r: 22, seed: 2300 });
  flowerMass(Lr, 250, 1080, 560, 170, 1.4, { n: 60, seed: 31 });
  flowerMass(Lr, 1680, 1060, 560, 180, 1.55, { n: 60, seed: 32, colors: [{ enji: 0.8 }, { too: 0.7, shu: 0.05 }, { ai: 0.35, enji: 0.3 }, { enji: 0.3 }] });
  flowerMass(Lr, 1560, 800, 280, 90, 1.7, { n: 24, seed: 33, colors: [{ ai: 0.4, enji: 0.15 }, { ai: 0.3, turq: 0.08 }, { enji: 0.3 }] });
  flowerMass(Lr, 110, 820, 240, 100, 1.8, { n: 22, seed: 34, colors: [{ too: 0.75, shu: 0.05 }, { enji: 0.5 }] });
  Lr.dry(2.0, 0.2, 30);
  foliage(Lr, [[640, 470, 120], [860, 440, 100], [440, 470, 110], [200, 460, 90], [560, 380, 90], [130, 780, 60], [760, 400, 70], [330, 540, 80], [960, 420, 60]], 2.0,
    { colors: [{ enji: 0.42 }, { enji: 0.26, too: 0.03 }, { enji: 0.14 }, { enji: 0.55, ai: 0.04 }], seed: 2320, size: [12, 24], dur: 0.35 });
  // mid hills with little trees in blossom, far hills into mist, the pagoda
  const mid = [[-160, 600], [200, 570], [520, 598], [900, 575], [1300, 600], [1700, 572], [2080, 598]];
  fill(Lr, [...mid, [2080, 668], [-160, 668]], { t0: 2.2, dur: 0.35, r: 30, gap: 0.8, water: 0.4, pig: { kusa: 0.1, ai: 0.055, turq: 0.02 }, pigLast: { kusa: 0.08, too: 0.06 }, seed: 2240, bristle: 0.5 });
  foliage(Lr, [[180, 578, 34], [420, 590, 30], [1150, 585, 32], [1640, 580, 38], [1880, 590, 30]], 2.45, { colors: [{ enji: 0.4 }, { enji: 0.25, too: 0.03 }, { enji: 0.55 }], seed: 2250, size: [8, 14], dur: 0.25 });
  Lr.dry(2.65, 0.2, 30);
  const far = [[-160, 520], [120, 470], [320, 490], [560, 440], [800, 480], [1040, 455], [1300, 420], [1520, 452], [1760, 430], [2080, 470]];
  fill(Lr, [...far, [2080, 600], [-160, 600]], { t0: 2.7, dur: 0.35, r: 28, gap: 0.8, water: 0.4, waterLast: 0.5, pig: { ai: 0.1, enji: 0.06, turq: 0.02 }, pigLast: { ai: 0.01 }, seed: 2200, rowDur: 0.25 });
  Lr.dry(3.05, 0.2, 40);
  pagoda(Lr, 1430, 440, 3.1);
  // the sky last, as the camera opens up to it
  paintSky(Lr, 3.2, { top: { ai: 0.32, turq: 0.16 }, cloud: { enji: 0.22, too: 0.05 }, low: { too: 0.2, enji: 0.08 }, horizon: 430, seed: 2100 });
  // "special": the meadow blooms around him
  const tS = W.N05.special + 0.1;
  flowerMass(Lr, 860, 935, 150, 50, tS, { n: 10, seed: 35, dur: 0.5, greenFirst: false });
  flowerMass(Lr, 1070, 930, 150, 50, tS + 0.15, { n: 10, seed: 36, dur: 0.5, greenFirst: false, colors: [{ too: 0.7 }, { enji: 0.6 }] });
  // ... and on out, ring after ring, in every colour the meadow has
  [[760, 960, 170, 50, 0.3, [{ enji: 0.75 }, { too: 0.65 }]], [1180, 965, 170, 50, 0.4, [{ ai: 0.4, enji: 0.3 }, { enji: 0.55, shu: 0.1 }]],
   [640, 900, 150, 40, 0.55, [{ too: 0.75 }, { shu: 0.35, too: 0.3 }]], [1300, 900, 160, 40, 0.6, [{ enji: 0.7 }, { turq: 0.35, ai: 0.2 }]],
   [900, 1010, 220, 50, 0.75, [{ enji: 0.6 }, { too: 0.6 }, { ai: 0.35, enji: 0.3 }]], [1110, 1020, 220, 50, 0.85, [{ enji: 0.8 }, { too: 0.55, shu: 0.08 }]]].forEach(([x, y, w, h, dt, c], i) =>
    flowerMass(Lr, x, y, w, h, tS + dt, { n: 14, seed: 90 + i, dur: 0.5, greenFirst: i % 2 === 0, colors: c }));
  // blooms keep arriving here and there, all through the scene
  const spots = [[520, 820, 120, 50], [1320, 830, 130, 50], [700, 1110, 180, 60], [1250, 1120, 170, 60], [1880, 860, 150, 60], [60, 1000, 130, 60], [980, 1140, 160, 50],
    [1600, 900, 160, 50], [300, 900, 150, 50], [1450, 1110, 180, 60], [800, 850, 130, 40], [1750, 960, 150, 50]];
  spots.forEach(([x, y, w, h], i) => flowerMass(Lr, x, y, w, h, 7.5 + i * 1.5, { n: 14, seed: 40 + i, dur: 0.6 }));
  // "wonderful": a last burst around the family
  flowerMass(Lr, 1120, 960, 520, 80, W.N07.wonderful + 0.2, { n: 26, seed: 49, dur: 0.9, greenFirst: false, colors: [{ enji: 0.7 }, { too: 0.7 }, { ai: 0.35, enji: 0.3 }, { enji: 0.35, shu: 0.1 }] });
}

// ---- overlays that keep the air alive ----
const PETALS = Array.from({ length: 90 }, (_, i) => { const R = rng('p02', i); return { t0: R() * DUR, x0: 150 + R() * 900, y0: 380 + R() * 200, vx: 25 + R() * 45, vy: 40 + R() * 35, ph: R() * 6.3, sz: 6 + R() * 5 }; });
const BURST = Array.from({ length: 60 }, (_, i) => { const R = rng('b02', i); const a = -Math.PI * (0.1 + 0.8 * R()); return { x0: 200 + R() * 1600, y0: 800 + R() * 300, vx: Math.cos(a) * (120 + R() * 200), vy: Math.sin(a) * (220 + R() * 250), ph: R() * 6.3, sz: 5 + R() * 5, pink: R() < 0.6 }; });
function petalPoly(x, y, s, a) {
  return chaikin([[x - s * Math.cos(a), y - s * Math.sin(a)], [x + s * 0.5 * Math.sin(a), y - s * 0.5 * Math.cos(a)], [x + s * Math.cos(a), y + s * Math.sin(a)],
    [x - s * 0.5 * Math.sin(a), y + s * 0.5 * Math.cos(a)]], 2, true);
}

// Grokkert's path through the scene
function grokPose(t) {
  const w = W, n5 = w.N05, tl = n5.special + 0.1, tp = n5.pounds;
  let p;
  if (t < tl + 0.6) p = t > tl - 0.25 ? hop(t, tl - 0.25, tl + 0.15, [960, GROUND], [960, GROUND], 26, 0) : { x: 960, y: GROUND, rot: 0 };
  else if (t < tp + 0.05) p = t > tp - 0.65 ? hop(t, tp - 0.65, tp, [960, GROUND], [960, GROUND], 130, 0) : { x: 960, y: GROUND, rot: 0 };
  else if (t < w.N06a.hard - 0.02) p = { x: 960, y: GROUND, rot: 0 };
  else if (t < w.N06c.angular) p = { x: 960, y: GROUND, rot: 0 };
  else if (t < w.N06c.angular + 0.95) {                        // a tumble: up, over, and down again a little further on
    const u = clamp01((t - w.N06c.angular - 0.05) / 0.85), h2 = hop(t, w.N06c.angular + 0.05, w.N06c.angular + 0.9, [960, GROUND], [1140, GROUND], 110, 0);
    p = { ...h2, rot: Math.PI * 2 * ease(u) };
  } else p = { x: 1140, y: GROUND, rot: 0 };
  const land = [tp, w.N06a.hard, w.N06c.angular + 0.9].reduce((q, tt) => q + Math.max(0, 1 - Math.abs(t - tt) / 0.14) * (tt === tp ? 0.24 : 0.1), 0);
  const b = breathe(t, 0.3);
  return { ...p, sx: (p.sx ?? 1) * b.sx * (1 + land), sy: (p.sy ?? 1) * b.sy * (1 - land) };
}
function grokFace(t) {
  const w = W, tl = w.N05.special + 0.1;
  const s = { alpha: 1, open: 1, lookX: 0.4, lookY: 0, happy: false, mouth: 0 };
  if (t < tl) { s.lookX = 0.35 * Math.sin(t * 1.3); s.lookY = -0.3; }        // looking about as his world appears around him
  if (t > tl - 0.2 && t < tl + 1.2) s.happy = true;
  if (Math.abs(t - w.N05.pounds - 0.1) < 0.35) { s.open = 0; s.lookX = 0; }
  if (t > w.N06a.hard - 0.02 && t < w.N06a.hard + 0.45) { s.open = 0; s.lookY = 0.3; }
  if (t > w.N06a.not && t < w.N06a.hard + 0.6) s.happy = true;
  if (t > w.N06b.shiny - 0.3 && t < w.N06b.shiny + 3.0) { const bp = butterfly(t); s.lookX = clamp01((bp[0] - 1100) / 250 + 0.5) * 1.6 - 0.8; s.lookY = clamp01((bp[1] - 840) / 80) - 0.6; }
  if (t > w.N06b.shiny + 1.6 && t < w.N06b.shiny + 2.4) s.happy = true;
  if (t > w.N06c.angular && t < w.N06c.angular + 0.85) { s.open = 0; }
  if (t > w.N06c.too && t < w.N06c.too + 1.0) s.happy = true;
  if (t > w.N06d.veins && t < w.N06d.but) { s.lookY = 0.7; s.lookX = -0.5; }
  if (t > w.N06d.gaudy + 0.1 && t < w.N06d.gaudy + 0.9) s.happy = true;
  if (t > w.N07.wonderful - 0.2) s.happy = true;
  s.open *= blinkAt(t, [6.2, 12.1, 21.6]);
  return s;
}
// the butterfly: in from the right, loops around him, away up-left
function butterfly(t) {
  const t0 = W.N06b.shiny - 0.6, u = t - t0, cx = 1030, cy = 800;
  if (u < 0) return [2200, 600];
  if (u < 0.9) return [lerp(2000, cx + 120, u / 0.9), lerp(560, cy, u / 0.9) + 20 * Math.sin(u * 9)];
  if (u < 3.4) { const a = (u - 0.9) * 2.6; return [cx + Math.cos(a) * 120, cy + Math.sin(a) * 40 - 30 + 8 * Math.sin(u * 11)]; }
  const v = u - 3.4; return [cx + 120 - v * 380, cy - 30 - v * 160 + 15 * Math.sin(v * 8)];
}
function chestnut(t) {
  const th = W.N06a.hard, t0 = th - 0.55;
  if (t < t0) return null;
  if (t < th) { const u = (t - t0) / 0.55; return [lerp(TREE_TIP[0], 962, u), lerp(TREE_TIP[1] + 10, GROUND - 92 - 10, u * u), 1.2 * u]; }
  const u = t - th;                                              // off his head, a bounce, a roll to rest (turning as it goes: distance / radius)
  if (u < 0.55) return [962 + u * 170, GROUND - 102 - (u * 520 - 0.5 * 1900 * u * u), 1.2 + u * 170 / 9];
  if (u < 0.9) { const v = u - 0.55; return [1055 + v * 120, GROUND - 12 - Math.sin(Math.PI * v / 0.35) * 26, 1.2 + (93 + v * 120) / 9]; }
  const xr = 30 * (1 - Math.exp(-(u - 0.9) * 3)); return [1097 + xr, GROUND - 12, 1.2 + (135 + xr) / 9];
}

let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 11,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paint(L);
    GK = new RockActor(film, { ...GROK_KID, t0: -1.8, start: -2.2 });          // already there on the first frame (the match with the baby)
    MO = new RockActor(film, { ...MOTHER, t0: 0.3, blushAt: [[W.N07.lucky + 0.1, 0.2]] });
    FA = new RockActor(film, { ...FATHER, t0: 0.35, blushAt: [[W.N07.lucky + 0.25, 0.14]] });
    GK.blush(W.N07.lucky + 0.2, 0.3, 95);
  },
  scenes: [{
    id: 's02', t0: 0, paperSeed: 11,
    camera: (() => {
      const path = cameraPath([[0, 960, 787, 1.9], [0.8, 960, 770, 1.75], [2.4, 960, 700, 1.3], [4.2, 960, 575, 1.03], [6.6, 965, 610, 1.1], [10.5, 985, 650, 1.18], [14.3, 1040, 660, 1.2],
        [17.9, 1100, 700, 1.3], [19.2, 1135, 812, 2.0], [22.3, 1140, 820, 2.15], [24.6, 1110, 650, 1.14], [27.9, 1090, 640, 1.1], [29, 1150, 640, 1.1]]);
      return (u, t) => {
        const c = path(t), k = Math.max(0, 1 - (t - (W ? W.N05.pounds : 7.8)) / 0.6);
        if (W && t > W.N05.pounds && k > 0) { c.x += Math.sin(t * 90) * 7 * k; c.y += Math.cos(t * 70) * 6 * k; }
        return c;
      };
    })(),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      // drifting clouds of pale rose, slow
      const clouds = [[200, 180, 160, 26], [900, 120, 220, 30], [1500, 210, 180, 24]].map(([x, y, rw, rh], i) =>
        ellipse(((x + t * (6 + i * 3)) % 2300) - 150, y + 6 * Math.sin(t * 0.3 + i), rw, rh, 24));
      S.wash({ polys: clouds }, { mix: { enji: 0.5, too: 0.1 }, dens: 0.05 * clamp01((t - 2.2) / 1.5), soft: 8, edge: [2, 1, 0.5], edgeScale: [60, 20, 6], rim: 0.2, seed: 2400 });
      // the family
      const gp = grokPose(t);
      const moX = lerp(2150, 1370, ease((t - (w.N07.he - 0.4)) / 1.2)), faX = lerp(-250, 905, ease((t - (w.N07.he - 0.55)) / 1.3));
      const mo = t > w.N07.he - 0.5 ? hops(t, [[w.N07.he - 0.4, 2150, GROUND], [w.N07.he + 0.1, 1800, GROUND], [w.N07.he + 0.55, 1550, GROUND], [w.N07.he + 0.95, 1370, GROUND]], 50) : null;
      const fa = t > w.N07.he - 0.6 ? hops(t, [[w.N07.he - 0.55, -250, GROUND], [w.N07.he - 0.05, 150, GROUND], [w.N07.he + 0.45, 560, GROUND], [w.N07.he + 0.95, 905, GROUND]], 55) : null;
      const lean = between(t, w.N07.lucky - 0.3, w.N07.lucky + 0.3);
      if (fa) { fa.rot = (fa.rot || 0) + 0.08 * lean; FA.render(S, ctx.comp, t, fa); }
      if (mo) { mo.rot = (mo.rot || 0) - 0.08 * lean; MO.render(S, ctx.comp, t, mo); }
      GK.render(S, ctx.comp, t, gp);
      if (fa) FA.face(S, fa, { alpha: 1, open: 1, happy: t > w.N07.wonderful, lookX: 0.8, lookY: 0.3 }, 970);
      if (mo) MO.face(S, mo, { alpha: 1, open: 1, happy: t > w.N07.wonderful + 0.1, lookX: -0.8, lookY: 0.3 }, 960);
      GK.face(S, gp, grokFace(t), 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // the chestnut
      const c = chestnut(t);
      if (c) {
        marks(FILM).draw(S, ctx.comp, 'chestnut', { x: c[0], y: c[1], rot: c[2] || 0, sx: 1.05, sy: 1.05 });
      }
      // a sunbeam that sweeps across him, and the glints it wakes on his gold
      const tb = w.N06b.shiny - 0.1;
      if (t > tb && t < tb + 1.6) {
        const u = (t - tb) / 1.6, x = lerp(500, 1500, u), a = Math.sin(Math.PI * u);
        S.knockout([[[x - 60, 250], [x + 40, 250], [x + 190, 1100], [x + 90, 1100]]], { soft: 30, thr: 0.4, amt: 0.22 * a, edge: [1, 0.5, 0.2], edgeScale: [80, 20, 5] });
      }
      const glintT = [[w.N06b.shiny + 0.3, [-0.35, -0.3]], [w.N06b.shiny + 0.9, [0.33, -0.5]], [w.N06b.not + 0.1, [-0.05, -0.9]], [w.N06d.precious, [-0.33, -0.25]], [w.N06d.precious + 0.5, [0.35, -0.3]], [w.N06d.not, [0.02, -0.9]]];
      for (const [tg, [u, v]] of glintT) {
        const k = 1 - Math.abs(t - tg) / 0.35;
        if (k <= 0) continue;
        const [gx, gy] = GK.toWorld(gp, [u * GK.w, v * GK.h]), s = 3 + 9 * k;
        S.knockout([ellipse(gx, gy, 2 + 5 * k, 2 + 5 * k, 14)], { soft: 1.4, thr: 0.4, amt: 0.85 * k, edge: [0.8, 0.4, 0.2], seed: 2505 });          // a glint: paper light, lifted soft
      }
      // the butterfly
      if (t > w.N06b.shiny - 0.6 && t < w.N06b.shiny + 6) {
        // wings beat about seven times a second; the body rides up on each downstroke; the wings show their full width at the top of
        // the stroke and close edge-on at the bottom
        const ph = t * 2 * Math.PI * 7, [bx0, by0] = butterfly(t), by = by0 - 3 * Math.max(0, Math.sin(ph)), bx = bx0, fl = 0.2 + 0.8 * Math.abs(Math.cos(ph * 0.5));
        const M2 = marks(FILM);
        for (const sd of [-1, 1]) M2.draw(S, ctx.comp, 'bfWing', { x: bx + sd * 7 * fl, y: by, sx: sd * fl * 1.05, sy: 1.05 });
        M2.draw(S, ctx.comp, 'bfBody', { x: bx, y: by + 1, sx: 1, sy: 1 });
      }
      // petals: always drifting off the big tree; a burst on the thump
      const pet = [];
      for (const p of PETALS) {
        const u = ((t - p.t0) % DUR + DUR) % DUR;
        if (u > 9 || t - u < 2.3) continue;
        const x = p.x0 + p.vx * u + 22 * Math.sin(u * 2 + p.ph), y = p.y0 + p.vy * u;
        if (y < 1170) { const fl = flutter(u, 2600 + Math.round(p.ph * 100), { vy: p.vy }); pet.push([x + fl.dx, y + fl.dy, p.sz, fl.rot, fl.turn, Math.round(p.ph * 10)]); }
      }
      const tp = w.N05.pounds;
      if (t > tp && t < tp + 2.5) for (const b of BURST) {
        const u = t - tp, x = b.x0 + b.vx * u, y = b.y0 + b.vy * u + 0.5 * 500 * u * u;
        if (y < 1170) { const fl = flutter(u * 1.8, 2700 + Math.round(b.ph * 100), { A: 10, vy: 30 }); pet.push([x + fl.dx, y + fl.dy, b.sz, fl.rot + u * 4, fl.turn, Math.round(b.ph * 10)]); }
      }
      if (pet.length) drawPetals(S, FILM, pet, 0.8);
      // foreground grass that sways (and bows at the thump)
      grassTufts(S, t, { seed: 2600, mix: { kusa: 0.9, ai: 0.2 }, dens: 0.9, alpha: clamp01((t - 0.5) / 1.0) });
    },
  }],
};
