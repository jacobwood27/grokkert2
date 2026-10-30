// s03 special, s04 first gift, s05 lucky, s06 racing montage, s07 be like Grokkert
import { GROKKERT, drawRock } from '../chars/rock.js';
import { MOTHER, FATHER, NEIGHBOR, PEBBLE, PARENT, CRACKED, OLDLADY } from '../chars/cast.js';
import { daiza, giftFlow, partial } from '../props.js';
import { imagePlate, blinkAt, breathe, between, pulse, hop, clamp01, smooth, lerp } from './common.js';
import { ellipse, chaikin, rng } from '../shapes.js';

// Grokkert's vein anchor points in local coords (for flows)
const VEIN = { iron: [[-98, -52], [-104, -86]], turq: [[88, -204], [106, -166]], gold: [[76, -180], [70, -134], [86, -92]] };
export const veinWorld = (x, y, sc, key) => VEIN[key].map(([a, b]) => [x + a * sc, y + b * sc]);

// ---------------------------------------------------------------- s03: "Grokkert was special"
export function s03_special(T) {
  const c = T.cues;
  const G = { x: 960, y: 760, sc: 1.25 };
  return {
    ...T, paperSeed: 5, plate: null,
    transIn: { type: 'wash', dur: 1.4, dir: [1, 0], soft: 0.04, seed: 41 },
    camera: (u, t) => ({ x: 960, y: 610, zoom: 1.5 + 0.08 * smooth(T.t0, T.t1, t) }),
    look: (u) => ({ light: [0.35 - 0.9 * pulse(u + T.t0, c.shiny, 1.4), -0.45, 0.8] }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      daiza(S, G.x, G.y + 14, 330, d);
      const settle = hop(t, c.pounds, { amp: 0.05, dur: 0.4 });
      const beam = t > c.wonderful ? 1 : 0;
      const veinPulse = k => 1 + 0.6 * pulse(t, c.veins + k * 0.35, 0.6);
      drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: d, squash: breathe(t, 0) + settle + hop(t, c.lucky, { amp: 0.06 }),
        look: [0.1 * Math.sin(t * 0.7), -0.1], blink: blinkAt(t, 'g3') * (1 - beam), happy: beam,
        veins: { iron: veinPulse(0), turq: veinPulse(1), gold: veinPulse(2), silver: veinPulse(3) } });
      // "hard, but not too hard": a ring of the struck stone (thin ink arcs spreading once)
      const r = (t - c.hard) / 0.9;
      if (r > 0 && r < 1) {
        const arcs = [];
        for (let k = 0; k < 2; k++) {
          const rr = 170 + r * 90 + k * 26, a0 = -0.5, a1 = 0.5;
          const pts = []; for (let i = 0; i <= 12; i++) { const a = lerp(a0, a1, i / 12); pts.push([G.x + 60 + Math.cos(a) * rr, G.y - 170 + Math.sin(a) * rr * 1.1]); }
          arcs.push({ pts, w: 1.2, seed: 1500 + k, start: 'taper', end: 'taper', dry: 0.6 });
        }
        S.ink(arcs, { dens: 0.6 * Math.sin(r * Math.PI), bleed: 0.4, kasure: 1, seed: 1510 });
      }
      // "angular, but not too angular": a brush retraces his facet edges
      const a = between(t, c.angular, c.angular + 0.9);
      if (a > 0 && a < 1 || (t > c.angular && t < c.angular + 1.6)) {
        const facet = [[-116, -46], [-111, -128], [-88, -196], [-42, -244]].map(([x, y]) => [G.x + x * G.sc * 1.03, G.y + y * G.sc * 1.03]);
        S.ink([{ pts: partial(facet, Math.max(0.05, a)), w: 2.6, seed: 1520, start: 'press', end: 'taper', dry: 0.5 }],
          { dens: 1.0 * (1 - smooth(c.angular + 1.0, c.angular + 1.6, t)), bleed: 0.5, kasure: 1, seed: 1521 });
      }
    },
  };
}

