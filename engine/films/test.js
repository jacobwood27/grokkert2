// Look test: Grokkert by the creek.
import { GROKKERT, drawRock } from '../chars/rock.js';
import { rng, chaikin, ellipse, lerp, clamp01, smooth, expoOut } from '../shapes.js';
import { FX } from '../fx.js';
let fx = null;

function wavyBand(x0, x1, yTop, yBot, seed, amp = 10, freq = 1 / 220, n = 64) {
  const R = rng('band', seed);
  const ph = R() * 10, ph2 = R() * 10;
  const top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    const yt = (typeof yTop === 'function' ? yTop(x) : yTop) + amp * (Math.sin(x * freq * 6.283 + ph) * 0.6 + Math.sin(x * freq * 2.7 * 6.283 + ph2) * 0.4);
    const yb = typeof yBot === 'function' ? yBot(x) : yBot;
    top.push([x, yt]); bot.push([x, yb]);
  }
  return [...top, ...bot.reverse()];
}

function reeds(R, x, y, n, h, lean, spread, wmul = 1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const bx = x + (R() - 0.5) * spread;
    const hh = h * (0.55 + 0.6 * R());
    const l = lean + (R() - 0.5) * 0.55;
    const tip = [bx + Math.sin(l) * hh + (R() - 0.5) * 20, y - Math.cos(l) * hh];
    const mid = [bx + Math.sin(l * 0.4) * hh * 0.5 + (R() - 0.5) * 8, y - hh * 0.52];
    out.push({ pts: [[bx, y + 2], mid, tip], w: (1.6 + R() * 2.4) * wmul, seed: Math.floor(R() * 1e6), start: 'press', end: 'taper',
      load: 1, dry: 0.35 + R() * 0.4, wobble: 0.25 });
  }
  return out;
}

// organic blob cluster (union of a few jittered ellipses)
function cluster(R, cx, cy, w, h, n = 4) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = cx + (R() - 0.5) * w * 0.8, y = cy + (R() - 0.5) * h * 0.5;
    out.push(chaikin(ellipse(x, y, w * (0.25 + 0.3 * R()), h * (0.35 + 0.35 * R()), 12, (R() - 0.5) * 0.5)
      .map(p => [p[0] + (R() - 0.5) * 8, p[1] + (R() - 0.5) * 6]), 1));
  }
  return out;
}

