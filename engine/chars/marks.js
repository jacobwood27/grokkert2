// Painted marks: small things painted once, as real watercolour, then placed, turned and animated every frame: eyes, lids, brows,
// mouths, petals, leaves, dragonfly wings, blossom florets. One sim sheet holds them all, each in its own cell, painted before the film
// starts; a mark is drawn by blitting its cell through a transform (clipped to where it lands), so every eye and every falling leaf is
// a real painted mark, with its wet edge, its pooled rim and its granulation.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { rng, ellipse } from '../shapes.js';
import { thickPoly } from '../films/lib3.js';

const ARC = (w, h, dy) => [[-w, dy], [-w * 0.5, dy + h * 0.75], [0, dy + h], [w * 0.5, dy + h * 0.75], [w, dy]];
const CACHE = new Map();
export function marks(film) {
  if (!CACHE.has(film)) CACHE.set(film, buildMarks(film));
  return CACHE.get(film);
}

export class Marks {
  constructor(film, { cell = 72, cols = 14, rows = 8, seed = 1 } = {}) {
    this.film = film; this.cell = cell; this.cols = cols; this.rows = rows; this.n = 0; this.defs = {}; this.groups = {};
    this.L = new SimLayer(film, { single: true, fullDensity: true, region: [0, 0, cols * cell, rows * cell], density: 1, paperSeed: seed, start: -6.2,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.15, pin: 0.55 } });
    this.L.settle = 3; this.t0 = -5.8;
  }
  // paint(L, cx, cy, t0): paint the mark around the cell centre (cx, cy), starting at t0. r: how far it reaches (for clipping)
  add(name, paint, { r = 28, group = null, knock = null } = {}) {
    const i = this.n++, cx = (i % this.cols + 0.5) * this.cell, cy = (Math.floor(i / this.cols) + 0.5) * this.cell;
    if (Math.floor(i / this.cols) >= this.rows) throw new Error('marks sheet full');
    paint(this.L, cx, cy, this.t0 + (i % 5) * 0.05);
    this.defs[name] = { cx, cy, r, knock };
    if (group) (this.groups[group] = this.groups[group] || []).push(name);
    return name;
  }
  finish() { this.L.dry(-2.6, 1.2, 40); this.L.freezeAt = 0.02; return this; }
  // (with several hands, every drawing takes another painting of the same mark: see hands.js)
  pick(group, k) { const g = this.groups[group], h = (this.film && this.film.hand) || 0, i = k + h * 5; return g[((i % g.length) + g.length) % g.length]; }
  // draw a mark: its centre lands at (x, y), turned by rot, scaled by sx, sy (sx < 0 mirrors); a: how much of it (fades)
  draw(S, comp, name, { x, y, rot = 0, sx = 1, sy = 1, a = 1 } = {}) {
    const d = this.defs[name];
    if (!d || a <= 0.003 || (Math.abs(sx) < 1e-3) || (Math.abs(sy) < 1e-3)) return;
    this.L.advanceTo(0.02);
    const R = d.r * Math.max(Math.abs(sx), Math.abs(sy)) + 3, sc = S.scissor([x - R, y - R, x + R, y + R]);
    if (sc === 'empty') return;
    this.L._refresh();
    const h = this.cell / 2 - 1;
    comp.blitXf(this.L.surface, S, layerInv({ pivot: [d.cx, d.cy], offset: [x - d.cx, y - d.cy], rot, sx, sy }), a, sc, [d.cx - h, d.cy - h, d.cx + h, d.cy + h]);
  }
}

