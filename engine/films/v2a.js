// v2 test A — "Once upon a time...": one living painting. The riverbank paints itself, then never stops moving.
import { MOTHER, FATHER } from '../chars/cast.js';
import { drawRock } from '../chars/rock.js';
import { rng, chaikin, ellipse, lerp, clamp01, smooth, noise1 } from '../shapes.js';

const DUR = 11.5;
const VOICE_T = 1.6;                 // narration speech start
let WORDS = {};                      // word -> time (film seconds)

const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const between = (t, a, b) => ease((t - a) / (b - a));
const grow = (t, t0, speed, at, soft = 16) => ({ at, r: Math.max(0, (t - t0) * speed), soft, speed, wet: 0.85 });

function band(x0, x1, yTop, yBot, seed, amp, freq, n = 48) {
  const R = rng('band', seed); const ph = R() * 10, ph2 = R() * 10;
  const top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    top.push([x, yTop + amp * (Math.sin(x * freq + ph) * 0.6 + Math.sin(x * freq * 2.7 + ph2) * 0.4)]);
    bot.push([x, typeof yBot === 'function' ? yBot(x) : yBot]);
  }
  return [...top, ...bot.reverse()];
}

// ---- static layout (seeded) ----
const R = rng('v2a');
const REEDS = Array.from({ length: 13 }, (_, i) => {
  const bx = 1440 + i * 22 + (R() - 0.5) * 30, h = 150 + R() * 170, lean = 0.1 + (R() - 0.5) * 0.5;
  return { bx, by: 742 + R() * 10, h, lean, ph: R() * 6.28, w: 1.8 + R() * 2.0, seed: 4000 + i, t0: 0.55 + i * 0.07 };
});
const LEFT_REEDS = Array.from({ length: 6 }, (_, i) => ({ bx: 120 + i * 26 + (R() - 0.5) * 20, by: 748, h: 90 + R() * 80,
  lean: 0.25 + (R() - 0.5) * 0.4, ph: R() * 6.28, w: 1.4 + R() * 1.2, seed: 4100 + i, t0: 0.9 + i * 0.06 }));
const RIPPLES = Array.from({ length: 34 }, (_, i) => {
  const f = Math.pow(R(), 0.8);
  return { y: 540 + f * 170, x0: R() * 2200 - 150, len: 30 + R() * 110 * (0.5 + f), w: 0.7 + R() * 1.1 * (0.4 + f),
    speed: 10 + 22 * f + R() * 8, life: 3 + R() * 3, ph: R() * 10, seed: 4200 + i };
});
const CLOUDS = [[380, 250, 260, 60, 0.7], [1040, 190, 330, 70, 1.0], [1640, 290, 240, 55, 1.3]];
const PEBBLES = Array.from({ length: 9 }, (_, i) => [300 + i * 150 + (R() - 0.5) * 80, 752 + R() * 30, 10 + R() * 14, 6 + R() * 7]);

function reedStrokes(list, t, wind) {
  const out = [];
  list.forEach((r, i) => {
    const sway = 0.045 * Math.sin(t * 1.25 + r.ph) + 0.07 * wind + 0.02 * Math.sin(t * 3.1 + r.ph * 2);
    const bend = r.lean * (i % 3 === 0 ? 1.8 : 1.0);
    const stem = [];
    for (let k = 0; k <= 8; k++) {
      const s = k / 8, a = bend * s * s + sway * s * s * 1.7;
      stem.push([r.bx + Math.sin(a) * r.h * s * 0.9 + (i % 2 ? 6 : -6) * s * s, r.by - Math.cos(a) * r.h * s]);
    }
    const rv = clamp01((t - r.t0) / 0.55);
    out.push({ pts: stem, w: r.w, seed: r.seed, start: 'press', end: 'taper', load: 1, dry: 0.45, wobble: 0.2, reveal: rv });
    if (i % 2 === 0) {        // a leaf blade peeling off the stem and arching over
      const j = 3 + (i % 3), p0 = stem[j], dir = i % 4 === 0 ? 1 : -1;
      const L = r.h * 0.45, leaf = [];
      for (let k = 0; k <= 6; k++) { const s = k / 6; leaf.push([p0[0] + dir * L * 0.55 * s + sway * 30 * s, p0[1] - L * 0.5 * Math.sin(s * 2.2) + L * 0.35 * s * s]); }
      out.push({ pts: leaf, w: r.w * 1.3, seed: r.seed + 50, start: 'press', end: 'taper', load: 1, dry: 0.5, wobble: 0.25, reveal: clamp01((t - r.t0 - 0.35) / 0.4) });
    }
    if (i % 4 === 1) {        // a feathery plume at the tip
      const tip = stem[stem.length - 1];
      for (let q = 0; q < 4; q++) out.push({ pts: [tip, [tip[0] + 10 + q * 3 + sway * 40, tip[1] + 6 + q * 7]], w: 1.1, seed: r.seed + 70 + q,
        start: 'taper', end: 'taper', load: 0.7, dry: 0.9, reveal: clamp01((t - r.t0 - 0.5) / 0.3) });
    }
  });
  return out;
}

