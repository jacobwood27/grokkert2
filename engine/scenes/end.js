// s14 rain, s15 white, s16 tear, s17 credits
import { GROKKERT, drawRock } from '../chars/rock.js';
import { imagePlate, blinkAt, breathe, between, pulse, clamp01, smooth, lerp } from './common.js';
import { G } from './creek.js';
import { rng, ellipse, chaikin } from '../shapes.js';

const CAM_END = { x: G.x + 60, y: G.y - 180, zoom: 1.75 };
const PALE = { pale: 0.87, cracks: [[[0.1, -0.9], [0.18, -0.7], [0.12, -0.52]], [[-0.3, -0.4], [-0.2, -0.3]]], moss: 1,
  veins: { iron: 0, turq: 0, gold: 0, silver: 0 } };

// deterministic rain: the first drop falls on him; then the rain builds
function makeDrops(T) {
  const c = T.cues;
  const R = rng('rain');
  const out = [[G.x + 20, G.y - 210, c.drop1, 26]];
  let t = c.drop1 + 1.2;
  while (t < c.dry) {
    const k = clamp01((t - c.drop1) / (c.flow - c.drop1));
    const rate = 1.5 + 30 * k * k;
    t += (0.5 + R()) / rate;
    const vx = CAM_END.x + (R() - 0.5) * 1920 / CAM_END.zoom * 1.1, vy = CAM_END.y + (R() - 0.5) * 1080 / CAM_END.zoom * 1.1;
    out.push([vx, vy, t, 10 + R() * 26]);
  }
  return out;
}

export function s14_rain(T) {
  const c = T.cues;
  const drops = makeDrops(T);
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_late'),
    camera: () => CAM_END,
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: d, blink: 1, squash: -0.01, ...PALE });
    },
    post(ctx, S) {
      const t = ctx.t;
      const active = drops.filter(dr => dr[2] <= t && dr[2] > t - 4.5);
      const wet = smooth(c.rain - 0.5, c.flow, t);
      const run = 380 * smooth(c.flow - 1.5, c.dry + 0.5, t) ** 1.3;
      const fade = 1 - 0.985 * smooth(c.flow + 1.0, c.dry + 1.2, t);
      const dry = smooth(c.dry, T.t1, t);
      return ctx.film.fx.rain(S, active, { t, wet, run, fade, dry, seed: 17, sigma: 3 + 5 * wet });
    },
  };
}

// the white room: bare paper, the faintest ghost of him, and a very slow push into the fibers (s15 + s16 are one move)
const WHITE = { t0: 0, t1: 1 };
function whiteCam(t, from = CAM_END) {
  const T = WHITE;
  const k = smooth(T.t0, T.t1 + 12, t);
  const z = from.zoom * Math.pow(7, k);                     // exponential push: constant perceived speed
  const eye = [G.x - 4 * G.sc, G.y - 152 * G.sc];            // between his eyes
  return { x: lerp(from.x, eye[0], smooth(T.t0, T.t0 + 40, t)), y: lerp(from.y, eye[1], smooth(T.t0, T.t0 + 40, t)), zoom: z };
}

function ghost(S, t, d, amt, extra = {}) {
  if (amt <= 0.002) return;
  drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: 0, boil: 0.3, blink: 1, alpha: amt, face: 0, ...PALE, ...extra });
}

export function s15_white(T) {
  const c = T.cues;
  WHITE.t0 = T.t0;
  return {
    ...T, paperSeed: 13, plate: null,
    transIn: { type: 'cut', dur: 0.01 },
    camera: (u, t) => whiteCam(t),
    draw(ctx) {
      const { S, t } = ctx;
      // the stain of where he was: almost nothing, it breathes a little when he speaks
      const speaking = ctx.film.def.timeline.lines.some(l => l.scene === T.id && l.who === 'GROKKERT' && t > l.t0 - 0.1 && t < l.t1 + 0.2);
      ghost(S, t, 0, 0.055 + 0.02 * smooth(T.t0, T.t0 + 6, t) + (speaking ? 0.012 : 0));
      // "Thank you": the stain tries to smile, and can't hold it
      const sm = pulse(t, c.smile - 0.3, 1.6);
      if (sm > 0.02) {
        const mx = G.x - 2 * G.sc, my = G.y - 116 * G.sc;
        S.ink([{ pts: [[mx - 22, my - 3], [mx - 2, my + 5 * sm], [mx + 18, my - 3]], w: 1.5, seed: 3100, start: 'taper', end: 'taper', dry: 0.8, load: 0.6 }],
          { dens: 0.28 * sm, bleed: 0.8, bleedW: 2.4, kasure: 1, seed: 3101 });
      }
    },
  };
}

export function s16_tear(T) {
  const c = T.cues;
  WHITE.t1 = T.t1;
  return {
    ...T, paperSeed: 13, plate: null,
    transIn: { type: 'cut', dur: 0.01 },
    camera: (u, t) => whiteCam(t),
    draw(ctx) {
      const { S, t } = ctx;
      ghost(S, t, 0, 0.075);
    },
    post(ctx, S) {
      const t = ctx.t;
      const eye = [G.x - 4 * G.sc + 6, G.y - 152 * G.sc + 4];
      // a tear of clear water: wets the paper and wicks along the fibers; no pigment arrives
      const u = t - c.land;
      const rw = u < 0 ? 0 : 40 * (1 - Math.exp(-u * 2.4)) + 7 * u;
      return ctx.film.fx.reveal(S, { p0: eye, rw, rp: 1e5, speed: 30, dropR: 0, dryT: 6.0, sigma: 1, seed: 29, wetAmt: 0.55 });
    },
  };
}

export function s17_credits(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 13, plate: null,
    transIn: { type: 'wash', dur: 2.0, dir: [0, 1], soft: 0.05, seed: 171 },
    camera: () => ({ x: 960, y: 540, zoom: 1 }),
    async draw(ctx) {
      const { S, t, film } = ctx;
      const tx = await film.textTexture('credits', [
        { text: 'The Happy Rock', font: '96px GBrush', y: 120 },
        { text: 'a story by David Vasko', font: 'italic 400 40px GSerif', y: 200 },
        { text: 'painted, voiced and scored with Claude', font: '400 30px GSerif', y: 300 },
      ], { w: 1600, h: 340 });
      const k = between(t, T.t0 + 1.0, T.t0 + 3.0);
      if (k > 0) S.wash({ texture: tx.tex, rect: [160, 360, 1760, 700] }, { mix: { sumi: 1 }, dens: 1.0 * k, soft: 0.5, edge: [1.2, 0.6, 0.35],
        edgeScale: [30, 8, 3], thr: 0.45, thrSoft: 0.1, rim: 0.8, rimW: 0.8, mottle: 0.3, gran: 0.3, pool: 0.3, seed: 3300 });
    },
  };
}
