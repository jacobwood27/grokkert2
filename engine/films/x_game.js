// Experiment: a watercolor game. The same paint simulation, running live: you hop Grokkert along a scroll of paintings that paint
// themselves as you arrive (spring, summer, autumn, winter, and round again); flowers bloom where he lands; a click drops pigment
// on the page. Arrow keys (or A/D, W/Space) to play.
//   engine/index.html?film=x_game&mode=custom&scale=0.5
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { fill } from './lib2.js';
import { RockActor, GROK_KID, paintSky, paintMeadow, paintTree, foliage, flowerMass, bloomBank, lantern, torii, hydrangea } from './lib3.js';

const CW = 1700, GROUND = 905, M = 70;                    // panel width, ground line, the paper margin between panels
const PIGS = ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'];
const SEASONS = [
  { name: 'spring', sky: { top: { ai: 0.3, turq: 0.14 }, cloud: { enji: 0.22, too: 0.05 }, low: { too: 0.2, enji: 0.07 } }, hills: { ai: 0.12, enji: 0.06 },
    near: { far: { kusa: 0.08, ai: 0.04, turq: 0.015 }, near: { kusa: 0.15, too: 0.08 } }, trees: [{ enji: 0.42 }, { enji: 0.26, too: 0.03 }, { enji: 0.55, ai: 0.04 }],
    flowers: [{ enji: 0.8 }, { too: 0.7 }, { enji: 0.45, shu: 0.1 }, { ai: 0.35, enji: 0.3 }] },
  { name: 'summer', sky: { top: { ai: 0.4, turq: 0.2 }, cloud: { ai: 0.05, enji: 0.05 }, low: { enji: 0.05, too: 0.07 } }, hills: { ai: 0.1, kusa: 0.06, turq: 0.02 },
    near: { far: { kusa: 0.1, ai: 0.05, turq: 0.02 }, near: { kusa: 0.18, too: 0.07, ai: 0.03 } }, trees: [{ kusa: 0.45, ai: 0.12 }, { kusa: 0.35, too: 0.1 }, { kusa: 0.5, ai: 0.2 }],
    flowers: [{ ai: 0.45, turq: 0.1 }, { ai: 0.35, enji: 0.28 }, { enji: 0.4, ai: 0.1 }, { too: 0.6 }] },
  { name: 'autumn', sky: { top: { ai: 0.24, turq: 0.08 }, cloud: { too: 0.12, enji: 0.12 }, low: { too: 0.3, shu: 0.05 } }, hills: { ai: 0.1, enji: 0.08 },
    near: { far: { too: 0.08, kusa: 0.05, enji: 0.02 }, near: { too: 0.13, kusa: 0.07, shu: 0.02 } }, trees: [{ shu: 0.45, enji: 0.25 }, { too: 0.5, shu: 0.15 }, { enji: 0.5, shu: 0.1 }],
    flowers: [{ enji: 0.6, shu: 0.1 }, { too: 0.7 }, { shu: 0.5, too: 0.2 }] },
  { name: 'winter', sky: { top: { ai: 0.2, sumi: 0.03 }, cloud: { ai: 0.06, enji: 0.04 }, low: { enji: 0.06, too: 0.04 } }, hills: { ai: 0.1, sumi: 0.03 },
    near: { far: { ai: 0.035, stone: 0.02 }, near: { ai: 0.05, stone: 0.03 } }, trees: [{ ai: 0.1, sumi: 0.05 }, { stone: 0.12 }],
    flowers: [{ enji: 0.7, shu: 0.2 }, { enji: 0.8 }] },
];

let FILM = null, GK = null, T = 0;
const panels = new Map();                                  // k -> SimLayer
const P = { x: 300, y: GROUND, vx: 0, vy: 0, onGround: true, face: 1, land: -9, sx: 1, sy: 1 };
const keys = new Set();
const cam = { x: 960, y: 560, zoom: 1 };
let audio = null;