export default {
  dur: DUR,
  async init(film) {
    const sel = await (await fetch('/gen/voices/selected.json')).json();
    const v = sel.N01;
    for (const [w, s] of v.words.map(x => [x[0].toLowerCase().replace(/[^a-z]/g, ''), x[1]])) if (!(w in WORDS)) WORDS[w] = VOICE_T - v.lead + s;
    film.voice = [{ file: v.file, t: VOICE_T - v.lead }];
  },
  scenes: [{
    id: 'v2a', t0: 0, paperSeed: 21,
    camera: (u, t) => ({ x: lerp(960, 948, ease(t / DUR)), y: lerp(560, 640, ease(t / DUR)), zoom: 1.0 + 0.1 * ease((t - 1) / (DUR - 1)) }),
    draw(ctx) {
      const { S, t } = ctx;
      const wind = noise1(t / 2.6, 77);                 // slow gusts, shared by everything that bends
      // sky: a warm dusk glow blooming from the left, upward from the horizon
      S.wash({ polys: [[[-200, -100], [2200, -100], [2200, 600], [-200, 600]]] }, { mix: { too: 0.8, enji: 0.25 }, dens: 0.15, soft: 2, edge: [10, 3, 1],
        edgeScale: [140, 30, 5], rim: 0.0, mottle: 0.5, mottleScale: 200, pool: 0.3, gran: 0.1, seed: 11,
        bokashi: { from: [0, 520], angle: -Math.PI / 2, len: 360, a: 1.0, b: 0.0 }, grow: grow(t, 1.15, 950, [260, 480], 40) });
      // clouds: billowing lobes, darker underneath, drifting right and slowly reshaping (wet-in-wet)
      CLOUDS.forEach(([cx, cy, w, h, k], i) => {
        const x = cx + t * 7 * k, y = cy + 4 * Math.sin(t * 0.3 + i);
        const lobes = [];
        for (let j = 0; j < 6; j++) {
          const f = j / 5 - 0.5;
          const lx = x + f * w * 1.6 + 18 * noise1(t * 0.12 + j * 1.7, 90 + i), ly = y - h * 0.25 * Math.cos(f * 2.6) + 8 * noise1(t * 0.1 + j, 95 + i);
          const rx = w * (0.22 + 0.12 * Math.cos(f * 2.2)) * (1 + 0.08 * noise1(t * 0.2 + j * 3, 97 + i)), ry = h * (0.55 + 0.35 * Math.cos(f * 2.6));
          lobes.push(chaikin(ellipse(lx, ly, rx, ry, 16), 1));
        }
        lobes.push(chaikin([[x - w * 0.9, y + h * 0.1], [x + w * 0.9, y + h * 0.1], [x + w * 0.8, y + h * 0.45], [x - w * 0.8, y + h * 0.45]], 2, true));
        const G = grow(t, 1.5 + i * 0.25, 420, [x, y], 30);
        S.wash({ polys: lobes }, { mix: { sumi: 0.55, ai: 0.45, enji: 0.05 }, dens: 0.045, soft: 10, edge: [12, 4, 1.2], edgeScale: [90, 24, 4], thrSoft: 0.2,
          fiberBleed: 0.8, rim: 0.08, mottle: 0.75, pool: 0.6, gran: 0.1, seed: 20 + i, thr: 0.42, local: [x - cx, 0], bloom: 0.4, bloomScale: 40, bloomThr: 0.3, grow: G,
          thrSoft: 0.32 });
        S.wash({ polys: [chaikin([[x - w * 0.8, y + h * 0.05], [x + w * 0.85, y + h * 0.1], [x + w * 0.7, y + h * 0.45], [x - w * 0.75, y + h * 0.42]], 2, true)] },
          { mix: { sumi: 0.6, ai: 0.5 }, dens: 0.05, soft: 12, edge: [10, 3, 1], edgeScale: [80, 20, 4], thrSoft: 0.25, fiberBleed: 0.6, rim: 0.2, mottle: 0.6,
            pool: 0.5, seed: 26 + i, thr: 0.45, local: [x - cx, 0], bokashi: { from: [0, y - h * 0.2], angle: Math.PI / 2, len: h * 0.7, a: 0, b: 1.2 }, grow: G });
      });
      // far hills
      S.wash({ polys: [band(-200, 2200, 438, 512, 3, 20, 1 / 170)] }, { mix: { ai: 0.6, sumi: 0.55 }, dens: 0.09, soft: 9, edge: [12, 4, 1.2],
        edgeScale: [110, 25, 4], thrSoft: 0.2, fiberBleed: 0.8, rim: 0.3, mottle: 0.6, pool: 0.5, seed: 30,
        bokashi: { from: [0, 440], angle: Math.PI / 2, len: 70, a: 0.4, b: 1.2 }, grow: grow(t, 1.0, 1100, [1500, 470], 30) });
      // water: brushed pale indigo, sweeping in from the left
      const rows = [[532, 20, 0.9], [566, 26, 1.0], [608, 32, 1.1], [652, 34, 1.2], [690, 26, 1.3]];
      rows.forEach(([y, hw, k], i) => {
        const Rr = rng('water', i);
        let x = -250 + Rr() * 100;
        while (x < 2200) {
          const len = 380 + Rr() * 620, x1 = Math.min(x + len, 2250), pts = [];
          for (let j = 0; j <= 8; j++) { const xx = lerp(x, x1, j / 8); pts.push([xx, y + Math.sin(xx / 160 + i * 2 + t * 0.4) * 3 + (Rr() - 0.5) * 3]); }
          S.wash({ strokes: [{ pts, w: hw * (0.8 + Rr() * 0.4), seed: 5000 + i * 20 + Math.floor(x), start: 'taper', end: 'taper', wobble: 0.35 }] },
            { mix: { ai: 1.0, sumi: 0.06 }, dens: 0.06 * k, soft: 2.5, edge: [6, 2.5, 0.8], edgeScale: [120, 22, 4], rim: 0.8, rimW: 1.4, mottle: 0.45,
              mottleScale: 130, pool: 0.3, gran: 0.12, flocc: 0.2, seed: 40 + i * 7 + Math.floor(x / 97), streak: 0.4, streakLen: 260, tide: 0.2,
              grow: grow(t, 1.3 + i * 0.08, 760, [-300, 610], 22) });
          x = x1 + 50 + Rr() * 140;
        }
      });
      // ripples: they travel with the current and shimmer in and out
      const front = (t - 1.3) * 760 - 300;
      const rip = [];
      for (const r of RIPPLES) {
        const x = ((r.x0 + t * r.speed) % 2300 + 2300) % 2300 - 200;
        if (x > front - 60) continue;
        const life = 0.5 + 0.5 * Math.sin((t + r.ph) / r.life * 6.283);
        if (life < 0.2) continue;
        const wob = Math.sin(t * 2 + r.ph) * 1.5;
        rip.push({ pts: [[x, r.y], [x + r.len * 0.5, r.y + wob], [x + r.len, r.y - wob * 0.5]], w: r.w * (0.5 + 0.5 * life), seed: r.seed,
          start: 'taper', end: 'taper', load: 0.9, dry: 0.5, wobble: 0.3 });
      }
      S.ink(rip, { mix: { ai: 0.8, sumi: 0.3 }, dens: 0.55, bleed: 0.5, bleedW: 1.4, rough: 0.3, bristles: 5, kasure: 1, seed: 61 });
      // near bank: warm sand fading down into bare paper
      S.wash({ polys: [band(-200, 2200, 728, 1100, 4, 7, 1 / 210)] }, { mix: { stone: 0.45, too: 0.3, taisha: 0.03 }, dens: 0.11, soft: 2, edge: [9, 3, 1],
        edgeScale: [140, 26, 4], rim: 0.7, rimW: 1.6, mottle: 0.55, mottleScale: 120, pool: 0.4, gran: 0.55, flocc: 0.3, seed: 70,
        streak: 0.3, streakAng: 0.03, streakLen: 220, tide: 0.3, bokashi: { from: [0, 740], angle: Math.PI / 2, len: 260, a: 1.15, b: 0.0 },
        grow: grow(t, 1.8, 820, [950, 780], 24) });
      // water's edge: a dry-brush line drawn on during the sketch
      const edge = [];
      for (let i = 0; i < 5; i++) {
        const x0 = -120 + i * 440, x1 = x0 + 260 + (i % 2) * 110, pts = [];
        for (let k = 0; k <= 8; k++) { const x = lerp(x0, x1, k / 8); pts.push([x, 732 + Math.sin(x / 90 + i) * 4]); }
        edge.push({ pts, w: 1.6 + (i % 3) * 0.5, seed: 800 + i, start: 'press', end: 'taper', load: 0.85, dry: 0.75, wobble: 0.45, reveal: clamp01((t - 0.35 - i * 0.12) / 0.6) });
      }
      S.ink(edge, { dens: 0.9, bleed: 0.5, bleedW: 1.8, rough: 0.35, bristles: 10, kasure: 1, seed: 81 });
      // pebbles
      PEBBLES.forEach(([x, y, rx, ry], i) => {
        const p = chaikin(ellipse(x, y, rx, ry, 9, (i % 3 - 1) * 0.2), 1);
        S.wash({ polys: [p] }, { mix: { stone: 1, sumi: 0.08 }, dens: 0.3, soft: 1, edge: [1.5, 0.8, 0.4], edgeScale: [20, 6, 3], rim: 0.9, rimW: 1.1, gran: 0.5,
          seed: 900 + i, bokashi: { from: [x - rx, y - ry], angle: 0.9, len: rx * 2.4, a: 0.6, b: 1.35 }, grow: grow(t, 2.2 + i * 0.05, 120, [x, y], 6) });
      });
      // reeds: drawn, then green dropped in at the roots; they bend with the gusts
      S.wash({ polys: [chaikin(ellipse(1560, 748, 190, 22, 16), 1)] }, { mix: { kusa: 1, sumi: 0.08 }, dens: 0.1, soft: 6, edge: [8, 3, 1], edgeScale: [60, 16, 4],
        thrSoft: 0.2, fiberBleed: 0.6, rim: 0.4, gran: 0.3, pool: 0.4, seed: 95, grow: grow(t, 2.3, 300, [1560, 748], 20) });
      S.ink(reedStrokes(REEDS, t, wind), { mix: { sumi: 0.6, kusa: 0.7 }, dens: 0.95, bleed: 0.7, bleedW: 2, rough: 0.3, kasure: 1, seed: 91 });
      S.ink(reedStrokes(LEFT_REEDS, t, wind), { mix: { sumi: 0.3, kusa: 0.8 }, dens: 0.5, bleed: 0.8, bleedW: 2.2, kasure: 1, seed: 93 });
      // the two rocks: sketched, then painted; they wake on their words and fall in love on "loved"
      const wLovely = WORDS.lovely ?? 3.4, wWonder = WORDS.wonderful ?? 5.0, wLoved = WORDS.loved ?? 7.6, wMuch = WORDS.much ?? 8.8;
      const lean = between(t, wLoved - 0.1, wLoved + 0.9);
      const blush = between(t, wLoved + 0.3, wLoved + 1.6);
      const happy = t > wMuch + 0.2 ? 1 : 0;
      const moOpen = between(t, wLovely, wLovely + 0.25), faOpen = between(t, wWonder, wWonder + 0.25);
      drawRock(S, FATHER, { x: 790, y: 900, scale: 1.0, drawing: 0, boil: 0, reveal: clamp01((t - 0.3) / 1.1), grow: clamp01((t - 1.95) / 1.2),
        tilt: 0.02 * lean, squash: 0.008 * Math.sin(t * 1.5 + 1), look: [lerp(0.1, 0.6, faOpen), lerp(0.1, 0.0, lean)],
        blink: Math.max(1 - faOpen, 0), happy, blush, face: clamp01((t - 2.9) / 0.35), veins: {} });
      drawRock(S, MOTHER, { x: 1115 - 24 * lean, y: 897, scale: 1.05, drawing: 0, boil: 0, reveal: clamp01((t - 0.45) / 1.1), grow: clamp01((t - 2.1) / 1.2),
        tilt: -0.07 * lean, squash: 0.009 * Math.sin(t * 1.5 + 2.3), look: [lerp(-0.1, -0.7, moOpen), 0.05],
        blink: Math.max(1 - moOpen, 0), happy, blush, face: clamp01((t - 3.05) / 0.35), veins: {} });
    },
  }],
};
