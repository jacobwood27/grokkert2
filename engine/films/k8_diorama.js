// Concept C — Living diorama. The lakeside as painted planes at different depths (sky, far hills, near hills and lake, the bank,
// a foreground of grass and a cherry branch). The camera cranes down and pushes in, so the planes slide past each other; each
// plane paints itself as it comes into play, and everything keeps living: gusts roll through the grass and reeds, the branch
// bobs and lets petals go, clouds drift, birds cross, the lake glints, dragonflies dart, the two rocks breathe, blink and lean.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { rng, lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace, posed, posePoint, posedRock } from './lib2.js';

const DUR = 12.5, LINES = { N01: 2.6 };
let W = null, SKY = null, FAR = null, NEAR = null, BANK = null, GL = null, BL = null;
const P = { sky: 0.1, far: 0.25, near: 0.5, bank: 1.0, fg: 1.5, fg2: 1.25, reed: 0.62, bird: 0.2, cloud: 0.12 };
const MO = { x: 1130, y: 908, w: 220, h: 150 }, FA = { x: 880, y: 922, w: 266, h: 178 };
const SHORE = chaikin([[-400, 852], [0, 844], [400, 858], [800, 846], [1200, 856], [1600, 842], [2000, 852], [2400, 846]], 1, false);
const PIGS = ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'];
const ridge = pts => chaikin(pts, 1, false);
const CAM = cameraPath([[0, 960, 360, 1.0], [2.0, 962, 370, 1.0], [5.0, 1010, 560, 1.08], [8.0, 1030, 690, 1.24], [10.5, 1015, 720, 1.32], [12.5, 1000, 726, 1.34]]);

// where a plane's own point appears in the main world, for the current camera
function planeK(cam, p) { const cp = [960 + (cam.x - 960) * p, 540 + (cam.y - 540) * p], zp = 1 + (cam.zoom - 1) * p; return { cp, k: zp / cam.zoom }; }
function planeInv(cam, p) { const { cp, k } = planeK(cam, p); return layerInv({ pivot: cp, offset: [cam.x - cp[0], cam.y - cp[1]], sx: k, sy: k }); }
function PP(cam, p, [x, y]) { const { cp, k } = planeK(cam, p); return [cam.x + (x - cp[0]) * k, cam.y + (y - cp[1]) * k]; }

