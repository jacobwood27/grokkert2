// s08 spring (compass), s09 waiting, s10 summer (pendant), s11 autumn (ingots), s12 fading, s13 blessed
import { GROKKERT, drawRock } from '../chars/rock.js';
import { drawHuman, POSES, mixPose, walkPose } from '../chars/human.js';
import { giftFlow, compass, pendant, ingots } from '../props.js';
import { imagePlate, blinkAt, breathe, between, pulse, hop, clamp01, smooth, lerp } from './common.js';
import { veinWorld } from './youth.js';
import { chaikin } from '../shapes.js';

export const G = { x: 640, y: 905, sc: 1.2 };
const TOP = sc => [G.x + 6 * sc / G.sc, G.y - 262 * sc];            // resting spot on his crown
const q12 = t => Math.floor(t * 12 + 1e-6) / 12;                      // character acting on twos

// soft white mist bands (kasumi) that pass across the painting: paper-white with a faint grey edge
function mistBands(S, t, t0, dur, { y = [420, 700, 900], dir = 1, amt = 1, seed = 1 } = {}) {
  y.forEach((yy, i) => {
    const k = (t - t0 - i * 0.35) / dur;
    if (k <= 0 || k >= 1) return;
    const x = dir > 0 ? lerp(-900, 2900, k) : lerp(2900, -900, k);
    const w = 1300, h = 120 + 30 * (i % 2);
    const band = chaikin([[x - w / 2, yy], [x - w * 0.2, yy - h * 0.6], [x + w * 0.3, yy - h * 0.5], [x + w / 2, yy - h * 0.05],
      [x + w * 0.35, yy + h * 0.4], [x - w * 0.25, yy + h * 0.5]], 3, true);
    S.knockout([band], { soft: 26, thr: 0.45, amt: 0.93 * amt, edge: [30, 10, 2], edgeScale: [220, 60, 8], seed: seed + i });
    S.wash({ polys: [band] }, { mix: { sumi: 0.5, ai: 0.4 }, dens: 0.018 * amt, soft: 30, edge: [30, 10, 2], edgeScale: [220, 60, 8], thrSoft: 0.3,
      rim: 0.2, mottle: 0.6, seed: seed + 10 + i, thr: 0.4 });
  });
}

function grokkert(S, t, d, st) {
  drawRock(S, GROKKERT, { x: G.x, y: G.y, scale: G.sc, drawing: d, squash: breathe(t, 0) + (st.squash || 0), ...st });
}

