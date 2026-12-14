#!/usr/bin/env node
// 从主模板 template/（Keynote 6.0）快速创建新的科技 / AI 宣传片工程。
// 用法：node scripts/new_project.mjs <目标目录> [--assets <素材目录>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TPL = path.join(SKILL, 'template');

const argv = process.argv.slice(2);
const target = argv[0];
if (!target || target.startsWith('--')) {
  console.error('usage: node scripts/new_project.mjs <target-dir> [--assets <dir>]');
  process.exit(1);
}
const aIdx = argv.indexOf('--assets');
const assetsSrc = aIdx > -1 ? path.resolve(argv[aIdx + 1]) : null;

const OUT = path.resolve(target);
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) {
  console.error(`目标目录非空: ${OUT}`);
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });

function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      if (f === 'node_modules') continue;
      copy(path.join(src, f), path.join(dst, f));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

copy(TPL, OUT);
fs.mkdirSync(path.join(OUT, 'film/assets/seq'), { recursive: true });
fs.mkdirSync(path.join(OUT, '_ref'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'out'), { recursive: true });

if (assetsSrc && fs.existsSync(assetsSrc)) {
  for (const sub of ['img', 'seq']) {
    const from = path.join(assetsSrc, sub);
    if (!fs.existsSync(from)) continue;
    copy(from, path.join(OUT, 'film/assets', sub));
  }
  console.log('已复制预设素材:', assetsSrc);
}

console.log('工程已创建 (Keynote 6.0):', OUT);
console.log('后续步骤:');
console.log('  1. 采数溯源写 sources.md → 填 film/js/copy.js、data.js 与官方真实 SVG logopaths.js');
console.log('  2. 配乐与卡点二选一:');
console.log('     - 无版权默认配乐: python scripts/compose_audio.py --out <工程>/_ref/audio.m4a');
console.log('     - 任意音频/MP4自动卡点: python scripts/beat_sync.py <music.mp4|m4a> --dur 30 --out-audio <工程>/_ref/audio.m4a --out-beats-js <工程>/film/js/beats.js --out-spec <工程>/spec.json');
console.log('  3. (可选) 融合 AI-MP4 背景: python scripts/beat_cut_mp4.py extract --clip ai.mp4 --out-dir <工程>/film/assets/seq/tunnel --frames 60');
console.log('  4. cd <工程> && npm i && node render/capture.mjs → encode.mjs → qa.py');
