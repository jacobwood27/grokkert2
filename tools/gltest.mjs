import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--ignore-gpu-blocklist','--enable-gpu-rasterization','--use-angle=metal','--enable-unsafe-swiftshader=false'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.setContent('<canvas id=c width=1920 height=1080></canvas>');
const r = await page.evaluate(async () => {
  const c = document.getElementById('c'); const gl = c.getContext('webgl2', {preserveDrawingBuffer:true});
  if (!gl) return 'no webgl2';
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const out = { renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    cbf: !!gl.getExtension('EXT_color_buffer_float'), flin: !!gl.getExtension('OES_texture_float_linear'), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
  // heavy shader: 64 octaves-ish of hash noise per pixel, 20 passes into RGBA16F FBO
  const vs = `#version 300 es
  in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0,1);} `;
  const fs = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D prev; uniform float t;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
  void main(){ float s=0., a=.5; vec2 q=uv*8.+t; for(int i=0;i<24;i++){ s+=a*n(q); q*=1.9; a*=.55; }
    vec4 pv = texture(prev, uv + vec2(s-.5)*.002); o = vec4(mix(pv.rgb, vec3(s), .1), 1.); }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const mk = () => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,1920,1080,0,gl.RGBA,gl.HALF_FLOAT,null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); return {tx, fb}; };
  const A = mk(), B = mk(); let src = A, dst = B;
  const tl = gl.getUniformLocation(prog, 't');
  const t0 = performance.now(); const N = 200;
  for (let i = 0; i < N; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.bindTexture(gl.TEXTURE_2D, src.tx); gl.uniform1f(tl, i*0.01); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); [src,dst]=[dst,src]; }
  const px = new Uint8Array(4); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); // sync
  out.msPerPass = ((performance.now()-t0)/N).toFixed(2);
  // readback cost of full canvas as jpeg
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, src.tx); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  const t1 = performance.now(); const d = c.toDataURL('image/jpeg', .95); out.jpegMs = (performance.now()-t1).toFixed(1); out.jpegKB = Math.round(d.length*.75/1024);
  return out;
});
console.log(r); await browser.close();