// ---------------------------------------------------------------- s08 spring: the compass
export function s08_spring(T) {
  const c = T.cues;
  const H = 860;
  const COMP = [G.x + 4, G.y - 312];
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_spring'),
    transIn: { type: 'wash', dur: 2.2, dir: [1, 0.05], soft: 0.03, seed: 91 },
    camera: (u, t) => {
      const k = between(t, c.heard, c.beam), out = between(t, c.runoff + 0.8, T.t1);
      return { x: lerp(900, 830, k) + 60 * out, y: lerp(640, 690, k), zoom: lerp(1.12, 1.32, k) - 0.1 * out };
    },
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      const tq = q12(t);
      // --- the boy ---
      let x, pose, facing = -1, ex = { eyes: 'closed', mouth: 'cry', brows: 'worried', tears: 1, blush: 0.6 };
      const walkIn0 = c.human - 0.3, walkIn1 = c.human + 2.6;
      if (tq < walkIn1) {
        const k = between(tq, walkIn0, walkIn1);
        x = lerp(2150, 1250, k);
        pose = mixPose(walkPose((2150 - x) / (H * 0.3) * Math.PI, 0.42), POSES.cry, 0.35);
      } else if (tq < c.heard) {
        x = 1250;
        const sob = 0.05 * Math.sin((tq - walkIn1) * 7.5);
        pose = { ...POSES.cry, lean: POSES.cry.lean + sob, head: POSES.cry.head + sob };
      } else if (tq < c.heard + 1.2) {
        const k = between(tq, c.heard, c.heard + 1.2);
        x = lerp(1250, 1000, k);
        pose = mixPose(walkPose((1250 - x) / (H * 0.3) * Math.PI, 0.4), POSES.stand, 0.2);
        ex = { eyes: 'open', mouth: 'o', brows: 'up', tears: 0.7, look: [0.3, 0.5], blush: 0.6 };
      } else if (tq < c.runoff) {
        x = 1000;
        const k = between(tq, c.heard + 1.2, c.beam);
        pose = mixPose(POSES.stand, tq > c.beam + 0.2 ? POSES.crouchHold : POSES.crouch, k);
        ex = tq > c.beam ? { eyes: 'happy', mouth: 'open', brows: 'up', tears: 0.4, blush: 0.9 } : { eyes: 'open', mouth: 'o', brows: 'up', tears: 0.6, look: [0.2, 0.8] };
      } else {
        const k = between(tq, c.runoff + 0.3, c.runoff + 2.0);
        x = lerp(1000, 2300, k * k);
        facing = 1;
        pose = tq < c.runoff + 0.3 ? mixPose(POSES.crouchHold, POSES.hold, between(tq, c.runoff, c.runoff + 0.3))
             : mixPose(walkPose((x - 1000) / (H * 0.35) * Math.PI, 0.8, 1), POSES.hold, 0.45);
        ex = { eyes: 'open', mouth: 'smile', brows: 'up', blush: 0.8 };
      }
      const held = tq > c.beam + 0.9;
      const drawBoy = () => drawHuman(S, { x, y: 1010, H, age: 'child', facing, drawing: d, pose, expr: ex,
        held: held ? (hF, hB) => compass(S, (hF[0] + hB[0]) / 2, (hF[1] + hB[1]) / 2 - 8, 26, 1, d, { angle: -0.3 + 0.1 * Math.sin(t * 3) }) : null });
      const boyInFront = tq > c.heard + 1.0 && tq < c.runoff + 0.4;     // crouched beside him, hands reaching over
      if (!boyInFront) drawBoy();
      // --- Grokkert ---
      const iron = 1 - between(t, c.compass + 0.2, c.compass + 2.2);
      const focus = t > c.compass - 0.2 && t < c.compass + 2.4;
      grokkert(S, t, d, { look: t < c.human + 0.4 ? [0.2, 0.3] : (focus ? [-0.4, 0.7] : [0.6, 0.1]),
        blink: focus ? 0.55 : blinkAt(t, 's8'), happy: t > c.beam + 0.1 && t < c.runoff + 2.5 ? 1 : 0,
        squash: 0.02 * pulse(t, c.compass + 0.2, 2.0) * Math.sin(t * 40), veins: { iron, turq: 1, gold: 0.6, silver: 1 } });
      // --- iron red leaves him and becomes a compass on his crown ---
      const f = between(t, c.compass + 0.2, c.compass + 2.6);
      if (f > 0 && f < 1) giftFlow(S, veinWorld(G.x, G.y, G.sc, 'iron'), COMP, f, d, { mix: { taisha: 1 }, n: 5, spread: 55, width: 8, seed: 1800 });
      const lift = between(t, c.beam + 0.2, c.beam + 0.9);
      if (!held) {
        const p = [lerp(COMP[0], x - 60, lift), lerp(COMP[1], 760, lift)];
        compass(S, p[0], p[1], 30, between(t, c.compass + 1.2, c.compass + 3.2), d, { angle: -0.35 });
      }
      if (boyInFront) drawBoy();
    },
  };
}

// ---------------------------------------------------------------- s09 waiting
export function s09_waiting(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_spring'),
    transIn: { type: 'cut', dur: 0.01 },
    camera: (u, t) => ({ x: 900, y: 660, zoom: 1.12 - 0.04 * smooth(T.t0, T.t1, t) }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      grokkert(S, t, d, { look: [0.8, 0.0], blink: blinkAt(t, 's9', { every: 2.6 }), veins: { iron: 0, turq: 1, gold: 0.6, silver: 1 } });
      mistBands(S, t, c.mist - 1.5, 5.5, { y: [380, 650, 930], seed: 1900 });
    },
  };
}

