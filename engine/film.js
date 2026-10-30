// Film runtime: scenes with plates (painted once in world space) and per-frame dynamic layers,
// a 2D camera, deterministic seek(t), and headless still/render modes that POST pixels to tools/server.mjs.
import { handsK, handFor } from './hands.js';
import { GL } from './gl.js';
import { Surface } from './paint.js';
import { Compositor } from './composite.js';
import { NOISE } from './noise.js';

export const FPS = 24;
export const DRAW_FPS = 12;

const log = (...a) => { console.log(...a); };

export class Film {
  constructor(def, q) {
    this.def = def;
    this.q = q;
    this.scale = +(q.get('scale') || 1);
    this.W = Math.round(1920 * this.scale); this.H = Math.round(1080 * this.scale);
    const cv = document.getElementById('c');
    cv.width = this.W; cv.height = this.H;
    this.G = new GL(cv);
    this.comp = new Compositor(this.G);
    const xf0 = [this.scale, this.W / 2, this.H / 2];
    this.frame = new Surface(this.G, this.W, this.H, xf0);
    this.frame.aux = new Surface(this.G, this.W, this.H, xf0, { noScratch: true, sharePaper: this.frame.paper });
    this.frameB = null;   // allocated lazily for transitions
    this.frameT = new Surface(this.G, this.W, this.H, xf0, { noScratch: true, sharePaper: this.frame.paper });
    this.frame2 = this.frame.aux;
    this.out = this.G.target(this.W, this.H, { fmt: 'rgba8', filter: 'nearest' });
    this.plates = new Map();
    this.dur = def.dur;
  }

  sceneAt(t) {
    const sc = this.def.scenes;
    for (let i = sc.length - 1; i >= 0; i--) if (t >= sc[i].t0) return sc[i];
    return sc[0];
  }

  // generated/painted images -> texture + paper-white reference (linear RGB)
  async loadImage(url) {
    this.images = this.images || new Map();
    if (this.images.has(url)) return this.images.get(url);
    const blob = await (await fetch(url)).blob();
    const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const gl = this.G.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // paper white = mean of the brightest 4% of pixels
    const cw = 256, ch = Math.max(1, Math.round(256 * bmp.height / bmp.width));
    const oc = new OffscreenCanvas(cw, ch); const cx = oc.getContext('2d');
    cx.drawImage(bmp, 0, 0, cw, ch);
    const d = cx.getImageData(0, 0, cw, ch).data;
    const px = [];
    for (let i = 0; i < d.length; i += 4) px.push([d[i] + d[i + 1] + d[i + 2], d[i], d[i + 1], d[i + 2]]);
    px.sort((a, b) => b[0] - a[0]);
    const n = Math.max(1, Math.floor(px.length * 0.04));
    const lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const white = [1, 2, 3].map(k => lin(px.slice(0, n).reduce((s, p) => s + p[k], 0) / n / 255));
    const img = { tex, w: bmp.width, h: bmp.height, white };
    this.images.set(url, img);
    return img;
  }

