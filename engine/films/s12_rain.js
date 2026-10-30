// Scene 12 — "Eventually, the days wore too thin." / "I have been so blessed." / "Grokkert closed his eyes, and never woke up."
// Then the rain, the one thing only watercolor can do: a few fat drops land on the painting, then more and more, until the rain is
// everywhere at once. Each drop is clear water: it re-wets the dried paint and pushes it to its own edge (a bloom with a pale heart);
// as they multiply they overlap, keep the whole sheet wet, and the water carries the color off the page. The camera has come close to
// Grokkert as he closes his eyes; the rain takes the world away around him and leaves him where he was, on the white page, and that
// white is heaven: the next scene begins on this same frame, without a dissolve. No rain is drawn in the air: the drops on the page, and
// the sound, are the rain.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, ease, loadWords, loadMouth, simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe, streamGlints } from './lib3.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';
import { snow } from '../chars/particles.js';

const DUR = 31.0;
const LINES = { N24: 1.5, G02: 5.6, N25: 8.4 };
let W = null, L = null, GK = null, MOUTH = null;
const GX = 700, GY = 905, RAIN0 = 12.7, WASH0 = 19.2;
const PALE = { ...GROWN, t0: -1.8, start: -2.2, accents: GROWN.accents.map(a => [a[0], a[1], a[2], Object.fromEntries(Object.entries(a[3]).map(([k, v]) => [k, v * 0.15]))]),
  veins: GROWN.veins.map(v => ({ ...v, pig: Object.fromEntries(Object.entries(v.pig).map(([k, x]) => [k, x * 0.3])) })), body: { stone: 0.12, too: 0.02 } };
const circle = (x, y, r, n = 14) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * 6.2832) * r, y + Math.sin(k / n * 6.2832) * r]);
// the storm: a few fat drops, then more and more, until the rain is everywhere at once and has washed the picture away
const RAIN_PEAK = +((typeof location !== 'undefined' && new URLSearchParams(location.search).get('peak')) || 700);
const RAMP = 9.0, HOLD = +((typeof location !== 'undefined' && new URLSearchParams(location.search).get('rainHold')) || 3.4), TAPER = 1.6;
const QR = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new Map();
const RINSE = +(QR.get('rinse') || 0.09), PIN = +(QR.get('pin') || 0.14);                        // seconds of rising rain, of full rain, of the rain easing off
const rateAt = t => { const u = t - RAIN0; if (u < 0) return 0; if (u < RAMP) return 0.8 * Math.pow(RAIN_PEAK / 0.8, u / RAMP);
  if (u < RAMP + HOLD) return RAIN_PEAK; return RAIN_PEAK * Math.max(0, 1 - (u - RAMP - HOLD) / TAPER); };