// ---------------------------------------------------------------- s04: the first gift
export function s04_gift(T) {
  const c = T.cues;
  const G = { x: 790, y: 945, sc: 0.62 }, N = { x: 1150, y: 950, sc: 1.2 };
  const NGOLD = { ...NEIGHBOR, veins: { gold: { metal: 'gold', w: 2.2, path: [[-20, -104], [-8, -80], [-14, -56], [0, -30], [-6, -8]] } } };
  return {
    ...T, paperSeed: 7, plate: imagePlate('garden_moss'),
    transIn: { type: 'bloom', dur: 1.8, p0: [0.45, 0.8], soft: 0.03, seed: 51 },
    camera: (u, t) => ({ x: 972, y: 790 + 10 * smooth(T.t0, T.t1, t), zoom: 1.55 + 0.06 * smooth(T.t0, T.t1, t) }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      const flow = between(t, c.gave, c.gave + 2.4);
      const got = between(t, c.gave + 1.2, c.gave + 2.4);
      const glad = t > c.share + 0.3 ? 1 : 0;
      drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: d, squash: breathe(t, 0, 0.015) + hop(t, c.gave - 0.3, { amp: 0.05 }),
        look: [0.6, 0.1], blink: blinkAt(t, 'g4'), happy: t > c.none + 0.2 && t < c.share ? 1 : 0,
        veins: { iron: 1, turq: 1, gold: 1 - 0.4 * flow, silver: 1 } });
      drawRock(S, NGOLD, { x: N.x, y: N.y, scale: N.sc, drawing: d, squash: breathe(t, 5, 0.015) + hop(t, c.gave + 2.3, { amp: 0.06 }),
        look: [-0.6, 0.1 - 0.3 * (1 - got)], blink: blinkAt(t, 'n4') * (1 - glad), happy: glad, brows: 1 - got,
        veins: { gold: got } });
      if (flow > 0 && flow < 1) giftFlow(S, veinWorld(G.x, G.y, G.sc, 'gold'), [N.x - 10, N.y - 70], flow, d,
        { metal: 'gold', n: 6, spread: 46, width: 5.5, seed: 1600 });
      if (flow > 0 && flow < 1) giftFlow(S, veinWorld(G.x, G.y, G.sc, 'gold'), [N.x - 10, N.y - 70], flow, d,
        { mix: { too: 0.7, taisha: 0.2 }, n: 3, spread: 40, width: 9, seed: 1650 });
    },
  };
}

// ---------------------------------------------------------------- s05: lucky, and guilty
export function s05_lucky(T) {
  const c = T.cues;
  const G = { x: 960, y: 900, sc: 0.85 };
  const others = [[360, 930, 0, 1.0], [560, 1000, 1, 0.8], [1420, 960, 2, 0.9], [1650, 910, 3, 0.75]];
  return {
    ...T, paperSeed: 9, plate: imagePlate('village_field'),
    transIn: { type: 'mist', dur: 1.6, dir: [1, 0], soft: 0.06, seed: 61 },
    camera: (u, t) => ({ x: 960, y: 740, zoom: 1.35 + 0.04 * smooth(T.t0, T.t1, t) }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      others.forEach(([x, y, i, s]) => drawRock(S, CRACKED(i), { x, y, scale: s, drawing: d, look: [x < 960 ? 0.2 : -0.2, 0.3],
        blink: blinkAt(t, 'c' + i), brows: 0.8, squash: breathe(t, i + 7, 0.01), veins: {} }));
      const sink = between(t, c.guilty - 0.2, c.guilty + 0.6) * (1 - between(t, c.decided, c.decided + 0.5));
      const glance = t < c.guilty ? [Math.sin((t - T.t0) * 1.4) * 0.8, 0.2] : [0, 0.6 * sink];
      drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: d, squash: breathe(t, 0) + 0.05 * sink - 0.03 * pulse(t, c.decided, 0.6),
        tilt: 0.04 * sink, look: glance, blink: blinkAt(t, 'g5'), brows: sink > 0.3 ? 0.9 : (t > c.decided ? -0.4 : 0),
        veins: { iron: 1, turq: 1, gold: 0.6, silver: 1 } });
    },
  };
}

