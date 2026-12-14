// Keynote 6.0 常量引擎 —— 零抖动像素锁定 + 动态节拍表 (beats.js) + 可选 AI-MP4 背景序列融合
// 换任何科技/AI 产品或任意卡点音乐：仅修改 data.js、copy.js、logopaths.js 与 beats.js，本引擎零改动！

import {
  C, MEDIA_BG, FLASH_OPEN, FLASH_CLIMAX, HERO_SPECS, MULTIMODAL, EFFORTS, BENCHMARKS, EXTRA_BENCH,
  COST_CMP, IDE_DEMO, BENTO, STACK_LAYERS, LINEAGE, TRIO, OUTRO_DOCK,
} from './data.js';
import { LOGO_PATHS, LOGO_W, LOGO_H, LOGO_FILL_RULE } from './logopaths.js';
import { COPY } from './copy.js';
import { BEATS } from './beats.js';

const gsap = window.gsap;
const FPS = BEATS.fps || 30;
const FRAMES = BEATS.frames || 900;
const DUR = BEATS.duration || (FRAMES / FPS);
const A = BEATS.acts;
const SVGNS = 'http://www.w3.org/2000/svg';

function hexToRgb(hex) {
  const h = String(hex || '#0E7C5B').replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(hexA, hexB, wA) {
  const a = hexToRgb(hexA), b = hexToRgb(hexB);
  return '#' + [0, 1, 2].map((i) => Math.round(a[i] * wA + b[i] * (1 - wA)).toString(16).padStart(2, '0')).join('');
}

const ACC_RGB = hexToRgb(C.accent);
const SOFT_RGB = hexToRgb(C.accentSoft);
const ACC_TINT = C.accentTint || mixHex(C.accentSoft, '#FFFFFF', 0.48);
const ACC_DEEP = C.accentDeep || mixHex(C.accent, '#040706', 0.16);

(function applyTheme() {
  const r = document.documentElement.style;
  if (C.paper) r.setProperty('--paper', C.paper);
  if (C.ink) r.setProperty('--ink', C.ink);
  if (C.dark) r.setProperty('--dark', C.dark);
  if (C.panel) r.setProperty('--panel', C.panel);
  if (C.surface) r.setProperty('--surface', C.surface);
  r.setProperty('--accent', C.accent);
  r.setProperty('--accent-soft', C.accentSoft);
  r.setProperty('--accent-tint', ACC_TINT);
  r.setProperty('--accent-deep', ACC_DEEP);
  document.title = `${COPY.nameCn} · Keynote 6.0`;
})();

const stage = document.getElementById('stage');
const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
const FRAMEJOBS = [];
const FONTJOBS = [];
const SEQ_CACHE = {};

/* 预加载可选 AI-MP4 背景序列（来自 beat_cut_mp4.py extract） */
async function preloadMediaBg() {
  if (!MEDIA_BG) return;
  const tasks = [];
  for (const key of Object.keys(MEDIA_BG)) {
    const spec = MEDIA_BG[key];
    if (!spec || !spec.dir || !spec.n) continue;
    const imgs = new Array(spec.n);
    SEQ_CACHE[key] = imgs;
    for (let i = 0; i < spec.n; i++) {
      tasks.push(new Promise((resolve) => {
        const im = new Image();
        im.onload = () => { imgs[i] = im; resolve(); };
        im.onerror = () => resolve();
        im.src = `${spec.dir}/f_${String(i + 1).padStart(4, '0')}.jpg`;
      }));
    }
  }
  if (tasks.length) await Promise.all(tasks);
}

function drawMediaOrSilk(ctx, u, mode, seqKey, progress) {
  const imgs = SEQ_CACHE[seqKey];
  if (imgs && imgs.length) {
    const idx = Math.min(imgs.length - 1, Math.max(0, Math.floor(progress * imgs.length)));
    const im = imgs[idx];
    if (im && im.complete && im.naturalWidth > 0) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(im, 0, 0, 1920, 1080);
      // 轻度品牌氛围润色层，保证前景排版清晰高级
      ctx.fillStyle = `rgba(${ACC_RGB.join(',')}, ${mode === 'tunnel' ? 0.18 : 0.24})`;
      ctx.fillRect(0, 0, 1920, 1080);
      return;
    }
  }
  drawSilkField(ctx, u, mode);
}

