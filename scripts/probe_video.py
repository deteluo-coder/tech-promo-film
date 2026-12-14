#!/usr/bin/env python3
"""源视频探查：读取规格、镜头切点与缩略图联系表。

已修复原版 Bug：--cuts 使用 ffmpeg（而非 ffprobe）执行 select/showinfo 滤镜。

用法：
  python scripts/probe_video.py <视频> --out _assets/probe [--interval 6] [--sheet probe.jpg]
  python scripts/probe_video.py <视频> --cuts [--scene 0.18]
"""
import argparse
import glob
import os
import shutil
import subprocess


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('--out', default='_assets/probe')
    ap.add_argument('--interval', type=float, default=6.0)
    ap.add_argument('--sheet', default='')
    ap.add_argument('--cols', type=int, default=10)
    ap.add_argument('--cuts', action='store_true')
    ap.add_argument('--scene', type=float, default=0.18)
    a = ap.parse_args()

    spec = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
         'stream=width,height,r_frame_rate,nb_frames,duration', '-of', 'default=nw=1', a.src],
        capture_output=True, text=True, check=True).stdout
    print(spec.strip())

    if a.cuts:
        # 修复原版误传 -vf / -f null 给 ffprobe 的缺陷，改用 ffmpeg -v info
        r = subprocess.run(
            ['ffmpeg', '-hide_banner', '-v', 'info', '-i', a.src, '-vf',
             f"select='gt(scene,{a.scene})',showinfo", '-f', 'null', '-'],
            capture_output=True, text=True).stderr
        ts = [line.split('pts_time:')[1].split()[0] for line in r.splitlines() if 'pts_time:' in line]
        print(f'cuts ({len(ts)}):')
        print(' '.join(ts))
        return

    shutil.rmtree(a.out, ignore_errors=True)
    os.makedirs(a.out)
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-i', a.src, '-vf',
        f'fps=1/{a.interval},scale=240:135', '-fps_mode', 'passthrough',
        os.path.join(a.out, 's_%03d.jpg')
    ], check=True)
    fs = sorted(glob.glob(os.path.join(a.out, 's_*.jpg')))
    print('thumbnails:', len(fs), '->', a.out)

    if a.sheet and fs:
        from PIL import Image, ImageDraw
        ims = [Image.open(f) for f in fs]
        rows = (len(ims) + a.cols - 1) // a.cols
        sheet = Image.new('RGB', (a.cols * 244, rows * 155), (16, 18, 22))
        d = ImageDraw.Draw(sheet)
        for i, im in enumerate(ims):
            x, y = (i % a.cols) * 244, (i // a.cols) * 155
            sheet.paste(im, (x, y))
            d.text((x + 4, y + 138), f'{i * a.interval:.1f}s', fill=(210, 224, 245))
        sheet.save(a.sheet, quality=88)
        print('sheet ->', a.sheet)


if __name__ == '__main__':
    main()
