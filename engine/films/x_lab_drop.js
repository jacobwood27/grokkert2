// lab: what does a clear drop do to a dried wash when the paper re-dissolves paint?
import { SimLayer } from '../brush.js';
import { simOverrides, fill } from './lib2.js';
let L = null;
const QP = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new Map();
export default {
  dur: 8,
  async init(film) {
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 5,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.0, ...simOverrides() } });
    fill(L, [[200, 200], [1720, 200], [1720, 880], [200, 880]], { t0: 0.1, dur: 0.4, r: 40, water: 0.45, pig: { ai: 0.35, enji: 0.1 }, seed: 1 });
    L.dry(0.8, 0.4, 40);
    L.onStep = (sim, t) => { sim.params.lift = t > 1.9 ? +(QP.get('lift') || 4) : 0; sim.params.evap = t > 1.9 ? +(QP.get('evap') || 0.0022) : 0.0022; sim.params.grav = t > 1.9 ? +(QP.get('grav') || 0) : 0; sim.params.gdir = [0, +(QP.get('gdir') || 1)]; };
    L.drop({ at: [700, 540], t: 2.0, r: 70, water: 0.95, pig: {}, seed: 7, rough: 1.3 });
    L.drop({ at: [1220, 540], t: 2.0, r: 40, water: 0.5, pig: {}, seed: 8, rough: 1.3 });
  },
  scenes: [{ id: 'lab', t0: 0, paperSeed: 5, camera: () => ({ x: 960, y: 540, zoom: 1 }), look: () => ({ lightFall: 0 }),
    draw(ctx) { L.advanceTo(ctx.t); L.renderInto(ctx.S, ctx.comp); } }],
};