// ---------------------------------------------------------------- s06: "he raced through his life"
const SCROLL_REGION = [0, 20, 4320, 1100];
export function s06_racing(T) {
  const c = T.cues;
  const stops = [
    { x: 520, cue: 'v1' }, { x: 1150, cue: 'v2' }, { x: 1600, cue: 'v3' }, { x: 2130, cue: 'v4' },
    { x: 2700, cue: 'v5' }, { x: 3250, cue: 'v6' }, { x: 3860, cue: 'v7' }];
  const camX = t => {
    if (t < c.v1) return lerp(800, stops[0].x, smooth(T.t0, c.v1, t));
    for (let i = 0; i < stops.length - 1; i++) {
      const a = c[stops[i].cue], b = c[stops[i + 1].cue];
      if (t < b) return lerp(stops[i].x, stops[i + 1].x, smooth(a + 1.2, b + 0.2, t));
    }
    return stops[stops.length - 1].x;
  };
  return {
    ...T, paperSeed: 11, plate: imagePlate('montage_scroll', { region: SCROLL_REGION, sat: 0.55 }),
    transIn: { type: 'wash', dur: 1.2, dir: [1, 0], soft: 0.03, seed: 71 },
    camera: (u, t) => ({ x: camX(t), y: 640, zoom: 1.22 }),
    draw(ctx) {
      const { S, t, film } = ctx;
      const d = Math.floor(t * 8);          // on threes: rougher, faster drawings
      const boil = 2.2;
      const gy = 935, sc = 0.9;
      // v1 garden: he slides along, raking the gravel into lines behind him
      if (t < c.v2 + 1) {
        const k = between(t, c.v1 - 0.4, c.v2);
        const x = lerp(250, 700, k);
        const lines = [];
        for (let j = 0; j < 4; j++) lines.push({ pts: [[240, gy + 8 + j * 10], [lerp(240, x - 60, 0.5), gy + 6 + j * 10 + 4], [x - 60, gy + 8 + j * 10]],
          w: 1.3, seed: 1700 + j, start: 'taper', end: 'taper', dry: 0.7 });
        if (x > 300) S.ink(lines, { dens: 0.7, bleed: 0.3, kasure: 1, seed: 1710 });
        drawRock(S, GROKKERT, { x, y: gy, scale: sc, drawing: d, boil, tilt: 0.08, look: [0.7, 0.2], happy: 1, veins: { gold: 0.6 } });
      }
      // v2 lane: carrying a basket of the neighbor's things? he rolls a big persimmon to an old rock's door
      if (t > c.v2 - 1.5 && t < c.v3 + 1) {
        drawRock(S, GROKKERT, { x: 1060, y: gy, scale: sc, drawing: d, boil, look: [0.6, 0], blink: blinkAt(t, 'v2'), veins: { gold: 0.6 } });
        drawRock(S, OLDLADY, { x: 1270, y: gy + 10, scale: 0.9, drawing: d, boil, look: [-0.7, 0.1], happy: t > c.v2 + 1.2 ? 1 : 0, veins: {} });
        const px = lerp(1110, 1190, between(t, c.v2 + 0.2, c.v2 + 1.2));
        S.wash({ polys: [ellipse(px, gy - 28, 26, 24, 20)] }, { mix: { too: 0.8, taisha: 0.35 }, dens: 0.45, soft: 1, edge: [1.5, 0.8, 0.4], edgeScale: [20, 6, 3], rim: 1, gran: 0.4, seed: 1720 });
      }
      // v3 schoolhouse: a test paper with a red flower-circle; then a white doctor's coat
      if (t > c.v3 - 1.5 && t < c.v4 + 1) {
        const px = 1560, py = 690;
        const paper = [[px - 70, py - 90], [px + 70, py - 96], [px + 74, py + 90], [px - 66, py + 94]];
        S.knockout([paper], { soft: 0.8, thr: 0.45 });
        S.ink([{ pts: [...paper, paper[0]], w: 1.1, seed: 1730, start: 'taper', end: 'taper', dry: 0.4 }], { dens: 0.8, kasure: 0.6, seed: 1731 });
        const lines = []; for (let j = 0; j < 5; j++) lines.push({ pts: [[px - 50, py - 60 + j * 28], [px + (j % 2 ? 30 : 48), py - 62 + j * 28]], w: 1.0, seed: 1740 + j, start: 'taper', end: 'taper', dry: 0.5 });
        S.ink(lines, { dens: 0.55, kasure: 0.8, seed: 1745 });
        const hk = between(t, c.v3 + 0.3, c.v3 + 1.3);
        if (hk > 0) {   // hanamaru: a spiral flower-circle in red
          const sp = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2 * 2.2; const r = 18 + i * 0.55 + 8 * Math.sin(a * 2.5); sp.push([px + 8 + Math.cos(a) * r, py + 10 + Math.sin(a) * r]); }
          S.ink([{ pts: partial(sp, hk), w: 2.4, seed: 1750, start: 'press', end: 'taper', dry: 0.3 }], { mix: { enji: 1 }, dens: 1.2, bleed: 0.7, kasure: 0.4, seed: 1751 });
        }
        const coat = between(t, c.v4 - 1.0, c.v4 - 0.4);
        drawRock(S, GROKKERT, { x: 1700, y: gy, scale: sc, drawing: d, boil, look: [-0.5, -0.4], happy: t > c.v3 + 1.4 ? 1 : 0, veins: { gold: 0.6 } });
        if (coat > 0) { // a white coat draped over him, paper-white with an ink edge
          const cx = 1700, cy = gy - 70 * sc * 1.2;
          const cp = [[cx - 60, cy - 80], [cx + 58, cy - 82], [cx + 78, cy + 70], [cx + 20, cy + 76], [cx, cy - 20], [cx - 22, cy + 76], [cx - 80, cy + 70]];
          S.knockout([cp.map(([x, y]) => [x, lerp(y - 60, y, coat)])], { soft: 0.8, thr: 0.4, amt: coat });
          S.ink([{ pts: cp.concat([cp[0]]).map(([x, y]) => [x, lerp(y - 60, y, coat)]), w: 1.4, seed: 1760, start: 'taper', end: 'taper', dry: 0.4 }], { dens: 0.9 * coat, kasure: 0.7, seed: 1761 });
        }
      }
      // v4 stream: he lies down in the water as a stepping stone; an old rock steps across on him
      if (t > c.v4 - 1.5 && t < c.v5 + 1) {
        const k = between(t, c.v4 + 0.2, c.v4 + 2.6);
        drawRock(S, GROKKERT, { x: 2130, y: 760, scale: sc * 0.95, drawing: d, boil, squash: 0.18 + 0.05 * pulse(t, c.v4 + 1.4, 0.4), look: [0.3, -0.5],
          blink: blinkAt(t, 'v4'), veins: { gold: 0.6 } });
        const ox = lerp(1990, 2290, k), oy = 700 - 60 * Math.sin(k * Math.PI);
        drawRock(S, OLDLADY, { x: ox, y: oy, scale: 0.55, drawing: d, boil, look: [0.6, 0.2], happy: k > 0.95 ? 1 : 0, veins: {} });
      }
      // v5 field: a pebble cracks his spinning top; he doesn't fight back
      if (t > c.v5 - 1.5 && t < c.v6 + 1) {
        const hit = c.v5 + 1.0;
        drawRock(S, GROKKERT, { x: 2600, y: gy, scale: sc, drawing: d, boil, look: [0.6, 0.4], brows: t > hit ? 0.7 : 0, blink: blinkAt(t, 'v5'), veins: { gold: 0.6 } });
        const bx = lerp(2920, 2780, between(t, c.v5, hit)), by = gy - 4;
        drawRock(S, PEBBLE(7, 1.4), { x: bx, y: by, scale: 1, drawing: d, boil, look: [-0.7, 0], brows: -0.8, veins: {} });
        const top = [[2735, gy - 50], [2765, gy - 30], [2748, gy], [2722, gy - 30]];
        const broke = t > hit ? 1 : 0;
        S.wash({ polys: [top.map(([x, y]) => [x + broke * (x > 2740 ? 10 : -6), y + broke * 8])] }, { mix: { taisha: 0.3, too: 0.6 }, dens: 0.35, soft: 0.8, rim: 1, seed: 1770 });
        if (broke) S.ink([{ pts: [[2741, gy - 48], [2745, gy - 26], [2738, gy - 4]], w: 1.2, seed: 1771, start: 'press', end: 'taper' }], { dens: 1, seed: 1772 });
      }
      // v6 maples: always making time for family
      if (t > c.v6 - 1.5 && t < c.v7 + 1) {
        drawRock(S, FATHER, { x: 3080, y: gy, scale: 0.55, drawing: d, boil, look: [0.6, 0], happy: 1, veins: {} });
        drawRock(S, MOTHER, { x: 3400, y: gy, scale: 0.58, drawing: d, boil, look: [-0.6, 0], happy: 1, veins: {} });
        drawRock(S, GROKKERT, { x: 3245, y: gy + 8, scale: sc * 0.95, drawing: d, boil, happy: 1, squash: hop(t, c.v6 + 1.2, { amp: 0.05 }), veins: { gold: 0.6 } });
      }
      // v7 winter: a tin-can telephone to his mother: "I love you"
      if (t > c.v7 - 1.5) {
        drawRock(S, GROKKERT, { x: 3800, y: gy, scale: sc, drawing: d, boil, look: [0.7, -0.2], happy: t > c.v7 + 1.2 ? 1 : 0, veins: { gold: 0.6 } });
        const can = [[3870, 880], [3905, 876], [3910, 915], [3868, 918]];
        S.wash({ polys: [can] }, { mix: { stone: 0.6, ai: 0.3 }, dens: 0.35, soft: 0.8, rim: 1, seed: 1780 });
        S.ink([{ pts: [[3905, 896], [4020, 860], [4200, 830], [4400, 820]], w: 0.8, seed: 1781, start: 'taper', end: 'taper', dry: 0.3 }], { dens: 0.8, seed: 1782 });
        if (t > c.v7 + 1.0) {   // a small red heart of ink rises from the can, once
          const k = clamp01((t - c.v7 - 1.0) / 1.2);
          const hx = 3890, hy = 850 - 60 * k;
          const heart = chaikin([[hx, hy + 12], [hx - 12, hy], [hx - 10, hy - 10], [hx, hy - 6], [hx + 10, hy - 10], [hx + 12, hy]], 2, true);
          S.wash({ polys: [heart] }, { mix: { enji: 1 }, dens: 0.35 * Math.sin(k * Math.PI), soft: 1, edge: [1, 0.5, 0.3], edgeScale: [10, 4, 2], rim: 1, seed: 1790 });
        }
      }
    },
  };
}