const creekPlate = {
  region: [-160, -100, 2080, 1180],
  density: 1.0,
  paint(P) {
    const R = rng('creek');
    // far bank: a pale wet-in-wet mist band, soft on top, and haboku bushes dropped into it while wet
    P.wash({ polys: [wavyBand(-160, 2080, 470, 548, 1, 16, 1 / 420)] }, {
      mix: { sumi: 0.8, ai: 0.35 }, dens: 0.055, soft: 12, edge: [18, 6, 1.5], edgeScale: [160, 40, 5], thrSoft: 0.22,
      fiberBleed: 0.8, rim: 0.15, rimW: 3, mottle: 0.6, mottleScale: 140, pool: 0.5, gran: 0.15, seed: 21, thr: 0.45,
      bokashi: { from: [0, 470], angle: Math.PI / 2, len: 80, a: 0.35, b: 1.25 } });
    for (let i = 0; i < 4; i++) {
      const cx = 1130 + i * 230 + R() * 70, w = 120 + R() * 110, cy = 522 - R() * 10;
      // pale wet underlayer
      P.wash({ polys: cluster(R, cx, cy, w * 1.1, 46, 3) }, { mix: { sumi: 0.7, kusa: 0.4, ai: 0.15 }, dens: 0.05, soft: 9,
        edge: [12, 4, 1.2], edgeScale: [70, 18, 4], thrSoft: 0.22, fiberBleed: 0.7, rim: 0.2, mottle: 0.6, pool: 0.5, seed: 30 + i, thr: 0.42 });
      // horizontal dabs, two tones, dropped in wet
      for (const [tone, n] of [[0.11, 9], [0.2, 5]]) {
        const d = [];
        for (let k = 0; k < n; k++) {
          const a = R() * 6.283, r = Math.sqrt(R());
          const x = cx + Math.cos(a) * r * w * 0.5, y = cy + Math.sin(a) * r * 20 - (tone > 0.15 ? 4 : 0);
          const l = 14 + R() * 30;
          d.push({ pts: [[x - l / 2, y + (R() - 0.5) * 4], [x + l / 2, y + (R() - 0.5) * 4]], w: 5 + R() * 6, seed: 3000 + i * 50 + k + n,
            start: 'press', end: 'taper', wobble: 0.5 });
        }
        P.wash({ strokes: d, strokeOpts: { rough: 0.5 } }, { mix: { sumi: 0.8, kusa: 0.3, ai: 0.1 }, dens: tone, soft: 3, edge: [4, 1.6, 0.8],
          edgeScale: [30, 8, 3], thrSoft: 0.2, fiberBleed: 0.8, rim: 0.5, rimW: 1.2, mottle: 0.5, pool: 0.4, gran: 0.25, seed: 40 + i * 3 + n });
      }
    }
    // water: horizontal brushed strokes of pale indigo, gaps left as glare
    const water = [];
    const rows = [[566, 24, 0.9], [604, 30, 1.0], [652, 40, 1.05], [700, 44, 1.15], [742, 38, 1.25]];
    rows.forEach(([y, hw, k], i) => {
      let x = -170 + R() * 120;
      while (x < 2080) {
        const len = 420 + R() * 700;
        const x1 = Math.min(x + len, 2100);
        const pts = [];
        for (let j = 0; j <= 8; j++) { const xx = lerp(x, x1, j / 8); pts.push([xx, y + Math.sin(xx / 170 + i * 2) * 4 + (R() - 0.5) * 3]); }
        water.push({ s: { pts, w: hw * (0.8 + R() * 0.4), seed: 700 + water.length, start: R() < 0.5 ? 'taper' : 'press', end: 'taper', wobble: 0.35 }, k });
        x = x1 + 40 + R() * 160;
      }
    });
    water.forEach(({ s, k }, i) => P.wash({ strokes: [s] }, {
      mix: { ai: 1.0, sumi: 0.1 }, dens: 0.05 * k, soft: 2.5, edge: [6, 2.5, 0.8], edgeScale: [120, 22, 4], rim: 0.8, rimW: 1.4,
      mottle: 0.45, mottleScale: 130, pool: 0.3, gran: 0.12, flocc: 0.2, seed: 40 + i, streak: 0.4, streakAng: 0, streakLen: 260, tide: 0.2 }));
    // ripple strokes
    const rip = [];
    for (let i = 0; i < 30; i++) {
      const f = Math.pow(R(), 0.8), y = 572 + f * 185, x = R() * 1950 - 40, l = 30 + R() * 140 * (0.5 + f);
      rip.push({ pts: [[x, y], [x + l * 0.5, y + (R() - 0.5) * 3], [x + l, y + (R() - 0.5) * 2]], w: 0.7 + R() * 1.2 * (0.4 + f),
        seed: 500 + i, start: 'taper', end: 'taper', load: 0.9, dry: 0.5 + R() * 0.3, wobble: 0.35 });
    }
    P.ink(rip, { mix: { ai: 0.75, sumi: 0.35 }, dens: 0.6, bleed: 0.6, bleedW: 1.6, rough: 0.3, bristles: 5, kasure: 1, seed: 61 });
    // near bank: a pale wash at the water's edge fading to bare paper, plus dry-brush earth
    P.wash({ polys: [wavyBand(-160, 2080, 768, 980, 3, 8, 1 / 260)] }, {
      mix: { stone: 0.5, too: 0.18, sumi: 0.04 }, dens: 0.11, soft: 2, edge: [9, 3, 1], edgeScale: [140, 26, 4], rim: 0.7, rimW: 1.6,
      mottle: 0.55, mottleScale: 120, pool: 0.4, gran: 0.6, flocc: 0.3, seed: 70, streak: 0.35, streakAng: 0.03, streakLen: 220, tide: 0.3,
      bokashi: { from: [0, 780], angle: Math.PI / 2, len: 190, a: 1.1, b: 0.0 } });
    const dirt = [];
    for (let i = 0; i < 9; i++) {
      const x = R() * 1900, y = 800 + R() * 150, l = 90 + R() * 220;
      dirt.push({ pts: [[x, y], [x + l * 0.5, y + (R() - 0.5) * 6], [x + l, y + (R() - 0.5) * 5]], w: 5 + R() * 6, seed: 1200 + i,
        start: 'press', end: 'taper', load: 0.7, dry: 1.0, wobble: 0.3 });
    }
    P.ink(dirt, { mix: { stone: 0.7, too: 0.2, sumi: 0.15 }, dens: 0.35, bleed: 0.2, rough: 0.4, bristles: 14, kasure: 1, striate: 0.9, seed: 71 });
    // water's edge: a broken dry-brush sumi line
    const edge = [];
    for (let i = 0; i < 5; i++) {
      const x0 = -120 + i * 430 + R() * 80, x1 = x0 + 220 + R() * 160;
      const pts = [];
      for (let k = 0; k <= 8; k++) { const x = lerp(x0, x1, k / 8); pts.push([x, 772 + Math.sin(x / 90 + i) * 4 + (R() - 0.5) * 3]); }
      edge.push({ pts, w: 1.6 + R() * 1.4, seed: 800 + i, start: 'press', end: 'taper', load: 0.85, dry: 0.8, wobble: 0.45 });
    }
    P.ink(edge, { dens: 0.9, bleed: 0.5, bleedW: 1.8, rough: 0.35, bristles: 10, kasure: 1, seed: 81 });
    // reeds: right cluster (near) and far-left sprigs, wet so they bleed a little
    P.wash({ polys: cluster(R, 1610, 800, 300, 34, 4) }, { mix: { kusa: 1, sumi: 0.08 }, dens: 0.09, soft: 6, edge: [8, 3, 1],
      edgeScale: [60, 16, 4], thrSoft: 0.2, fiberBleed: 0.6, rim: 0.4, gran: 0.3, pool: 0.4, seed: 95, bloom: 0.5, bloomScale: 35 });
    P.ink(reeds(R, 1570, 792, 13, 270, 0.12, 160), { mix: { sumi: 0.65, kusa: 0.65 }, dens: 0.95, bleed: 0.7, bleedW: 2, rough: 0.3, kasure: 1, seed: 91 });
    P.ink(reeds(R, 1720, 800, 9, 190, -0.12, 100, 0.8), { mix: { sumi: 0.3, kusa: 0.85 }, dens: 0.6, bleed: 0.8, bleedW: 2.2, rough: 0.3, kasure: 1, seed: 92 });
    P.ink(reeds(R, 80, 792, 6, 150, 0.3, 70, 0.8), { mix: { sumi: 0.25, kusa: 0.8 }, dens: 0.45, bleed: 0.8, bleedW: 2.2, kasure: 1, seed: 93 });
    // pebbles
    const pebs = [[1040, 858, 24, 13], [1086, 868, 15, 9], [300, 900, 20, 11], [1330, 930, 30, 16], [960, 972, 13, 8]];
    pebs.forEach(([x, y, rx, ry], i) => {
      const p = chaikin(ellipse(x, y, rx, ry, 9, (R() - 0.5) * 0.4).map(q => [q[0] + (R() - 0.5) * rx * 0.25, q[1] + (R() - 0.5) * ry * 0.2]), 1);
      P.wash({ polys: [p] }, { mix: { stone: 1, sumi: 0.06 }, dens: 0.32, soft: 1, edge: [1.5, 0.8, 0.4], edgeScale: [20, 6, 3], rim: 0.9, rimW: 1.2,
        gran: 0.5, seed: 900 + i, bokashi: { from: [x - rx, y - ry], angle: 0.9, len: rx * 2.4, a: 0.65, b: 1.35 } });
      P.ink([{ pts: p.slice(Math.floor(p.length * 0.45)).concat([p[0]]), w: 1.1, seed: 950 + i, start: 'taper', end: 'taper', dry: 0.5 }],
        { dens: 0.9, bleed: 0.4, bleedW: 1.2, kasure: 1, seed: 960 + i });
    });
  },
};