function add(parent, tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}
function svg(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function svgRoot(parent, vb, cls) {
  const s = svg('svg', { viewBox: vb }, parent);
  if (cls) s.setAttribute('class', cls);
  return s;
}

/* 严格整数帧场景开关（0 空帧、0 抖动、0 浮点边界竞争） */
function act(id, theme, t0, t1, fadeIn = 0) {
  const s = add(stage, 'div', `act ${theme}`);
  s.id = id;
  const f0 = Math.round(t0 * FPS);
  const f1 = Math.round(t1 * FPS);
  if (fadeIn > 0) {
    const fStart = Math.max(0, Math.round((t0 - fadeIn) * FPS));
    FRAMEJOBS.push((t) => {
      const f = Math.round(t * FPS);
      const vis = f >= fStart && (t1 >= DUR ? f <= f1 : f < f1);
      s.style.visibility = vis ? 'visible' : 'hidden';
      if (vis) {
        const u = Math.max(0, Math.min(1, (t - (t0 - fadeIn)) / fadeIn));
        s.style.opacity = u.toFixed(4);
      }
    });
  } else {
    s.style.opacity = '1';
    FRAMEJOBS.push((t) => {
      const f = Math.round(t * FPS);
      const vis = f >= f0 && (t1 >= DUR ? f <= f1 : f < f1);
      s.style.visibility = vis ? 'visible' : 'hidden';
    });
  }
  return s;
}

function topbar(parent, t0, indexStr, sectionStr) {
  const bar = add(parent, 'div', 'topbar');
  add(bar, 'div', 'left', `<i class="dot"></i><b>${COPY.nameCn}</b><span>/ ${sectionStr}</span>`);
  add(bar, 'div', 'right', `${indexStr} &nbsp;·&nbsp; ${COPY.brand}`);
  const rule = add(bar, 'div', 'rule');
  gsap.set(rule, { scaleX: 0.22 });
  tl.to(rule, { scaleX: 1, duration: 0.36, ease: 'power3.out' }, t0);
  return bar;
}

function renderOfficialLogo(parent, size, o = {}) {
  const s = svg('svg', { viewBox: `0 0 ${LOGO_W} ${LOGO_H}`, width: size, height: size, class: o.cls || 'brand-svg' }, parent);
  const fillRule = o.fillRule || LOGO_FILL_RULE || 'nonzero';
  const color = o.color || '#ffffff';
  const strokeW = o.strokeWidth ?? Math.max(0.28, LOGO_W * 0.016);
  const strokes = [];
  if (o.draw) {
    const sg = svg('g', { fill: 'none', stroke: color, 'stroke-width': strokeW, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
    LOGO_PATHS.forEach((d) => {
      strokes.push(svg('path', { d, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, sg));
    });
  }
  const fill = svg('path', { d: LOGO_PATHS.join(' '), fill: color, 'fill-rule': fillRule }, s);
  return { s, strokes, fill };
}

/* 丝滑参数化光学丝绸光场 */
function drawSilkField(ctx, u, mode = 'ribbon') {
  const W = 1920, H = 1080;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = C.dark || '#050708';
  ctx.fillRect(0, 0, W, H);

  const gr = ctx.createRadialGradient(W * 0.5, H * 0.5, 60, W * 0.5, H * 0.5, mode === 'tunnel' ? 1180 : 860);
  gr.addColorStop(0, `rgba(${SOFT_RGB.join(',')}, ${mode === 'tunnel' ? 0.60 : 0.24})`);
  gr.addColorStop(0.48, `rgba(${ACC_RGB.join(',')}, ${mode === 'tunnel' ? 0.28 : 0.10})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = `rgba(${SOFT_RGB.join(',')}, ${mode === 'tunnel' ? 0.14 : 0.07})`;
  ctx.lineWidth = 1;
  [260, 420, 580].forEach((r, idx) => {
    const rr = r + Math.sin(u * 0.9 + idx) * 10;
    ctx.beginPath(); ctx.arc(W * 0.5, H * 0.5, rr, 0, 6.283); ctx.stroke();
  });

  ctx.globalCompositeOperation = 'lighter';
  const lines = mode === 'tunnel' ? 28 : 20;
  for (let k = 0; k < lines; k++) {
    const f = k / (lines - 1);
    const yBase = H * (0.20 + f * 0.60);
    const amp = (mode === 'tunnel' ? 124 : 84) * (0.55 + 0.45 * Math.sin(f * Math.PI));
    const phase = u * (mode === 'tunnel' ? 1.85 : 1.05) + f * 2.3;
    const alpha = (mode === 'tunnel' ? (0.12 + 0.28 * Math.sin(f * Math.PI)) : (0.05 + 0.19 * Math.sin(f * Math.PI))) * (mode === 'outro' ? 0.85 : 1.0);
    ctx.strokeStyle = k % 3 === 0 ? `rgba(${SOFT_RGB.join(',')}, ${alpha.toFixed(3)})` : `rgba(224, 240, 234, ${(alpha * 0.78).toFixed(3)})`;
    ctx.lineWidth = k % 4 === 0 ? 1.8 : 1.05;
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 28) {
      const nx = x / W;
      const y = yBase + Math.sin(nx * 5.2 + phase) * amp + Math.cos(nx * 2.7 - phase * 0.7 + f * 3.1) * (amp * 0.44);
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 32; i++) {
    const px = ((i * 271.3 + u * (26 + (i % 5) * 10)) % (W + 80)) - 40;
    const py = ((i * 197.7 + Math.sin(u * 0.6 + i) * 24) % H + H) % H;
    const a = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(u * 1.8 + i * 1.7));
    ctx.fillStyle = i % 3 === 0 ? `rgba(${SOFT_RGB.join(',')}, ${a.toFixed(2)})` : `rgba(255,255,255,${(a * 0.7).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(px, py, i % 4 === 0 ? 2.1 : 1.3, 0, 6.283); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

/* 零抖动高密度科技闪卡构建器 */
function buildFlashSequence(parent, beats, frameLens, startFrame) {
  let curFrame = startFrame;
  beats.forEach((b, idx) => {
    const fLen = frameLens[idx] || 8;
    const f0 = curFrame;
    const f1 = curFrame + fLen;
    curFrame = f1;
    const t0 = f0 / FPS;
    const dur = fLen / FPS;

    const card = add(parent, 'div', `flash-card ${b.theme}`);
    const beatFill = add(add(card, 'div', 'fc-beatline'), 'i');
    add(card, 'div', 'fc-wm', b.wm || '');
    add(card, 'div', 'fc-corner', `<span>${String(idx + 1).padStart(2, '0')} / ${String(beats.length).padStart(2, '0')}</span><span>${COPY.nameCn.toUpperCase()} // ${Math.round(BEATS.bpm)} BPM</span>`);

    const inner = add(card, 'div', 'fc-inner');
    add(inner, 'div', 'fc-tag', b.tag);

    let animFn = null;
    if (b.kind === 'logo') {
      const row = add(inner, 'div', 'fc-logo-row');
      const lg = renderOfficialLogo(row, 168, { color: b.theme === 'light' ? (C.ink || '#0F1211') : '#ffffff' });
      add(row, 'div', 'fc-hero', b.hero);
      animFn = (u) => { lg.s.style.transform = `rotate(${(-14 + u * 14).toFixed(2)}deg)`; };
    } else if (b.kind === 'bar') {
      add(inner, 'div', `fc-hero ${b.cls || ''}`, b.hero);
      const bw = add(inner, 'div', 'fc-bar-wrap', '<div class="fc-bar"><i class="a"></i><i class="b"></i></div><div class="fc-bar-lbl"><span>922,000 INPUT TOKENS (87.8%)</span><span>128,000 OUTPUT (12.2%)</span></div>');
      const ba = bw.querySelector('.a'), bb = bw.querySelector('.b');
      animFn = (u) => {
        const e = 0.35 + 0.65 * (1 - Math.pow(1 - u, 2.2));
        ba.style.width = `${(87.8 * e).toFixed(1)}%`;
        bb.style.width = `${(12.2 * e).toFixed(1)}%`;
      };
    } else if (b.kind === 'wave') {
      add(inner, 'div', `fc-hero ${b.cls || ''}`, b.hero);
      const wv = add(inner, 'div', 'fc-wave');
      const baseHs = [18, 36, 58, 28, 66, 44, 72, 34, 62, 26, 52, 70, 38, 64, 30, 56, 74, 40, 58, 24, 48, 66, 32, 44, 22];
      const bars = baseHs.map((h) => { const el = add(wv, 'i'); el.style.height = `${h}px`; return el; });
      animFn = (u) => {
        bars.forEach((el, k) => {
          const h = Math.max(12, Math.min(74, baseHs[k] * (0.68 + 0.36 * Math.sin(u * 5.2 + k * 0.7))));
          el.style.height = `${h.toFixed(1)}px`;
        });
      };
    } else if (b.kind === 'meter') {
      add(inner, 'div', `fc-hero ${b.cls || ''}`, b.hero);
      const mf = add(inner, 'div', 'fc-meter', '<div class="fc-meter-tr"><i></i></div>').querySelector('i');
      animFn = (u) => { mf.style.width = `${(b.pct * (0.45 + 0.55 * (1 - Math.pow(1 - u, 2)))).toFixed(1)}%`; };
    } else if (b.kind === 'code') {
      const win = add(inner, 'div', 'fc-code-win');
      add(win, 'div', 'fc-code-hd', `<span>${b.file}</span><span>AUTONOMOUS DIFF · PASS</span>`);
      const body = add(win, 'div', 'fc-code-body');
      const lns = b.lines.map((lineStr, li) => { const d = add(body, 'div', li === 0 ? 'del' : 'add'); d.textContent = lineStr; return d; });
      animFn = (u) => { if (lns[2]) lns[2].style.opacity = String((0.45 + 0.55 * u).toFixed(2)); };
    } else if (b.kind === 'ring') {
      const rw = add(inner, 'div', 'fc-ring-wrap');
      const rsvg = svgRoot(rw, '0 0 340 340', 'fc-ring-svg');
      svg('circle', { cx: 170, cy: 170, r: 154, fill: 'none', stroke: 'rgba(15,18,17,0.12)', 'stroke-width': 10 }, rsvg);
      const arc = svg('circle', { cx: 170, cy: 170, r: 154, fill: 'none', stroke: C.accent, 'stroke-width': 10, 'stroke-dasharray': '320 968', 'stroke-linecap': 'round', transform: 'rotate(-90 170 170)' }, rsvg);
      add(rw, 'div', 'fc-hero mono', b.hero);
      animFn = (u) => { arc.setAttribute('stroke-dasharray', `${(360 + u * 540).toFixed(1)} 968`); };
    } else if (b.kind === 'cost') {
      add(inner, 'div', 'fc-hero mono', `${b.hero}<s>${b.old}</s>`);
      const rv = add(inner, 'div', 'fc-cost-bar', `
        <div class="fc-cost-row"><span>${COPY.nameCn}</span><div class="fc-cost-tr"><i class="win" style="width:9%"></i></div><span>${b.hero}</span></div>
        <div class="fc-cost-row"><span>Rival Flagship</span><div class="fc-cost-tr"><i class="rv" style="width:100%"></i></div><span>${b.old}</span></div>
      `).querySelector('.rv');
      animFn = (u) => { rv.style.width = `${(48 + 52 * u).toFixed(1)}%`; };
    } else if (b.kind === 'podium') {
      add(inner, 'div', 'fc-hero mono', b.hero);
      const pod = add(inner, 'div', 'fc-podium');
      const fills = b.bars.map(([nm, sc, win]) => {
        const r = add(pod, 'div', `fc-pod-row${win ? ' win' : ''}`, `<span>${nm}</span><div class="fc-pod-tr"><i></i></div><span>${sc.toFixed(1)}%</span>`);
        return { el: r.querySelector('i'), sc };
      });
      animFn = (u) => { fills.forEach(({ el, sc }) => { el.style.width = `${(sc * (0.45 + 0.55 * u)).toFixed(1)}%`; }); };
    } else {
      add(inner, 'div', `fc-hero ${b.cls || ''}`, b.hero);
    }

    add(inner, 'div', 'fc-sub', b.sub);
    if (b.chips && b.chips.length) {
      const cr = add(inner, 'div', 'fc-chips');
      b.chips.forEach((ch) => add(cr, 'span', null, ch));
    }

    const foot = add(card, 'div', 'fc-foot', `<span>${COPY.brand}</span>`);
    const prog = add(foot, 'div', 'fc-progress');
    for (let k = 0; k < beats.length; k++) add(prog, 'i', k <= idx ? 'on' : '');
    add(foot, 'span', null, COPY.releaseDate);

    FRAMEJOBS.push((t) => {
      const f = Math.round(t * FPS);
      const on = f >= f0 && f < f1;
      card.style.visibility = on ? 'visible' : 'hidden';
      if (on) {
        const u = Math.max(0, Math.min(1, (t - t0) / Math.max(dur, 0.01)));
        beatFill.style.width = `${(u * 100).toFixed(1)}%`;
        if (animFn) animFn(u);
      }
    });
  });
  return curFrame;
}

/* ================================================================ K01 精密光学快门 + 官方 Blossom */
{
  const [T0, T1] = A.k01;
  const D = T1 - T0;
  const s = act('k01', 'dark', T0, T1, 0);
  const cv = add(s, 'canvas');
  cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');
  FRAMEJOBS.push((t) => { if (t >= T0 - 0.04 && t <= T1 + 0.04) drawSilkField(ctx, t, 'ribbon'); });

  const hud = add(s, 'div', 'hud');
  add(hud, 'div', 'hud-row', `<span><b>●</b> ${COPY.k01.tl}</span><span>${COPY.k01.tr}</span>`);
  add(hud, 'div', 'hud-row', `<span>${COPY.k01.bl}</span><span>${COPY.k01.br}</span>`);

  const center = add(s, 'div', 'center');
  const rw = add(center, 'div', 'reticle-wrap');
  const ret = svgRoot(rw, '0 0 420 420', 'reticle');
  const ring1 = svg('circle', { cx: 210, cy: 210, r: 196, fill: 'none', stroke: 'rgba(16,185,129,0.28)', 'stroke-width': 1.2, 'stroke-dasharray': '8 10' }, ret);
  const ring2 = svg('circle', { cx: 210, cy: 210, r: 164, fill: 'none', stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1, 'stroke-dasharray': '36 22' }, ret);
  [[210, 4, 210, 24], [210, 396, 210, 416], [4, 210, 24, 210], [396, 210, 416, 210]].forEach(([x1, y1, x2, y2]) => {
    svg('line', { x1, y1, x2, y2, stroke: C.accentSoft, 'stroke-width': 1.6 }, ret);
  });

  const markBox = add(rw, 'div', 'mark-box');
  const logo = renderOfficialLogo(markBox, 236, { color: '#ffffff', draw: true });
  const meta = add(center, 'div', 'meta', `${COPY.brand} &nbsp;<b>·</b>&nbsp; ${COPY.releaseDate} &nbsp;<b>·</b>&nbsp; ${COPY.nameCn.toUpperCase()}`);
  const pills = add(center, 'div', 'k01-pills', '<span>1.05M CONTEXT</span><span>NATIVE AUDIO &amp; VIDEO</span><span>24H PERSISTENT</span>');

  const topSh = add(s, 'div', 'shutter top');
  const botSh = add(s, 'div', 'shutter bot');
  gsap.set(topSh, { y: -28 });
  gsap.set(botSh, { y: 28 });
  tl.to(topSh, { y: -545, duration: D * 0.24, ease: 'power3.out' }, T0);
  tl.to(botSh, { y: 545, duration: D * 0.24, ease: 'power3.out' }, T0);

  gsap.set(logo.fill, { opacity: 0 });
  gsap.set(markBox, { rotation: -24, transformOrigin: '50% 50%' });
  tl.to(logo.strokes, { attr: { 'stroke-dashoffset': 0 }, duration: D * 0.42, ease: 'power2.inOut' }, T0 + D * 0.06);
  tl.to(logo.fill, { opacity: 1, duration: D * 0.17, ease: 'power2.out' }, T0 + D * 0.48);
  tl.to(logo.strokes, { opacity: 0, duration: D * 0.14 }, T0 + D * 0.51);
  tl.to(markBox, { rotation: 0, duration: D * 0.92, ease: 'power2.out' }, T0 + D * 0.06);
  tl.to(ring1, { rotation: 40, svgOrigin: '210 210', duration: D, ease: 'none' }, T0);
  tl.to(ring2, { rotation: -52, svgOrigin: '210 210', duration: D, ease: 'none' }, T0);

  gsap.set([meta, pills], { opacity: 0, y: 12 });
  tl.to(meta, { opacity: 1, y: 0, duration: D * 0.17, ease: 'power2.out' }, T0 + D * 0.50);
  tl.to(pills, { opacity: 1, y: 0, duration: D * 0.16, ease: 'power2.out' }, T0 + D * 0.74);
}

/* ================================================================ K02 8 拍零抖动科技闪回 + 旗舰海报锁标 */
{
  const [T0, T1] = A.k02;
  const s = act('k02', 'light', T0, T1, 0);

  const hStartFrame = buildFlashSequence(s, FLASH_OPEN, BEATS.flashOpenFrames, Math.round(T0 * FPS));
  const hEndFrame = Math.round(T1 * FPS);
  const hStart = hStartFrame / FPS;
  const hDur = Math.max(0.4, T1 - hStart);

  const hs = add(s, 'div', 'hero-slam');
  topbar(hs, hStart, '01 / 10', 'KEYNOTE LAUNCH');
  const hmWrap = add(hs, 'div', 'hs-main');
  add(hmWrap, 'div', 'hs-tag', COPY.k02Hero.tag);
  const lock = add(hmWrap, 'div', 'hs-lock');
  const hm = add(lock, 'div', 'hs-mark');
  renderOfficialLogo(hm, 136, { color: C.ink || '#0F1211' });
  add(lock, 'div', 'hs-big', COPY.k02Hero.title);
  const rule = add(hmWrap, 'div', 'hs-rule');
  add(hmWrap, 'div', 'hs-sub', `<b>${COPY.k02Hero.subCn}</b><span>${COPY.k02Hero.subEn}</span>`);

  const dock = add(hs, 'div', 'hs-dock');
  const dockCells = HERO_SPECS.map((sp) => {
    const c = add(dock, 'div', 'hs-cell');
    add(c, 'div', 'hk', sp.k); add(c, 'div', 'hv', sp.v); add(c, 'div', 'hs', sp.s);
    return c;
  });

  FRAMEJOBS.push((t) => {
    const f = Math.round(t * FPS);
    const on = f >= hStartFrame && f < hEndFrame;
    hs.style.visibility = on ? 'visible' : 'hidden';
    if (on) {
      const litIdx = Math.min(3, Math.floor(((t - hStart) / hDur) * 4));
      dockCells.forEach((c, i) => c.classList.toggle('lit', i === litIdx));
    }
  });
  gsap.set(rule, { scaleX: 0.12 });
  tl.to(rule, { scaleX: 1, duration: Math.min(0.5, hDur * 0.4), ease: 'power3.out' }, hStart);
  gsap.set(hm, { rotation: -22, transformOrigin: '50% 50%' });
  tl.to(hm, { rotation: 0, duration: Math.min(1.0, hDur * 0.72), ease: 'power2.out' }, hStart);
}

/* ================================================================ K03 原生多模态融合棱镜 */
{
  const [T0, T1] = A.k03;
  const D = T1 - T0;
  const s = act('k03', 'dark', T0, T1, 0);
  topbar(s, T0, '02 / 10', 'NATIVE MULTIMODALITY');

  const cv = add(s, 'canvas');
  cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');

  const sv = svgRoot(s, '0 0 1920 1080', 'wires');
  const srcYs = [305, 445, 585, 725];
  const inCurves = srcYs.map((y, idx) => ({ p0: [488, y], p1: [615, y], p2: [625, 446 + idx * 46], p3: [742, 446 + idx * 46] }));
  const outCurves = [0, 1, 2, 3].map((idx) => ({ p0: [1158, 446 + idx * 46], p1: [1255, 446 + idx * 46], p2: [1270, 386 + idx * 88], p3: [1378, 386 + idx * 88] }));
  const wireEls = [...inCurves, ...outCurves].map((c) => {
    const d = `M ${c.p0[0]} ${c.p0[1]} C ${c.p1[0]} ${c.p1[1]}, ${c.p2[0]} ${c.p2[1]}, ${c.p3[0]} ${c.p3[1]}`;
    return svg('path', { d, fill: 'none', stroke: '#1F332B', 'stroke-width': 1.8, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, sv);
  });

  const hd = add(s, 'div', 'hd');
  add(hd, 'div', null, `<div class="k">${COPY.k03.k}</div><div class="t">${COPY.k03.t}</div>`);
  add(hd, 'div', 'hd-badge', 'NO TRANSCRIPT STITCHING · DIRECT TOKENIZER');

  const eqBars = [], filmCells = [];
  const srcs = add(s, 'div', 'srcs');
  const srcEls = MULTIMODAL.streams.map((st) => {
    const it = add(srcs, 'div', 'src-item');
    add(it, 'div', 'src-top', `<div class="lbl"><b>${st.name}</b><span>${st.desc}</span></div><div class="badge">${st.badge}</div>`);
    const vz = add(it, 'div', `src-viz ${st.viz}`);
    if (st.viz === 'film') { for (let i = 0; i < 8; i++) filmCells.push(add(vz, 'i')); }
    else if (st.viz === 'eq') { for (let i = 0; i < 16; i++) eqBars.push(add(vz, 'i')); }
    else if (st.viz === 'code') { ['GLSL', '→', 'METAL', 'AST', 'DIFF'].forEach((tok) => add(vz, 'span', null, tok)); }
    else { ['94%', '76%', '88%'].forEach((w) => { const l = add(vz, 'i'); l.style.width = w; }); }
    return it;
  });

  const prism = add(s, 'div', 'prism');
  const pring = add(prism, 'div', 'prism-ring');
  const orb = svgRoot(pring, '0 0 138 138', 'orb');
  svg('circle', { cx: 69, cy: 69, r: 64, fill: 'none', stroke: 'rgba(16,185,129,0.42)', 'stroke-width': 1.5, 'stroke-dasharray': '10 8' }, orb);
  const pm = add(pring, 'div', 'p-mark');
  renderOfficialLogo(pm, 82, { color: '#ffffff' });
  add(prism, 'div', 'p-num', MULTIMODAL.contextNum);
  add(prism, 'div', 'p-sub', MULTIMODAL.contextLabel);
  add(prism, 'div', 'p-cap', MULTIMODAL.contextSub);
  const ptags = add(prism, 'div', 'p-tags');
  MULTIMODAL.prismTags.forEach((tg) => add(ptags, 'span', null, tg));

  const outBox = add(s, 'div', 'out-box');
  add(outBox, 'div', 'oh', `<span>${MULTIMODAL.outHeader}</span><b>LIVE</b>`);
  const grid = add(outBox, 'div', 'tok-grid');
  const toks = [];
  for (let i = 0; i < 48; i++) toks.push(add(grid, 'div', 'tok'));
  const otags = add(outBox, 'div', 'out-tags');
  MULTIMODAL.outTags.forEach((tg) => add(otags, 'span', null, `▸ ${tg}`));
  add(outBox, 'div', 'out-foot', `<b>${MULTIMODAL.lvbench}</b><span>${MULTIMODAL.lvbenchLabel}</span>`);

  const tb = add(s, 'div', 'telebar');
  MULTIMODAL.telemetry.forEach((tm) => add(tb, 'div', 'tele-cell', `<span>${tm.k}</span><b>${tm.v}</b>`));

  wireEls.forEach((p, i) => {
    tl.to(p, { attr: { 'stroke-dashoffset': 0 }, duration: 0.34, ease: 'power2.out' }, T0 + (i % 4) * 0.04);
  });

  const bezierPt = (c, u) => {
    const m = 1 - u;
    return [
      m * m * m * c.p0[0] + 3 * m * m * u * c.p1[0] + 3 * m * u * u * c.p2[0] + u * u * u * c.p3[0],
      m * m * m * c.p0[1] + 3 * m * m * u * c.p1[1] + 3 * m * u * u * c.p2[1] + u * u * u * c.p3[1],
    ];
  };
  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    ctx.clearRect(0, 0, 1920, 1080);

    const hotIdx = Math.min(3, Math.floor((dt / D) * 4));
    srcEls.forEach((el, idx) => el.classList.toggle('hot', idx === hotIdx));

    eqBars.forEach((bar, i) => { bar.style.height = `${(5 + 16 * (0.5 + 0.5 * Math.sin(dt * 9.5 + i * 0.85))).toFixed(1)}px`; });
    const activeFrame = Math.floor(dt * 8) % filmCells.length;
    filmCells.forEach((fc, i) => { fc.style.background = i === activeFrame ? C.accentSoft : '#17231E'; });

    const drawPulse = (curves, speed, phaseOff) => {
      curves.forEach((c, idx) => {
        for (let k = 0; k < 2; k++) {
          const u = (dt * speed + idx * 0.21 + k * 0.5 + phaseOff) % 1.0;
          const [x, y] = bezierPt(c, u);
          const g = ctx.createRadialGradient(x, y, 0, x, y, 20);
          g.addColorStop(0, `rgba(${SOFT_RGB.join(',')}, 0.98)`);
          g.addColorStop(0.38, `rgba(${SOFT_RGB.join(',')}, 0.36)`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 20, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 6.283); ctx.fill();
        }
      });
    };
    drawPulse(inCurves, 1.15, 0);
    drawPulse(outCurves, 1.15, 0.38);
    pm.style.transform = `rotate(${(dt * 20).toFixed(2)}deg)`;
    orb.style.transform = `rotate(${(-dt * 28).toFixed(2)}deg)`;

    toks.forEach((el, i) => {
      const col = i % 8, row = Math.floor(i / 8);
      const actv = Math.sin(dt * 6.4 - col * 0.55 - row * 0.35);
      const on = actv > 0.12;
      el.style.background = on ? `rgba(${SOFT_RGB.join(',')}, ${(0.24 + 0.62 * Math.max(0, actv)).toFixed(2)})` : '#111A16';
      el.style.borderColor = on ? C.accentSoft : '#1C2822';
    });
  });
}

/* ================================================================ K04 5 档无过冲平滑旋钮 + 双轨示波器 */
{
  const [T0, T1] = A.k04;
  const D = T1 - T0;
  const s = act('k04', 'light', T0, T1, 0);
  topbar(s, T0, '03 / 10', 'REASONING EFFORT');

  const wrap = add(s, 'div', 'wrap');
  const dp = add(wrap, 'div', 'dial-panel');
  add(dp, 'div', 'dp-top', '<span>CONTROL / REASONING_EFFORT</span><b>5-TIER DETENT</b>');

  const dsvg = svgRoot(dp, '0 0 470 470', 'dial-svg');
  const CX = 235, CY = 235, R = 168;
  for (let i = 0; i <= 40; i++) {
    const rad = ((-210 + i * 6) * Math.PI) / 180;
    const major = i % 10 === 0;
    const r0 = major ? R - 18 : R - 9;
    svg('line', {
      x1: (CX + Math.cos(rad) * r0).toFixed(1), y1: (CY + Math.sin(rad) * r0).toFixed(1),
      x2: (CX + Math.cos(rad) * R).toFixed(1), y2: (CY + Math.sin(rad) * R).toFixed(1),
      stroke: major ? (C.ink || '#0F1211') : '#C6C8C3', 'stroke-width': major ? 2.6 : 1.2, 'stroke-linecap': 'round',
    }, dsvg);
  }
  ['LOW', 'MED', 'HIGH', 'XHIGH', 'MAX'].forEach((nm, idx) => {
    const rad = ((-210 + idx * 60) * Math.PI) / 180;
    const lbl = svg('text', {
      x: (CX + Math.cos(rad) * (R + 28)).toFixed(1), y: (CY + Math.sin(rad) * (R + 28) + 4).toFixed(1),
      'text-anchor': 'middle', 'font-family': 'JetBrains Mono', 'font-size': 12, 'font-weight': 700, fill: '#6F7370',
    }, dsvg);
    lbl.textContent = nm;
  });

  svg('circle', { cx: CX, cy: CY, r: 128, fill: '#F7F7F5', stroke: '#E4E5E0', 'stroke-width': 6 }, dsvg);
  const arcLen = 2 * Math.PI * 128;
  const activeArc = svg('circle', {
    cx: CX, cy: CY, r: 128, fill: 'none', stroke: C.accent, 'stroke-width': 6,
    'stroke-linecap': 'round', 'stroke-dasharray': `0 ${arcLen.toFixed(1)}`, transform: `rotate(-210 ${CX} ${CY})`,
  }, dsvg);
  svg('circle', { cx: CX, cy: CY, r: 102, fill: '#FFFFFF', stroke: '#E5E6E1', 'stroke-width': 1 }, dsvg);
  const needle = svg('g', { transform: `translate(${CX} ${CY})` }, dsvg);
  svg('line', { x1: 0, y1: 0, x2: 132, y2: 0, stroke: C.accent, 'stroke-width': 4.2, 'stroke-linecap': 'round' }, needle);
  svg('circle', { cx: 0, cy: 0, r: 11, fill: C.ink || '#0F1211' }, needle);
  svg('circle', { cx: 0, cy: 0, r: 4.5, fill: '#fff' }, needle);

  const readout = add(dp, 'div', 'dial-readout');
  const lvEl = add(readout, 'div', 'lv', EFFORTS[0].label);
  const descEl = add(readout, 'div', 'desc', EFFORTS[0].desc);
  const dpFoot = add(dp, 'div', 'dp-foot');
  const depthVal = add(dpFoot, 'div', 'dp-stat', '<span>COMPUTE DEPTH</span><b>22%</b>').querySelector('b');
  const latVal = add(dpFoot, 'div', 'dp-stat', '<span>PROFILE</span><b>ULTRA-LOW</b>').querySelector('b');

  const sp = add(wrap, 'div', 'scope-panel');
  const shd = add(sp, 'div', 'scope-hd');
  add(shd, 'div', 'k', COPY.k04.k); add(shd, 'div', 't', COPY.k04.t); add(shd, 'div', 'p', COPY.k04.p);
  const scv = add(add(sp, 'div', 'scope-box'), 'canvas');
  scv.width = 960; scv.height = 340;
  const sctx = scv.getContext('2d');
  const pillsBox = add(sp, 'div', 'pills');
  const pills = EFFORTS.map((e) => add(pillsBox, 'div', 'pill', e.label));
  const apiVal = add(sp, 'div', 'api-strip', '<span>{ "model": "gpt-6.3-astra", "reasoning": { "effort": <span class="val">"low"</span> } }</span><span class="tag">RESPONSES API</span>').querySelector('.val');

  const smoothStep = (dt) => {
    const segs = 4;
    const raw = Math.min(segs, Math.max(0, (dt / (D * 0.96)) * segs));
    const base = Math.floor(raw);
    const frac = raw - base;
    return Math.min(segs, base + (1 - Math.pow(1 - Math.min(1, frac / 0.55), 3)));
  };

  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    const fIdx = smoothStep(dt);
    const idx = Math.min(4, Math.round(fIdx));
    needle.setAttribute('transform', `translate(${CX} ${CY}) rotate(${(-210 + fIdx * 60).toFixed(2)})`);
    activeArc.setAttribute('stroke-dasharray', `${((fIdx / 4) * (240 / 360) * arcLen).toFixed(1)} ${arcLen.toFixed(1)}`);

    lvEl.textContent = EFFORTS[idx].label;
    descEl.textContent = EFFORTS[idx].desc;
    depthVal.textContent = EFFORTS[idx].depth;
    latVal.textContent = EFFORTS[idx].latency;
    apiVal.textContent = `"${EFFORTS[idx].id}"`;
    pills.forEach((el, k) => el.classList.toggle('on', k === idx));

    const W = 960, H = 340;
    sctx.clearRect(0, 0, W, H);
    sctx.strokeStyle = '#ECECE7'; sctx.lineWidth = 1;
    for (let x = 80; x < W; x += 80) { sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, H); sctx.stroke(); }
    for (let y = 60; y < H; y += 60) { sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(W, y); sctx.stroke(); }
    sctx.fillStyle = '#9BA09B'; sctx.font = '11px "JetBrains Mono", monospace';
    ['100%', '75%', '50%', '25%'].forEach((lb, k) => sctx.fillText(lb, 16, 48 + k * 66));

    const depth = 0.24 + (fIdx / 4) * 0.72;
    sctx.save(); sctx.setLineDash([5, 6]); sctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const env = Math.pow(Math.sin((x / W) * Math.PI), 0.72);
      const y = H - 32 - env * Math.min(0.98, depth + 0.14) * (H - 72);
      if (x === 0) sctx.moveTo(x, y); else sctx.lineTo(x, y);
    }
    sctx.strokeStyle = `rgba(${ACC_RGB.join(',')}, 0.28)`; sctx.lineWidth = 1.6; sctx.stroke(); sctx.restore();

    let peakX = W * 0.5, peakY = H;
    const drawWave = (close) => {
      sctx.beginPath();
      if (close) sctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) {
        const nx = x / W;
        const env = Math.pow(Math.sin(nx * Math.PI), 0.72);
        const sig = env * depth * (0.7 + 0.3 * Math.sin(nx * (7 + fIdx * 4.0) - dt * 6.4));
        const y = H - 32 - sig * (H - 72);
        if (!close && y < peakY) { peakY = y; peakX = x; }
        if (!close && x === 0) sctx.moveTo(x, y); else sctx.lineTo(x, y);
      }
      if (close) { sctx.lineTo(W, H); sctx.closePath(); }
    };
    drawWave(true);
    const g = sctx.createLinearGradient(0, 32, 0, H);
    g.addColorStop(0, `rgba(${ACC_RGB.join(',')}, 0.28)`); g.addColorStop(1, `rgba(${ACC_RGB.join(',')}, 0.01)`);
    sctx.fillStyle = g; sctx.fill();
    drawWave(false);
    sctx.strokeStyle = C.accent; sctx.lineWidth = 3.2; sctx.stroke();
    sctx.fillStyle = C.accent; sctx.beginPath(); sctx.arc(peakX, peakY, 5.5, 0, 6.283); sctx.fill();
    sctx.fillStyle = '#ffffff'; sctx.beginPath(); sctx.arc(peakX, peakY, 2.5, 0, 6.283); sctx.fill();
  });
}

/* ================================================================ K05 官方 Benchmark Pro + 11.4× 成本降维 */
{
  const [T0, T1] = A.k05;
  const D = T1 - T0;
  const s = act('k05', 'dark', T0, T1, 0);
  topbar(s, T0, '04 / 10', 'OFFICIAL EVALUATIONS');

  const grid = add(s, 'div', 'grid');
  const colL = add(grid, 'div', 'col-l');
  const head = add(colL, 'div', 'head');
  add(head, 'div', 'k', COPY.k05.k); add(head, 'div', 't', COPY.k05.t);

  const barRows = [];
  BENCHMARKS.forEach((grp, gi) => {
    const box = add(colL, 'div', 'b-group');
    add(box, 'div', 'b-title', `<span>${grp.name} · ${grp.cat}</span><span class="delta">${grp.delta}</span>`);
    grp.rows.forEach((r) => {
      const row = add(box, 'div', 'b-row' + (r.win ? ' win' : ''));
      add(row, 'div', 'nm', r.model);
      const fill = add(add(row, 'div', 'tr'), 'i');
      const val = add(row, 'div', 'val', '0.0%');
      barRows.push({ fill, val, score: r.score, win: r.win, start: gi * (D * 0.125) });
    });
  });

  const cc = add(grid, 'div', 'cost-card');
  add(cc, 'div', null, `
    <div class="ck">${COST_CMP.k}</div><div class="ct">${COST_CMP.title}</div>
    <div class="cost-badges">
      <div class="cost-badge"><span>EFFICIENCY RATIO</span><b>${COST_CMP.mult}</b></div>
      <div class="cost-badge"><span>COST REDUCTION</span><b>${COST_CMP.savedPct}</b></div>
    </div>
  `);
  const ch = add(cc, 'div', 'cost-hero');
  const pEl = add(ch, 'div', 'price', `$${COST_CMP.rivalCost.toFixed(2)}`);
  add(ch, 'div', 'unit', COST_CMP.unit);
  const cbars = add(cc, 'div', 'cost-bars');
  const caFill = add(cbars, 'div', 'cb a', `<div class="cl"><b>${COST_CMP.astraLabel}</b><b>$${COST_CMP.astraCost.toFixed(2)}</b></div><div class="bt"><i></i></div>`).querySelector('i');
  const cbFill = add(cbars, 'div', 'cb b', `<div class="cl"><span>${COST_CMP.rivalLabel}</span><span>$${COST_CMP.rivalCost.toFixed(2)}</span></div><div class="bt"><i></i></div>`).querySelector('i');
  add(cc, 'div', 'cost-foot', COST_CMP.foot);

  const ex = add(s, 'div', 'extra-strip');
  EXTRA_BENCH.forEach((eb) => add(ex, 'div', 'ex-cell', `<span>${eb.k}</span><b>${eb.v}</b>`));

  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    barRows.forEach((b) => {
      const u = Math.max(0, Math.min(1, (dt - b.start) / (D * 0.36)));
      const e = 0.22 + 0.78 * (1 - Math.pow(1 - u, 3));
      b.fill.style.width = `${(b.score * e).toFixed(2)}%`;
      b.val.textContent = `${(b.score * e).toFixed(1)}%`;
      if (b.win) b.fill.style.setProperty('--shimmer', `${(((dt * 380) % 720) - 140).toFixed(1)}px`);
    });
    const uRival = Math.max(0, Math.min(1, dt / (D * 0.24)));
    cbFill.style.width = `${((1 - Math.pow(1 - uRival, 3)) * 100).toFixed(1)}%`;
    const uDrop = Math.max(0, Math.min(1, (dt - D * 0.21) / (D * 0.52)));
    const eDrop = 1 - Math.pow(1 - uDrop, 3);
    pEl.textContent = `$${(COST_CMP.rivalCost + (COST_CMP.astraCost - COST_CMP.rivalCost) * eDrop).toFixed(2)}`;
    const minPct = Math.max(8.8, (COST_CMP.astraCost / COST_CMP.rivalCost) * 100);
    caFill.style.width = `${(100 - (100 - minPct) * eDrop).toFixed(1)}%`;
  });
}

