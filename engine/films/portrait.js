// Portrait: a head-and-shoulders watercolor traced from ref/portrait/photo.webp (crop 80,30 size 400 -> a 1080 square).
// The square sits at world x 420..1500 (centre of the 1920x1080 frame); trace coordinates are local to it (see tools/portrait).
// Sky, tree and hills are painted wet-in-wet; the figure is reserved out of them and painted on its own sheet; sumi line on top.
//   node tools/run.mjs still "engine/index.html?film=portrait" 9 renders/portrait/portrait_%t.png
import { SimLayer } from '../brush.js';
import { rng, chaikin, ellipse } from '../shapes.js';
import { fill, simOverrides } from './lib2.js';

export const OX = 420;
export const P = ([x, y]) => [x + OX, y];
export const poly = pts => pts.map(P);
const DUR = 10;
const PIGS = ['ai', 'sumi', 'kusa', 'too', 'enji', 'taisha', 'stone', 'turq'];

// ---- traced shapes (local coords) ----
export const HEAD = [[282, 350], [272, 290], [290, 235], [325, 185], [380, 152], [450, 136], [520, 138], [580, 160], [628, 205], [660, 262], [682, 330], [693, 395],
  [700, 440], [704, 500], [686, 545], [668, 565], [660, 610], [640, 660], [600, 705], [560, 738], [500, 754], [445, 744], [405, 715], [370, 672], [340, 620],
  [316, 565], [302, 510], [296, 455], [285, 400]];
export const HAIR = [[272, 330], [270, 280], [285, 235], [310, 195], [345, 165], [395, 145], [450, 135], [505, 135], [555, 150], [600, 180], [635, 225], [660, 275],
  [680, 330], [692, 390], [688, 420], [665, 415], [655, 380], [640, 330], [615, 290], [580, 262], [530, 245], [470, 240], [410, 248], [360, 268], [320, 300],
  [305, 340], [300, 400], [302, 440], [292, 430], [280, 390]];
export const FACE = [[305, 340], [320, 300], [360, 268], [410, 248], [470, 240], [530, 245], [580, 262], [615, 290], [640, 330], [655, 380], [662, 420], [700, 440],
  [702, 500], [685, 540], [668, 560], [660, 610], [640, 660], [595, 710], [545, 740], [490, 752], [440, 740], [405, 715], [370, 672], [340, 620], [318, 565],
  [303, 515], [298, 460]];
export const NECK = [[400, 735], [445, 748], [500, 756], [560, 740], [610, 702], [650, 640], [668, 570], [676, 620], [668, 700], [650, 780], [615, 830], [545, 838],
  [480, 818], [432, 785]];
export const SHIRT = [[95, 1090], [110, 950], [130, 810], [165, 700], [215, 650], [290, 615], [338, 605], [360, 660], [400, 730], [450, 790], [530, 832], [600, 838],
  [645, 795], [660, 700], [668, 580], [690, 545], [760, 560], [850, 590], [910, 620], [960, 690], [995, 790], [1020, 900], [1045, 1000], [1060, 1090]];
export const FACE_SHADE = [[600, 290], [640, 330], [660, 420], [666, 560], [645, 650], [600, 702], [618, 600], [622, 480], [612, 380]];
const NECK_SHADE = [[410, 745], [470, 760], [540, 752], [600, 715], [652, 650], [664, 720], [645, 790], [600, 800], [520, 790], [450, 770]];
const FACE_SHADE_WET = [[560, 285], [640, 330], [662, 420], [668, 560], [648, 655], [600, 705], [555, 700], [570, 600], [565, 480], [560, 380]];
const BEARD_WET = [[318, 545], [345, 625], [380, 680], [420, 725], [470, 752], [530, 750], [585, 718], [630, 670], [658, 610], [664, 545], [600, 565], [540, 578],
  [480, 580], [420, 575], [370, 562]];
const LIPS = [[410, 626], [450, 609], [500, 601], [552, 602], [530, 630], [480, 648], [440, 646]];