function paintSky(L) {
  for (let i = 0; i < 7; i++) { const y = -160 + i * 130, pts = [[-360, y], [960, y + 8], [2360, y]];
    L.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.15 + i * 0.1, dur: 0.45, r: 92, water: 0.7, pig: {}, seed: 100 + i, taper: [0.02, 0.02] }); }
  [[-110, { ai: 0.28, turq: 0.06 }, 100], [60, { ai: 0.15, enji: 0.08 }, 80], [210, { enji: 0.2, too: 0.04 }, 80], [360, { too: 0.3, enji: 0.08 }, 84], [510, { too: 0.1, enji: 0.04 }, 70]]
    .forEach(([y, pig, r], i) => { const pts = []; for (let k = 0; k <= 8; k++) pts.push([lerp(-360, 2360, k / 8), y + 20 * Math.sin(k * 1.3 + i)]);
      L.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.75 + i * 0.13, dur: 0.55, r, water: 0.3, pig, seed: 200 + i, taper: [0.03, 0.03] }); });
  L.dry(1.75, 0.35, 40);
  const sun = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2.15 - 1.3; sun.push([700 + Math.cos(a) * 24, 300 + Math.sin(a) * 24]); }
  L.stroke({ pts: sun, t0: 2.1, dur: 0.35, r: 36, water: 0.3, pig: { enji: 0.5, too: 0.22, shu: 0.12 }, seed: 210, taper: [0.02, 0.02], rough: 0.25, loadEnd: 1 });
  L.freezeAt = 3.0;
}
function paintFar(L) {
  const far = ridge([[-360, 540], [-100, 500], [180, 462], [300, 478], [430, 432], [560, 462], [700, 492], [850, 470], [1000, 505], [1150, 520], [1300, 470], [1470, 440], [1600, 422], [1760, 455], [2000, 440], [2360, 470]]);
  fill(L, ridgePoly(far, 900), { yTo: 640, t0: 2.5, dur: 0.6, r: 24, water: 0.4, pig: { ai: 0.1, enji: 0.06, turq: 0.012 }, pigLast: {}, fadeFrom: 0.55, seed: 300, gap: 0.62, rowDur: 0.45 });
  L.freezeAt = 3.8;
}
function paintNear(L) {
  const near = ridge([[-360, 590], [-80, 560], [150, 525], [280, 545], [420, 512], [560, 550], [700, 585], [900, 600], [1100, 585], [1330, 545], [1500, 558], [1740, 552], [2000, 568], [2360, 560]]);
  fill(L, ridgePoly(near, 1000), { yTo: 624, t0: 3.0, dur: 0.5, r: 20, water: 0.4, pig: { ai: 0.24, enji: 0.11, sumi: 0.015 }, pigLast: { ai: 0.02 }, fadeFrom: 0.6, seed: 340, gap: 0.62, rowDur: 0.4 });
  L.dry(3.55, 0.25, 40);
  const lake = [[-360, 612], [2360, 612], [2360, 900], [-360, 900]];
  fill(L, lake, { t0: 3.65, dur: 0.45, r: 26, water: 0.42, pig: { enji: 0.03, ai: 0.025 }, pigLast: { ai: 0.1, turq: 0.04 }, seed: 400, bristle: 0.4, gap: 0.7, rowDur: 0.32 });
  for (let i = 0; i < 6; i++) { const y = 628 + i * 24, w = 64 - i * 7; L.stroke({ pts: [[700 - w / 2, y], [700 + w / 2, y + 1]], t0: 3.95 + i * 0.03, dur: 0.1, r: 9 - i * 0.6,
    water: 0.2, pig: { enji: 0.38, too: 0.2 }, seed: 420 + i, taper: [0.3, 0.3] }); }
  L.freezeAt = 4.8;
}
function paintBank(L) {
  const bank = [...SHORE, [2400, 1400], [-400, 1400]];
  fill(L, bank, { t0: 4.3, dur: 0.5, r: 56, water: 0.5, pig: { kusa: 0.14, too: 0.2 }, pigLast: { kusa: 0.2, too: 0.1, ai: 0.05, enji: 0.03 }, seed: 500, gap: 0.7, rowDur: 0.35 });
  L.freezeAt = 5.6;
}
function paintRock(L, rk, ctrl, t0, seed, light, shade) {
  const poly = rockShape(rk, ctrl);
  fillV(L, poly, { t0, dur: 0.45, r: rk.w * 0.12, water: 0.42, pig: light, pigLast: shade, seed });
  L.drop({ at: [rk.x - rk.w * 0.18, rk.y - rk.h * 0.7], t: t0 + 0.4, r: rk.w * 0.2, water: 0.05, pig: { too: 0.07, enji: 0.05 }, seed: seed + 5, mask: poly });
  L.dry(t0 + 0.7, 0.3, 40);
}

// ---- the living overlays ----
const wind = (t, x) => 0.1 + 0.12 * Math.sin(t * 1.6 - x * 0.004) + 0.3 * Math.exp(-Math.pow(((t - x / 700 + 40) % 4.2) - 2.1, 2) / 0.25);
function blades(cam, t, list, p, grow) {
  const polys = [];
  for (const b of list) {
    const g = clamp01((grow(b) ));
    if (g <= 0) continue;
    const h = b.h * ease(g), bend = wind(t, b.x) * b.flex, pts = [], pr = [];
    for (let i = 0; i <= 5; i++) { const s = i / 5, x = b.x + bend * s * s * h + b.lean * s * h, y = b.y - s * h, w = b.w * (1 - s * 0.92);
      pts.push(PP(cam, p, [x - w, y])); pr.push(PP(cam, p, [x + w, y])); }
    polys.push([...pts, ...pr.reverse()]);
  }
  return polys;
}
const GRASS = Array.from({ length: 150 }, (_, i) => { const R = rng('grass', i); return { x: -200 + R() * 2400, y: 1090 + R() * 70, h: 70 + R() * 110, w: 3 + R() * 3.5, flex: 0.6 + R() * 0.6,
  lean: (R() - 0.5) * 0.3, c: Math.floor(R() * 3), t0: 4.6 + R() * 0.9 }; });
