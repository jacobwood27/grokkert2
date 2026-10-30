// Static file server + frame sink for the engine.
//   POST /seq/start?name=..&w=..&h=..&fps=..&out=..[&crf=..]  -> spawns ffmpeg (rawvideo rgba -> H.264 BT.709 TV range)
//   POST /seq/frame?name=..                                  -> body: raw RGBA (top-down), appended to that ffmpeg
//   POST /seq/end?name=..                                    -> closes ffmpeg, waits for exit
//   POST /still?w=..&h=..&out=path.png                       -> body: raw RGBA -> PNG via ffmpeg
//   POST /save?out=path                                      -> body: bytes written to path (under project root)
//   POST /log                                                -> body text printed to stdout
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.wav': 'audio/wav', '.ttf': 'font/ttf',
  '.otf': 'font/otf', '.woff2': 'font/woff2', '.css': 'text/css', '.glsl': 'text/plain' };

const seqs = new Map();

function inRoot(p) {
  const abs = path.resolve(ROOT, p);
  if (!abs.startsWith(ROOT)) throw new Error('path escapes project root: ' + p);
  return abs;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function ffmpegArgs({ w, h, fps, out, crf = 16, preset = 'slow' }) {
  return ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,' +
           'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-tune', 'grain', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', out];
}

export function startServer(port = 0) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      const q = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') {
        const body = await readBody(req);
        if (url.pathname === '/seq/start') {
          const out = inRoot(q.out);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          // (lossless intermediates, crf 0, are the same pixels at any preset: the fastest keeps the render box's CPUs for the browsers)
          const crf = q.crf ? +q.crf : 16;
          const ff = spawn('ffmpeg', ffmpegArgs({ w: +q.w, h: +q.h, fps: +q.fps, out, crf, preset: q.preset || (crf === 0 ? 'ultrafast' : 'slow') }), { stdio: ['pipe', 'inherit', 'inherit'] });
          const done = new Promise(r => ff.on('close', r));
          seqs.set(q.name, { ff, done, frames: 0 });
        } else if (url.pathname === '/seq/frame') {
          const s = seqs.get(q.name);
          if (!s) throw new Error('no seq ' + q.name);
          if (!s.ff.stdin.write(body)) await new Promise(r => s.ff.stdin.once('drain', r));
          s.frames++;
        } else if (url.pathname === '/seq/end') {
          const s = seqs.get(q.name);
          s.ff.stdin.end();
          const code = await s.done;
          seqs.delete(q.name);
          res.writeHead(200, { 'content-type': 'application/json' });
          return res.end(JSON.stringify({ code, frames: s.frames }));
        } else if (url.pathname === '/still') {
          const out = inRoot(q.out);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          await new Promise((resolve, reject) => {
            const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba',
              '-s', `${q.w}x${q.h}`, '-i', '-', '-frames:v', '1', out], { stdio: ['pipe', 'inherit', 'inherit'] });
            ff.on('close', c => c === 0 ? resolve() : reject(new Error('ffmpeg still failed ' + c)));
            ff.stdin.end(body);
          });
        } else if (url.pathname === '/save') {
          const out = inRoot(q.out);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, body);
        } else if (url.pathname === '/log') {
          process.stdout.write('[page] ' + body.toString() + '\n');
        } else { res.writeHead(404); return res.end(); }
        res.writeHead(200); return res.end('ok');
      }
      // GET static
      let p = decodeURIComponent(url.pathname);
      if (p.endsWith('/')) p += 'index.html';
      const abs = inRoot('.' + p);
      if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(abs).pipe(res);
    } catch (e) {
      console.error('server error', e);
      res.writeHead(500); res.end(String(e));
    }
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = +(process.env.PORT || 8765);
  startServer(port).then(() => console.log(`serving ${ROOT} on http://127.0.0.1:${port}`));
}