const genPlate = {
  region: [-320, -180, 2240, 1260], density: 1.0,
  async paint(P, film) {
    const img = await film.loadImage('/gen/plates/creek_A.png');
    P.image(img, [-320, -180, 2240, 1260], { strength: 1.0 });
  },
};

export default {
  dur: 5.5,
  init(film) { fx = new FX(film); },
  scenes: [{
    id: 'creek', t0: 0, paperSeed: 3,
    plate: genPlate,
    camera: (u) => ({ x: 960, y: 540 - 6 * smooth(0, 5.5, u), zoom: 1 + 0.035 * smooth(0, 5.5, u) }),
    draw(ctx) {
      const { S, u, drawing } = ctx;
      // eyes: closed while the paint is wet, open as it dries, one blink, a look toward the reeds
      const open = smooth(3.15, 3.4, u);
      const bt = u - 4.45;
      const blink = bt > 0 && bt < 0.18 ? Math.sin(bt / 0.18 * Math.PI) : 0;
      const look = [lerp(0.0, 0.55, smooth(3.9, 4.15, u)), lerp(0.25, 0.05, smooth(3.4, 3.8, u))];
      drawRock(S, GROKKERT, { x: 700, y: 872, scale: 1.4, tilt: -0.02, squash: 0.012 * Math.sin(u * 1.7) * open, drawing, boil: 1,
        look, blink: Math.max(1 - open, blink), veins: { iron: 1, turq: 1, gold: 1, silver: 1 } });
    },
    post(ctx) {
      const u = ctx.u;
      const dropR = 64 * expoOut(clamp01((u - 0.35) / 0.35));
      const rw = u < 0.75 ? 0 : 64 + 1250 * (1 - Math.exp(-(u - 0.75) * 0.95));
      const rp = u < 0.9 ? -50 : 1250 * (1 - Math.exp(-(u - 0.9) * 0.95)) - 40;
      return fx.reveal(ctx.S, { p0: [812, 610], rw, rp, speed: 520, dropR, dryT: 1.3, sigma: 10, seed: 5 });
    },
  }],
};
