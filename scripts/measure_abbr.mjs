#!/usr/bin/env node
// 标定 S16 穿越缩写字母的精确几何（字形包围盒、笔画内部中心点 flyOrigin、斜条位置）。
// 已修复原版 Bug：启动本地静态 HTTP 服务显式加载工程内的 @fontsource/noto-sans-sc/900.css
// 并 await document.fonts.load(...)，彻底杜绝裸机无系统字体导致的回退偏移。
//
// 用法：
//   node scripts/measure_abbr.mjs <ABBR> [--font-size 600] [--x 960] [--y 766] [--project <工程根>]
import { createRequire } from 'node:module';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';

const argv = process.argv.slice(2);
const abbr = argv[0];
if (!abbr || abbr.startsWith('--')) {
  console.error('usage: node scripts/measure_abbr.mjs <ABBR> [--font-size N] [--x N] [--y N] [--project <dir>]');
  process.exit(1);
}
const arg = (k, d) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : d; };
const FS = Number(arg('--font-size', 600));
const TX = Number(arg('--x', 960));
const TY = Number(arg('--y', 766));
const proj = path.resolve(arg('--project', process.cwd()));

let puppeteer;
try {
  const req = createRequire(path.join(proj, 'package.json'));
  puppeteer = req('puppeteer-core');
} catch (e) {
  console.error(`无法从 ${proj} 解析 puppeteer-core，请先在工程根目录运行 npm i 或指定 --project`);
  process.exit(1);
}

const cands = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
const exe = cands.find((c) => fs.existsSync(c));
if (!exe) { console.error('Chrome not found; set CHROME_PATH'); process.exit(1); }

const MIME = { '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.html': 'text/html; charset=utf-8' };
const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/node_modules/@fontsource/noto-sans-sc/900.css">
</head><body style="margin:0"><canvas id="c" width="1920" height="1080"></canvas></body></html>`;

const srv = await new Promise((resolve) => {
  const s = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/' || u === '/measure.html') {
      res.writeHead(200, { 'Content-Type': MIME['.html'] }).end(html);
      return;
    }
    const f = path.join(proj, path.normalize(decodeURIComponent(u)));
    if (!f.startsWith(proj) || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  s.listen(0, '127.0.0.1', () => resolve(s));
});

const browser = await puppeteer.launch({
  executablePath: exe,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none', '--disable-lcd-text'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${srv.address().port}/measure.html`, { waitUntil: 'load' });

const r = await page.evaluate(async (abbr, FS, TX, TY) => {
  await document.fonts.load(`900 ${FS}px "Noto Sans SC"`, abbr);
  await document.fonts.ready;
  const loaded = [...document.fonts].some((f) => f.family.includes('Noto Sans SC') && f.status === 'loaded');
  const g = document.getElementById('c').getContext('2d', { willReadFrequently: true });
  g.font = `900 ${FS}px "Noto Sans SC"`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1920, 1080);
  g.fillStyle = '#fff';
  g.fillText(abbr, TX, TY);

  const total = g.measureText(abbr).width;
  const ranges = [];
  for (let i = 0; i < abbr.length; i++) {
    const pre = g.measureText(abbr.slice(0, i)).width;
    ranges.push([TX - total / 2 + pre, TX - total / 2 + pre + g.measureText(abbr[i]).width]);
  }
  const mid = ranges[Math.floor(ranges.length / 2)];
  const x0 = Math.max(0, Math.round(mid[0]));
  const w = Math.max(1, Math.min(1920 - x0, Math.round(mid[1]) - x0));
  const img = g.getImageData(x0, 0, w, 1080).data;
  const on = (x, y) => x >= 0 && x < w && y >= 0 && y < 1080 && img[(y * w + x) * 4] > 128;

  let best = { len: 0, x: Math.floor(w / 2), y: Math.round(TY - FS * 0.35) };
  for (let x = 0; x < w; x++) {
    let run = 0, start = 0;
    for (let y = 0; y < 1080; y++) {
      if (on(x, y)) { if (!run) start = y; run++; }
      else { if (run > best.len) best = { len: run, x, y: Math.round(start + run / 2) }; run = 0; }
    }
    if (run > best.len) best = { len: run, x, y: Math.round(start + run / 2) };
  }
  let lx = best.x, rx = best.x;
  while (on(lx - 1, best.y)) lx--;
  while (on(rx + 1, best.y)) rx++;
  const strokeX = Math.round((lx + rx) / 2) + x0;

  return {
    fontLoaded: loaded,
    abbr, fontSize: FS, textX: TX, textY: TY, totalWidth: Math.round(total),
    ranges: ranges.map(([a, b]) => [Math.round(a), Math.round(b)]),
    strokePoint: [strokeX, best.y], strokeRun: best.len, strokeSpan: [lx + x0, rx + x0],
    bar: { x: -6.8, y: -130, w: 13.6, h: 260, r: 6.8, tx: Math.round(TX + total / 2 + 0.065 * FS), ty: Math.round(TY - 0.36 * FS), rot: -16 },
  };
}, abbr, FS, TX, TY);

await browser.close();
srv.close();

console.log(JSON.stringify(r, null, 2));
if (!r.fontLoaded) console.warn('警告：Noto Sans SC WebFont 未成功加载，请检查 node_modules/@fontsource/noto-sans-sc！');
console.log('\n// 粘贴进 film/js/copy.js 的 s16：');
console.log(`    fontSize: ${r.fontSize},`);
console.log(`    textX: ${r.textX},`);
console.log(`    textY: ${r.textY},`);
console.log(`    bar: { x: ${r.bar.x}, y: ${r.bar.y}, w: ${r.bar.w}, h: ${r.bar.h}, r: ${r.bar.r}, tx: ${r.bar.tx}, ty: ${r.bar.ty}, rot: ${r.bar.rot} },`);
console.log(`    flyOrigin: [${r.strokePoint[0]}, ${r.strokePoint[1]}],`);
