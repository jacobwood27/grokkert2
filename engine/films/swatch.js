// Swatch sheet for tuning the paint model.
import { GROKKERT, drawRock } from '../chars/rock.js';
import { rng, chaikin, ellipse } from '../shapes.js';

const blob = (x, y, w, h, seed) => {
  const R = rng('blob', seed);
  const pts = [[x, y], [x + w * 0.5, y - 4 + R() * 8], [x + w, y + R() * 6], [x + w + R() * 8, y + h * 0.5], [x + w - R() * 6, y + h],
    [x + w * 0.5, y + h + R() * 8], [x + R() * 6, y + h - R() * 5], [x - R() * 8, y + h * 0.5]];
  return chaikin(pts, 2, true, 0.22);
};
const WASHES = [
  ['sumi pale', { sumi: 1 }, 0.10, 0.1], ['sumi mid', { sumi: 1 }, 0.32, 0.15], ['stone', { stone: 1 }, 0.38, 0.45],
  ['ai', { ai: 1 }, 0.22, 0.1], ['taisha', { taisha: 1 }, 0.5, 0.7], ['turq', { turq: 1 }, 0.7, 0.5],
  ['kusa', { kusa: 1 }, 0.35, 0.2], ['too', { too: 1 }, 0.35, 0.05], ['enji', { enji: 1 }, 0.3, 0.1],
];
export default {
  dur: 1,
  scenes: [{
    id: 'swatch', t0: 0, paperSeed: 5,
    plate: { region: [0, 0, 1920, 1080], density: 1, paint(P) {
      WASHES.forEach(([n, mix, dens, gran], i) => {
        P.wash({ polys: [blob(40 + i * 205, 60, 175, 210, i)] }, { mix, dens, gran, seed: 10 + i, rim: 0.9, mottle: 0.4, pool: 0.3, tide: 0.5 });
      });
      // row 2: wet-in-wet, bloom, dry-brush, glaze overlap, bokashi band
      P.wash({ polys: [blob(40, 350, 330, 200, 20)] }, { mix: { ai: 0.8, sumi: 0.3 }, dens: 0.18, soft: 10, edge: [16, 5, 1.5], edgeScale: [120, 30, 5],
        thrSoft: 0.25, fiberBleed: 1, rim: 0.25, mottle: 0.6, pool: 0.5, seed: 21 });
      P.wash({ polys: [blob(410, 350, 300, 200, 21)] }, { mix: { stone: 1 }, dens: 0.3, bloom: 1, bloomScale: 55, bloomThr: 0.15, seed: 22, gran: 0.5 });
      P.wash({ polys: [blob(750, 350, 300, 200, 22)] }, { mix: { sumi: 1 }, dens: 0.35, dryTex: 0.52, streak: 0.4, streakAng: 0.1, streakLen: 120, seed: 23 });
      P.wash({ polys: [blob(1090, 350, 230, 200, 23)] }, { mix: { ai: 1 }, dens: 0.2, seed: 24 });
      P.wash({ polys: [blob(1220, 400, 230, 180, 24)] }, { mix: { too: 1 }, dens: 0.35, seed: 25 });
      P.wash({ polys: [[[1500, 350], [1880, 350], [1880, 560], [1500, 560]]] }, { mix: { sumi: 0.7, ai: 0.4 }, dens: 0.3, seed: 26,
        bokashi: { from: [1500, 0], angle: 0, len: 380, a: 1.2, b: 0.0 }, mottle: 0.3 });
      // row 3: strokes
      const R = rng('strokes');
      const S3 = [
        { pts: [[50, 640], [200, 610], [360, 650]], w: 2.0, seed: 1, start: 'press', end: 'taper', dry: 0.3 },
        { pts: [[50, 700], [200, 690], [360, 730]], w: 6.5, seed: 2, start: 'press', end: 'taper', dry: 0.5 },
        { pts: [[50, 770], [210, 760], [370, 790]], w: 9, seed: 3, start: 'press', end: 'taper', dry: 0.9, load: 0.8 },
        { pts: [[420, 820], [470, 700], [520, 600]], w: 4, seed: 4, start: 'press', end: 'taper', dry: 0.5 },
        { pts: [[560, 820], [600, 720], [680, 620]], w: 3, seed: 5, start: 'press', end: 'taper', dry: 0.4 },
        { pts: [[760, 700], [760, 712]], w: 10, seed: 6, start: 'blunt', end: 'blunt', dry: 0 },
        { pts: [[820, 640], [900, 660], [980, 640], [1060, 670], [1140, 650]], w: 0.9, seed: 7, start: 'taper', end: 'taper', dry: 0.4 },
        { pts: [[820, 720], [1000, 740], [1160, 710], [1300, 760]], w: 3.2, seed: 8, start: 'taper', end: 'stop', dry: 0.6 },
      ];
      P.ink(S3, { dens: 1.1, bleed: 0.7, bleedW: 2.0, seed: 31 });
      P.ink([{ pts: [[1350, 820], [1400, 700], [1480, 600]], w: 3.5, seed: 9, start: 'press', end: 'taper', dry: 0.4 },
             { pts: [[1420, 830], [1500, 720], [1540, 610]], w: 2.5, seed: 10, start: 'press', end: 'taper', dry: 0.3 }],
        { mix: { kusa: 0.8, sumi: 0.4 }, dens: 0.9, bleed: 0.9, bleedW: 2.5, seed: 32 });
      P.ink([{ pts: [[1600, 640], [1700, 700], [1860, 690]], w: 8, seed: 11, start: 'press', end: 'taper', dry: 0.2 }],
        { mix: { taisha: 1 }, dens: 1.2, bleed: 0.9, bleedW: 2.5, seed: 33, rough: 0.35, bristles: 5 });
      // row 4: metals and seal
      P.wash({ polys: [blob(50, 880, 200, 150, 40)] }, { mix: { stone: 1 }, dens: 0.3, seed: 41 });
      P.metal({ strokes: [{ pts: [[70, 900], [120, 960], [140, 1010], [200, 1020]], w: 3, seed: 42, start: 'taper', end: 'taper', wobble: 0.4 }],
        strokeOpts: { rough: 0.4, kasure: 0.5 } }, { gold: 1 });
      P.metal({ polys: [blob(300, 880, 160, 140, 43)] }, { gold: 1 });
      P.metal({ polys: [blob(500, 880, 160, 140, 44)] }, { silver: 1 });
      P.wash({ polys: [[[720, 900], [800, 900], [800, 980], [720, 980]]] }, { mix: { shu: 1 }, dens: 1.0, edge: [1.5, 0.8, 0.5], rim: 0.3, gran: 0.6, seed: 45 });
    } },
    draw(ctx) {
      drawRock(ctx.S, GROKKERT, { x: 1300, y: 1060, scale: 0.72, drawing: 0, look: [0.3, 0], veins: {} });
    },
  }],
};
