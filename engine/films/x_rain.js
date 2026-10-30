// Experiment (rain): Scene 12 with physical rain — "Eventually, the days wore too thin." / "I have been so blessed." / "Grokkert closed his eyes, and never woke up."
// Then the rain, the one thing only watercolor can do: drops land on the painting and each one blooms and lifts the paint; the
// rain thickens; Grokkert's last gray drifts away; a band of water runs down the page and washes it back to paper. It dries white.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe, streamGlints } from './lib3.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';

const DUR = 31.0;
const LINES = { N24: 1.5, G02: 5.6, N25: 8.4 };
let W = null, L = null, GK = null;
const GX = 700, GY = 905, RAIN0 = 12.7, WASH0 = 19.2;
const PALE = { ...GROWN, t0: -1.8, start: -2.2, accents: GROWN.accents.map(a => [a[0], a[1], a[2], Object.fromEntries(Object.entries(a[3]).map(([k, v]) => [k, v * 0.15]))]),
  veins: GROWN.veins.map(v => ({ ...v, pig: Object.fromEntries(Object.entries(v.pig).map(([k, x]) => [k, x * 0.3])) })), body: { stone: 0.12, too: 0.02 } };
const circle = (x, y, r, n = 14) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * 6.2832) * r, y + Math.sin(k / n * 6.2832) * r]);
// the storm: a few fat drops, then more and more, until the rain is everywhere at once and has washed the picture away
const RAIN_PEAK = +((typeof location !== 'undefined' && new URLSearchParams(location.search).get('peak')) || 1100);
const RAMP = 9.0, HOLD = +((typeof location !== 'undefined' && new URLSearchParams(location.search).get('hold')) || 3.4), TAPER = 1.6;
const QR = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new Map();
const RINSE = +(QR.get('rinse') || 0.09), PIN = +(QR.get('pin') || 0.14);                        // seconds of rising rain, of full rain, of the rain easing off
const rateAt = t => { const u = t - RAIN0; if (u < 0) return 0; if (u < RAMP) return 0.8 * Math.pow(RAIN_PEAK / 0.8, u / RAMP);
  if (u < RAMP + HOLD) return RAIN_PEAK; return RAIN_PEAK * Math.max(0, 1 - (u - RAMP - HOLD) / TAPER); };
const DROPS = (() => {
  const R = rng('rain12y'), out = [{ t: RAIN0, x: GX + 60, y: GY - 150, r: 38, w: 0.5 }];
  let t = RAIN0;
  for (;;) {
    const rt = Math.max(rateAt(t), 0.8); t += (0.3 + 1.4 * R()) / rt;
    if (t > RAIN0 + RAMP + HOLD + TAPER) break;
    const k = clamp01((t - RAIN0) / RAMP);
    out.push({ t, x: -120 + R() * 2160, y: -80 + R() * 1240, r: lerp(34, 18, Math.sqrt(k)) * (0.55 + 0.9 * R()), w: lerp(0.55, 0.8, k) });
  }
  return out;
})();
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
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 43,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'winter', -8.2, 12000);
    GK = new RockActor(film, PALE);
    [[[-0.1, -0.98], [-0.02, -0.75], [-0.12, -0.55], [-0.05, -0.35]], [[0.28, -0.8], [0.22, -0.6], [0.3, -0.45]], [[-0.35, -0.5], [-0.25, -0.38], [-0.3, -0.2]]].forEach((pts, i) =>
      GK.L.stroke({ pts: pts.map(([u, q]) => [u * GROWN.w, q * GROWN.h]), t0: 4.5 + i * 0.2, dur: 0.3, r: 1.6, water: 0.1, pig: { sumi: 0.55, stone: 0.3 }, seed: 12100 + i, taper: [0.2, 0.6], mask: GK.poly }));
    // the rain: each drop is clear water on the painting; it re-wets the dried paint and pushes it to its own edge (a bloom with a pale
    // heart). As the drops multiply they overlap and keep the whole sheet wet, and the water carries the color off the page.
    L.onStep = (sim, t) => weather(sim, t);
    GK.L.onStep = (sim, t) => weather(sim, t);
    for (const [i, d] of DROPS.entries()) {
      L.drop({ at: [d.x, d.y], t: d.t, r: d.r, water: d.w, pig: {}, seed: 12200 + (i % 5000), rough: 1.3 });
      if (Math.abs(d.x - GX) < 150 && d.y > GY - 210 && d.y < GY + 10)
        GK.L.drop({ at: [d.x - GX, d.y - GY], t: d.t, r: d.r, water: d.w, pig: {}, seed: 12250 + (i % 5000), rough: 1.3 });
    }
    L.dry(RAIN0 + RAMP + HOLD + TAPER + 1.0, 2.0, 12);
  },
  scenes: [{
    id: 'x_rain', t0: 0, paperSeed: 43,
    camera: cameraPath([[0, 860, 700, 1.3], [4.0, 830, 720, 1.3], [11.5, 780, 760, 1.4], [RAIN0 + 0.8, 775, 750, 1.38], [WASH0, 940, 590, 1.04], [DUR, 960, 560, 1.0]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 12800, amt: 0.55 * (1 - between(t, RAIN0 - 0.5, RAIN0 + 1.5)) });
      // evening falling over the snow; it goes with the rain
      const dusk = between(t, 1.5, 10) * (1 - between(t, RAIN0 + 2, WASH0 + 2));
      if (dusk > 0.01) S.wash({ polys: [[[-200, -200], [2200, -200], [2200, 1300], [-200, 1300]]] }, { mix: { ai: 0.5, enji: 0.15 }, dens: 0.09 * dusk, soft: 4, edge: [0.5, 0.2, 0.1], seed: 12300 });
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, t < w.N25.closed ? 0.008 : 0), rot: 0, a: 1 - between(t, RAIN0 + 6.5, RAIN0 + 10.5) };        // he melts into the rain with everything else
      GK.render(S, ctx.comp, t, gp);
      const talk = t > w.G02.i && t < w.G02.blessed + 0.6 ? clamp01(0.5 + 0.5 * Math.sin(t * 16)) * 0.5 : 0;
      const closing = between(t, w.N25.closed, w.N25.closed + 0.9);
      const fade = 1 - between(t, WASH0 - 1.0, WASH0 + 2.0);
      GK.face(S, gp, { alpha: fade, open: closing > 0 ? 1 - closing : blinkAt(t, [3.1]), lookX: 0.2, lookY: 0.2, happy: t > w.G02.i - 0.2 && t < w.N25.closed, mouth: talk,
        smile: t > w.N25.closed ? 0.5 : 0 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // snow, until the rain comes
      if (t < RAIN0 + 1.0) {
        const R = rng('snow12'), flakes = [];
        const a = t < RAIN0 ? 1 : 1 - (t - RAIN0);
        for (let i = 0; i < 90; i++) { const u = ((t * (0.05 + R() * 0.04) + R()) % 1); flakes.push(ellipse(-100 + R() * 2100 + 30 * Math.sin(t + i), -60 + u * 1250, 2 + R() * 3, 2 + R() * 3, 8)); }
        S.knockout(flakes, { soft: 0.5, thr: 0.4, amt: 0.85 * a, edge: [0.2, 0.1, 0.05] });
      }
      // no rain drawn in the air: the drops landing on the page, and the sound, are the rain (the user's direction)
    },
  }],
};