// ---------------------------------------------------------------- s10 summer: the pendant
export function s10_summer(T) {
  const c = T.cues;
  const H = 900;
  const seat = [G.x + 10, G.y - 300];
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_summer2'),
    transIn: { type: 'mist', dur: 2.4, dir: [1, 0], soft: 0.07, seed: 101 },
    camera: (u, t) => ({ x: lerp(900, 830, between(t, c.sat, c.sat + 2)), y: lerp(640, 560, between(t, c.sat, c.sat + 2)), zoom: lerp(1.12, 1.02, between(t, c.sat, c.sat + 2)) }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      const tq = q12(t);
      const weight = between(t, c.sat, c.sat + 0.4);
      const turq = 1 - between(t, c.pendant + 0.2, c.pendant + 2.2);
      grokkert(S, t, d, { look: t < c.back ? [0.2, 0.1] : [0.5, -0.6 * weight - 0.1], blink: blinkAt(t, 's10'), squash: 0.05 * weight - 0.05 * between(t, c.leave, c.leave + 0.4) * weight,
        happy: t > c.pendant + 3.0 && t < c.leave + 1.5 ? 1 : 0, pale: 0.12, veins: { iron: 0, turq, gold: 0.6, silver: 1 } });
      // teen: walks in, sits on him, talks, holds out his hand, leaves
      let x = seat[0], y = seat[1], pose, facing = -1, ex = { mouth: 'smile', look: [0.6, 0] };
      if (tq < c.sat - 0.4) {
        const k = between(tq, c.back - 0.6, c.sat - 0.4);
        x = lerp(2200, seat[0] + 260, k); y = 1015;
        pose = walkPose((2200 - x) / (H * 0.28) * Math.PI, 0.42);
      } else if (tq < c.leave) {
        const k = between(tq, c.sat - 0.4, c.sat);
        facing = 1;
        if (k < 1) { x = lerp(seat[0] + 260, seat[0], k); y = lerp(1015, seat[1], k); pose = mixPose(POSES.stand, POSES.sit, k); }
        else {
          const talk = tq < c.pendant ? 0.5 + 0.5 * Math.sin(tq * 4.2) : 0;
          pose = tq < c.pendant ? mixPose(POSES.sit, POSES.sitTalk, talk) : mixPose(POSES.sitTalk, POSES.sitHold, between(tq, c.pendant, c.pendant + 0.6));
          ex = tq > c.girl && tq < c.pendant ? { eyes: 'happy', mouth: 'smile', blush: 1.2 } : { mouth: tq < c.pendant ? (talk > 0.5 ? 'o' : 'smile') : 'open', brows: 'up', look: [0.6, 0.5] };
          if (tq > c.pendant + 2.6) ex = { eyes: 'happy', mouth: 'open', brows: 'up', blush: 1.0 };
        }
      } else {
        const k = between(tq, c.leave, c.leave + 2.0);
        x = lerp(seat[0] + 160, 2300, k); y = 1015;
        pose = mixPose(walkPose((x - seat[0]) / (H * 0.28) * Math.PI, 0.45), POSES.hold, 0.3);
        ex = { mouth: 'smile', eyes: 'open' };
      }
      let hand = null;
      drawHuman(S, { x, y, H, age: 'teen', facing, drawing: d, pose, expr: ex, held: (hF) => { hand = hF; } });
      // turquoise leaves him and becomes a pendant in the teen's hand
      const f = between(t, c.pendant + 0.2, c.pendant + 2.4);
      const target = hand ? [hand[0], hand[1] + 30] : [seat[0] + 120, seat[1] - 60];
      if (f > 0 && f < 1) giftFlow(S, veinWorld(G.x, G.y, G.sc, 'turq'), target, f, d, { mix: { turq: 1 }, n: 5, spread: 40, width: 7, seed: 2000 });
      const amt = between(t, c.pendant + 1.4, c.pendant + 3.0);
      if (amt > 0 && hand) pendant(S, hand[0] + 6, hand[1] + 48, 15, amt, d, { cordTo: [[hand[0] - 4, hand[1] + 4], [hand[0] + 8, hand[1] + 4]] });
    },
  };
}