const DROPS = (() => {
  const R = rng('rain12y'), out = [{ t: RAIN0, x: GX + 205, y: GY - 40, r: 36, w: 0.5 }];
  let t = RAIN0;
  for (;;) {
    const rt = Math.max(rateAt(t), 0.8); t += (0.3 + 1.4 * R()) / rt;
    if (t > RAIN0 + RAMP + HOLD + TAPER) break;
    const k = clamp01((t - RAIN0) / RAMP);
    const x = 100 + R() * 1220, y = 440 + R() * 720, r = lerp(34, 18, Math.sqrt(k)) * (0.55 + 0.9 * R());
    // the later drops land on soaked paper with less water each and softer edges: a heavy, rough-edged drop there pushed its paint
    // all the way out to its rim, and its heart opened as a stark white shard with stepped edges
    out.push({ t, x, y, r, w: lerp(0.55, 0.42, k * k), rough: lerp(1.3, 0.7, k) });
  }
  return out;
})();
// Grokkert at the end, pale and cracked: painted the same way here and at the start of heaven, so the two scenes meet on one frame.
// shift: when (in that scene's clock) he was painted
export const LAST_SMILE = 0.5, END_CAM = [GX, GY - 95, 2.05];
export function paleGrokkert(film, shift) {
  const G = new RockActor(film, { ...PALE, t0: PALE.t0 + shift, start: PALE.start + shift });
  [[[-0.1, -0.98], [-0.02, -0.75], [-0.12, -0.55], [-0.05, -0.35]], [[0.28, -0.8], [0.22, -0.6], [0.3, -0.45]], [[-0.35, -0.5], [-0.25, -0.38], [-0.3, -0.2]]].forEach((pts, i) =>
    G.L.stroke({ pts: pts.map(([u, q]) => [u * GROWN.w, q * GROWN.h]), t0: 4.5 + shift + i * 0.2, dur: 0.3, r: 1.6, water: 0.1, pig: { sumi: 0.55, stone: 0.3 }, seed: 12100 + i, taper: [0.2, 0.6], mask: G.poly }));
  return G;
}
export const rainDrops = () => DROPS.map(d => [+d.t.toFixed(3), Math.round(d.x), Math.round(d.y), +d.r.toFixed(1)]);     // (for the sound)
export const RAIN = { RAIN0, RAMP, HOLD, TAPER };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const intensity = t => Math.log(1 + rateAt(t)) / Math.log(1 + RAIN_PEAK);
// how the paper behaves as the storm grows: standing water re-dissolves the dried paint and, as the rain gets heavy, carries it away
function weather(sim, t) {
  const k = intensity(t);
  sim.params.lift = 1.2 * ramp(t, RAIN0 - 0.2, RAIN0 + 0.5);
  sim.params.rinse = RINSE * k * k;
  sim.params.pin = lerp(0.42, PIN, ramp(t, RAIN0 + 1, RAIN0 + 5));      // soaked paper stops holding the drops' edges: they spread and merge
  sim.params.grav = 0;
  sim.params.swirl = t > RAIN0 - 0.1 ? 0 : 0.45;            // the swirl loses paint at the edges of anything wet for long; rain keeps paper wet
  sim.params.evap = 0.0022 + 0.004 * ramp(t, RAIN0 + RAMP + HOLD + TAPER, RAIN0 + RAMP + HOLD + TAPER + 1.5);
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    MOUTH = await loadMouth(LINES);
    // (twice the usual density: the camera ends 2x close, and the rain's hard-edged backruns showed the sim's cells as stair steps)
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: +(QR.get('rainDensity') || 2), paperSeed: 43,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'winter', -8.2, 12000, 3);
    GK = paleGrokkert(film, 0);
    // the rain: each drop is clear water on the painting; it re-wets the dried paint and pushes it to its own edge (a bloom with a pale
    // heart). As the drops multiply they overlap and keep the whole sheet wet, and the water carries the color off the page.
    L.onStep = (sim, t) => weather(sim, t);
    for (const [i, d] of DROPS.entries()) L.drop({ at: [d.x, d.y], t: d.t, r: d.r, water: d.w, pig: {}, seed: 12200 + (i % 5000), rough: d.rough ?? 1.3 });
    // as the sheet dries, what the water left in it pales to nothing where we're looking: the page is white for heaven
    const END = RAIN0 + RAMP + HOLD + TAPER;
    L.dry(END + 0.6, 2.0, 12);
    L.lift({ poly: [[60, 400], [1360, 400], [1360, 1200], [60, 1200]], t: END + 0.4, dur: 3.2, amt: 0.93, soft: 60 });
  },
  scenes: [{
    id: 's12', t0: 0, paperSeed: 43,
    // closer and closer as he says goodbye, then held on him while the rain comes; heaven (the next scene) begins on this framing
    camera: cameraPath([[0, 860, 700, 1.3], [4.0, 830, 722, 1.34], [9.2, 745, 790, 1.72], [RAIN0 - 0.4, 706, 806, 2.0], [DUR, END_CAM[0], END_CAM[1], END_CAM[2]]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 12800, amt: 0.55 * (1 - between(t, RAIN0 - 0.5, RAIN0 + 1.5)) });
      // evening falling over the snow; it goes with the rain
      const dusk = between(t, 1.5, 10) * (1 - between(t, RAIN0 + 2, WASH0 + 2));
      if (dusk > 0.01) S.wash({ polys: [[[-200, -200], [2200, -200], [2200, 1300], [-200, 1300]]] }, { mix: { ai: 0.5, enji: 0.15 }, dens: 0.09 * dusk, soft: 4, edge: [0.5, 0.2, 0.1], seed: 12300 });
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.008 * (1 - between(t, w.N25.closed, w.N25.closed + 1.2))), rot: 0 };     // his breath stills; the rain leaves him
      GK.render(S, ctx.comp, t, gp);
      const talk = 0.55 * MOUTH('G02', t);                                  // "I have been so blessed," from his voice
      const closing = between(t, w.N25.closed, w.N25.closed + 0.9);
      GK.face(S, gp, { alpha: 1, open: closing > 0 ? 1 - closing : blinkAt(t, [3.1]), lookX: 0.2 * (1 - closing), lookY: 0.2 * (1 - closing), happy: t > w.G02.i - 0.2 && t < w.N25.closed,
        mouth: talk, smile: t > w.N25.closed ? LAST_SMILE : 0 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // snow, until the rain comes (it turns to rain: the flakes thin out as the first drops land)
      const sa = 1 - between(t, RAIN0 - 0.3, RAIN0 + 1.6);
      if (sa > 0.01) snow(S, t, { box: [-120, -60, 2040, 1170], n: 90, seed: 12500, wind: 10, alpha: sa });
      // no rain drawn in the air: the drops landing on the page, and the sound, are the rain (the user's direction)
    },
  }],
};