// ---------------------------------------------------------------- s07: "grow up and be like Grokkert"
export function s07_belike(T) {
  const c = T.cues;
  const G = { x: 1180, y: 910, sc: 1.0 };
  const kids = [[450, 985, 8, 1.7], [590, 1012, 9, 1.45], [720, 992, 10, 1.8], [530, 1062, 11, 1.55]];
  return {
    ...T, paperSeed: 9, plate: imagePlate('village_field'),
    transIn: { type: 'bloom', dur: 1.6, p0: [0.6, 0.75], soft: 0.03, seed: 81 },
    camera: (u, t) => ({ x: 900, y: 760, zoom: 1.38 }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      drawRock(S, PARENT, { x: 330, y: 960, scale: 1.05, drawing: d, look: [0.7, -0.1], blink: blinkAt(t, 'p7'),
        squash: breathe(t, 3) + 0.02 * pulse(t, c.like, 0.5), tilt: 0.04 * between(t, T.t0 + 0.8, T.t0 + 1.4), veins: {} });
      kids.forEach(([x, y, i, s]) => drawRock(S, PEBBLE(i, s), { x, y, scale: 1, drawing: d, look: [0.8, -0.8], blink: blinkAt(t, 'k' + i),
        squash: breathe(t, i, 0.02) + hop(t, c.happy + i * 0.07, { amp: 0.06 }), happy: t > c.happy + 0.3 ? 1 : 0, veins: {} }));
      drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: d, squash: breathe(t, 0), look: [-0.6, 0.3], blink: blinkAt(t, 'g7'),
        happy: t > c.happy ? 1 : 0, veins: { iron: 1, turq: 1, gold: 0.6, silver: 1 } });
      // the side-eye: a rock at the edge who doesn't share the enthusiasm
      const se = between(t, c.sideeye - 0.2, c.sideeye + 0.2);
      drawRock(S, CRACKED(5), { x: 1640, y: 930, scale: 0.8, drawing: d, look: [-1.0 * se, 0.15], blink: 0.45 * se + blinkAt(t, 'c5') * (1 - se), brows: -0.6 * se, veins: {} });
    },
  };
}