// the standard set
function buildMarks(film) {
  const M = new Marks(film, { seed: 91 });
  const R = rng('marks', 7);
  // eyes: a loaded brush-tip of ink, pooled darker at its rim, with a spot of paper kept clean for the light (masking fluid)
  for (let k = 0; k < 4; k++) M.add(`eye${k}`, (L, cx, cy, t) => {
    L.reserve(ellipse(cx - 3.2, cy - 3.6, 2.3 + k * 0.15, 2.5, 10), t - 0.2, t + 4);
    L.drop({ at: [cx, cy], t, r: 8.2 + R() * 0.8, water: 0.22, pig: { sumi: 1.55, ai: 0.14 }, seed: 100 + k, rough: 1.15 });
    L.drop({ at: [cx + 1.5, cy + 2.8], t: t + 0.18, r: 4.2, water: 0.08, pig: { sumi: 1.1, ai: 0.1 }, seed: 110 + k, rough: 1 });
  }, { r: 14, group: 'eye', knock: { ellipse: [6.2, 6.4] } });
  // lids: a closed eye (a soft cup) and a happy eye (an arch), each one brush stroke that swells and tapers
  const arc = (cx, cy, w, h) => [[cx - w, cy], [cx - w * 0.5, cy + h * 0.75], [cx, cy + h], [cx + w * 0.5, cy + h * 0.75], [cx + w, cy]];
  for (let k = 0; k < 2; k++) {
    M.add(`closed${k}`, (L, cx, cy, t) => L.stroke({ pts: arc(cx, cy - 3, 12, 5.5), t0: t, dur: 0.12, r: 2.4, water: 0.16, pig: { sumi: 1.35, ai: 0.08 }, seed: 120 + k, taper: [0.35, 0.45] }), { r: 18, group: 'closed', knock: { line: ARC(10.5, 5.5, -3), w: 1.5 } });
    M.add(`happy${k}`, (L, cx, cy, t) => L.stroke({ pts: arc(cx, cy + 4, 12, -8), t0: t, dur: 0.12, r: 2.5, water: 0.16, pig: { sumi: 1.35, ai: 0.08 }, seed: 130 + k, taper: [0.35, 0.45] }), { r: 18, group: 'happy', knock: { line: ARC(10.5, -8, 4), w: 1.6 } });
    M.add(`brow${k}`, (L, cx, cy, t) => L.stroke({ pts: [[cx - 11, cy + 1.5], [cx, cy - 1], [cx + 11, cy + 0.5]], t0: t, dur: 0.1, r: 1.8, water: 0.15, pig: { sumi: 1.2, ai: 0.06 }, seed: 140 + k, taper: [0.25, 0.6] }), { r: 16, group: 'brow', knock: { line: [[-9.5, 1.5], [0, -1], [9.5, 0.5]], w: 1.2 } });
    M.add(`smile${k}`, (L, cx, cy, t) => L.stroke({ pts: arc(cx, cy - 3, 13, 6.5), t0: t, dur: 0.12, r: 2.0, water: 0.16, pig: { sumi: 1.15, enji: 0.25 }, seed: 150 + k, taper: [0.4, 0.4] }), { r: 18, group: 'smile', knock: { line: ARC(11.5, 6.5, -3), w: 1.3 } });
  }
  // an open mouth: a dark wet drop, warm inside
  for (let k = 0; k < 2; k++) M.add(`mouth${k}`, (L, cx, cy, t) => {
    L.drop({ at: [cx, cy], t, r: 8.5, water: 0.2, pig: { sumi: 1.05, enji: 0.55 }, seed: 160 + k, rough: 1.1 });
    L.drop({ at: [cx + 1, cy + 3], t: t + 0.12, r: 4, water: 0.12, pig: { enji: 0.9, shu: 0.2 }, seed: 165 + k, rough: 1 });
  }, { r: 14, group: 'mouth', knock: { ellipse: [6.5, 6.5] } });
  // cherry petals: two drops that merge into a teardrop, a deeper pink where the water pooled
  const pinks = [{ enji: 0.55 }, { enji: 0.45, too: 0.03 }, { enji: 0.7, ai: 0.04 }, { enji: 0.35 }, { enji: 0.6, shu: 0.04 }, { enji: 0.5, ai: 0.08 }];
  pinks.forEach((pig, k) => M.add(`petal${k}`, (L, cx, cy, t) => {
    L.drop({ at: [cx - 2, cy], t, r: 6.2, water: 0.28, pig, seed: 200 + k, rough: 1.2 });
    L.drop({ at: [cx + 3.5, cy - 0.5], t: t + 0.06, r: 4, water: 0.24, pig, seed: 210 + k, rough: 1.2 });
    L.drop({ at: [cx - 4, cy + 0.5], t: t + 0.4, r: 1.6, water: 0.05, pig: { enji: 0.9 }, seed: 220 + k });
  }, { r: 14, group: 'petal' }));
  // maple leaves: five lobes from a centre, flame colours, a thin stem
  const flames = [{ shu: 0.8, enji: 0.35 }, { too: 0.9, shu: 0.25 }, { enji: 0.85, shu: 0.2 }, { shu: 0.55, too: 0.5 }, { too: 0.6, kusa: 0.12, shu: 0.15 }, { enji: 0.5, shu: 0.3, sumi: 0.08 }];
  flames.forEach((pig, k) => M.add(`maple${k}`, (L, cx, cy, t) => {
    const a0 = -Math.PI / 2;
    [[0, 15], [-1.15, 12], [1.15, 12], [-2.2, 8], [2.2, 8]].forEach(([da, len], j) => {
      const a = a0 + da * 0.55, q = [cx + Math.cos(a) * len, cy + Math.sin(a) * len];
      L.stroke({ pts: [[cx, cy], [cx + Math.cos(a) * len * 0.55, cy + Math.sin(a) * len * 0.55], q], t0: t + j * 0.03, dur: 0.06, r: 3.6, water: 0.3, pig, seed: 300 + k * 10 + j, taper: [0.2, 0.85] });
    });
    L.stroke({ pts: [[cx, cy + 1], [cx + 1.5, cy + 9]], t0: t + 0.3, dur: 0.05, r: 0.9, water: 0.08, pig: { sumi: 0.6, shu: 0.25 }, seed: 360 + k, taper: [0.1, 0.8] });
  }, { r: 20, group: 'maple' }));
  // green leaves: one pointed stroke with a darker midrib
  const greens = [{ kusa: 0.8, ai: 0.2 }, { kusa: 0.7, too: 0.25 }, { kusa: 0.6, turq: 0.15 }, { kusa: 0.9, ai: 0.35 }];
  greens.forEach((pig, k) => M.add(`leaf${k}`, (L, cx, cy, t) => {
    L.stroke({ pts: [[cx - 13, cy + 2], [cx - 2, cy - 2.5], [cx + 13, cy - 1]], t0: t, dur: 0.1, r: 5, water: 0.28, pig, seed: 400 + k, taper: [0.3, 0.9] });
    L.stroke({ pts: [[cx - 11, cy + 1.2], [cx + 10, cy - 1]], t0: t + 0.4, dur: 0.06, r: 0.8, water: 0.06, pig: { kusa: 0.6, sumi: 0.3 }, seed: 410 + k, taper: [0.2, 0.9] });
  }, { r: 18, group: 'leaf' }));
  // dragonfly: a slender body with a round head, and a clear veined wing
  M.add('dfBody', (L, cx, cy, t) => {
    L.stroke({ pts: [[cx - 16, cy], [cx + 10, cy]], t0: t, dur: 0.08, r: 1.8, water: 0.1, pig: { ai: 1.4, turq: 0.4, sumi: 0.3 }, seed: 500, taper: [0.8, 0.1] });
    L.drop({ at: [cx + 12, cy], t: t + 0.1, r: 2.6, water: 0.08, pig: { ai: 1.2, sumi: 0.5 }, seed: 501 });
  }, { r: 20 });
  M.add('dfWing', (L, cx, cy, t) => {
    L.stroke({ pts: [[cx - 2, cy], [cx + 16, cy - 1]], t0: t, dur: 0.06, r: 3.8, water: 0.22, pig: { ai: 0.18, turq: 0.12 }, seed: 510, taper: [0.1, 0.6] });
    L.stroke({ pts: [[cx - 1, cy + 0.5], [cx + 15, cy - 0.5]], t0: t + 0.35, dur: 0.05, r: 0.5, water: 0.05, pig: { ai: 0.6, sumi: 0.2 }, seed: 511 });
  }, { r: 20 });
  // blossom florets: five tiny drops round a darker eye (cherry), and pea-flowers (wisteria)
  for (let k = 0; k < 4; k++) M.add(`floret${k}`, (L, cx, cy, t) => {
    const pig = [{ enji: 0.9 }, { enji: 0.7, too: 0.05 }, { enji: 1.0, ai: 0.1 }, { enji: 0.55 }][k];
    for (let j = 0; j < 5; j++) { const a = j / 5 * 6.2832 + k; L.drop({ at: [cx + Math.cos(a) * 3.2, cy + Math.sin(a) * 3.2], t: t + j * 0.02, r: 2.6, water: 0.22, pig, seed: 600 + k * 10 + j, rough: 1 }); }
    L.drop({ at: [cx, cy], t: t + 0.3, r: 1.1, water: 0.05, pig: { enji: 1.4, sumi: 0.2 }, seed: 650 + k });
  }, { r: 9, group: 'floret' });
  for (let k = 0; k < 3; k++) M.add(`pea${k}`, (L, cx, cy, t) => {
    const pig = [{ ai: 0.55, enji: 0.6 }, { ai: 0.45, enji: 0.4 }, { ai: 0.3, enji: 0.55 }][k];
    L.drop({ at: [cx, cy], t, r: 4, water: 0.22, pig, seed: 700 + k, rough: 1.1 }); L.drop({ at: [cx + 2.5, cy + 1.5], t: t + 0.05, r: 2.6, water: 0.2, pig, seed: 710 + k, rough: 1.1 });
  }, { r: 9, group: 'pea' });
  // a butterfly: one wing (fore and hind lobes, flame-coloured, a darker edge) and a slender body
  M.add('bfWing', (L, cx, cy, t) => {
    L.drop({ at: [cx + 7, cy - 5], t, r: 7.5, water: 0.26, pig: { too: 0.9, shu: 0.35 }, seed: 520, rough: 1.1 });
    L.drop({ at: [cx + 5, cy + 6], t: t + 0.05, r: 5.2, water: 0.24, pig: { too: 0.7, shu: 0.5 }, seed: 521, rough: 1.1 });
    L.stroke({ pts: [[cx + 2, cy - 11], [cx + 13, cy - 9], [cx + 15, cy - 2]], t0: t + 0.4, dur: 0.06, r: 1.2, water: 0.08, pig: { sumi: 0.9, shu: 0.2 }, seed: 522, taper: [0.3, 0.6] });
  }, { r: 18 });
  M.add('bfBody', (L, cx, cy, t) => { L.stroke({ pts: [[cx, cy - 7], [cx, cy + 7]], t0: t, dur: 0.06, r: 1.6, water: 0.08, pig: { sumi: 1.3, shu: 0.1 }, seed: 530, taper: [0.2, 0.7] });
    L.stroke({ pts: [[cx, cy - 7], [cx - 3, cy - 12]], t0: t + 0.1, dur: 0.04, r: 0.5, water: 0.05, pig: { sumi: 1 }, seed: 531 }); L.stroke({ pts: [[cx, cy - 7], [cx + 3, cy - 12]], t0: t + 0.12, dur: 0.04, r: 0.5, water: 0.05, pig: { sumi: 1 }, seed: 532 }); }, { r: 14 });
  // a chestnut: glossy red-brown, a pale cap, a pooled dark rim
  M.add('chestnut', (L, cx, cy, t) => { L.drop({ at: [cx, cy + 1], t, r: 9.5, water: 0.2, pig: { shu: 0.6, sumi: 0.55, too: 0.2 }, seed: 540, rough: 1 });
    L.drop({ at: [cx - 2.5, cy - 2.5], t: t + 0.5, r: 2.2, water: 0.05, pig: {}, seed: 541 });
    L.stroke({ pts: [[cx - 6, cy - 7], [cx, cy - 9.5], [cx + 6, cy - 7]], t0: t + 0.6, dur: 0.05, r: 2.2, water: 0.1, pig: { stone: 0.6, too: 0.2 }, seed: 542, taper: [0.3, 0.3] }); }, { r: 14 });
  // a cosmos flower: eight petals round a yellow eye
  M.add('cosmos', (L, cx, cy, t) => { for (let j = 0; j < 8; j++) { const a = j / 8 * 6.2832; L.stroke({ pts: [[cx + Math.cos(a) * 3, cy + Math.sin(a) * 3], [cx + Math.cos(a) * 11, cy + Math.sin(a) * 11]], t0: t + j * 0.02, dur: 0.04, r: 3.2, water: 0.22, pig: { enji: 0.75, shu: 0.08 }, seed: 550 + j, taper: [0.5, 0.1] }); }
    L.drop({ at: [cx, cy], t: t + 0.4, r: 3.2, water: 0.08, pig: { too: 1.2 }, seed: 560 }); }, { r: 15 });
  // a small winter bird: a round brown body, a red breast, a dark cap and a tiny beak (facing right)
  M.add('bird', (L, cx, cy, t) => { L.drop({ at: [cx - 2, cy], t, r: 10, water: 0.2, pig: { shu: 0.3, sumi: 0.35, too: 0.2 }, seed: 570, rough: 1 });
    L.drop({ at: [cx + 5, cy + 3], t: t + 0.1, r: 5.5, water: 0.18, pig: { shu: 0.8, enji: 0.3 }, seed: 571, rough: 1 });
    L.drop({ at: [cx + 5, cy - 6], t: t + 0.5, r: 3.5, water: 0.08, pig: { sumi: 1.2 }, seed: 572 });
    L.stroke({ pts: [[cx + 9, cy - 4], [cx + 14, cy - 3]], t0: t + 0.6, dur: 0.03, r: 1.1, water: 0.05, pig: { sumi: 1.2, too: 0.3 }, seed: 573, taper: [0.1, 0.9] });
    L.stroke({ pts: [[cx - 10, cy - 1], [cx - 17, cy - 4]], t0: t + 0.62, dur: 0.04, r: 2, water: 0.1, pig: { sumi: 0.7, shu: 0.2 }, seed: 574, taper: [0.2, 0.7] }); }, { r: 20 });
  // snow: nothing painted; flakes are lifted to the paper (see particles.js). a warm glow for fireflies
  M.add('glow', (L, cx, cy, t) => L.drop({ at: [cx, cy], t, r: 7, water: 0.4, pig: { too: 0.35 }, seed: 800, rough: 0.8 }), { r: 16 });
  return M.finish();
}