const BEARD = [[325, 590], [345, 630], [380, 680], [420, 725], [470, 752], [530, 750], [585, 718], [630, 670], [658, 610], [660, 590], [630, 610], [600, 635],
  [570, 650], [530, 656], [490, 660], [450, 656], [420, 645], [395, 625], [370, 610]];
const STACHE = [[420, 600], [450, 590], [490, 586], [530, 586], [565, 592], [560, 604], [520, 600], [480, 602], [440, 612], [415, 620]];

function paintBG(L) {
  const R = rng('bg');
  // wet the sky, then lay deep blue high and let it pale toward the hills
  for (let i = 0; i < 8; i++) { const y = -10 + i * 100, pts = [[-40, y], [540, y + 10], [1120, y]];
    L.stroke({ pts: poly(i % 2 ? pts.reverse() : pts), t0: 0.1 + i * 0.06, dur: 0.35, r: 70, water: 0.65, pig: {}, seed: 10 + i, taper: [0.02, 0.02] }); }
  [[20, { ai: 0.6, turq: 0.16 }, 80], [150, { ai: 0.46, turq: 0.12 }, 70], [290, { ai: 0.3, turq: 0.08 }, 70], [430, { ai: 0.16, turq: 0.04 }, 70], [560, { ai: 0.05, too: 0.04 }, 60]]
    .forEach(([y, pig, r], i) => L.stroke({ pts: poly([[-40, y], [540, y + 14], [1120, y - 6]]), t0: 0.7 + i * 0.1, dur: 0.45, r, water: 0.3, pig, seed: 30 + i, taper: [0.02, 0.02] }));
  L.dry(1.9, 0.5, 30);
  // the eucalyptus up on the right: grey-green dabs into the damp sky, soft but holding their shape
  for (let i = 0; i < 90; i++) {
    const x = 700 + 400 * Math.pow(R(), 0.6), y = -30 + 470 * Math.pow(R(), 1.2) * (0.45 + 0.55 * (x - 700) / 400);
    L.drop({ at: P([x, y]), t: 2.6 + R() * 0.5, r: 8 + R() * 16, water: 0.18, pig: { kusa: 0.45 + 0.3 * R(), ai: 0.12 + 0.1 * R(), sumi: 0.06 + 0.08 * R(), too: 0.06 * R() }, seed: 100 + i, bristle: 0.5 });
  }
  // its trunk and a few limbs
  L.stroke({ pts: poly([[1000, 470], [990, 380], [960, 280], [930, 200], [900, 120]]), t0: 3.2, dur: 0.4, r: 8, water: 0.2, pig: { sumi: 0.4, stone: 0.3, ai: 0.1 }, seed: 150, taper: [0.1, 0.5], bristle: 0.5 });
  L.stroke({ pts: poly([[960, 290], [1010, 200], [1060, 130]]), t0: 3.3, dur: 0.3, r: 4.5, water: 0.15, pig: { sumi: 0.35, stone: 0.2 }, seed: 151, taper: [0.1, 0.6] });
  L.stroke({ pts: poly([[935, 210], [880, 150], [820, 90]]), t0: 3.35, dur: 0.3, r: 4, water: 0.15, pig: { sumi: 0.32, stone: 0.2 }, seed: 152, taper: [0.1, 0.6] });
  L.dry(3.7, 0.3, 30);
  // distant hills right across (the figure covers the middle), dry grass gold under them, bushes on the right
  fill(L, poly([[-40, 640], [80, 622], [200, 638], [330, 628], [520, 640], [700, 630], [880, 640], [1120, 628], [1120, 760], [-40, 760]]),
    { t0: 3.9, dur: 0.4, r: 24, water: 0.45, pig: { kusa: 0.13, too: 0.1, ai: 0.03 }, pigLast: { too: 0.12, kusa: 0.05, taisha: 0.02 }, seed: 200, wobble: 6 });
  for (let i = 0; i < 40; i++) L.drop({ at: P([920 + R() * 200, 560 + R() * 360]), t: 3.9 + R() * 0.3, r: 12 + R() * 20, water: 0.2, pig: { kusa: 0.22 + 0.15 * R(), too: 0.08 * R(), ai: 0.05 }, seed: 220 + i, bristle: 0.4 });
  // the lake, and the fence posts peeking out at the far left
  L.stroke({ pts: poly([[-40, 800], [300, 794], [800, 800], [1120, 796]]), t0: 4.0, dur: 0.4, r: 14, water: 0.4, pig: { ai: 0.18, turq: 0.04 }, seed: 230, taper: [0.02, 0.02] });
  L.stroke({ pts: poly([[-40, 860], [400, 866], [1120, 858]]), t0: 4.2, dur: 0.4, r: 26, water: 0.45, pig: { taisha: 0.1, enji: 0.05, too: 0.05 }, seed: 240, taper: [0.02, 0.02] });
  for (let i = 0; i < 6; i++) L.stroke({ pts: poly([[10 + i * 22, 836], [12 + i * 22, 950]]), t0: 4.5 + i * 0.03, dur: 0.15, r: 4, water: 0.2, pig: { taisha: 0.18, enji: 0.08, sumi: 0.04 }, seed: 250 + i, taper: [0.1, 0.4] });
  L.dry(4.8, 0.5, 30);
}