// ---------------------------------------------------------------- s11 autumn: the ingots
export function s11_autumn(T) {
  const c = T.cues;
  const H = 1000;
  const ING = [G.x + 4, G.y - 318];
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_autumn'),
    transIn: { type: 'mist', dur: 2.4, dir: [-1, 0], soft: 0.07, seed: 111 },
    camera: (u, t) => {
      const k = between(t, c.man, c.man + 2.2), close = between(t, c.smiled - 1.0, c.smiled + 0.5);
      return { x: lerp(lerp(900, 860, k), G.x + 40, close), y: lerp(lerp(640, 620, k), G.y - 170, close), zoom: lerp(lerp(1.12, 1.08, k), 1.9, close) };
    },
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      const tq = q12(t);
      const f = between(t, c.ingots + 0.2, c.ingots + 2.4);
      const smile = between(t, c.smiled, c.smiled + 0.4);
      grokkert(S, t, d, { look: t > c.man ? [0.7, -0.4] : [0.2, 0.1], blink: blinkAt(t, 's11') * (1 - smile), pale: 0.28 + 0.1 * f,
        happy: smile > 0.5 ? 1 : 0, brows: t > c.help && t < c.ingots ? 0.6 : 0, veins: { iron: 0, turq: 0, gold: 0.6 * (1 - f), silver: 1 - f } });
      // the man
      let x, pose, facing = -1, ex = { brows: 'worried', mouth: 'flat', look: [0.5, 0.6] };
      if (tq < c.man + 2.0) {
        const k = between(tq, c.man - 1.2, c.man + 1.6);
        x = lerp(2300, 1150, k);
        pose = mixPose(walkPose((2300 - x) / (H * 0.28) * Math.PI, 0.4), POSES.crouchPlead, between(tq, c.man + 1.3, c.man + 2.0));
        ex = { brows: 'worried', mouth: 'flat' };
      } else if (tq < c.ingots + 2.8) {
        x = 1150;
        const talk = tq > c.help - 0.2 && tq < c.enough + 1.0 ? Math.sin(tq * 5) * 0.5 + 0.5 : 0;
        pose = mixPose(POSES.crouchPlead, POSES.crouch, talk * 0.3);
        ex = { brows: 'worried', mouth: talk > 0.5 ? 'o' : 'flat', look: [0.6, 0.6] };
        if (tq > c.ingots) ex = { brows: 'up', mouth: 'o', eyes: 'open', look: [0.4, 0.3] };
      } else {
        x = 1150;
        const k = between(tq, c.ingots + 2.8, c.ingots + 3.6);
        const bounce = 0.12 * Math.abs(Math.sin(tq * 6.0)) * (1 - between(tq, c.smiled - 1.5, c.smiled));
        pose = mixPose(POSES.crouchHold, POSES.hold, k);
        pose.lean -= bounce * 0.6; pose.head = (pose.head || 0) - bounce * 0.8;
        ex = { eyes: 'happy', mouth: 'open', brows: 'up', blush: 0.8 };
      }
      const held = tq > c.ingots + 2.8;
      drawHuman(S, { x, y: 1015, H, age: 'man', facing, drawing: d, pose, expr: ex,
        held: held ? (hF, hB) => ingots(S, (hF[0] + hB[0]) / 2, (hF[1] + hB[1]) / 2 + 10, 40, 1, d) : null });
      if (f > 0 && f < 1) {
        giftFlow(S, veinWorld(G.x, G.y, G.sc, 'gold'), ING, f, d, { metal: 'gold', n: 4, spread: 40, width: 6, seed: 2100 });
        giftFlow(S, [[G.x - 70, G.y - 120], [G.x - 20, G.y - 230], [G.x + 30, G.y - 110]], ING, f, d, { metal: 'silver', n: 4, spread: 50, width: 5, seed: 2150 });
      }
      if (!held) ingots(S, ING[0], ING[1], 40, between(t, c.ingots + 1.4, c.ingots + 2.8), d);
    },
  };
}

// ---------------------------------------------------------------- s12 fading
export function s12_fading(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_late'),
    transIn: { type: 'mist', dur: 2.6, dir: [1, 0], soft: 0.08, seed: 121 },
    camera: (u, t) => ({ x: 860, y: 680, zoom: 1.2 + 0.1 * smooth(T.t0, T.t1, t) }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      const k = smooth(T.t0, T.t1, t);
      grokkert(S, t, d, { look: [0.5, 0.1], blink: blinkAt(t, 's12', { every: 3.8 }), happy: t > c.smile ? 1 : 0, pale: lerp(0.45, 0.85, k),
        cracks: k > 0.3 ? [[[0.1, -0.9], [0.18, -0.7], [0.12, -0.52]], [[-0.3, -0.4], [-0.2, -0.3]]] : [], moss: k > 0.5 ? (k - 0.5) * 2 : 0,
        veins: { iron: 0, turq: 0, gold: 0, silver: 0 } });
      mistBands(S, t, T.t0 + 2.0, 6.5, { y: [460, 760], seed: 2200 });
      mistBands(S, t, T.t0 + 9.0, 6.5, { y: [520, 860], dir: -1, seed: 2210 });
    },
  };
}

// ---------------------------------------------------------------- s13 blessed
export function s13_blessed(T) {
  const c = T.cues;
  return {
    ...T, paperSeed: 13, plate: imagePlate('creek_late'),
    transIn: { type: 'cut', dur: 0.01 },
    camera: (u, t) => ({ x: lerp(860, G.x + 60, smooth(T.t0, T.t1, t)), y: lerp(700, G.y - 180, smooth(T.t0, T.t1, t)), zoom: lerp(1.3, 1.75, smooth(T.t0, T.t1, t)) }),
    draw(ctx) {
      const { S, t, drawing: d } = ctx;
      const content = t > c['line:G02'] - 0.2;
      const close = between(t, c.closed, c.closed + 1.4);
      grokkert(S, t, d, { look: [0.5, 0.15], blink: content ? Math.max(0.55, close) : 0.45 + 0.4 * blinkAt(t, 's13'), happy: content && close < 0.9 ? 1 : 0,
        pale: 0.87, cracks: [[[0.1, -0.9], [0.18, -0.7], [0.12, -0.52]], [[-0.3, -0.4], [-0.2, -0.3]]], moss: 1, squash: -0.01 * close,
        veins: { iron: 0, turq: 0, gold: 0, silver: 0 } });
    },
  };
}
