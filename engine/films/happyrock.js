// The Happy Rock — main film. Scenes are built from gen/timeline.json (voice-timed) by scene factories.
import * as prologue from '../scenes/prologue.js';
import { GROKKERT, drawRock } from '../chars/rock.js';
import { imagePlate, blinkAt, breathe } from '../scenes/common.js';

const FACTORIES = { ...prologue };
const extra = ['youth', 'creek', 'end'];

function placeholder(T) {
  return {
    ...T, paperSeed: 3, plate: T.plate ? imagePlate(T.plate) : null,
    transIn: { type: 'wash', dur: 1.2, dir: [1, 0], soft: 0.03 },
    draw(ctx) {
      drawRock(ctx.S, GROKKERT, { x: 700, y: 880, scale: 1.1, drawing: ctx.drawing, blink: blinkAt(ctx.t, 'g'), squash: breathe(ctx.t), veins: {} });
    },
  };
}

const film = {
  dur: 1,
  scenes: [],
  async init(F) {
    for (const name of extra) {
      try { Object.assign(FACTORIES, await import(`../scenes/${name}.js`)); } catch (e) { if (!String(e).includes('Failed to fetch')) console.log('scene module', name, e.message); }
    }
    const TL = await (await fetch('/gen/timeline.json')).json();
    film.timeline = TL;
    film.scenes = TL.scenes.map(T => (FACTORIES[T.id] || placeholder)(T));
    film.dur = TL.dur;
    F.dur = TL.dur;
    window.DUR = TL.dur;
  },
};
export default film;
