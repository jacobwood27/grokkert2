// s00 open, s01 wedding, s02 birth
import { GROKKERT, drawRock } from '../chars/rock.js';
import { MOTHER, FATHER, PEBBLE } from '../chars/cast.js';
import { shimenawa } from '../props.js';
import { imagePlate, blinkAt, breathe, between, pulse, hop, clamp01, smooth, lerp } from './common.js';
import { expoOut } from '../shapes.js';

const FA = { x: 770, y: 905, scale: 0.9 };
const MO = { x: 1105, y: 900, scale: 0.95 };
const ROPE_A = [FA.x + 40, FA.y - 205], ROPE_B = [MO.x - 40, MO.y - 180];

function parents(S, t, d, { faLook = [0.5, 0.05], moLook = [-0.5, 0.05], moX = 0, faTilt = 0, moHappy = 0, faHappy = 0, moSq = 0, faSq = 0 } = {}) {
  drawRock(S, FATHER, { x: FA.x, y: FA.y, scale: FA.scale, tilt: faTilt, squash: breathe(t, 1) + faSq, drawing: d, look: faLook,
    blink: blinkAt(t, 'father'), happy: faHappy, veins: {} });
  drawRock(S, MOTHER, { x: MO.x + moX, y: MO.y, scale: MO.scale, tilt: -moX * 0.002, squash: breathe(t, 2) + moSq, drawing: d, look: moLook,
    blink: blinkAt(t, 'mother'), happy: moHappy, veins: {} });
}

export function s00_open(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 3, plate: imagePlate('riverbank_dusk'),
    camera: (u, t) => {
      const k = smooth(c.bloom + 3.0, c.nag - 0.3, t);          // after the bloom settles, drift in on the couple
      return { x: lerp(945, 940, k), y: lerp(600, 770, k), zoom: 1.0 + 0.5 * k + 0.03 * smooth(c.nag, T.t1, t) };
    },
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      // nagging: three bumps, each a quick lean in and back; then he leans in and asks
      let moX = 0, faTilt = 0, faSq = 0;
      for (const k of [0, 0.55, 1.1]) {
        const x = (t - (c.nag + k)) / 0.32;
        if (x > 0 && x < 1) { moX -= 16 * Math.sin(x * Math.PI); }
        const y = (t - (c.nag + k + 0.1)) / 0.3;
        if (y > 0 && y < 1) { faTilt -= 0.03 * Math.sin(y * Math.PI); faSq += 0.02 * Math.sin(y * Math.PI); }
      }
      faTilt += 0.05 * between(t, c.ask - 0.2, c.ask + 0.5);
      const moHappy = t > c.wife + 0.1 ? 1 : 0;
      parents(S, t, d, { moX, faTilt, faSq, moHappy, moSq: hop(t, c.wife + 0.1),
        faLook: [lerp(0.2, 0.6, between(t, c.lovely, c.wonderful)), 0.05], moLook: [lerp(-0.1, -0.6, between(t, c.wonderful, c.loved)), 0.05] });
    },
    post(ctx, S) {
      const u = ctx.t;
      const dropR = 70 * expoOut(clamp01((u - c.drop) / 0.35));
      const rw = u < c.bloom ? 0 : 70 + 1300 * (1 - Math.exp(-(u - c.bloom) * 0.8));
      const rp = u < c.bloom + 0.15 ? -60 : 1300 * (1 - Math.exp(-(u - c.bloom - 0.15) * 0.8)) - 50;
      return ctx.film.fx.reveal(S, { p0: [935, 770], rw, rp, speed: 560, dropR, dryT: 1.4, sigma: 10, seed: 7 });
    },
  };
}

const GUESTS = [[470, 960, 1.6, 1], [590, 1000, 1.35, 2], [380, 1030, 1.9, 3], [1420, 955, 1.5, 4], [1540, 1000, 1.8, 5], [1330, 1030, 1.3, 6]];

