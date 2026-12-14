#!/usr/bin/env node
// Keynote 6.0 通用确定性逐帧捕获器（自动读取 window.__frames / window.__fps，适配任意 BPM 与时长）
// 采用 --disable-gpu 极速软件光栅（~14 fps）+ 断点续渲，零帧漂移。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 1920, H = 1080;

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : d; };
const LIST = arg('--list', null);
const OUT = path.resolve(ROOT, arg('--out', 'render/frames'));
const QUALITY = parseInt(arg('--q', '95'), 10);
const FORCE = argv.includes('--force');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cands = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const p of cands) if (fs.existsSync(p)) return p;
  throw new Error('找不到 Chrome/Edge，请设置 CHROME_PATH 环境变量');
}

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const rel = cleanUrl === '/' ? '/film/index.html' : cleanUrl;
  const fp = path.resolve(ROOT, '.' + decodeURIComponent(rel));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end('Not Found'); return;
  }
  const ext = path.extname(fp).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(fp).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/film/index.html`;

fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: true,
  defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
  args: [
    '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--force-color-profile=srgb', '--font-render-hinting=none',
    '--disable-lcd-text', '--autoplay-policy=no-user-gesture-required',
  ],
});

let errs = 0;
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') { errs++; console.error('[console]', m.text()); } });
  page.on('pageerror', (e) => { errs++; console.error('[pageerror]', e.message); });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(() => window.__ready);

  const meta = await page.evaluate(() => ({ frames: window.__frames || 900, fps: window.__fps || 30, bpm: window.__bpm || 120 }));
  const FRAMES = meta.frames;
  const FPS = meta.fps;
  console.log(`film ready: ${FRAMES} frames @ ${FPS}fps (${(FRAMES / FPS).toFixed(3)}s, ${meta.bpm} BPM)`);

  const targets = LIST
    ? LIST.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isFinite(n) && n >= 0 && n < FRAMES)
    : Array.from({ length: FRAMES }, (_, i) => i);

  const tStart = Date.now();
  let done = 0;
  for (const f of targets) {
    const outPath = path.join(OUT, `f_${String(f).padStart(5, '0')}.jpg`);
    if (!LIST && !FORCE && fs.existsSync(outPath) && fs.statSync(outPath).size > 4000) {
      done++;
      continue;
    }
    await page.evaluate((idx, fps) => window.__seek(idx / fps), f, FPS);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: QUALITY, clip: { x: 0, y: 0, width: W, height: H } });
    done++;
    if (done % 60 === 0 || done === targets.length) {
      const sec = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`captured ${done}/${targets.length} (frame ${f}, ${sec}s, errors=${errs})`);
    }
  }
} finally {
  await browser.close();
  server.close();
}
if (errs > 0) process.exit(2);