  // text -> RGBA8 texture (alpha = coverage). lines: array of {text, font, size, dy}
  async textTexture(key, lines, { w = 1600, h = 400, align = 'center', ss = 2 } = {}) {
    this.texts = this.texts || new Map();
    if (this.texts.has(key)) return this.texts.get(key);
    if (!this.fontsLoaded) {
      const faces = [new FontFace('GBrush', 'url(/assets/fonts/brush.ttf)'), new FontFace('GSerif', 'url(/assets/fonts/serif.ttf)', { weight: '300 700' }),
                     new FontFace('GSerif', 'url(/assets/fonts/serif-italic.ttf)', { style: 'italic', weight: '300 700' })];
      for (const f of faces) { await f.load(); document.fonts.add(f); }
      await document.fonts.ready;
      this.fontsLoaded = true;
    }
    const oc = new OffscreenCanvas(w * ss, h * ss); const cx = oc.getContext('2d');
    cx.scale(ss, ss); cx.fillStyle = '#fff'; cx.textAlign = align; cx.textBaseline = 'alphabetic';
    for (const L of lines) { cx.font = L.font; cx.fillText(L.text, align === 'center' ? w / 2 : (L.x ?? 0), L.y); }
    const gl = this.G.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, oc);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const T = { tex, w, h };
    this.texts.set(key, T);
    return T;
  }

  // plates are painted lazily and cached (only a few alive at once)
  async plate(scene, key = 'plate', spec = scene.plate) {
    const id = scene.id + ':' + key;
    if (this.plates.has(id)) return this.plates.get(id);
    const [x0, y0, x1, y1] = spec.region;
    const d = spec.density ?? 1.0;
    const w = Math.round((x1 - x0) * d), h = Math.round((y1 - y0) * d);
    const t0 = performance.now();
    const P = new Surface(this.G, w, h, [d, -x0 * d, -y0 * d], { paperSeed: scene.paperSeed ?? 1 });
    P.bakePaper(true);
    P.clearCanvas();
    await spec.paint(P, this);
    this.G.finish();
    P.freeScratch();
    log(`plate ${id} ${w}x${h} painted in ${(performance.now() - t0).toFixed(0)} ms`);
    // evict old plates
    if (this.plates.size >= 3) {
      const [k, v] = this.plates.entries().next().value;
      v.dispose(); this.plates.delete(k);
    }
    this.plates.set(id, P);
    return P;
  }

  // an extra full surface (with scratch) for per-layer effects; shares the frame's transform and paper
  layer(S) {
    if (!this._layer) {
      this._layer = new Surface(this.G, this.W, this.H, S.xf);
      this._layer.aux = new Surface(this.G, this.W, this.H, S.xf, { noScratch: true, sharePaper: this._layer.paper });
    }
    const L = this._layer;
    L.setXf(S.xf); L.paperSeed = S.paperSeed; L.bakePaper(); L.clearCanvas();
    return L;
  }

  camXf(cam) {
    const z = (cam.zoom ?? 1) * this.scale;
    return [z, this.W / 2 - cam.x * z, this.H / 2 - cam.y * z];
  }

  // render one scene at time t into surface S; returns the surface holding the final pigment canvas
  async renderScene(scene, t, S) {
    // ?hold=12: everything painted is a drawing held until the next one (12 a second), while the camera glides on every frame
    const hold = +(this.q.get('hold') || 0), K = handsK();
    const tc = t; if (hold > 0) t = Math.floor(t * hold + 1e-6) / hold;
    this.hand = handFor(Math.floor(t * DRAW_FPS + 1e-6), K);
    let u = t - scene.t0;
    let cam = scene.camera ? scene.camera(tc - scene.t0, tc) : { x: 960, y: 540, zoom: 1 };
    if (this.q.get('cam')) { const [x, y, zoom] = this.q.get('cam').split(',').map(Number); cam = { x, y, zoom }; }      // inspection: ?cam=x,y,zoom
    S.setXf(this.camXf(cam));
    S.paperSeed = (scene.paperSeed ?? 1) + (K > 1 ? 1013 * this.hand : 0);                  // each drawing on its own sheet
    S.bakePaper();
    S.clearCanvas();
    const cues = scene.cues || {};
    const ctx = { film: this, S, t, u, cam, drawing: Math.floor(t * DRAW_FPS + 1e-6), frameIdx: Math.round(t * FPS),
      scene, G: this.G, comp: this.comp,
      cue: n => { if (!(n in cues)) throw new Error(`cue ${n} missing in ${scene.id}`); return cues[n]; },
      since: n => t - cues[n] };
    if (scene.plate) this.comp.blit(await this.plate(scene), S, scene.plateAmt ? scene.plateAmt(u, ctx) : 1);
    if (scene.draw) await scene.draw(ctx);
    let src = S;
    if (scene.post) src = (await scene.post(ctx, S)) || S;
    return { src, ctx };
  }

  async seek(t) {
    // ?steps=12: the whole picture moves in held drawings, like hand-made animation
    const steps = +(this.q.get('steps') || 0);
    if (steps > 0) t = Math.floor(t * steps + 1e-6) / steps;
    const scene = this.sceneAt(t);
    const i = this.def.scenes.indexOf(scene);
    const tr = scene.transIn;
    let out, look = scene.look ? scene.look(t - scene.t0) : {};
    if (tr && i > 0 && t < scene.t0 + tr.dur) {
      if (!this.frameB) {
        const xf0 = [this.scale, this.W / 2, this.H / 2];
        this.frameB = new Surface(this.G, this.W, this.H, xf0);
        this.frameB.aux = new Surface(this.G, this.W, this.H, xf0, { noScratch: true, sharePaper: this.frameB.paper });
      }
      const prev = this.def.scenes[i - 1];
      const a = await this.renderScene(prev, t, this.frameB);
      const b = await this.renderScene(scene, t, this.frame);
      const p = Math.min(1, Math.max(0, (t - scene.t0) / tr.dur));
      const ease = tr.ease ? tr.ease(p) : p;
      this.frameT.paper = b.src.paper || this.frame.paper;
      out = this.fx.transition(a.src, b.src, { ...tr, p: ease });
      out.paper = this.frame.paper;
    } else {
      out = (await this.renderScene(scene, t, this.frame)).src;
    }
    // ?boil=px&boilFps=12&boilTex=0.1&boilPaper=px: every new drawing repainted (see COMPOSITE_FS)
    const boil = +(this.q.get('boil') || 0), rep = {};
    if (boil > 0) {
      const d = Math.floor(t * +(this.q.get('boilFps') || 12) + 1e-6);
      Object.assign(rep, { boil, boilSeed: 1 + (d % 997) * 7.31, boilTex: +(this.q.get('boilTex') ?? 0.1), boilPaper: +(this.q.get('boilPaper') || 0) });
    }
    this.comp.composite(out, this.out, { flip: true, ...look, ...rep });
  }

  async runStill(times, outPat) {
    for (const t of times) {
      await this.seek(t);
      const px = this.G.readRGBA(this.out);
      const out = outPat.replace('%t', t.toFixed(2));
      await fetch(`/still?w=${this.W}&h=${this.H}&out=${encodeURIComponent(out)}`, { method: 'POST', body: px });
      log(`still t=${t} -> ${out}`);
    }
  }

  async runRender(out, from, to, fps, crf) {
    const name = 'seq' + Date.now();
    await fetch(`/seq/start?name=${name}&w=${this.W}&h=${this.H}&fps=${fps}&out=${encodeURIComponent(out)}&crf=${crf}`, { method: 'POST' });
    const total = Math.round(this.dur * fps);
    const f0 = from === '' ? 0 : +from, f1 = to === '' ? total : Math.min(+to, total);
    const t0 = performance.now();
    for (let i = f0; i < f1; i++) {
      await this.seek(i / fps);
      const px = this.G.readRGBA(this.out);
      await fetch(`/seq/frame?name=${name}`, { method: 'POST', body: px });
      if ((i - f0) % 24 === 0) log(`frame ${i}/${f1} ${((performance.now() - t0) / (i - f0 + 1)).toFixed(0)} ms/f`);
    }
    const r = await (await fetch(`/seq/end?name=${name}`, { method: 'POST' })).json();
    log(`render done: ${r.frames} frames, ffmpeg exit ${r.code}`);
  }

  runLive() {
    const t0 = performance.now();
    const loop = async () => {
      const t = ((performance.now() - t0) / 1000) % this.dur;
      await this.seek(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

export async function run(def, q) {
  try {
    const film = new Film(def, q);
    window.FILM = film;
    window.DUR = film.dur;
    window.seek = t => film.seek(t);
    const { FX } = await import('./fx.js');
    film.fx = new FX(film);
    if (def.init) await def.init(film);
    const mode = q.get('mode') || 'live';
    if (mode === 'still') await film.runStill(q.get('times').split(',').map(Number), q.get('out'));
    else if (mode === 'render') await film.runRender(q.get('out'), q.get('from') || '', q.get('to') || '', +(q.get('fps') || 24), +(q.get('crf') || 16));
    else if (mode !== 'custom') film.runLive();                // custom: the film drives its own loop (a game)
    window.DONE = true;
  } catch (e) {
    console.error(e.stack || String(e));
    window.FAILED = String(e.message || e);
  }
}