const inside = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// a touch of colour into a patch of clear water, so it blooms with no edge
function softDrop(F, at, r, pig, t, seed) {
  F.drop({ at: P(at), t: t - 0.15, r: r * 1.7, water: 0.3, pig: {}, seed, mask: poly(FACE) });
  F.drop({ at: P(at), t, r, water: 0.05, pig, seed: seed + 50, mask: poly(FACE) });
}

function paintFigure(F) {
  const R = rng('fig');
  // skin: a pale warm wash, left to dry so the modelling on top keeps its shape
  fill(F, poly(FACE), { t0: 0.3, dur: 0.5, r: 26, water: 0.45, pig: { too: 0.055, enji: 0.058, taisha: 0.024 }, pigLast: { too: 0.05, enji: 0.066, taisha: 0.03 }, seed: 300, gap: 0.9 });
  fill(F, poly(NECK), { t0: 0.5, dur: 0.3, r: 22, water: 0.4, pig: { too: 0.06, enji: 0.065, taisha: 0.035 }, seed: 310, gap: 0.9 });
  F.dry(0.9, 0.4, 40);
  // shadows, wet-on-dry with a damp brush: the side of the face, under the jaw, eye sockets, temples, under the cheekbones
  fill(F, poly(FACE_SHADE_WET), { t0: 1.2, dur: 0.2, r: 22, water: 0.4, pig: {}, seed: 318 });
  fill(F, poly(NECK), { t0: 1.2, dur: 0.2, r: 20, water: 0.4, pig: {}, seed: 319 });
  fill(F, poly(FACE_SHADE), { t0: 1.45, dur: 0.25, r: 14, water: 0.12, pig: { taisha: 0.08, enji: 0.06, ai: 0.05 }, seed: 320 });
  fill(F, poly(NECK_SHADE), { t0: 1.5, dur: 0.25, r: 12, water: 0.12, pig: { taisha: 0.1, enji: 0.06, ai: 0.07 }, seed: 325 });
  [[372, 444, 24], [540, 420, 24], [514, 512, 12], [316, 480, 18], [624, 470, 22], [598, 612, 20], [362, 620, 16], [480, 585, 14]].forEach(([x, y, r], i) =>
    softDrop(F, [x, y], r, { taisha: 0.07, enji: 0.04, ai: 0.05 }, 1.55 + i * 0.03, 340 + i));
  // warmth: cheeks, nose tip, ear
  [[388, 556, 28, 0.13], [588, 546, 24, 0.12], [484, 552, 14, 0.12], [690, 482, 14, 0.13]].forEach(([x, y, r, a], i) =>
    softDrop(F, [x, y], r, { enji: a * 0.7, too: 0.02 }, 1.8 + i * 0.03, 330 + i));
  F.dry(2.0, 0.4, 40);
  // stubble: a granulating grey-brown over jaw, chin and upper lip
  fill(F, poly(BEARD_WET), { t0: 2.4, dur: 0.2, r: 18, water: 0.4, pig: {}, seed: 358 });
  fill(F, poly(BEARD), { t0: 2.65, dur: 0.3, r: 12, water: 0.1, pig: { stone: 0.1, sumi: 0.016, ai: 0.015 }, seed: 360, gap: 0.8 });
  fill(F, poly(STACHE), { t0: 2.8, dur: 0.15, r: 7, water: 0.1, pig: { stone: 0.14, sumi: 0.025 }, seed: 365 });
  F.dry(3.0, 0.3, 40);
  // lips, wet-on-dry
  F.stroke({ pts: poly([[418, 622], [450, 610], [490, 603], [530, 600], [555, 596]]), t0: 3.2, dur: 0.2, r: 6, water: 0.15, pig: { enji: 0.2, taisha: 0.07 }, seed: 350, taper: [0.25, 0.3] });
  F.stroke({ pts: poly([[442, 632], [482, 640], [524, 628]]), t0: 3.25, dur: 0.2, r: 8, water: 0.15, pig: { enji: 0.07, taisha: 0.03 }, seed: 351, taper: [0.3, 0.3] });
  // irises: grey-green, a little gold
  [[371, 461], [538, 433]].forEach(([x, y], i) => F.drop({ at: P([x, y]), t: 3.3, r: 9, water: 0.05, pig: { ai: 0.18, kusa: 0.14, too: 0.06, sumi: 0.1 }, seed: 490 + i, rough: 0.3 }));
  // hair: a mid sumi wash, the sun lifted off the top, then short dry-brush strokes combed down and forward from the crown
  fill(F, poly(HAIR), { t0: 3.5, dur: 0.4, r: 18, water: 0.35, pig: { sumi: 0.3, ai: 0.08, taisha: 0.04 }, pigLast: { sumi: 0.45, ai: 0.1 }, seed: 500, gap: 0.85 });
  F.lift({ poly: poly([[390, 168], [470, 150], [550, 162], [530, 196], [440, 192]]), t: 4.0, dur: 0.3, amt: 0.5, soft: 14 });
  F.dry(4.2, 0.3, 40);
  const crown = [470, 175], hp = HAIR;
  for (let i = 0, n = 0; n < 70 && i < 2000; i++) {
    const q = [270 + R() * 425, 130 + R() * 315];
    if (!inside(hp, q)) continue;
    let dx = q[0] - crown[0], dy = q[1] - crown[1] + 40; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const len = 22 + R() * 26, top = q[1] < 200 && Math.abs(q[0] - 470) < 90;
    F.stroke({ pts: poly([q, [q[0] + dx * len * 0.5 + (R() - 0.5) * 6, q[1] + dy * len * 0.5], [q[0] + dx * len, q[1] + dy * len]]), t0: 4.6 + n * 0.012, dur: 0.1,
      r: 3.5 + R() * 3, water: 0.06, pig: { sumi: top ? 0.6 : 1.1 + R() * 0.5, ai: 0.12 }, seed: 530 + n, taper: [0.1, 0.7], bristle: 0.9, rough: 1.5, mask: poly(HAIR) });
    n++;
  }
  // shirt: faded brick-raspberry, deeper at the sides and under the collar, the sun across the chest
  fill(F, poly(SHIRT), { t0: 5.6, dur: 0.8, r: 30, water: 0.55, pig: { enji: 0.28, taisha: 0.09, ai: 0.05, sumi: 0.02 }, pigLast: { enji: 0.32, taisha: 0.1, ai: 0.07 }, seed: 600, gap: 0.95 });
  [[[160, 700], [130, 850], [115, 1060]], [[960, 700], [1000, 860], [1030, 1060]], [[420, 770], [520, 840], [620, 845]], [[880, 640], [900, 800], [920, 1000]], [[300, 700], [298, 900], [305, 1070]]]
    .forEach((pts, i) => F.stroke({ pts: poly(pts), t0: 6.5 + i * 0.05, dur: 0.25, r: 24, water: 0.3, pig: { enji: 0.3, taisha: 0.08, ai: 0.12 }, seed: 620 + i, taper: [0.2, 0.4], bristle: 0.5, mask: poly(SHIRT) }));
  F.lift({ poly: poly([[700, 640], [820, 650], [860, 760], [760, 800], [690, 740]]), t: 6.8, dur: 0.4, amt: 0.35, soft: 24 });
  F.lift({ poly: poly([[330, 700], [420, 780], [380, 860], [320, 820]]), t: 6.8, dur: 0.4, amt: 0.25, soft: 24 });
  // the microphone on the shirt: silver-grey head
  F.drop({ at: P([475, 1040]), t: 7.2, r: 38, water: 0.05, pig: { stone: 0.18, ai: 0.06 }, seed: 690, rough: 0.4 });
  F.dry(7.4, 0.6, 30);
}