// the paper a mark sits on, lifted clean first (so no paint and no metal lies over it): its core, placed like the mark
function knockShape(d, x, y, rot, sx, sy) {
  if (!d.knock) return null;
  const c = Math.cos(rot), s = Math.sin(rot), T = ([u, v]) => [x + (u * sx) * c - (v * sy) * s, y + (u * sx) * s + (v * sy) * c];
  if (d.knock.ellipse) return ellipse(0, 0, d.knock.ellipse[0], d.knock.ellipse[1], 16).map(T);
  return thickPoly(d.knock.line.map(T), d.knock.w * Math.max(Math.abs(sx), Math.abs(sy)));
}

// a painted face, laid on through a pose. L2W(local) -> world; rot, psx, psy: the pose's turn and squash; eyes: two local eye centres;
// er: eye size (local units); mouth: the local mouth centre; st: { alpha, open, happy, sad, determined, mouth, smile }; k: which variants
export function paintedFace(S, film, { L2W, rot = 0, psx = 1, psy = 1, eyes, er, mouth, st, k = 0 }) {
  const M = marks(film), a = st.alpha ?? 1;
  if (a <= 0.001) return;
  const out = [], add = (name, local, sx, sy, r2 = 0) => { const at = L2W(local); out.push({ name, x: at[0], y: at[1], rot: rot + r2, sx: sx * psx, sy: sy * psy }); };
  eyes.forEach(([cx, cy], i) => {
    const side = i === 0 ? -1 : 1, open = st.open ?? 1;
    if (st.happy) add(M.pick('happy', k + i), [cx, cy - er * 0.35], (2.9 * er) / 24, (1.25 * er) / 8);
    else if (open < 0.35) add(M.pick('closed', k + i), [cx, cy + er * 0.15], (2.7 * er) / 24, (0.95 * er) / 5.5);
    else add(M.pick('eye', k * 2 + i), [cx, cy], (2.05 * er) / 17, ((3.0 * er) / 17) * Math.max(0.3, open));
    if (st.sad) add(M.pick('brow', k + i), [cx - side * er * 0.35, cy - er * 2.25], (2.1 * er) / 22, er / 12, side * 0.42);
    if (st.determined) add(M.pick('brow', k + i), [cx - side * er * 0.2, cy - er * 2.15], (2.1 * er) / 22, er / 12, -side * 0.38);
  });
  if (mouth && (st.mouth || 0) > 0.02) add(M.pick('mouth', k), mouth, (2.1 * er) / 17, (er * (0.3 + 1.6 * st.mouth)) / 17);
  else if (mouth && (st.smile || 0) > 0.02) add(M.pick('smile', k), [mouth[0], mouth[1] - er * 0.3], (3.3 * er) / 26, Math.max(0.25, st.smile) * (0.95 * er) / 6.5);
  const knocks = out.map(d => knockShape(M.defs[d.name], d.x, d.y, d.rot, d.sx, d.sy)).filter(Boolean);
  if (knocks.length) S.knockout(knocks, { soft: 0.5, thr: 0.5, amt: 0.97 * a, edge: [0.2, 0.1, 0.05] });
  for (const d of out) M.draw(S, film.comp, d.name, { x: d.x, y: d.y, rot: d.rot, sx: d.sx, sy: d.sy, a });
}
