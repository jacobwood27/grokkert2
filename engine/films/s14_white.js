// Scene 14 — the white. "Grokkert opened his eyes to unending white. Although... he no longer had eyes." Heaven is the white of
// the paper. It begins on the last frame of the rain (the same close framing, Grokkert painted the same way, eyes closed, smiling), with
// no dissolve: the camera draws back to show the white all round him. He breathes again; his eyes open, and then are gone; soft blooms of memory rise and melt with the Voice's words
// (cherry pink, gold, his parents' warmth, the boy's indigo, the four colors he gave away). Through the questions the camera draws in
// until he fills the frame, and the paper answers the Voice with faint warm blooms. On "...I don't know." a single drop of clear water
// lands on him and spreads through its fibers, and his own turquoise seeps back into the spot.
// Then the title, brushed again, and the credits.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe } from './lib3.js';
import { GROWN } from './s07_spring.js';
import { paleGrokkert, LAST_SMILE, END_CAM } from './s12_rain.js';
import { DrawnHuman, CHILD } from '../chars/drawn.js';
import { Walker, armIK } from '../chars/motion.js';
import { compass, pendant, ingots, kite } from '../props.js';

// the dialogue, with the pauses the v1 timeline tuned by ear, re-laid for the new voices (gen/voices/s14_timing.json; tools/sound_full.py
// uses the same times)
export const LINES = { N26: 4.0, V01: 12.08, V02: 19.06, G03: 27.92, V03: 30.13, V04: 37.65, G04: 42.04, V05: 51.38, G05: 53.95, V06: 59.04, V07: 64.29, G06: 68.6,
  V08: 71.96, G07: 75.53, V09: 78.08, V10: 80.51, G08: 95.26 };
export const TEAR = 98.8, CRED = 110.7, DUR = 123.2;
let W = null, L = null, LT = null, GK = null, TITLE = null, CR1 = null, CR2 = null, MEMBOY = null, MEMPOSE = null;
const GX = 960, GY = 640;
const GHOST = { ...GROWN, t0: 0.3, body: { stone: 0.05, ai: 0.01 }, accents: [], veins: [], light: null, shadow: { ai: 0.02 } };