// sumi line: [pts, width, start, end, dry]
export const L_FACE = [
  [[[300, 445], [303, 505], [315, 560], [334, 612]], 2.8, 'taper', 'taper', 0.3],
  [[[352, 648], [378, 688], [410, 720], [445, 744], [490, 753]], 3.4, 'press', 'taper', 0.3],
  [[[522, 749], [560, 735], [600, 705], [635, 665]], 3.0, 'taper', 'taper', 0.4],
  [[[655, 622], [664, 578], [668, 545]], 2.4, 'taper', 'taper', 0.4],
  [[[662, 425], [680, 410], [698, 425], [703, 465], [697, 505], [684, 535], [668, 552]], 3.0, 'press', 'taper', 0.3],
  [[[681, 440], [689, 470], [681, 500]], 1.5, 'taper', 'taper', 0.3],
  [[[640, 332], [655, 380], [660, 418]], 2.0, 'taper', 'taper', 0.5],
];
export const L_HAIR = [
  [[[284, 352], [274, 300], [284, 258]], 3.4, 'taper', 'taper', 0.7],
  [[[300, 222], [326, 188], [366, 160]], 3.0, 'taper', 'taper', 0.8],
  [[[420, 142], [470, 135], [515, 138]], 2.4, 'taper', 'taper', 0.85],
  [[[575, 158], [620, 196], [650, 245]], 3.0, 'taper', 'taper', 0.8],
  [[[664, 285], [682, 335], [692, 395]], 3.6, 'taper', 'taper', 0.6],
  [[[298, 302], [292, 352], [297, 412]], 3.2, 'press', 'taper', 0.6],
  [[[642, 300], [662, 350], [672, 402]], 3.0, 'press', 'taper', 0.6],
  [[[318, 306], [345, 284]], 1.4, 'taper', 'taper', 0.7], [[[455, 243], [500, 240]], 1.2, 'taper', 'taper', 0.7], [[[580, 266], [612, 288]], 1.4, 'taper', 'taper', 0.7],
  [[[350, 200], [372, 230]], 2.0, 'taper', 'taper', 0.8], [[[430, 170], [462, 196]], 1.8, 'taper', 'taper', 0.8], [[[560, 190], [596, 220]], 2.0, 'taper', 'taper', 0.8],
];
export const L_FEATURES = [
  // brows
  [[[318, 426], [340, 417], [365, 412], [392, 415], [410, 423]], 7.0, 'press', 'taper', 0.5],
  [[[484, 403], [510, 393], [540, 388], [570, 393], [595, 402], [612, 413]], 7.5, 'press', 'taper', 0.5],
  // eyes: upper lids, lower lids, creases
  [[[338, 459], [352, 451], [370, 447], [388, 450], [404, 459]], 3.6, 'press', 'taper', 0.1],
  [[[348, 470], [372, 474], [399, 465]], 1.5, 'taper', 'taper', 0.4],
  [[[342, 446], [370, 438], [400, 446]], 1.2, 'taper', 'taper', 0.6],
  [[[512, 429], [525, 423], [540, 420], [556, 423], [570, 432]], 3.6, 'press', 'taper', 0.1],
  [[[518, 444], [543, 447], [569, 439]], 1.5, 'taper', 'taper', 0.4],
  [[[516, 415], [543, 409], [575, 419]], 1.2, 'taper', 'taper', 0.6],
  [[[370, 457], [370, 465]], 3.6, 'blunt', 'blunt', 0],
  [[[537, 429], [537, 437]], 3.6, 'blunt', 'blunt', 0],
  [[[333, 470], [322, 478]], 1.0, 'taper', 'taper', 0.5],
  // nose
  [[[509, 486], [515, 518], [518, 542]], 1.3, 'taper', 'taper', 0.5],
  [[[455, 566], [468, 576], [485, 573], [498, 561]], 2.4, 'taper', 'taper', 0.2],
  [[[500, 557], [512, 561], [519, 552]], 3.0, 'press', 'taper', 0.1],
  [[[431, 548], [425, 562], [436, 575], [452, 578]], 2.4, 'press', 'taper', 0.2],
  [[[424, 588], [412, 606], [408, 624]], 1.0, 'taper', 'taper', 0.5],
  [[[568, 562], [580, 584], [581, 604]], 1.1, 'taper', 'taper', 0.5],
  // mouth: the half smile, the lower lip's shadow, the chin
  [[[420, 622], [445, 612], [470, 607], [495, 604], [520, 601], [545, 598], [563, 590]], 2.6, 'press', 'taper', 0.2],
  [[[399, 621], [404, 635]], 1.6, 'taper', 'taper', 0.2],
  [[[455, 652], [484, 655], [510, 648]], 1.1, 'taper', 'taper', 0.6],
];
export const L_BODY = [
  [[[648, 640], [652, 700], [648, 760], [640, 802]], 2.4, 'taper', 'taper', 0.4],
  [[[420, 744], [428, 782]], 1.4, 'taper', 'taper', 0.5],
  [[[400, 740], [440, 785], [490, 815], [545, 833], [600, 836], [642, 806]], 3.4, 'press', 'taper', 0.4],
  [[[412, 762], [460, 806], [540, 850], [610, 852], [652, 818]], 1.4, 'taper', 'taper', 0.7],
  [[[332, 610], [270, 625], [210, 652], [168, 700], [140, 780], [122, 880], [110, 980], [100, 1080]], 4.4, 'press', 'taper', 0.5],
  [[[676, 548], [740, 556], [820, 578], [890, 608], [945, 660], [985, 750], [1010, 860], [1032, 970], [1048, 1080]], 4.4, 'press', 'taper', 0.5],
  [[[190, 668], [250, 648], [322, 628]], 1.8, 'taper', 'taper', 0.6],
  [[[700, 566], [780, 586], [880, 616]], 1.8, 'taper', 'taper', 0.6],
  [[[300, 700], [296, 820], [300, 950], [306, 1080]], 2.0, 'taper', 'taper', 0.7],
  [[[872, 640], [882, 760], [900, 880], [918, 1000], [928, 1080]], 2.0, 'taper', 'taper', 0.7],
  [[[700, 860], [760, 905]], 1.2, 'taper', 'taper', 0.7],
  [[[200, 880], [245, 935]], 1.2, 'taper', 'taper', 0.7],
];

