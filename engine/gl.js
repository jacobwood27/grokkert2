// Minimal WebGL2 toolkit: float render targets, cached programs, fullscreen and geometry passes.
export class GL {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true,
      antialias: false, depth: false, stencil: false, alpha: true });
    if (!gl) throw new Error('WebGL2 unavailable');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float unavailable');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('EXT_float_blend');
    this.gl = gl;
    this.progs = new Map();
    this.canvas = canvas;
    // fullscreen triangle
    this.fsVao = gl.createVertexArray();
    gl.bindVertexArray(this.fsVao);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.geoBuf = gl.createBuffer();
    this.geoVao = gl.createVertexArray();
  }

  // ---------- textures & targets ----------
  texture(w, h, { fmt = 'rgba16f', filter = 'linear', wrap = 'clamp', data = null } = {}) {
    const gl = this.gl;
    const F = {
      rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
      rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT],
      r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT],
      rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT],
      r32f: [gl.R32F, gl.RED, gl.FLOAT],
      rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
    }[fmt];
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], data);
    const fl = filter === 'linear' ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fl);
    const wr = wrap === 'repeat' ? gl.REPEAT : wrap === 'mirror' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    return { tex: t, w, h, fmt };
  }

  target(w, h, opts = {}) {
    const gl = this.gl;
    const t = this.texture(w, h, opts);
    t.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo incomplete ' + st + ' ' + opts.fmt);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return t;
  }

  // multiple render targets sharing one framebuffer
  mrt(targets) {
    const gl = this.gl;
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    targets.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0));
    gl.drawBuffers(targets.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('mrt incomplete ' + st);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, w: targets[0].w, h: targets[0].h, targets, n: targets.length };
  }

  free(t) {
    if (!t) return;
    const gl = this.gl;
    if (t.fb) gl.deleteFramebuffer(t.fb);
    if (t.tex) gl.deleteTexture(t.tex);
  }

  clear(t, r = 0, g = 0, b = 0, a = 0) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, t.w, t.h);
    gl.disable(gl.SCISSOR_TEST);
    if (t.n) {
      for (let i = 0; i < t.n; i++) gl.clearBufferfv(gl.COLOR, i, [r, g, b, a]);
    } else {
      gl.clearColor(r, g, b, a);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  // ---------- programs ----------
  program(fs, vs = FS_VS, key = null) {
    const k = key || vs + '\u0000' + fs;
    let p = this.progs.get(k);
    if (p) return p;
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        const lines = src.split('\n').map((l, i) => `${i + 1}: ${l}`);
        const m = /ERROR: \d+:(\d+)/.exec(log);
        const ctx = m ? lines.slice(Math.max(0, +m[1] - 4), +m[1] + 2).join('\n') : '';
        throw new Error('shader compile: ' + log + '\n' + ctx);
      }
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
    p = { prog, uniforms: new Map(), attribs: new Map() };
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      const name = info.name.replace(/\[0\]$/, '');
      p.uniforms.set(name, { loc: gl.getUniformLocation(prog, info.name), type: info.type, size: info.size });
    }
    const na = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < na; i++) {
      const info = gl.getActiveAttrib(prog, i);
      p.attribs.set(info.name, gl.getAttribLocation(prog, info.name));
    }
    this.progs.set(k, p);
    return p;
  }

  _setUniforms(p, uniforms) {
    const gl = this.gl;
    let unit = 0;
    for (const [name, u] of p.uniforms) {
      if (!(name in uniforms)) continue;
      const v = uniforms[name];
      switch (u.type) {
        case gl.SAMPLER_2D:
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v && v.tex ? v.tex : v);
          gl.uniform1i(u.loc, unit++);
          break;
        case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT: case gl.BOOL: u.size > 1 ? gl.uniform1iv(u.loc, v) : gl.uniform1i(u.loc, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        default: throw new Error('uniform type ' + u.type + ' for ' + name);
      }
    }
  }

  _bindTarget(target, scissor) {
    const gl = this.gl;
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
      gl.viewport(0, 0, target.w, target.h);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    if (scissor) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(scissor[0], scissor[1], scissor[2], scissor[3]);
    } else gl.disable(gl.SCISSOR_TEST);
  }

  _blend(blend) {
    const gl = this.gl;
    if (!blend) { gl.disable(gl.BLEND); return; }
    gl.enable(gl.BLEND);
    if (blend === 'add') { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); }
    else if (blend === 'max') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    else if (blend === 'multiply') { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); }
    else if (blend === 'over') { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    else throw new Error('blend ' + blend);
  }

  // fullscreen pass
  pass(fs, { target = null, uniforms = {}, blend = null, scissor = null } = {}) {
    const gl = this.gl;
    const p = this.program(fs);
    gl.useProgram(p.prog);
    this._bindTarget(target, scissor);
    this._blend(blend);
    const res = target ? [target.w, target.h] : [this.canvas.width, this.canvas.height];
    this._setUniforms(p, { uRes: res, ...uniforms });
    gl.bindVertexArray(this.fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  // geometry pass: data = Float32Array interleaved, layout = [['aPos',2],['aUV',2],...], mode = TRIANGLES|TRIANGLE_STRIP
  geom(vs, fs, data, layout, { target = null, uniforms = {}, blend = null, scissor = null, mode = 'triangles' } = {}) {
    const gl = this.gl;
    if (!data.length) return;
    const p = this.program(fs, vs);
    gl.useProgram(p.prog);
    this._bindTarget(target, scissor);
    this._blend(blend);
    const res = target ? [target.w, target.h] : [this.canvas.width, this.canvas.height];
    this._setUniforms(p, { uRes: res, ...uniforms });
    gl.bindVertexArray(this.geoVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.geoBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    const stride = layout.reduce((s, [, n]) => s + n, 0) * 4;
    let off = 0;
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    for (const [name, n] of layout) {
      const loc = p.attribs.get(name);
      if (loc !== undefined && loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off);
      }
      off += n * 4;
    }
    const count = data.length / (stride / 4);
    gl.drawArrays(mode === 'strip' ? gl.TRIANGLE_STRIP : gl.TRIANGLES, 0, count);
    gl.bindVertexArray(null);
  }

  readRGBA(target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    const w = target ? target.w : this.canvas.width, h = target ? target.h : this.canvas.height;
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return buf;
  }

  readFloat(target, x = 0, y = 0, w = null, h = null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    w = w ?? target.w; h = h ?? target.h;
    const buf = new Float32Array(w * h * 4);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, buf);
    return buf;
  }

  finish() { this.gl.finish(); }
}

export const FS_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