// ---- a panel of the scroll: painted live, on its own sheet ----
function paintPanel(k, t0) {
  const x0 = k * CW + M, x1 = (k + 1) * CW - M, S = SEASONS[((k % 4) + 4) % 4], R = rng('panel', k + 1);
  const L = new SimLayer(FILM, { region: [x0 - 40, -80, x1 + 40, 1160], density: 0.5, paperSeed: 200 + k, pigments: PIGS, params: { swirl: 0.4 }, start: t0 - 0.05 });
  paintSky(L, t0, { ...S.sky, horizon: 470, seed: 5000 + k * 7, x0, x1 });
  const ridge = Array.from({ length: 8 }, (_, i) => [lerp(x0, x1, i / 7), 470 + (R() - 0.5) * 70 - (i % 2) * 30]);
  fill(L, [...ridge, [x1, 640], [x0, 640]], { t0: t0 + 1.9, dur: 0.4, r: 26, gap: 0.8, water: 0.4, pig: S.hills, pigLast: { ai: 0.02 }, seed: 5100 + k });
  L.dry(t0 + 2.35, 0.3, 40);
  bloomBank(L, t0 + 2.5, [[x0, 640], [lerp(x0, x1, 0.5), 632], [x1, 642]], { depth: 44, n: 60, dur: 0.6, seed: 5200 + k, size: [11, 22], strength: 0.75, colors: S.trees, pGreen: 0.4 });
  L.dry(t0 + 3.1, 0.3, 40);
  paintMeadow(L, t0 + 3.3, { top: 655, x0, x1, seed: 5300 + k, dur: 0.6, rows: 7, far: S.near.far, near: S.near.near, light: S.name === 'winter' ? {} : { too: 0.05 } });
  L.dry(t0 + 4.0, 0.3, 40);
  // something to find in each panel: a tree in its season's colors, a lantern, a torii, hydrangeas
  const fx = lerp(x0 + 250, x1 - 250, R()), kind = Math.floor(R() * 4);
  if (kind === 0 || S.name === 'autumn') {
    paintTree(L, t0 + 4.2, [[fx, 930], [fx + 10, 800], [fx - 10, 660], [fx + 5, 540]], [[[fx, 700], [fx - 110, 610], [fx - 180, 600]], [[fx + 2, 620], [fx + 100, 540], [fx + 170, 530]], [[fx, 560], [fx - 40, 470]]], { r: 14, seed: 5400 + k });
    if (S.name !== 'winter') foliage(L, [[fx - 150, 590, 70], [fx + 140, 520, 70], [fx - 30, 470, 70], [fx + 40, 560, 55]], t0 + 4.6, { colors: S.trees, seed: 5410 + k, size: [10, 18], dur: 0.35 });
  } else if (kind === 1) lantern(L, t0 + 4.2, fx, 912, 1.1, { seed: 5420 + k });
  else if (kind === 2) torii(L, t0 + 4.2, fx, 700, 140, { seed: 5430 + k });
  else hydrangea(L, t0 + 4.2, fx, 900, 260, 90, { n: 12, seed: 5440 + k, size: [16, 26] });
  flowerMass(L, lerp(x0, x1, 0.2 + 0.2 * R()), 1090, 360, 110, t0 + 4.8, { n: 26, seed: 5500 + k, colors: S.flowers, reserveFrom: null });
  flowerMass(L, lerp(x0, x1, 0.65 + 0.2 * R()), 1100, 360, 110, t0 + 5.0, { n: 26, seed: 5510 + k, colors: S.flowers, reserveFrom: null });
  L.season = S; L.x0 = x0; L.x1 = x1;
  return L;
}
function disposeLayer(L) {
  const G = FILM.G, seen = new Set();
  const free = v => { if (!v || seen.has(v)) return; seen.add(v);
    if (Array.isArray(v)) return v.forEach(free);
    if (v.tex) G.free(v); else if (v.fb && v.targets) G.gl.deleteFramebuffer(v.fb); };
  Object.values(L.sim).forEach(free);
  L.surface.dispose();
}
function panelAt(x) { return panels.get(Math.floor(x / CW)); }