const TUFTS = Array.from({ length: 40 }, (_, i) => { const R = rng('tuft', i), side = i % 2 ? 1 : -1, rk = i % 4 < 2 ? MO : FA;
  return { x: rk.x + side * (rk.w * 0.45 + R() * 60), y: rk.y + 4 + R() * 10, h: 22 + R() * 30, w: 2 + R() * 1.5, flex: 0.8, lean: side * 0.2 * R(), c: Math.floor(R() * 3), t0: 5.4 + R() * 0.6 }; });
const REEDS = Array.from({ length: 16 }, (_, i) => { const R = rng('reed', i); return { x: 40 + i * 34 + R() * 20, y: 900 + R() * 20, h: 150 + R() * 90, ph: R() * 6, t0: 4.1 + i * 0.03 }; });
const BRANCH = chaikin([[1900, 330], [1780, 420], [1660, 470], [1560, 490], [1470, 530]], 2, false);
const BLOSSOMS = [[1800, 380, 56], [1690, 450, 50], [1580, 488, 44], [1870, 440, 40], [1640, 420, 36]];
function petals(t) {
  const out = [];
  for (let i = 0; i < 26; i++) {
    const R = rng('pet', i), t0 = 6.0 + R() * 6.5, u = t - t0;
    if (u < 0) continue;
    const x = 1480 + R() * 380 - u * (70 + R() * 60) + 26 * Math.sin(u * 2.3 + R() * 6), y = 380 + R() * 120 + u * (70 + R() * 40);
    if (y > 1200) continue;
    const a = u * 3 + R() * 6, s = 7 + R() * 5;
    out.push([[x - s * Math.cos(a), y - s * Math.sin(a)], [x + s * 0.5 * Math.sin(a), y - s * 0.5 * Math.cos(a)], [x + s * Math.cos(a), y + s * Math.sin(a)], [x - s * 0.5 * Math.sin(a), y + s * 0.5 * Math.cos(a)]]);
  }
  return out;
}
function birds(t) {
  if (t < 1.5) return [];
  const u = t - 1.5, out = [];
  [[0, 0], [-60, 26], [48, 34]].forEach(([ox, oy], i) => {
    const x = 1900 - u * 95 + ox, y = 150 + oy + 8 * Math.sin(u * 0.8 + i), f = Math.sin(u * 6 + i * 1.4), s = 13, tip = s * 0.5 * f;
    out.push({ pts: [[x - s, y - tip], [x - s * 0.45, y - s * 0.12 - tip * 0.3], [x, y]], w: 2.2, seed: 700 + i, start: 'taper', end: 'blunt', dry: 0 });
    out.push({ pts: [[x, y], [x + s * 0.45, y - s * 0.12 - tip * 0.3], [x + s, y - tip]], w: 2.2, seed: 710 + i, start: 'blunt', end: 'taper', dry: 0 });
  });
  return out;
}
// dragonflies: dart, hover, dart
function dragonfly(t, seed, pts) {
  const n = pts.length, seg = 1.1, k = ((t / seg) % n + n) % n, i = Math.floor(k), f = ease(clamp01((k - i) * 2.2));
  const a = pts[i], b = pts[(i + 1) % n];
  return [lerp(a[0], b[0], f) + 3 * Math.sin(t * 17 + seed), lerp(a[1], b[1], f) + 2 * Math.cos(t * 13 + seed)];
}