export function s01_wedding(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 3, plate: imagePlate('riverbank_night'),
    transIn: { type: 'wash', dur: 1.9, dir: [0.15, 1], soft: 0.03, seed: 21 },
    camera: (u, t) => {
      const k = smooth(c.rope + 0.8, c.guests + 1.6, t);         // pull back from the couple to the moonlit riverbank
      return { x: 945, y: lerp(770, 620, k), zoom: lerp(1.52, 1.12, k) };
    },
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      parents(S, t, d, { faLook: [0.25, -0.2], moLook: [-0.25, -0.2], moHappy: t > c.shide + 0.4 ? 1 : 0, faHappy: t > c.shide + 0.9 ? 1 : 0 });
      shimenawa(S, ROPE_A, ROPE_B, 42, between(t, c.rope, c.rope + 2.6), d, { shide: between(t, c.shide, c.shide + 0.8), scale: 1.7 });
      GUESTS.forEach(([x, y, s, i], k) => {
        const on = between(t, c.guests + k * 0.22, c.guests + k * 0.22 + 0.2);
        drawRock(S, PEBBLE(i, s), { x, y, scale: 1, drawing: d, look: [x < 960 ? 0.6 : -0.6, -0.3], blink: 1 - on + blinkAt(t, 'g' + i) * on,
          squash: breathe(t, i, 0.02), veins: {} });
      });
    },
  };
}

const BABY = { x: 938, y: 928 };

export function s02_birth(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 3, plate: imagePlate('riverbank_dawn'),
    transIn: { type: 'mist', dur: 2.2, dir: [1, 0.08], soft: 0.06, seed: 31 },
    camera: (u, t) => {
      const k = between(t, c.born - 0.8, c.name + 1.2), up = between(t, c.begins - 0.8, c.title + 0.6);
      return { x: lerp(lerp(945, 938, k), 950, up), y: lerp(lerp(700, 800, k), 470, up), zoom: lerp(1.25 + 0.55 * k, 1.18, up) };
    },
    async draw(ctx) {
      const { S, t, drawing: d, film } = ctx;
      const lookDown = between(t, c.born, c.born + 0.6);
      const glad = t > c.name + 0.5 ? 1 : 0;
      parents(S, t, d, { faLook: [0.4 * lookDown + 0.2, 0.7 * lookDown], moLook: [-0.4 * lookDown - 0.2, 0.7 * lookDown], moHappy: glad, faHappy: t > c.name + 0.9 ? 1 : 0 });
      shimenawa(S, ROPE_A, ROPE_B, 42, 1, d, { shide: 1, scale: 1.7 });
      if (t > c.born - 0.2) {
        const L = film.layer(S);
        const open = between(t, c.name, c.name + 0.25);
        drawRock(L, GROKKERT, { x: BABY.x, y: BABY.y, scale: 0.36, drawing: d, look: [0, -0.3 * open], blink: 1 - open + blinkAt(t, 'baby') * open,
          squash: breathe(t, 3, 0.02) + hop(t, c.name + 0.1, { amp: 0.05 }), veins: { iron: 1, turq: 1, gold: 1, silver: 1 }, boil: 0.8 });
        const u = t - c.born;
        const R = ctx.film.fx.reveal(L, { p0: [BABY.x, BABY.y - 50], rw: 30 + 200 * (1 - Math.exp(-u * 1.3)), rp: 190 * (1 - Math.exp(-Math.max(0, u - 0.15) * 1.3)) - 10,
          speed: 160, dropR: 0, dryT: 1.6, sigma: 7, seed: 12 });
        ctx.film.fx.addSurface(S, R);
      }
      // the title, brushed into the dawn sky from left to right
      if (t > c.title - 0.3) {
        const tx = await film.textTexture('title', [{ text: 'The Happy Rock', font: '160px GBrush', y: 190 }], { w: 1300, h: 260 });
        const x0 = 300, k = between(t, c.title, c.title + 1.8);
        S.wash({ texture: tx.tex, rect: [x0, 170, x0 + 1300, 430], revealX: x0 + 150 + 1100 * k }, { mix: { sumi: 1 }, dens: 1.1, soft: 0.6,
          edge: [1.5, 0.7, 0.4], edgeScale: [40, 9, 3], thr: 0.42, thrSoft: 0.12, rim: 0.9, rimW: 0.9, mottle: 0.35, pool: 0.4, gran: 0.25, seed: 3400 });
      }
    },
  };
}