// ---- sound: a soft plucked note on every landing (a koto-like tone, synthesized) ----
const SCALE = [62, 64, 67, 69, 71, 74, 76, 79];
function pluck(midi, vel = 0.25) {
  if (!audio) return;
  const t = audio.currentTime, f = 440 * Math.pow(2, (midi - 69) / 12), g = audio.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
  g.connect(audio.destination);
  [[1, 1], [2, 0.35], [3, 0.12]].forEach(([h, a]) => { const o = audio.createOscillator(), og = audio.createGain(); o.frequency.value = f * h; og.gain.value = a;
    o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.7); });
}

// ---- play ----
function update(dt) {
  const L = keys.has('ArrowLeft') || keys.has('a'), Rt = keys.has('ArrowRight') || keys.has('d'), up = keys.has('ArrowUp') || keys.has('w') || keys.has(' ');
  if (P.onGround && T - P.land > 0.12 && (L || Rt || up)) {
    P.vx = (Rt ? 1 : 0) - (L ? 1 : 0);
    if (P.vx) P.face = P.vx;
    P.vx *= up ? 330 : 260; P.vy = up ? -980 : -560; P.onGround = false;
  }
  if (!P.onGround) {
    P.vy += 2300 * dt; P.x += P.vx * dt; P.y += P.vy * dt;
    if (P.y >= GROUND) {
      const hard = P.vy > 900;
      P.y = GROUND; P.vy = 0; P.onGround = true; P.land = T;
      // where he lands, a few flowers open
      const pn = panelAt(P.x);
      if (pn && P.x > pn.x0 + 20 && P.x < pn.x1 - 20) {
        const cols = pn.season.flowers, R = rng('land', Math.floor(T * 97));
        for (let i = 0; i < (hard ? 7 : 4); i++) {
          const a = (i / (hard ? 7 : 4)) * Math.PI * 2 + R(), d = 70 + R() * (hard ? 90 : 50), x = P.x + Math.cos(a) * d, y = GROUND + 18 + Math.sin(a) * 18;
          pn.drop({ at: [x, y], t: T + 0.02 + i * 0.03, r: 9 + R() * 8, water: 0.3, pig: cols[Math.floor(R() * cols.length)], seed: 9000 + Math.floor(T * 60) + i, rough: 1 });
        }
      }
      pluck(SCALE[Math.floor(((P.x / 180) % SCALE.length + SCALE.length) % SCALE.length)], hard ? 0.3 : 0.2);
    }
  }
  const v = T - P.land, sq = P.onGround ? -0.16 * Math.exp(-v * 8) * Math.cos(v * 24) : clamp01(-P.vy / 1200) * 0.12;
  P.sx = 1 - sq * 0.8; P.sy = 1 + sq;
  // the camera follows, gently; the scroll paints itself ahead of him and lets go of what is far behind
  cam.x += (P.x + P.face * 180 - cam.x) * (1 - Math.exp(-dt * 2.2));
  const k0 = Math.floor((cam.x - 1200) / CW), k1 = Math.floor((cam.x + 2300) / CW);
  for (let k = k0; k <= k1; k++) if (!panels.has(k)) panels.set(k, paintPanel(k, T));
  for (const [k, pn] of panels) if (k < k0 - 1 || k > k1 + 1) { disposeLayer(pn); panels.delete(k); }
}

