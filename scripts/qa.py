#!/usr/bin/env python3
"""成片硬性回归 QA 门禁。

已修复原版高危 Bug：分离外层 failures 列表与序列重复帧 seq_dups 列表，避免后者覆盖前者导致错误漏检。

用法：
  python scripts/qa.py <成片.mp4> [--sheet qa_sheet.jpg] [--spec assets/reference/spec.json]
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

FPS = 30
FRAMES = 1165
DUR = 1165 / 30.0


def ffprobe(path, stream, entries):
    r = subprocess.run([
        'ffprobe', '-v', 'error', '-count_frames', '-select_streams', stream,
        '-show_entries', 'stream=' + entries, '-of', 'json', path
    ], capture_output=True, text=True)
    return json.loads(r.stdout or '{}').get('streams', [{}])[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video')
    ap.add_argument('--sheet', default='')
    ap.add_argument('--spec', default='')
    ap.add_argument('--frames', type=int, default=0, help='可选覆写期望帧数（默认读 spec.json 或 1165）')
    a = ap.parse_args()

    target_frames = a.frames or FRAMES
    seq_ranges = [[0, 82], [999, 1029]]
    if a.spec and os.path.exists(a.spec):
        sp = json.load(open(a.spec, encoding='utf-8'))
        if not a.frames and sp.get('frames'):
            target_frames = int(sp['frames'])
        seq_ranges = sp.get('sequenceRanges', seq_ranges)
    target_dur = target_frames / float(FPS)

    failures = []

    def check(ok, msg):
        print(('  OK  ' if ok else '  FAIL') + '  ' + msg)
        if not ok:
            failures.append(msg)

    v = ffprobe(a.video, 'v:0', 'width,height,r_frame_rate,nb_read_frames,duration,pix_fmt,color_space,color_range,profile')
    print('== 容器与码流')
    check(v.get('width') == 1920 and v.get('height') == 1080, f"1920x1080 (got {v.get('width')}x{v.get('height')})")
    check(v.get('r_frame_rate') == '30/1', f"30fps (got {v.get('r_frame_rate')})")
    check(int(v.get('nb_read_frames', 0)) == target_frames, f"{target_frames} frames (got {v.get('nb_read_frames')})")
    check(abs(float(v.get('duration', 0)) - target_dur) < 0.02, f"duration {target_dur:.3f}s (got {v.get('duration')})")
    check(v.get('pix_fmt') == 'yuv420p', f"yuv420p (got {v.get('pix_fmt')})")
    check(v.get('color_space') == 'bt709' and v.get('color_range') == 'tv',
          f"bt709/tv (got {v.get('color_space')}/{v.get('color_range')})")

    au = ffprobe(a.video, 'a:0', 'codec_name,sample_rate,channels,duration')
    check(au.get('codec_name') == 'aac', f"audio aac (got {au.get('codec_name')})")
    if au.get('duration'):
        check(abs(float(au['duration']) - target_dur) < 0.08,
              f"audio/video 时长差 < 0.08s ({float(au['duration']):.3f}s vs {target_dur:.3f}s)")

    tmp = '.qa_tmp'
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    try:
        subprocess.run([
            'ffmpeg', '-v', 'error', '-y', '-i', a.video, '-vf', 'scale=480:270',
            '-fps_mode', 'passthrough', os.path.join(tmp, 's_%04d.jpg')
        ], check=True)
        fs = sorted(os.listdir(tmp))
        print('== 画面回归')
        check(len(fs) == target_frames, f'抽帧数 {len(fs)}')

        prev = None
        dup, luma = [], []
        for i, f in enumerate(fs):
            im = np.asarray(Image.open(os.path.join(tmp, f)).convert('L'), dtype=np.float32)
            luma.append(float(im.mean()))
            if prev is not None and float(np.abs(im - prev).mean()) < 0.12:
                dup.append(i)
            prev = im

        dupset = set(dup)
        seq_dups = []
        for lo, hi in seq_ranges:
            seq_dups += [d for d in range(lo, hi + 1) if d in dupset]
        check(not seq_dups, f'视频序列区间无重复帧（发现 {len(seq_dups)} 个）')
        if seq_dups[:10]:
            print('       序列重复帧:', seq_dups[:10])

        runs, cur = [], []
        for d in dup:
            if cur and d == cur[-1] + 1:
                cur.append(d)
            else:
                if len(cur) >= 8:
                    runs.append((cur[0], len(cur)))
                cur = [d]
        if len(cur) >= 8:
            runs.append((cur[0], len(cur)))
        print('       静止停留 >=8 帧（设计内，供人工确认）:',
              ', '.join(f'#{r[0]}x{r[1]}' for r in runs) if runs else '无')

        jumps = [i for i in range(1, len(luma)) if abs(luma[i] - luma[i - 1]) > 25]
        print('       单帧亮度跳变 >25:', jumps[:20] if jumps else '无')
        check(len(luma) > 0 and not (luma[0] < 2 or luma[-1] < 2),
              f'首尾帧非全黑 (first={luma[0]:.1f}, last={luma[-1]:.1f})')

        if a.sheet and fs:
            ims = [Image.open(os.path.join(tmp, f)) for f in fs]
            picks = list(range(0, len(ims), 40))
            cols = 6
            rows = (len(picks) + cols - 1) // cols
            sheet = Image.new('RGB', (cols * 484, rows * 300), (16, 18, 22))
            d = ImageDraw.Draw(sheet)
            for k, i in enumerate(picks):
                x, y = (k % cols) * 484, (k // cols) * 300
                sheet.paste(ims[i], (x, y))
                d.text((x + 6, y + 275), f'#{i}  t={i / FPS:.2f}s', fill=(226, 232, 240))
            os.makedirs(os.path.dirname(os.path.abspath(a.sheet)), exist_ok=True)
            sheet.save(a.sheet, quality=88)
            print('       联系表 ->', a.sheet)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    print('\n结果:', '全部通过' if not failures else f'{len(failures)} 项未通过')
    if failures:
        for item in failures:
            print('  - FAIL:', item)
    sys.exit(1 if failures else 0)


if __name__ == '__main__':
    main()
