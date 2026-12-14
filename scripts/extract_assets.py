#!/usr/bin/env python3
"""从产品演示视频/录屏中抽取静帧与序列。

用法：
  python scripts/extract_assets.py --src <视频> --out film/assets \
      [--crop "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080"] \
      --still ui1=12.5,ui2=28.0 --seq hero=5.0:2.2
"""
import argparse
import os
import shutil
import subprocess

DEFAULT_CROP = 'scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', default='film/assets')
    ap.add_argument('--crop', default=DEFAULT_CROP)
    ap.add_argument('--still', default='')
    ap.add_argument('--seq', default='')
    ap.add_argument('--fps', type=int, default=30)
    a = ap.parse_args()

    img_dir = os.path.join(a.out, 'img')
    seq_dir = os.path.join(a.out, 'seq')
    os.makedirs(img_dir, exist_ok=True)
    os.makedirs(seq_dir, exist_ok=True)

    if a.still:
        for item in a.still.split(','):
            name, t = item.split('=')
            subprocess.run([
                'ffmpeg', '-v', 'error', '-y', '-ss', t.strip(), '-i', a.src,
                '-frames:v', '1', '-vf', a.crop, '-q:v', '2',
                os.path.join(img_dir, f'{name.strip()}.jpg')
            ], check=True)
        print('stills ->', img_dir)

    if a.seq:
        for item in a.seq.split(','):
            name, span = item.split('=')
            start, dur = span.split(':')
            d = os.path.join(seq_dir, name.strip())
            shutil.rmtree(d, ignore_errors=True)
            os.makedirs(d)
            subprocess.run([
                'ffmpeg', '-v', 'error', '-y', '-ss', start.strip(), '-t', dur.strip(),
                '-i', a.src, '-vf', f'fps={a.fps},{a.crop}', '-q:v', '3',
                os.path.join(d, 'f_%03d.jpg')
            ], check=True)
            n = len(os.listdir(d))
            print(f'seq {name.strip():<10s} {n} frames（未去重，建议再过 reseq.py）')


if __name__ == '__main__':
    main()
