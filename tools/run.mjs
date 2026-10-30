// Drive the engine page headless.
//   node tools/run.mjs still  <film.html?params> t1,t2,...   out-pattern(with %t)   [scale]
//   node tools/run.mjs render <film.html?params> out.mp4 [from=0] [to=end] [fps=24] [scale=1]
// The page does the work (seek, draw, read pixels) and POSTs frames back to the server.
import { chromium } from 'playwright-core';
import { startServer } from './server.mjs';

import fs from 'node:fs';
// the cached headless Chromium if it's there (macOS may clear ~/Library/Caches), else the installed Google Chrome (headless, with a
// throwaway profile)
const SHELL = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const CHROMIUM = process.env.CHROMIUM_PATH || (process.platform === 'linux' ? '/usr/bin/google-chrome' : null) || (fs.existsSync(SHELL) ? SHELL : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');

const [, , mode, pageArg, ...rest] = process.argv;
const server = await startServer(0);
const port = server.address().port;
// on Linux (the render box) ANGLE over EGL gives real NVIDIA WebGL headless; CHROME_ARGS (space-separated) replaces the defaults
const LINUX = process.platform === 'linux';
const args = process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ')
  : ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-gpu-watchdog', '--disable-renderer-backgrounding',
     '--disable-background-timer-throttling',
     ...(LINUX ? ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu'] : ['--use-angle=metal'])];
const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
// a lost WebGL context (the box's GPUs drop it under load) would leave the rest of the frames blank: fail so the segment is redone
let lost = false, onLost; const lostP = new Promise(r => (onLost = r));
page.on('console', m => { const t = m.text(); if (!t.startsWith('[vite]')) console.log('[console]', t);
  if (/CONTEXT_LOST|device has been lost/i.test(t)) { lost = true; onLost(); } });
page.on('response', r => { if (r.status() >= 400) console.log('[http]', r.status(), r.url()); });
page.on('pageerror', e => console.error('[pageerror]', e.message));

let qs = '';
if (mode === 'still') {
  const [times, out, scale = '1'] = rest;
  qs = `&mode=still&times=${encodeURIComponent(times)}&out=${encodeURIComponent(out)}&scale=${scale}`;
} else if (mode === 'render') {
  const [out, from = '', to = '', fps = '24', scale = '1', crf = '16'] = rest;
  qs = `&mode=render&out=${encodeURIComponent(out)}&from=${from}&to=${to}&fps=${fps}&scale=${scale}&crf=${crf}`;
} else { console.error('mode must be still|render'); process.exit(2); }

const sep = pageArg.includes('?') ? '' : '?';
const url = `http://127.0.0.1:${port}/${pageArg}${sep}${qs}`;
const t0 = Date.now();
await page.goto(url);
try {
  await Promise.race([page.waitForFunction(() => window.DONE === true || window.FAILED, null, { timeout: 0, polling: 500 }), lostP]);
  const failed = lost ? null : await page.evaluate(() => window.FAILED);
  if (failed) { console.error('FAILED:', failed); process.exitCode = 1; }
  if (lost) { console.error('FAILED: WebGL context lost'); process.exitCode = 3; }
} finally {
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await browser.close();
  server.close();
}
