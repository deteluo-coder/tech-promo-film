#!/usr/bin/env python3
"""视频序列去重 + 严格单调向前重定时（彻底消除录屏/伪 50fps 重复帧卡顿）。

用法：
  python scripts/reseq.py --src <视频> --name hero --start 5.0 --dur 2.0 \
      --out film/assets/seq [--fps 30] [--src-fps 0] [--thr 0.45]
说明：--src-fps 传 0 时自动用 ffprobe 探测源视频原生帧率。
"""
import argparse
import os
import shutil
import subprocess

import numpy as np
from PIL import Image


def probe_fps(src: str) -> float:
    out = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0',
         '-show_entries', 'stream=r_frame_rate', '-of', 'default=nw=1:nk=1', src],
        capture_output=True, text=True, check=True).stdout.strip()
    if '/' in out:
        num, den = out.split('/')
        return float(num) / max(float(den), 1.0)
    return float(out or 30.0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--name', required=True)
    ap.add_argument('--start', type=float, required=True)
    ap.add_argument('--dur', type=float, required=True)
    ap.add_argument('--crop', default='scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080')
    ap.add_argument('--out', default='film/assets/seq')
    ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--src-fps', type=float, default=0.0)
    ap.add_argument('--thr', type=float, default=0.45)
    a = ap.parse_args()

    src_fps = a.src_fps if a.src_fps > 0 else probe_fps(a.src)
    tmp = os.path.join('.reseq_tmp', a.name)
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    vf = a.crop or 'null'
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-ss', str(a.start), '-t', str(a.dur),
        '-i', a.src, '-vf', vf, '-q:v', '2', os.path.join(tmp, 's_%04d.jpg')
    ], check=True)
    src_files = sorted(os.listdir(tmp))

    uniq = []
    prev = None
    for si, f in enumerate(src_files):
        im = np.asarray(Image.open(os.path.join(tmp, f)).convert('L').resize((240, 135)), dtype=np.float32)
        if prev is not None and float(np.abs(im - prev).mean()) < a.thr:
            continue
        prev = im
        uniq.append((si, f))

    n = min(int(round(a.dur * a.fps)), len(uniq))
    picks = []
    last = -1
    for k in range(n):
        target = k * src_fps / a.fps
        j = last + 1
        while j < len(uniq) - 1 and uniq[j][0] < target:
            j += 1
        j = min(j, len(uniq) - 1)
        picks.append(uniq[j][1])
        last = j

    d = os.path.join(a.out, a.name)
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    for i, f in enumerate(picks):
        shutil.copy(os.path.join(tmp, f), os.path.join(d, f'f_{i + 1:03d}.jpg'))
    shutil.rmtree('.reseq_tmp', ignore_errors=True)
    print(f'{a.name:<10s} src_fps={src_fps:.2f} src={len(src_files)} unique={len(uniq)} out={len(picks)}')
    print(f'→ 请将 {len(picks)} 回写至 film/js/data.js 的 SEQ.{a.name}.n')


if __name__ == '__main__':
    main()
