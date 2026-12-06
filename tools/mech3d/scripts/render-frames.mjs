// Render a lesson to PNG frames, one per video frame, with a deterministic clock.
// usage: node scripts/render-frames.mjs --timeline timeline.json --out frames [--fps 30] [--w 720] [--h 1280]
//        [--lesson four-stroke] [--cam x,y,z,tx,ty,tz] [--labels 0] [--from frame] [--to frame]
// --from / --to re-render part of an existing frame folder (after changing one stage) and keep the rest.
// timeline.json: { "duration": s, "keys": [[videoSeconds, simSeconds], ...] }  (piecewise linear sim clock)
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tl = JSON.parse(readFileSync(arg('timeline'), 'utf8'));
const out = path.resolve(arg('out', 'frames'));
const fps = +arg('fps', 30), W = +arg('w', 720), H = +arg('h', 1280);
const chrome = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
if (!chrome) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');

const sim = v => {
  const k = tl.keys;
  if (v <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (v <= k[i][0]) {
    const [a, sa] = k[i - 1], [b, sb] = k[i];
    return sa + ((v - a) / (b - a)) * (sb - sa);
  }
  return k.at(-1)[1];
};

const first = +arg('from', 0);
if (!first && !arg('to')) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const server = await createServer({ root, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await puppeteer.launch({
  executablePath: chrome, headless: 'new',
  args: process.env.SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu', '--hide-scrollbars'],
  defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
});
try {
  const page = await browser.newPage();
  page.on('pageerror', e => { throw e; });
  const qs = new URLSearchParams({ record: '1', lesson: arg('lesson', 'four-stroke') });
  if (arg('cam')) qs.set('cam', arg('cam'));
  if (arg('labels')) qs.set('labels', arg('labels'));
  await page.goto(base + '?' + qs, { waitUntil: 'load' });
  await page.waitForFunction('window.__mech && document.querySelector("#stage canvas")');
  const n = Math.round(tl.duration * fps), last = Math.min(n, +arg('to', n));
  for (let f = first; f < last; f++) {
    await page.evaluate(t => window.__mech.seek(t), sim(f / fps));
    await page.screenshot({ path: path.join(out, `f${String(f).padStart(5, '0')}.png`) });
    if (f % 60 === 0) process.stdout.write(`frame ${f}/${last}\n`);
  }
  console.log(`done: frames ${first}-${last - 1} of ${n} in ${out}`);
} finally {
  await browser.close();
  await server.close();
}