// memories: [t (s), dur, x, y, rx, ry, mix, motif]. Each is clear water laid on the paper, its color dropped in so it feathers out
// soft, and a small thing painted into the damp: the cherry, the sun, his father and mother beside him, the boy, the four gifts.
let MEM = [];
function memories(w) {
  return [
    [w.V01.wonderful, 5, 520, 360, 130, 95, { enji: 0.4 }, 'cherry'], [w.V01.adored, 5, 1420, 380, 130, 95, { too: 0.5, shu: 0.06 }, 'sun'],
    [w.V02.father, 6.5, 700, 650, 115, 90, { stone: 0.3, ai: 0.1, enji: 0.03 }, 'father'], [w.V02.mother, 6.5, 1225, 655, 105, 85, { stone: 0.22, enji: 0.2, too: 0.06 }, 'mother'],
    [w.V03.human, 5.5, 1260, 400, 115, 95, { ai: 0.35, sumi: 0.02 }, 'boy'],
    [w.G04.fortunate, 7, 690, 500, 90, 70, { shu: 0.3, enji: 0.25 }, 'compass'], [w.G04.thankful, 7, 1230, 505, 90, 70, { turq: 0.55 }, 'pendant'],
    [w.G04.glad, 6.5, 800, 330, 85, 65, { too: 0.65, shu: 0.08 }, 'ingots'], [w.G04.help, 6.5, 1120, 330, 85, 65, { enji: 0.2, too: 0.25 }, 'kite'],
  ];
}
// the Voice in the paper: through the questions, each phrase He speaks opens a faint warm bloom near Grokkert (clear water, a breath of
// gold or rose dropped in, lifted away again as it dries), so the white answers Him; and on "the people around me" three small blooms
// in the colours of the people he helped (the boy's indigo, the teen's peach, the man's rose) open round him. [t, x, y, r, mix]
let VOICE = [];
const WARM = [{ too: 0.2, enji: 0.04 }, { enji: 0.13, too: 0.07 }, { too: 0.16, shu: 0.03 }];
function voiceBlooms(w) {
  const v = [[w.V05.happy, 700, 420, 150], [w.V06.see, 1230, 470, 130], [w.V07.important, 690, 470, 130], [w.V07.thing, 1250, 380, 100],
    [w.V08.noble, 1220, 440, 120], [w.V08.happy, 720, 390, 110], [w.V09.see, 975, 335, 115],
    [w.V10.promise, 700, 430, 110], [w.V10.everyone, 1230, 420, 110], [w.V10.taken, 760, 330, 90], [w.V10.happy, 1170, 320, 100],
    [w.V10.want, 655, 565, 85], [w.V10.selfishly, 1265, 560, 85], [w.V10.yourself, 965, 365, 95]];
  return [...v.map(([t, x, y, r], i) => [t, x, y, r, WARM[i % 3]]),
    [w.G06.people, 755, 595, 62, { ai: 0.3, sumi: 0.01 }], [w.G06.people + 0.25, 1170, 590, 60, { shu: 0.22, too: 0.16 }], [w.G06.around + 0.1, 985, 368, 55, { enji: 0.22, too: 0.04 }]];
}
const ring = (x, y, r, n = 28) => Array.from({ length: n + 1 }, (_, k) => [x + Math.cos(k / n * 6.2832) * r, y + Math.sin(k / n * 6.2832) * r]);
// each memory's small painted thing, drawn over its bloom: it appears as the bloom opens and melts away with it
function motifOver(S, kind, x, y, a, seed) {
  if (a <= 0.01) return;
  const W_ = (polys, mix, dens, k, o = {}) => S.wash({ polys }, { mix, dens: dens * a, soft: 0.9, edge: [1.2, 0.5, 0.25], edgeScale: [14, 5, 2], rim: 0.7, rimW: 0.9, mottle: 0.3, seed: seed + k, ...o });
  const I = (strokes, mix, dens, k) => S.ink(strokes, { mix, dens, alpha: a, bleed: 0.4, bleedW: 1.4, rough: 0.15, kasure: 0.3, seed: seed + k });
  const line = (pts, w, k) => ({ pts, w, seed: seed + k, start: 'blunt', end: 'taper', dry: 0.2 });
  if (kind === 'cherry') {
    I([line([[x - 95, y + 42], [x - 30, y + 10], [x + 30, y - 5], [x + 95, y - 32]], 3.2, 0), line([[x - 20, y + 8], [x + 10, y - 30], [x + 22, y - 58]], 2, 1)], { sumi: 0.8, enji: 0.2 }, 0.9, 0);
    W_([[-62, 22], [-36, -2], [-5, 10], [20, -14], [46, -8], [72, -36], [12, -46], [30, -62], [-46, 40], [86, -20], [-15, -24]].map(([u, v], k) => ellipse(x + u, y + v, 9 + (k % 3) * 2, 8 + (k % 2) * 2, 10, k)), { enji: 1, too: 0.05 }, 0.2, 2);
  } else if (kind === 'sun') {
    W_([ellipse(x, y, 36, 36, 40)], { shu: 1, enji: 0.25 }, 0.45, 0);
  } else if (kind === 'father' || kind === 'mother') {
    const w = kind === 'father' ? 112 : 94, h = kind === 'father' ? 94 : 80;
    const body = [...Array.from({ length: 13 }, (_, k) => { const t2 = Math.PI + (k / 12) * Math.PI; return [x + Math.cos(t2) * w * 0.5, y + 42 + Math.sin(t2) * h * (1 - 0.08 * Math.cos(t2))]; })];
    W_([body], kind === 'father' ? { stone: 1, ai: 0.25 } : { stone: 0.8, enji: 0.6, too: 0.2 }, 0.3, 0);
    W_([ellipse(x - w * 0.2, y + 42 - h * 0.42, 7, 5, 10), ellipse(x + w * 0.2, y + 42 - h * 0.42, 7, 5, 10)], { enji: 1 }, 0.25, 1);
    I([line([[x - w * 0.16, y + 42 - h * 0.6], [x - w * 0.16 + 1, y + 42 - h * 0.56]], 3.4, 2), line([[x + w * 0.16, y + 42 - h * 0.6], [x + w * 0.16 + 1, y + 42 - h * 0.56]], 3.4, 3)], { sumi: 1 }, 0.9, 2);
  } else if (kind === 'boy') {
    // the boy as he was drawn at the creek, small, beaming, holding his compass to his chest
    if (MEMBOY && MEMPOSE) { MEMBOY.draw(S, () => MEMPOSE, 0, 0, { alpha: a, happy: true, blush: 1.3, mouth: 0.8, boil: 0.4 });
      const h = MEMBOY.hands; if (h) compass(S, (h.near[0] + h.far[0]) / 2, (h.near[1] + h.far[1]) / 2 - 5, 12, 1, 0, { angle: 0.1, alpha: a, tilt: 0.58 }); }
  } else if (kind === 'compass') {
    compass(S, x, y, 36, 1, 0, { angle: -0.5, alpha: a, tilt: 0.62 });
  } else if (kind === 'pendant') {
    pendant(S, x, y + 16, 17, 1, 0, { alpha: a, cordTo: [[x - 52, y - 62], [x + 52, y - 62]] });
  } else if (kind === 'ingots') {
    ingots(S, x + 6, y + 14, 44, a, 0);
  } else if (kind === 'kite') {
    // the pebble child's kite that he fetched out of the cherry, riding a breeze
    kite(S, x, y - 10, -0.35 + 0.08 * Math.sin(seed * 0.1 + a * 3), 0.9, a, 0);
  }
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    MEM = memories(W);
    VOICE = voiceBlooms(W);
    const Lm = { drops: [] };
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 47,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.3, pin: 0.2, evap: 0.0005, edgeEvap: 0.0015, ...simOverrides() } });
    // the tear: clear water, and it keeps spreading through the fibers
    L.drop({ at: [GX, GY - 100], t: TEAR, r: 26, water: 0.9, pig: { ai: 0.03, stone: 0.02 }, seed: 14001, rough: 1 });
    for (let k = 1; k < 8; k++) L.drop({ at: [GX + (k % 2 ? 6 : -5), GY - 100 + (k % 3) * 4], t: TEAR + k * 0.5, r: 26 + k * 9, water: 0.35, pig: {}, seed: 14001 + k, rough: 1.4 });
    L.settle = 14;
    for (const [i, [t0, dur, x, y, rx, ry, mix, kind]] of MEM.entries()) {
      // clear water first, then the color dropped in (it feathers out through the wet), then the memory itself painted into the damp
      L.stroke({ pts: [[x - rx * 0.5, y + 4], [x + rx * 0.5, y - 4]], t0: t0 - 0.3, dur: 0.18, r: rx * 0.8, water: 0.42, pig: {}, seed: 14600 + i * 20, taper: [0.3, 0.3], bristle: 0, rough: 1.3 });
      L.drop({ at: [x - rx * 0.1, y - ry * 0.05], t: t0 - 0.1, r: rx * 0.62, water: 0.6, pig: mix, seed: 14601 + i * 20, rough: 1.3 });
      L.drop({ at: [x + rx * 0.32, y + ry * 0.22], t: t0 + 0.08, r: rx * 0.38, water: 0.5, pig: Object.fromEntries(Object.entries(mix).map(([kk, vv]) => [kk, vv * 0.7])), seed: 14602 + i * 20, rough: 1.3 });
      L.lift({ poly: ellipse(x, y, rx * 1.9, ry * 1.9, 24), t: t0 + dur * 0.55, dur: dur * 0.45, amt: 0.97, soft: 40 });
    }
    for (const [i, [t0, x, y, r, mix]] of VOICE.entries()) {
      L.drop({ at: [x, y], t: t0 - 0.15, r: r * 0.9, water: 0.4, pig: {}, seed: 14700 + i * 10, rough: 1.3 });
      L.drop({ at: [x + r * 0.08, y - r * 0.05], t: t0, r: r * 0.6, water: 0.5, pig: mix, seed: 14701 + i * 10, rough: 1.3 });
      L.drop({ at: [x - r * 0.42, y + r * 0.3], t: t0 + 0.22, r: r * 0.34, water: 0.45, pig: Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, v * 0.8])), seed: 14702 + i * 10, rough: 1.4 });
      L.lift({ poly: ellipse(x, y, r * 1.8, r * 1.8, 24), t: t0 + 3.2, dur: 3.4, amt: 0.97, soft: 40 });
    }
    GK = paleGrokkert(film, -31.0);
    // "...I don't know.": the tear lands on him and pales the spot; then one of the colours he gave away seeps back into it, his
    // turquoise, with a touch of his red earth, and it stays until he leaves the page for the title
    GK.L.drop({ at: [4, -104], t: TEAR + 3.3, r: 36, water: 0.38, pig: { turq: 0.42 }, seed: 14801, rough: 1.2, mask: GK.poly });
    GK.L.drop({ at: [-14, -86], t: TEAR + 3.6, r: 16, water: 0.2, pig: { taisha: 0.35, turq: 0.1 }, seed: 14802, rough: 1.2, mask: GK.poly });                            // (painted as he was at the end of the rain, which is 31 s long)
    // the boy, for his memory: standing, turned toward the middle, the compass held to his chest
    { const bm = MEM.find(m => m[7] === 'boy'), H = 175, sp = { ...CHILD, H };
      MEMBOY = new DrawnHuman(film, sp, 74);
      const P = new Walker({ H, thigh: sp.thigh * H, shin: sp.shin * H, f: -1, x: bm[2], ground: bm[3] + 78, foot: sp.foot }).pose(0);
      const Sh = MEMBOY.shoulder(P);
      P.nearArm = armIK(Sh, [Sh[0] - 0.1 * H, Sh[1] + 0.1 * H], MEMBOY.len.upper, MEMBOY.len.fore, -1); P.farArm = armIK(Sh, [Sh[0] - 0.08 * H, Sh[1] + 0.09 * H], MEMBOY.len.upper, MEMBOY.len.fore, -1);
      Object.assign(P, { headYaw: -0.7, headPitch: 0.05, gaze: [0, 0], open: 1 }); MEMPOSE = P; }
    GK.L.lift({ poly: [[-60, -140], [60, -140], [60, -40], [-60, -40]], t: TEAR + 0.2, dur: 3, amt: 0.5, soft: 30 });
    // credits: the title brushed again, then two lines
    TITLE = await (await fetch('/gen/title_strokes.json')).json();
    const dx = 960 - (TITLE.x0 + TITLE.x1) / 2, dy = 470 - TITLE.baseline;
    const len = st => st.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - st.pts[i - 1][0], p[1] - st.pts[i - 1][1]) : 0, 0);
    const L0 = TITLE.strokes.reduce((a, st) => a + len(st), 0), speed = L0 / 2.2;
    let t = CRED + 0.8, wd = 0;
    // (the title has a layer of its own, painted once, not by the four hands: words must hold still to be read, and a hand's jitter
    // can pool the heavy ink into a blot)
    LT = new SimLayer(film, { single: true, start: CRED, region: [300, 330, 1620, 540], density: 1, paperSeed: 47,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.3, ...simOverrides() } });
    TITLE.strokes.forEach((st, i) => {
      if (st.word !== wd) { t += 0.16; wd = st.word; }
      const dur = Math.max(0.02, len(st) / speed), rs = st.rs.map(r => r * 1.3 + 0.6);
      LT.stroke({ pts: st.pts.map(([x, y]) => [x + dx, y + dy]), rs, raw: true, t0: t, dur, r: Math.max(...rs), water: 0.2, pig: { sumi: 2.1, enji: 0.04 }, taper: [0.02, 0.08],
        loadEnd: 0.75, bristle: 0.4, soft: 0.08, ease: x => x, seed: 14400 + i });
      t += dur + 0.006;
    });
    const f = new FontFace('YujiSyuku', 'url(/assets/fonts/brushtitle/YujiSyuku-Regular.ttf)'); await f.load(); document.fonts.add(f);
    await film.textTexture('_fonts', [{ text: ' ', font: '10px GBrush', y: 5 }], { w: 8, h: 8 });
    CR1 = await film.textTexture('cr1', [{ text: 'a story by David Vasko', font: '46px YujiSyuku', y: 60 }], { w: 900, h: 90 });
    CR2 = await film.textTexture('cr2', [{ text: 'painted, voiced and scored with Claude', font: '34px YujiSyuku', y: 50 }], { w: 900, h: 80 });
  },
  scenes: [{
    id: 's14', t0: 0, paperSeed: 47,
    // it opens on the rain's last framing (Grokkert at the same place on screen), holds, then draws back to the white all round him
    camera: cameraPath([[0, GX + (END_CAM[0] - 700), GY + (END_CAM[1] - 905), END_CAM[2]], [2.2, GX + (END_CAM[0] - 700), GY + (END_CAM[1] - 905), END_CAM[2]],
      [9.5, 960, 562, 1.02], [LINES.V04, 960, 560, 1.18], [50.5, 960, 556, 1.22], [LINES.V07, 960, 560, 1.5], [LINES.V10, 960, 562, 1.85], [LINES.G08, 960, 560, 2.25],
      [TEAR - 0.5, 960, 558, 2.4], [TEAR + 7, GX, GY - 100, 3.0],
      [CRED - 1.2, GX, GY - 100, 3.2], [CRED + 0.6, 960, 540, 1.0], [DUR, 960, 540, 1.0]]),
    look: () => ({ lightFall: 0.03 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      if (t > CRED) { LT.advanceTo(t); LT.renderInto(S, ctx.comp); }
      for (const [i, [t0, dur, x, y, rx, ry, mix, kind]] of MEM.entries()) {
        const a = between(t, t0 + 0.5, t0 + 1.2) * (1 - between(t, t0 + dur * 0.55, t0 + dur * 0.9));
        motifOver(S, kind, x, y, a, 14610 + i * 20);
      }
      // Grokkert, as the rain left him: still at first, then breathing again in heaven; he goes from the page only for the title
      const life = between(t, w.N26.opened - 0.4, w.N26.opened + 1.5);
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.012 * life), rot: 0, a: 1 - between(t, CRED - 1.5, CRED) };
      GK.render(S, ctx.comp, t, gp);
      // his face: closed and smiling as the rain left it; "he opened his eyes" … "although he no longer had eyes": they open, and are gone
      const opened = between(t, w.N26.opened, w.N26.opened + 0.35), gone = between(t, w.N26.longer, w.N26._end + 0.4), fa = (1 - gone) * gp.a;
      if (fa > 0.01) GK.face(S, gp, { alpha: fa, open: opened, lookX: 0.1 * opened, lookY: -0.2 * opened, smile: LAST_SMILE * (1 - opened * 0.6) }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // credits
      if (t > CRED + 3.2 && CR1) {
        const a = between(t, CRED + 3.2, CRED + 4.4);
        S.wash({ texture: CR1.tex, rect: [510, 540, 1410, 630], revealX: 510 + 900 * a }, { mix: { sumi: 1 }, dens: 0.9, soft: 0.5, edge: [1, 0.5, 0.2], edgeScale: [20, 6, 2], thr: 0.42, thrSoft: 0.12, rim: 0.7, seed: 14500 });
      }
      if (t > CRED + 4.6 && CR2) {
        const a = between(t, CRED + 4.6, CRED + 5.8);
        S.wash({ texture: CR2.tex, rect: [510, 640, 1410, 720], revealX: 510 + 900 * a }, { mix: { sumi: 0.8, ai: 0.2 }, dens: 0.75, soft: 0.5, edge: [1, 0.5, 0.2], edgeScale: [20, 6, 2], thr: 0.42, thrSoft: 0.12, rim: 0.6, seed: 14510 });
      }
    },
  }],
};
