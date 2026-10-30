// Supporting cast: rock definitions built from a few shape parameters, all drawn by drawRock.
import { chaikin } from '../shapes.js';

function rockDef(name, { w, h, seed, pts = null, flat = 0, lean = 0, body, shade, eyes, veins = {}, outlineW = [0.75, 0.55, 1.3],
  facet = null, texture = null, extra = {} }) {
  const ctrl = pts || [
    [-w * 0.46, 0], [-w * 0.52, -h * 0.2], [-w * 0.5 + lean * w, -h * 0.55], [-w * 0.36 + lean * w, -h * (0.86 - flat * 0.1)],
    [-w * 0.1 + lean * w, -h * (1 - flat * 0.02)], [w * 0.2 + lean * w, -h * (0.98 - flat * 0.01)], [w * 0.42 + lean * w, -h * (0.8 + flat * 0.12)],
    [w * 0.52, -h * 0.45], [w * 0.5, -h * 0.16], [w * 0.43, 0]];
  return {
    name, seed, ctrl, chaikin: 2,
    body: body || { mix: { stone: 1.0, sumi: 0.03 }, dens: 0.28 },
    shade: shade || { mix: { stone: 0.55, sumi: 0.16, ai: 0.07 }, dens: 0.28 },
    veins,
    eyes: eyes || { l: [-w * 0.16, -h * 0.58], r: [w * 0.12, -h * 0.585], rx: Math.max(5, w * 0.05), ry: Math.max(6, w * 0.063) },
    mouth: [[-w * 0.09, -h * 0.47], [-w * 0.01, -h * 0.44], [w * 0.07, -h * 0.47]],
    outline: [[0.015, 0.35], [0.385, 0.70], [0.735, 0.975]], outlineW,
    facet, texture, shadowRx: w * 0.56, ...extra,
  };
}

export const MOTHER = rockDef('mother', { w: 238, h: 214, seed: 21, flat: 0,
  body: { mix: { stone: 0.85, too: 0.06, enji: 0.02 }, dens: 0.22 },
  shade: { mix: { stone: 0.5, sumi: 0.1, enji: 0.03 }, dens: 0.24 },
  pts: [[-112, 0], [-122, -52], [-110, -124], [-74, -184], [-18, -212], [40, -206], [92, -168], [118, -104], [120, -44], [104, 0]],
  outlineW: [0.6, 0.45, 1.05],
  extra: { lashes: true, dimple: [[64, -96], [70, -84]] } });

export const FATHER = rockDef('father', { w: 300, h: 262, seed: 31,
  body: { mix: { stone: 1.0, sumi: 0.08 }, dens: 0.34 },
  shade: { mix: { stone: 0.5, sumi: 0.22, ai: 0.08 }, dens: 0.32 },
  pts: [[-146, 0], [-160, -54], [-150, -132], [-128, -210], [-84, -250], [-20, -262], [52, -246], [106, -232], [146, -186], [160, -112], [150, -44], [134, 0]],
  outlineW: [0.9, 0.7, 1.4],
  facet: [[-120, -236], [-112, -170], [-116, -110]],
  texture: [[[100, -150], [118, -100], [128, -52]], [[-100, -120], [-96, -80], [-104, -40]]],
  eyes: { l: [-44, -168], r: [34, -170], rx: 11, ry: 12 } });

export const NEIGHBOR = rockDef('neighbor', { w: 132, h: 118, seed: 41,
  body: { mix: { stone: 0.8, ai: 0.12 }, dens: 0.24 },
  shade: { mix: { stone: 0.5, sumi: 0.12, ai: 0.14 }, dens: 0.26 },
  pts: [[-60, 0], [-68, -34], [-58, -80], [-26, -112], [16, -118], [50, -98], [66, -58], [64, -20], [54, 0]],
  outlineW: [0.55, 0.45, 0.9],
  eyes: { l: [-22, -64], r: [14, -65], rx: 7, ry: 8.5 } });

export const PEBBLE = (i, s = 1) => rockDef('pebble' + i, { w: 58 * s, h: 46 * s, seed: 50 + i,
  body: { mix: { stone: 1.0, sumi: 0.04, ai: (i % 3) * 0.05 }, dens: 0.26 + (i % 2) * 0.05 },
  pts: [[-26 * s, 0], [-30 * s, -18 * s], [-18 * s, -40 * s], [4 * s, -46 * s], [24 * s, -36 * s], [30 * s, -14 * s], [22 * s, 0]],
  outlineW: [0.5, 0.4, 0.8],
  eyes: { l: [-8 * s, -24 * s], r: [8 * s, -24.5 * s], rx: 3.6 * s, ry: 4.4 * s } });

export const PARENT = rockDef('parent', { w: 200, h: 176, seed: 61,
  body: { mix: { stone: 0.9, too: 0.08 }, dens: 0.26 },
  pts: [[-94, 0], [-104, -44], [-90, -110], [-50, -160], [10, -176], [62, -152], [96, -100], [104, -40], [88, 0]],
  outlineW: [0.6, 0.5, 1.1],
  eyes: { l: [-34, -106], r: [22, -107], rx: 9, ry: 10 }, extra: { lashes: true } });

export const CRACKED = (i) => rockDef('cracked' + i, { w: 150 + i * 30, h: 120 + (i % 2) * 40, seed: 70 + i,
  body: { mix: { stone: 0.9, sumi: 0.1 }, dens: 0.28 },
  outlineW: [0.7, 0.6, 1.1],
  extra: { cracks: [[[-0.1, -0.95], [0.02, -0.6], [-0.08, -0.3]], [[0.3, -0.7], [0.18, -0.45]]] } });

export const OLDLADY = rockDef('oldlady', { w: 150, h: 120, seed: 81,
  body: { mix: { stone: 0.9, sumi: 0.06, kusa: 0.05 }, dens: 0.26 },
  pts: [[-70, 0], [-76, -36], [-64, -84], [-24, -118], [26, -120], [62, -92], [76, -44], [70, 0]],
  outlineW: [0.6, 0.5, 1.0],
  eyes: { l: [-4, -70], r: [30, -70], rx: 6, ry: 5 },
  extra: { moss: true } });