export default {
  dur: 1e7,
  async init(film) {
    FILM = film;
    GK = new RockActor(film, { ...GROK_KID, t0: 0.1 });
    addEventListener('keydown', e => { keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
      if (!audio) try { audio = new AudioContext(); } catch (_) {} });
    addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    const cv = document.getElementById('c');
    cv.style.cursor = 'crosshair';
    cv.addEventListener('pointerdown', e => {
      if (!audio) try { audio = new AudioContext(); } catch (_) {}
      const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * film.W, py = (e.clientY - r.top) / r.height * film.H;
      const z = cam.zoom * film.scale, wx = cam.x + (px - film.W / 2) / z, wy = cam.y + (py - film.H / 2) / z, pn = panelAt(wx);
      if (!pn) return;
      const R = rng('click', Math.floor(T * 1000)), pig = pn.season.flowers[Math.floor(R() * pn.season.flowers.length)];
      pn.drop({ at: [wx, wy], t: T + 0.01, r: 60, water: 0.6, pig: {}, seed: 9500 + Math.floor(T * 60), rough: 1.3 });
      pn.drop({ at: [wx, wy], t: T + 0.08, r: 26, water: 0.3, pig: Object.fromEntries(Object.entries(pig).map(([n, v]) => [n, v * 1.4])), seed: 9501 + Math.floor(T * 60), rough: 1.3 });
      pluck(SCALE[Math.floor(R() * SCALE.length)] + 12, 0.15);
    });
    const hint = document.createElement('div');
    hint.textContent = '← → hop   ↑ leap   click to drop color';
    Object.assign(hint.style, { position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', font: '15px Georgia, serif', color: '#5a5048',
      background: 'rgba(250,246,238,0.75)', padding: '6px 14px', borderRadius: '14px', letterSpacing: '0.04em', pointerEvents: 'none' });
    document.body.appendChild(hint);
    document.documentElement.style.background = document.body.style.background = '#efe9df';
    Object.assign(cv.style, { width: 'min(100vw, calc(100vh * 16 / 9))', height: 'auto', margin: '0 auto', position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' });
    const scene = this.scenes[0];
    const frame = async dt => {
      T += dt; update(dt);
      const { src } = await film.renderScene(scene, T, film.frame);
      film.comp.composite(src, null, { flip: false, lightFall: 0.04 });
    };
    // a benchmark that does not depend on the page being visible: n frames of 1/60 s, waiting for the GPU each time
    window.GAME_BENCH = async (n = 60, hop = true) => {
      const gl = film.G.gl, ms = [];
      for (let i = 0; i < n; i++) { if (hop) keys.add('ArrowRight'); const a = performance.now(); await frame(1 / 60); gl.finish(); ms.push(performance.now() - a); }
      keys.delete('ArrowRight');
      ms.sort((x, y) => x - y);
      return { median: +ms[n >> 1].toFixed(1), p90: +ms[Math.floor(n * 0.9)].toFixed(1), max: +ms[n - 1].toFixed(1), T: +T.toFixed(2), panels: panels.size };
    };
    // save what is on screen now (works while the page is hidden): composite the last frame again, read it back, let the server write a PNG
    window.GAME_SNAP = async out => {
      film.comp.composite(film.frame, film.out, { flip: true, lightFall: 0.04 });
      const px = film.G.readRGBA(film.out);
      await fetch(`/still?w=${film.W}&h=${film.H}&out=${encodeURIComponent(out)}`, { method: 'POST', body: px });
      return out;
    };
    window.GAME_CLICK = (fx, fy) => cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: cv.getBoundingClientRect().left + fx * cv.getBoundingClientRect().width, clientY: cv.getBoundingClientRect().top + fy * cv.getBoundingClientRect().height }));
    window.GAME_PAUSE = false;
    let last = performance.now();
    const loop = async now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!window.GAME_PAUSE) await frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },
  scenes: [{
    id: 'game', t0: 0, paperSeed: 9,
    camera: () => cam,
    draw(ctx) {
      const { S, t } = ctx;
      for (const pn of panels.values()) { pn.advanceTo(t); pn.renderInto(S, ctx.comp); }
      const pose = { x: P.x, y: P.y, rot: P.onGround ? 0 : P.face * 0.1 * clamp01(Math.abs(P.vy) / 600) * Math.sign(-P.vy), sx: P.sx * P.face, sy: P.sy };
      GK.render(S, ctx.comp, t, { ...pose, sx: P.sx, sy: P.sy });
      GK.face(S, { ...pose, sx: P.sx }, { alpha: 1, open: 1, lookX: P.face * 0.8, lookY: P.onGround ? 0 : -0.4, happy: P.onGround && t - P.land < 0.5 && t > 1 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
    },
  }],
};
