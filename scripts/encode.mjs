#!/usr/bin/env node
// 广播级固定参数编码：BT.601 Full -> BT.709 Limited 色彩校正，严禁 -shortest 防掉帧。
// 用法：node scripts/encode.mjs [frames目录=render/frames] [音轨=_ref/audio.m4a] [输出=out/promo.mp4]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const frames = process.argv[2] || 'render/frames';
const audio = process.argv[3] || '_ref/audio.m4a';
const out = process.argv[4] || 'out/promo.mp4';

if (!fs.existsSync(frames)) { console.error('frames dir missing:', frames); process.exit(1); }
if (!fs.existsSync(audio)) { console.error('audio missing:', audio); process.exit(1); }
const n = fs.readdirSync(frames).filter((f) => /^f_\d{5}\.jpg$/.test(f)).length;
if (!n) { console.error('no frames in', frames); process.exit(1); }
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

const args = [
  '-y', '-framerate', '30',
  '-i', path.join(frames, 'f_%05d.jpg'),
  '-i', audio,
  '-map', '0:v', '-map', '1:a',
  // Puppeteer JPEG 为 full-range BT.601，必须校正为 BT.709 TV Limited，否则品牌主色变暗发闷
  '-vf', 'scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-r', '30',
  '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:a', 'aac', '-b:a', '256k',
  '-movflags', '+faststart',
  out,
];
console.log(`encoding ${n} frames + ${audio} -> ${out}`);
const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);
console.log('encoded ok:', out);