function pose(who, t) {
  const rk = who === 'mo' ? MO : FA, side = who === 'mo' ? -1 : 1, br = Math.sin(t * 2 * Math.PI / 2.6 + (who === 'mo' ? 0 : 1.3));
  let dy = 0, sx = 1 - 0.008 * br, sy = 1 + 0.012 * br, rot = 0;
  if (who === 'fa') { const h = W.N01.wonderful + 0.9, u = (t - h) / 0.42; if (u > 0 && u < 1) { dy = -30 * 4 * u * (1 - u); sy += 0.05 * Math.sin(Math.PI * u); } const l = t - h - 0.42; if (l > 0 && l < 0.3) { sy -= 0.08 * Math.exp(-l / 0.07); sx += 0.06 * Math.exp(-l / 0.07); } }
  const lean = between(t, W.N01.loved - 0.1, W.N01.loved + 0.5);
  rot = -side * 0.045 * lean;
  return { dx: -side * 8 * lean, dy, sx, sy, rot };
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    const prm = { swirl: 0.35, pin: 0.9, maskRough: 0.2, ...simOverrides() };
    SKY = new SimLayer(film, { region: [-400, -260, 2400, 760], density: 0.5, paperSeed: 7, pigments: PIGS, params: prm });
    FAR = new SimLayer(film, { region: [-400, 360, 2400, 920], density: 0.6, paperSeed: 7, pigments: PIGS, params: prm });
    NEAR = new SimLayer(film, { region: [-400, 460, 2400, 1000], density: 0.75, paperSeed: 7, pigments: PIGS, params: prm });
    BANK = new SimLayer(film, { region: [-400, 800, 2400, 1420], density: 0.75, paperSeed: 7, pigments: PIGS, params: prm });
    GL = new SimLayer(film, { region: [MO.x - 160, MO.y - 200, MO.x + 160, MO.y + 30], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    BL = new SimLayer(film, { region: [FA.x - 190, FA.y - 230, FA.x + 190, FA.y + 30], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    paintSky(SKY); paintFar(FAR); paintNear(NEAR); paintBank(BANK);
    paintRock(GL, MO, ROCK_GIRL, W.N01.girl - 0.15, 1500, { stone: 0.12, enji: 0.07, too: 0.03 }, { stone: 0.22, enji: 0.08, ai: 0.04 });
    paintRock(BL, FA, ROCK_BOY, W.N01.boy - 0.15, 1600, { stone: 0.14, ai: 0.06 }, { stone: 0.26, ai: 0.1, enji: 0.03 });
    blush(GL, MO, W.N01.loved + 0.4, 0.42, 1700); blush(BL, FA, W.N01.loved + 0.3, 0.36, 1710);
  },
  scenes: [{
    id: 'k8', t0: 0, paperSeed: 7,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t, cam } = ctx;
      // clouds drifting behind everything
      const clouds = [];
      [[300, 110, 200, 16], [420, 140, 140, 10], [1150, 60, 240, 18], [1300, 90, 160, 12], [1750, 190, 180, 14], [1640, 214, 120, 9]].forEach(([x, y, rx, ry], i) =>
        clouds.push(ellipse(x + t * (9 + (i >> 1) * 3), y, rx, ry, 30).map(q => PP(cam, P.cloud, q))));
      SKY.advanceTo(t); SKY.renderInto(S, ctx.comp, planeInv(cam, P.sky));
      if (t > 1.9) S.knockout(clouds, { soft: 6, thr: 0.3, amt: 0.28 * clamp01((t - 1.9) / 1.2), edge: [1.5, 0.6, 0.2], edgeScale: [60, 16, 4], seed: 20 });
      S.ink(birds(t).map(s => ({ ...s, pts: s.pts.map(q => PP(cam, P.bird, q)) })), { dens: 1.1, bleed: 0.2, bleedW: 0.8, rough: 0.03, kasure: 0, core: 0.1, striate: 0, seed: 720 });
      FAR.advanceTo(t); FAR.renderInto(S, ctx.comp, planeInv(cam, P.far));
      NEAR.advanceTo(t); NEAR.renderInto(S, ctx.comp, planeInv(cam, P.near));
      if (t > 4.5) {                                                   // glints on the lake
        const R = rng('glint'), polys = [];
        for (let i = 0; i < 26; i++) { const y = 640 + R() * 220, x = ((R() * 2800 + t * (10 + R() * 12)) % 2800) - 400, len = 30 + R() * 90, life = 0.5 + 0.5 * Math.sin(t * (0.9 + R()) + R() * 6);
          if (life < 0.35) continue; const th = 1.2 + 1.6 * life;
          polys.push([[x, y], [x + len * 0.5, y - th], [x + len, y], [x + len * 0.5, y + th * 0.6]].map(q => PP(cam, P.near, q))); }
        S.knockout(polys, { soft: 0.8, thr: 0.4, amt: 0.45 * clamp01((t - 4.5) / 1.0), edge: [1.0, 0.4, 0.2], edgeScale: [30, 8, 3] });
      }
      // reeds standing in the shallows, swaying
      const reeds = [], heads = [];
      for (const r of REEDS) { const g = ease((t - r.t0) / 0.5); if (g <= 0) continue; const h = r.h * g, b = wind(t, r.x) * 0.5 + 0.04 * Math.sin(t * 1.9 + r.ph);
        const pts = [0, 0.33, 0.66, 1].map(s => PP(cam, P.reed, [r.x + b * s * s * h, r.y - s * h]));
        reeds.push({ pts, w: 2.2, seed: 740, start: 'blunt', end: 'taper', dry: 0 });
        if (g > 0.9) { const top = PP(cam, P.reed, [r.x + b * 0.8 * h, r.y - 0.86 * h]), top2 = PP(cam, P.reed, [r.x + b * h, r.y - h]);
          heads.push({ pts: [top, top2], w: 5.5, seed: 750, start: 'blunt', end: 'taper', dry: 0 }); } }
      if (reeds.length) { S.ink(reeds, { mix: { kusa: 0.8, sumi: 0.3 }, dens: 0.9, bleed: 0.25, bleedW: 0.8, rough: 0.03, kasure: 0, core: 0.2, striate: 0, seed: 745 });
        if (heads.length) S.ink(heads, { mix: { taisha: 0.8, sumi: 0.3 }, dens: 1.0, bleed: 0.3, bleedW: 0.8, rough: 0.03, kasure: 0, core: 0.2, striate: 0, seed: 755 }); }
      // the bank in front of the lake: cut its shape out first so it stays whole
      if (t > 4.28) S.knockout([[...SHORE, [2400, 1400], [-400, 1400]].map(q => PP(cam, P.bank, q))], { soft: 0.6, thr: 0.5, amt: clamp01((t - 4.28) / 0.2), edge: [0.3, 0.1, 0.05], edgeScale: [20, 6, 2] });
      BANK.advanceTo(t); BANK.renderInto(S, ctx.comp, planeInv(cam, P.bank));
      // the pair: breathing, blinking, the hop, the lean
      for (const [who, rk, lay, ctrl] of [['fa', FA, BL, ROCK_BOY], ['mo', MO, GL, ROCK_GIRL]]) {
        lay.advanceTo(t);
        const p = pose(who, t);
        const sil = rockShape(rk, ctrl).map(q => posePoint(rk, p, q)).map(([x, y]) => [lerp(x, rk.x + p.dx, 0.012), lerp(y, rk.y + p.dy - rk.h * 0.4, 0.012)]);
        const tp = (who === 'mo' ? W.N01.girl : W.N01.boy) - 0.15;
        if (t > tp) S.knockout([sil], { soft: 0.4, thr: 0.5, amt: ease((t - tp) / 0.4), edge: [0.1, 0.05, 0.02], edgeScale: [8, 4, 2] });
        lay.renderInto(S, ctx.comp, layerInv(posed(rk, p)));
        const w = W.N01, tw = (who === 'mo' ? w.girl : w.boy) + 0.75;
        if (t < tw) continue;
        const f = { alpha: clamp01((t - tw) / 0.25), open: between(t, tw + 0.05, tw + 0.25) * (1 - ease(1 - Math.abs(t - (who === 'mo' ? 9.2 : 10.6)) / 0.07)),
          lookX: who === 'mo' ? lerp(0.1, -0.85, between(t, w.wonderful, w.wonderful + 0.5)) : 0.85, lookY: 0, happy: t > w.much + 0.15, mouth: 0, rot: p.rot };
        drawFace(S, posedRock(rk, p), f, { ey: 0.58, dx: 0.13, er: who === 'mo' ? 0.037 : 0.034 }, who === 'mo' ? 900 : 910);
      }
      // tufts at their feet (the same plane as the bank)
      const tufts = blades(cam, t, TUFTS, P.bank, b => (t - b.t0) / 0.4);
      if (tufts.length) S.wash({ polys: tufts }, { mix: { kusa: 0.9, too: 0.2, sumi: 0.1 }, dens: 0.6, soft: 0.35, edge: [0.2, 0.1, 0.05], edgeScale: [8, 4, 2], seed: 60 });
      // dragonflies
      if (t > 6.6) {
        const df = [[dragonfly(t, 1, [[700, 760], [760, 700], [1010, 740], [980, 690], [1300, 760]]), 1], [dragonfly(t + 0.5, 2, [[1400, 700], [1260, 640], [1100, 700], [1350, 780]]), 2]];
        const bodies = [], wings = [];
        for (const [[x, y], k] of df) { const a = clamp01((t - 6.6) / 0.5); if (a <= 0) continue;
          bodies.push({ pts: [[x - 26, y + 2], [x + 14, y - 1]].map(q => PP(cam, P.bank, q)), w: 4.2, seed: 760 + k, start: 'taper', end: 'blunt', dry: 0 });
          const fl = 0.55 + 0.45 * Math.sin(t * 60 + k); wings.push(ellipse(x - 2, y - 10, 18, 5 * fl, 12, 0.35).map(q => PP(cam, P.bank, q)), ellipse(x + 6, y - 10, 18, 5 * fl, 12, -0.35).map(q => PP(cam, P.bank, q))); }
        if (bodies.length) { S.ink(bodies, { mix: { turq: 0.7, sumi: 0.5 }, dens: 1.2, bleed: 0.2, bleedW: 0.6, rough: 0.02, kasure: 0, core: 0.2, striate: 0, seed: 765 });
          S.knockout(wings, { soft: 0.6, thr: 0.4, amt: 0.7, edge: [0.1, 0.05, 0.02], edgeScale: [6, 3, 2] });
          S.ink(wings.map(w => ({ pts: [...w, w[0]], w: 0.9, seed: 770, start: 'blunt', end: 'blunt', dry: 0 })), { mix: { sumi: 0.6, turq: 0.3 }, dens: 0.4, bleed: 0.2, bleedW: 0.6, rough: 0.02, kasure: 0, core: 0.2, striate: 0, seed: 771 }); }
      }
      // foreground grass, rising into view as we crane down, rippling as gusts pass
      const fg = blades(cam, t, GRASS, P.fg, b => (t - b.t0) / 0.6);
      [0, 1, 2].forEach(c => { const polys = fg.filter((_, i) => GRASS[i].c === c && (t - GRASS[i].t0) > 0);
        if (polys.length) S.wash({ polys }, { mix: [{ kusa: 1, sumi: 0.15 }, { kusa: 0.7, too: 0.4 }, { kusa: 0.6, turq: 0.35 }][c], dens: 0.75, soft: 0.35, edge: [0.2, 0.1, 0.05], edgeScale: [8, 4, 2], seed: 70 + c }); });
      // the cherry branch reaching in from the top right, blossoms bobbing, petals let go
      if (t > 5.0) {
        const g = ease((t - 5.0) / 0.5), bob = [0, 1].map(k => 6 * Math.sin(t * 1.3 + k));
        const br = BRANCH.slice(0, Math.max(2, Math.round(BRANCH.length * g))).map(([x, y], i) => PP(cam, P.fg, [x + bob[0] * i / BRANCH.length, y + bob[1] * i / BRANCH.length]));
        S.ink([{ pts: br, w: 16, seed: 780, start: 'blunt', end: 'taper', dry: 0.1 }], { mix: { sumi: 1, taisha: 0.3 }, dens: 1.3, bleed: 0.3, bleedW: 1.0, rough: 0.05, kasure: 0.1, core: 0.3, striate: 0, seed: 785 });
        const bl = [];
        BLOSSOMS.forEach(([x, y, r], i) => { for (let k = 0; k < 7; k++) { const b = ease((t - 5.3 - i * 0.1 - k * 0.03) / 0.35); if (b <= 0) continue;
          const a = k * 2.4 + i, d = r * 0.55 * Math.sqrt(k / 7), rr = r * (0.3 + 0.12 * (k % 3)) * b;
          bl.push(ellipse(x + Math.cos(a) * d * 1.3 + bob[0] + 3 * Math.sin(t * 2 + i + k), y + Math.sin(a) * d + bob[1], rr, rr * 0.8, 16).map(q => PP(cam, P.fg, q))); } });
        if (bl.length) S.wash({ polys: bl }, { mix: { enji: 0.8, too: 0.1 }, dens: 0.32, soft: 0.7, edge: [0.6, 0.3, 0.1], edgeScale: [14, 5, 2], rim: 0.5, rimW: 0.8, mottle: 0.35, seed: 90 });
        const pt = petals(t).map(poly => poly.map(q => PP(cam, P.fg2, q)));
        if (pt.length) S.wash({ polys: pt }, { mix: { enji: 1, too: 0.08 }, dens: 0.3, soft: 0.6, edge: [0.3, 0.1, 0.05], edgeScale: [8, 4, 2], seed: 95 });
      }
    },
  }],
};