/* ================================================================ K06 24h 完整自治工作台 */
{
  const [T0, T1] = A.k06;
  const D = T1 - T0;
  const s = act('k06', 'dark', T0, T1, 0);
  topbar(s, T0, '05 / 10', 'PERSISTENT AUTONOMY');

  const sh = add(s, 'div', 'shell');
  const cb = add(sh, 'div', 'clockbar');
  add(cb, 'div', 'ctag', IDE_DEMO.clockTag);
  const tr = add(cb, 'div', 'track');
  const trFill = add(tr, 'div', 'fill');
  const trKnob = add(tr, 'div', 'knob');
  const tmEl = add(cb, 'div', 'time', '00:00:00');

  const ig = add(sh, 'div', 'ide-grid');
  const exp = add(ig, 'div', 'explorer');
  add(exp, 'div', 'exp-hd', 'WORKSPACE / SHADERS');
  const expList = add(exp, 'div', 'exp-list');
  const expItems = IDE_DEMO.files.map((f) => add(expList, 'div', 'exp-item' + (f.active ? ' on' : ''), `<span>${f.name}</span><span class="tg">${f.tag}</span>`));
  const suiteVal = add(exp, 'div', 'exp-foot', '<span>SHADER SUITE</span><b>0 / 142</b>').querySelector('b');

  const edCol = add(ig, 'div', 'editor-col');
  const ed = add(edCol, 'div', 'editor');
  add(ed, 'div', 'ed-tab', `<b>${IDE_DEMO.file}</b><span>${IDE_DEMO.meta}</span>`);
  const eb = add(ed, 'div', 'ed-body');
  const lineEls = IDE_DEMO.lines.map(([type, no, code]) => {
    const ln = add(eb, 'div', `ln ${type}`);
    add(ln, 'span', 'no', no);
    const cd = add(ln, 'span', 'cd');
    cd.textContent = code;
    return ln;
  });

  const term = add(edCol, 'div', 'term');
  add(term, 'div', 'term-hd', '<span>AUTONOMOUS TEST RUNNER / LIVE LOGS</span><b>CODEX PERSISTENT</b>');
  const tb = add(term, 'div', 'term-body');
  const logEls = IDE_DEMO.logs.map((lg) => add(tb, 'div', 'log-ln', `<span class="ts">[${lg.ts}]</span><span class="tg">${lg.tag}</span><span class="ms">${lg.msg}</span>`));

  const lc = add(ig, 'div', 'loop-col');
  const stCards = IDE_DEMO.stages.map((st) => {
    const c = add(lc, 'div', 'st-card');
    add(c, 'div', 'sk', st.k); add(c, 'div', 'st', st.t); add(c, 'div', 'sd', st.d);
    return c;
  });

  const lineStep = (D * 0.85) / Math.max(1, lineEls.length);
  lineEls.forEach((ln, i) => {
    if (i === 0) gsap.set(ln, { opacity: 1 });
    else tl.to(ln, { opacity: 1, duration: 0.12 }, T0 + i * lineStep);
  });

  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    const p = Math.min(1, dt / Math.max(0.1, D - 0.03));
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const pct = (e * 100).toFixed(2) + '%';
    trFill.style.width = pct; trKnob.style.left = pct;
    const totalSec = Math.round(e * 24 * 3600);
    tmEl.textContent = `${String(Math.floor(totalSec / 3600)).padStart(2, '0')}:${String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;
    suiteVal.textContent = `${Math.round(e * 142)} / 142`;

    const activeStage = Math.min(3, Math.floor((dt / D) * 4));
    stCards.forEach((c, idx) => c.classList.toggle('on', idx <= activeStage));
    logEls.forEach((lg, idx) => lg.classList.toggle('on', idx <= activeStage));
    expItems.forEach((it, idx) => it.classList.toggle('on', idx === Math.min(expItems.length - 1, Math.floor(e * expItems.length))));
    const curLine = Math.min(lineEls.length - 1, Math.floor(dt / lineStep));
    lineEls.forEach((ln, idx) => ln.classList.toggle('active', idx === curLine));
  });
}

/* ================================================================ K07 Pre-Drop 空间穿越（支持可选 AI-MP4 背景序列！） */
{
  const [T0, T1] = A.k07;
  const D = T1 - T0;
  const s = act('k07', 'dark', T0, T1, 0);
  const fly = add(s, 'div', 'fly');
  fly.style.perspectiveOrigin = `${COPY.k07Tunnel.flyOrigin[0]}px ${COPY.k07Tunnel.flyOrigin[1]}px`;

  const far = add(fly, 'div', 'far');
  const fcv = add(far, 'canvas');
  fcv.width = 1920; fcv.height = 1080;
  const fctx = fcv.getContext('2d');
  FRAMEJOBS.push((t) => {
    if (t >= T0 - 0.04 && t <= T1 + 0.04) {
      drawMediaOrSilk(fctx, t - T0 + 2.0, 'tunnel', 'tunnel', Math.max(0, Math.min(1, (t - T0) / D)));
    }
  });

  const midZ = add(fly, 'div', 'mid-z');
  add(midZ, 'div', 'mid-top', COPY.k07Tunnel.preLabel);
  const mc = add(midZ, 'div', 'mid-chips');
  COPY.k07Tunnel.hudChips.forEach((ch) => add(mc, 'span', null, ch));

  const nearWrap = add(fly, 'div', 'near');
  const near = svgRoot(nearWrap, '0 0 1920 1080');
  const defs = svg('defs', null, near);
  const mask = svg('mask', { id: 'astra-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1920, height: 1080 }, defs);
  svg('rect', { x: -4000, y: -4000, width: 9920, height: 9080, fill: '#fff' }, mask);
  const hole = svg('text', {
    x: COPY.k07Tunnel.textX, y: COPY.k07Tunnel.textY, 'text-anchor': 'middle',
    'font-family': 'Noto Sans SC', 'font-weight': 900, 'font-size': COPY.k07Tunnel.fontSize, fill: '#000',
  }, mask);
  hole.textContent = COPY.abbr;
  svg('rect', { x: -4000, y: -4000, width: 9920, height: 9080, fill: ACC_DEEP, mask: 'url(#astra-mask)' }, near);

  gsap.set(midZ, { z: 80, opacity: 0.92, transformOrigin: '960px 540px' });
  tl.to(midZ, { z: 1020, opacity: 0, duration: D * 0.68, ease: 'power2.in' }, T0 + D * 0.1);

  gsap.set(nearWrap, { z: -40, opacity: 1, transformOrigin: '960px 540px' });
  gsap.set(far, { z: -900, scale: 1.75, transformOrigin: '960px 540px' });
  tl.to(nearWrap, { z: 120, duration: D * 0.5, ease: 'none' }, T0);
  tl.to(far, { z: -830, duration: D * 0.5, ease: 'none' }, T0);
  tl.to(nearWrap, { z: 1180, duration: D * 0.41, ease: 'power2.in' }, T0 + D * 0.5);
  tl.to(nearWrap, { opacity: 0, duration: D * 0.07, ease: 'none' }, T0 + D * 0.86);
  tl.to(far, { z: -690, duration: D * 0.48, ease: 'power2.in' }, T0 + D * 0.5);
}

/* ================================================================ K08 DROP BAR 1 · 6 格富内联微图 Bento 矩阵 */
{
  const [T0, T1] = A.k08;
  const D = T1 - T0;
  const s = act('k08', 'light', T0, T1, 0);
  topbar(s, T0, '06 / 10', 'SPECIFICATIONS');

  const bento = add(s, 'div', 'bento');
  const dynVals = [], glints = [];
  let splitA = null, splitB = null, filmItems = [];

  BENTO.forEach((item, i) => {
    const t = add(bento, 'div', `tile c${i + 1}${item.style ? ' ' + item.style : ''}`);
    add(t, 'div', 'tk', item.k);
    const mid = add(t, 'div', null);
    const tv = add(mid, 'div', String(item.v).length >= 6 ? 'tv sm' : 'tv', `${item.v}${item.u ? `<small>${item.u}</small>` : ''}`);
    if (item.num != null) dynVals.push({ el: tv, item, delay: i * 0.05 });

    const vz = add(mid, 'div', 'viz-box');
    if (item.viz === 'splitBar') {
      const sb = add(vz, 'div', 'split-bar', '<i class="a"></i><i class="b"></i>');
      splitA = sb.querySelector('.a'); splitB = sb.querySelector('.b');
      add(vz, 'div', 'split-lbl', '<span>INPUT 922K (87.8%)</span><span>OUTPUT 128K (12.2%)</span>');
    } else if (item.viz === 'filmstrip') {
      const fs = add(vz, 'div', 'filmstrip');
      for (let k = 0; k < 10; k++) filmItems.push(add(fs, 'i'));
    } else if (item.viz === 'tier3x') {
      add(vz, 'div', 'tier3x', '<span style="height:18px">1×</span><span style="height:31px">2×</span><span class="hi" style="height:46px">3×</span>');
    } else if (item.viz === 'pricing') {
      add(vz, 'div', 'price-pills', '<div><span>INPUT</span><b>$8 / 1M</b></div><div><span>OUTPUT</span><b>$40 / 1M</b></div>');
    } else if (item.viz === 'miniBars') {
      add(vz, 'div', 'mini-bars', `
        <div class="mb-row"><span>DeepFinance</span><div class="mb-tr"><i style="width:64.7%"></i></div><span>64.7%</span></div>
        <div class="mb-row sub"><span>FrontierCode</span><div class="mb-tr"><i style="width:48.4%"></i></div><span>48.4%</span></div>
        <div class="mb-row sub"><span>Harvey Legal</span><div class="mb-tr"><i style="width:17.5%"></i></div><span>17.5%</span></div>
      `);
    } else if (item.viz === 'safetyMatrix') {
      add(vz, 'div', 'safe-mat', `
        <div class="sm-row crit"><span>CYBERSECURITY</span><b>CRITICAL</b></div>
        <div class="sm-row"><span>BIO / CHEM</span><b>HIGH</b></div>
        <div class="sm-row"><span>SELF-IMPROVEMENT</span><b>HIGH</b></div>
      `);
    }
    add(t, 'div', null, `<div class="tt">${item.t}</div><div class="ts">${item.s}</div>`);
    glints.push(add(t, 'div', 'glint'));
  });

  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    dynVals.forEach(({ el, item, delay }) => {
      const u = Math.max(0, Math.min(1, (dt - delay) / (D * 0.32)));
      const e = 0.35 + 0.65 * (1 - Math.pow(1 - u, 3));
      el.innerHTML = `${(item.num * e).toFixed(item.dec)}${item.suf || ''}${item.u ? `<small>${item.u}</small>` : ''}`;
    });
    if (splitA && splitB) {
      const es = 0.32 + 0.68 * (1 - Math.pow(1 - Math.min(1, dt / (D * 0.36)), 3));
      splitA.style.width = `${(87.8 * es).toFixed(1)}%`;
      splitB.style.width = `${(12.2 * es).toFixed(1)}%`;
    }
    const litCount = Math.min(filmItems.length, Math.floor((dt / (D * 0.58)) * filmItems.length) + 2);
    filmItems.forEach((f, idx) => f.classList.toggle('on', idx < litCount));
    glints.forEach((g, idx) => {
      const ug = (dt - D * 0.22 - idx * 0.14) / 0.62;
      g.style.transform = `translateX(${(ug < 0 ? -125 : ug > 1 ? 140 : -125 + ug * 265).toFixed(1)}%)`;
    });
  });
}

/* ================================================================ K09 DROP BAR 2 · CSS 3D 等距四层架构 */
{
  const [T0, T1] = A.k09;
  const D = T1 - T0;
  const s = act('k09', 'dark', T0, T1, 0);
  topbar(s, T0, '07 / 10', 'SYSTEM ARCHITECTURE');

  const cv = add(s, 'canvas');
  cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');

  const hd = add(s, 'div', 'hd');
  add(hd, 'div', 'k', COPY.k09Arch.k); add(hd, 'div', 't', COPY.k09Arch.t);

  const iso = add(s, 'div', 'iso-stage');
  const rot = add(iso, 'div', 'iso-rot');
  const plates = STACK_LAYERS.map((ly, i) => {
    const p = add(rot, 'div', 'plate' + (i === STACK_LAYERS.length - 1 ? ' top' : ''));
    add(p, 'div', 'pl-top', `<span class="pl-no">${ly.no}</span><span class="pl-met">${ly.metric}</span>`);
    const pg = add(p, 'div', 'pl-grid');
    ly.chips.forEach((ch) => add(pg, 'span', null, ch));
    add(p, 'div', 'pl-nm', ly.short);
    return p;
  });

  const coBox = add(s, 'div', 'callouts');
  const cos = [...STACK_LAYERS].reverse().map((ly) => {
    const c = add(coBox, 'div', 'co');
    add(c, 'div', 'co-hd', `<span class="ck">${ly.no} · ${ly.short}</span><span class="cm">${ly.metric}</span>`);
    add(c, 'div', 'ct', ly.title); add(c, 'div', 'cd', ly.desc);
    return c;
  });
  add(s, 'div', 'footbar', `<span>${COPY.k09Arch.footL}</span><span>${COPY.k09Arch.footR}</span>`);

  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    const p = Math.min(1, dt / D);
    ctx.clearRect(0, 0, 1920, 1080);

    [360, 480, 620, 740].forEach((x, idx) => {
      ctx.strokeStyle = `rgba(${SOFT_RGB.join(',')}, 0.14)`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, 260); ctx.lineTo(x, 860); ctx.stroke();
      const y = 840 - ((p * 1.8 + idx * 0.27) % 1.0) * 560;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 22);
      g.addColorStop(0, `rgba(${SOFT_RGB.join(',')}, 0.85)`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, 6.283); ctx.fill();
    });

    rot.style.transform = `rotateX(${(60 - p * 4).toFixed(2)}deg) rotateZ(${(-44 + p * 12).toFixed(2)}deg)`;
    const rise = 1 - Math.pow(1 - Math.min(1, p / 0.55), 3);
    plates.forEach((pl, i) => {
      const baseZ = -115 + i * 98;
      pl.style.transform = `translateZ(${(-55 + (baseZ + 55) * rise + p * 14).toFixed(1)}px)`;
    });
    const activeTopIdx = 3 - Math.min(3, Math.floor(p * 4));
    cos.forEach((c, idx) => c.classList.toggle('hi', idx === activeTopIdx));
  });
}

/* ================================================================ K10 DROP BAR 3 · 瑞士游标卡尺演进轴 */
{
  const [T0, T1] = A.k10;
  const D = T1 - T0;
  const s = act('k10', 'light', T0, T1, 0);
  topbar(s, T0, '08 / 10', 'LINEAGE');

  const hrow = add(s, 'div', 'hd-row');
  add(hrow, 'div', 'hd', `<div class="k">${COPY.k10Lineage.k}</div><div class="t">${COPY.k10Lineage.t}</div>`);
  add(hrow, 'div', 'pace-card', `<b>${COPY.k10Lineage.paceNum}</b><span>${COPY.k10Lineage.paceSub}</span>`);

  const badge = add(s, 'div', 'readout-badge', '2026.09.03');
  add(s, 'div', 'needle');
  const track = add(add(s, 'div', 'vernier-win'), 'div', 'vernier-track');
  add(track, 'div', 'v-axis');
  for (let x = 0; x <= 3800; x += 24) {
    const tk = add(track, 'div', 'v-tick');
    tk.style.left = `${x}px`; tk.style.height = x % 120 === 0 ? '26px' : '12px';
  }
  const positions = [960, 1780, 2600];
  LINEAGE.forEach((m, i) => {
    const nd = add(track, 'div', 'v-node' + (i === LINEAGE.length - 1 ? ' last' : ''));
    nd.style.left = `${positions[i]}px`;
    add(nd, 'div', 'dot');
    const card = add(nd, 'div', 'v-card');
    add(card, 'div', 'v-meta', `<b>${m.ver}</b><span>${m.date}</span>`);
    add(card, 'div', 'v-nm', m.name); add(card, 'div', 'v-ds', m.desc);
    const tg = add(card, 'div', 'v-tags');
    m.tags.forEach((tag) => add(tg, 'span', null, tag));
  });
  add(s, 'div', 'summary-strip', `<span>${COPY.k10Lineage.footL}</span><b>${COPY.k10Lineage.footR}</b>`);

  const startDay = new Date('2026-09-03T00:00:00Z').getTime();
  const endDay = new Date('2026-12-11T00:00:00Z').getTime();
  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const p = Math.max(0, Math.min(1, (t - T0) / D));
    const e = 1 - Math.pow(1 - p, 2.25);
    track.style.transform = `translateX(${(120 - (positions[2] - 960 + 120) * e).toFixed(1)}px)`;
    const ts = new Date(startDay + (endDay - startDay) * e);
    badge.textContent = p > 0.88 ? '2026.12.11 · NOW' : `${ts.getUTCFullYear()}.${String(ts.getUTCMonth() + 1).padStart(2, '0')}.${String(ts.getUTCDate()).padStart(2, '0')}`;
  });
}

/* ================================================================ K11 DROP BAR 4 · 精神三拍 */
{
  const [T0, T1] = A.k11;
  const D = T1 - T0;
  const s = act('k11', 'dark', T0, T1, 0);
  const cv = add(s, 'canvas');
  cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');
  FRAMEJOBS.push((t) => {
    if (t >= T0 - 0.04 && t <= T1 + 0.04) {
      drawMediaOrSilk(ctx, t - T0 + 6.0, 'tunnel', 'trio', Math.max(0, Math.min(1, (t - T0) / D)));
    }
  });
  add(s, 'div', 'veil');
  add(s, 'div', 'frame-box');

  const totalW = TRIO.reduce((acc, it) => acc + (it.weight || 1), 0);
  let curT = T0;
  TRIO.forEach((item) => {
    const segDur = D * ((item.weight || 1) / totalW);
    const f0 = Math.round(curT * FPS);
    const f1 = Math.round((curT + segDur) * FPS);
    curT += segDur;
    const d = add(s, 'div', 'trio');
    add(d, 'div', 'no-wm', item.no); add(d, 'div', 'cn', item.cn); add(d, 'div', 'en', item.en);
    const ch = add(d, 'div', 'chips');
    item.chips.forEach((c) => add(ch, 'span', null, c));
    FRAMEJOBS.push((t) => { const f = Math.round(t * FPS); d.style.visibility = (f >= f0 && f < f1) ? 'visible' : 'hidden'; });
  });
  const pf = add(add(s, 'div', 'prog'), 'i');
  tl.to(pf, { width: '100%', duration: D, ease: 'none' }, T0);
}

/* ================================================================ K12 DROP BAR 5 · 4 拍稳重终极数据回闪 */
{
  const [T0, T1] = A.k12;
  const s = act('k12', 'dark', T0, T1, 0);
  buildFlashSequence(s, FLASH_CLIMAX, BEATS.flashClimaxFrames, Math.round(T0 * FPS));
}

/* ================================================================ K13 旗舰终版落幕 + 4 列发布信息坞 */
{
  const [T0, T1] = A.k13;
  const D = T1 - T0;
  const s = act('k13', 'dark', T0, T1, 0);
  const cv = add(s, 'canvas');
  cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');
  FRAMEJOBS.push((t) => {
    if (t >= T0 - 0.04 && t <= T1 + 0.04) {
      drawMediaOrSilk(ctx, t - T0 + 10.0, 'outro', 'outro', Math.max(0, Math.min(1, (t - T0) / D)));
    }
  });
  add(s, 'div', 'veil');

  const out = add(s, 'div', 'outro');
  const lk = add(out, 'div', 'lock');
  const mw = add(lk, 'div', 'mark-wrap');
  const halo = svgRoot(mw, '0 0 204 204', 'mark-halo');
  svg('circle', { cx: 102, cy: 102, r: 96, fill: 'none', stroke: 'rgba(16,185,129,0.38)', 'stroke-width': 1.2, 'stroke-dasharray': '10 10' }, halo);
  svg('circle', { cx: 102, cy: 102, r: 82, fill: 'none', stroke: 'rgba(255,255,255,0.14)', 'stroke-width': 1 }, halo);
  const mk = add(mw, 'div', 'mark');
  renderOfficialLogo(mk, 144, { color: '#ffffff' });

  const tx = add(lk, 'div', 'tx');
  add(tx, 'div', 'cn', COPY.nameCn); add(tx, 'div', 'en', COPY.nameEn);
  const sep = add(out, 'div', 'sep');
  const av = add(out, 'div', 'avail', COPY.k13Outro.avail);

  const dock = add(s, 'div', 'dock');
  const dockCells = OUTRO_DOCK.map((dc) => add(dock, 'div', 'dock-cell', `<span>${dc.k}</span><b>${dc.v}</b>`));

  const beat = BEATS.beatSec || 0.5;
  gsap.set(mk, { rotation: -24, transformOrigin: '50% 50%' });
  tl.to(mk, { rotation: 0, duration: Math.min(1.5, D * 0.4), ease: 'power2.out' }, T0);
  tl.to(halo, { rotation: 64, transformOrigin: '50% 50%', duration: D, ease: 'none' }, T0);
  gsap.set(sep, { scaleX: 0.15 });
  tl.to(sep, { scaleX: 1, duration: beat, ease: 'power3.out' }, T0 + beat);
  gsap.set(av, { opacity: 0.35 });
  tl.to(av, { opacity: 1, duration: beat * 0.8, ease: 'power2.out' }, T0 + beat);
  dockCells.forEach((c, i) => {
    gsap.set(c, { opacity: 0.25 });
    tl.to(c, { opacity: 1, duration: beat * 0.64, ease: 'power2.out' }, T0 + beat * (i + 1));
  });
  FRAMEJOBS.push((t) => {
    if (t < T0 - 0.04 || t > T1 + 0.04) return;
    const dt = Math.max(0, t - T0);
    const lit = Math.min(3, Math.floor(Math.max(0, dt - beat) / beat));
    dockCells.forEach((c, i) => c.classList.toggle('lit', dt >= beat && i <= lit));
  });
}

/* ------------------------------------------------------------------ 确定性主控协议 */
async function loadFonts() {
  const txt = document.body.textContent + COPY.abbr + COPY.nameEn + ' 0123456789%·—$./×★▸●←→';
  const fams = [
    '900 120px "Noto Serif SC"', '600 40px "Noto Serif SC"', '400 32px "Noto Serif SC"',
    '900 120px "Noto Sans SC"', '700 40px "Noto Sans SC"', '500 32px "Noto Sans SC"', '400 32px "Noto Sans SC"',
    '700 40px "JetBrains Mono"', '500 24px "JetBrains Mono"', '400 24px "JetBrains Mono"',
  ];
  await Promise.all(fams.map((f) => document.fonts.load(f, txt).catch(() => null)));
  await document.fonts.ready;
}

window.__seek = (t) => {
  const clamped = Math.max(0, Math.min(DUR, t));
  tl.time(clamped, false);
  for (const fn of FRAMEJOBS) fn(clamped);
};
window.__duration = DUR;
window.__frames = FRAMES;
window.__fps = FPS;
window.__bpm = BEATS.bpm || 120;

window.__ready = (async () => {
  await Promise.all([loadFonts(), preloadMediaBg()]);
  for (const fn of FONTJOBS) fn();
  window.__seek(0);
  return true;
})();