// the microphone head: an outline and its grille bands
function micStrokes() {
  const cx = 475, cy = 1040, rx = 40, ry = 52, out = [];
  const ring = Array.from({ length: 24 }, (_, i) => { const a = i / 23 * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  out.push([ring, 2.0, 'blunt', 'blunt', 0.3]);
  for (let k = -3; k <= 3; k++) { const y = cy + k * 13, w = rx * Math.sqrt(Math.max(0, 1 - (k * 13 / ry) ** 2));
    out.push([[[cx - w * 0.9, y + 2], [cx, y - 3], [cx + w * 0.9, y + 2]], 2.6, 'blunt', 'blunt', 0.2]); }
  return out;
}

const toInk = (list, seed) => list.map(([pts, w, start, end, dry], i) => ({ pts: chaikin(pts.map(P), 1, false), w, start, end, dry, seed: seed + i }));

let BG = null, FG = null, INK = null;
export default {
  dur: DUR,
  async init(film) {
    const prm = { swirl: 0.3, pin: 0.9, maskRough: 1.6, ...simOverrides() };
    const region = [OX - 40, -40, OX + 1120, 1120];
    BG = new SimLayer(film, { region, density: 1, paperSeed: 11, pigments: PIGS, params: prm });
    FG = new SimLayer(film, { region, density: 1, paperSeed: 11, pigments: PIGS, params: prm });
    paintBG(BG); paintFigure(FG);
    INK = { face: toInk(L_FACE, 800), hair: toInk(L_HAIR, 830), feat: toInk(L_FEATURES, 860), body: toInk([...L_BODY, ...micStrokes()], 900) };
  },
  scenes: [{
    id: 'portrait', t0: 0, paperSeed: 11,
    look: () => ({ lightFall: 0.04 }),
    draw(ctx) {
      const { S, t } = ctx;
      BG.advanceTo(t); FG.advanceTo(t);
      BG.renderInto(S, ctx.comp);
      // the figure was painted around: lift the sky out of its silhouette, slightly larger than the figure so a sliver of paper shows
      S.knockout([poly(HEAD), poly(SHIRT), poly(NECK)], { soft: 3, thr: 0.4, amt: 0.97, edge: [3, 1.2, 0.5], edgeScale: [40, 12, 4], seed: 9 });
      FG.renderInto(S, ctx.comp);
      const k = Math.min(1, Math.max(0, (t - 8.6) / 0.6));      // the line goes on last
      if (k <= 0) return;
      S.ink(INK.hair, { mix: { sumi: 1, ai: 0.1 }, dens: 1.1 * k, bleed: 0.5, bleedW: 2.0, rough: 0.25, kasure: 0.9, seed: 801 });
      S.ink(INK.face, { mix: { sumi: 0.85, taisha: 0.3 }, dens: 0.85 * k, bleed: 0.5, bleedW: 1.8, rough: 0.2, kasure: 0.8, seed: 802 });
      S.ink([[367, 461], [538, 433]].map(([x, y], i) => ({ pts: [P([x, y - 6]), P([x, y + 6])], w: 12, start: 'blunt', end: 'blunt', dry: 0, seed: 880 + i })),
        { mix: { ai: 0.5, kusa: 0.45, sumi: 0.35, too: 0.2 }, dens: 0.42 * k, bleed: 0.3, bleedW: 1.2, rough: 0.1, kasure: 0, seed: 881 });
      S.ink(INK.feat, { mix: { sumi: 1, taisha: 0.15 }, dens: 1.05 * k, bleed: 0.4, bleedW: 1.4, rough: 0.18, kasure: 0.7, seed: 803 });
      S.ink(INK.body, { mix: { sumi: 0.8, enji: 0.35 }, dens: 0.9 * k, bleed: 0.5, bleedW: 2.0, rough: 0.22, kasure: 0.9, seed: 804 });
      // catchlights: the sun in both eyes
      S.knockout([ellipse(...P([366, 457]), 2.4, 2.4, 10), ellipse(...P([533, 429]), 2.4, 2.4, 10)], { soft: 0.6, thr: 0.4, amt: 0.9, edge: [0.3, 0.1, 0.05], edgeScale: [8, 4, 2] });
    },
  }],
};
