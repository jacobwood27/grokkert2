// Lab: a sky painted the way a watercolorist would: wet the paper, lay warm color low and blue high, let them meet.
import { SimLayer } from '../brush.js';
let L = null;
export default {
  dur: 7,
  async init(film) {
    L = new SimLayer(film, { region: [0, 0, 1920, 1080], density: 1, pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'taisha', 'stone', 'turq'], paperSeed: 5 });
    // wet the sky with clear water, irregular strokes
    for (let i = 0; i < 7; i++) L.stroke({ pts: [[-40, 30 + i * 72], [640, 40 + i * 72 + (i % 2) * 14], [1300, 28 + i * 72], [1960, 44 + i * 72]], t0: 0.15 + i * 0.09, dur: 0.45, r: 52, water: 0.7, pig: {}, seed: 10 + i, taper: [0.02, 0.02] });
    // warm band low: peach and pink laid in with a broad brush while wet
    L.stroke({ pts: [[-40, 440], [300, 405], [640, 450], [1000, 415], [1380, 455], [1700, 410], [1960, 440]], t0: 0.9, dur: 0.9, r: 60, water: 0.35, pig: { too: 0.55, enji: 0.15 }, seed: 20 });
    L.stroke({ pts: [[-40, 330], [420, 372], [800, 322], [1260, 368], [1600, 330], [1960, 360]], t0: 1.1, dur: 0.9, r: 44, water: 0.3, pig: { enji: 0.45, too: 0.1 }, seed: 21 });
    // blue high, touching the pink so they bleed into lavender
    L.stroke({ pts: [[-40, 50], [400, 95], [800, 40], [1300, 90], [1960, 55]], t0: 1.3, dur: 0.8, r: 70, water: 0.35, pig: { ai: 0.55 }, seed: 22 });
    L.stroke({ pts: [[-40, 190], [900, 210], [1960, 180]], t0: 1.5, dur: 0.8, r: 50, water: 0.3, pig: { ai: 0.35, enji: 0.15 }, seed: 23 });
    // a few concentrated drops that bloom
    [[420, 300, { enji: 1.6 }], [1500, 250, { ai: 1.3, enji: 0.3 }], [1100, 420, { too: 1.5 }]].forEach(([x, y, pig], i) =>
      L.drop({ at: [x, y], t: 2.1 + i * 0.15, r: 36, water: 0.3, pig, seed: 30 + i }));
    // wet-on-dry: a mountain ridge after the sky has dried somewhat, then water under it to fade into mist
    L.stroke({ pts: [[200, 620], [420, 520], [560, 480], [700, 530], [860, 490], [1000, 560], [1200, 600]], t0: 3.6, dur: 0.9, r: 34, water: 0.5, pig: { ai: 0.8, sumi: 0.15, enji: 0.12 }, seed: 50 });
    L.stroke({ pts: [[210, 650], [520, 610], [800, 625], [1200, 650]], t0: 4.3, dur: 0.6, r: 40, water: 0.8, pig: {}, seed: 51 });
    // blossoms: pink dabs that touch and merge, then a deeper drop
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39996, r = 20 + 120 * Math.sqrt(i / 26);
      const x = 1450 + Math.cos(a) * r * 1.3, y = 700 + Math.sin(a) * r * 0.8;
      L.stroke({ pts: [[x - 10, y + 4], [x + 12, y - 5]], t0: 4.6 + i * 0.03, dur: 0.1, r: 22 + (i % 4) * 5, water: 0.8, pig: { enji: 0.6, too: 0.06 }, seed: 70 + i });
    }
    L.drop({ at: [1420, 680], t: 5.6, r: 30, water: 0.2, pig: { enji: 3.0, ai: 0.4 }, seed: 99 });
    L.stroke({ pts: [[1470, 1060], [1455, 940], [1480, 840], [1450, 760]], t0: 5.8, dur: 0.6, r: 11, water: 0.25, pig: { sumi: 2.0, taisha: 0.3 }, seed: 90, taper: [0.1, 0.5] });
  },
  scenes: [{ id: 'lab', t0: 0, paperSeed: 5, draw(ctx) { L.advanceTo(ctx.t); L.renderInto(ctx.S, ctx.comp); } }],
};
