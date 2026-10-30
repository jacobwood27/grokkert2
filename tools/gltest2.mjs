import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.setContent('<canvas id=c></canvas>');
console.log(await p.evaluate(() => { const gl = document.getElementById('c').getContext('webgl2'); return { drawBuffers: gl.getParameter(gl.MAX_DRAW_BUFFERS), colorAtt: gl.getParameter(gl.MAX_COLOR_ATTACHMENTS), texUnits: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) }; }));
await b.close();
