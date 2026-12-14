#!/usr/bin/env python3
"""将 SVG 或位图产品 Logo 转为清晰矢量路径，写出 film/js/logopaths.js。

支持两种输入：
  1. 原生 SVG（推荐，科技/AI 产品优先找官网 SVG logo）：直接抽取所有 <path>/<circle>/<rect>/<polygon>
  2. 位图 PNG/JPG（自动识别 disc 圆盘镂空或 shape 自由几何外轮廓），用 OpenCV 超采样矢量化
全部路径写入 LOGO_PATHS，渲染引擎用单条合并 path + fill-rule="evenodd" 防止孔洞填实。

用法：
  python scripts/trace_logo.py --src logo.svg --out film/js/logopaths.js
  python scripts/trace_logo.py --src logo.png --mode shape --out film/js/logopaths.js --preview logo_preview.png
"""
import argparse
import json
import os
import re
import xml.etree.ElementTree as ET

import cv2
import numpy as np
from PIL import Image


def parse_svg_file(src_path: str):
    tree = ET.parse(src_path)
    root = tree.getroot()
    vb = root.attrib.get('viewBox')
    if vb:
        parts = [float(v) for v in re.split(r'[\s,]+', vb.strip())]
        vx, vy, vw, vh = parts[0], parts[1], parts[2], parts[3]
    else:
        vx, vy = 0.0, 0.0
        vw = float(re.sub(r'[^0-9.]', '', root.attrib.get('width', '1080')) or 1080)
        vh = float(re.sub(r'[^0-9.]', '', root.attrib.get('height', '1080')) or 1080)

    paths = []
    for elem in root.iter():
        tag = elem.tag.split('}')[-1].lower()
        if tag == 'path' and elem.attrib.get('d'):
            paths.append(elem.attrib['d'].strip())
        elif tag == 'rect':
            x = float(elem.attrib.get('x', 0))
            y = float(elem.attrib.get('y', 0))
            w = float(elem.attrib.get('width', 0))
            h = float(elem.attrib.get('height', 0))
            if w > 0 and h > 0:
                paths.append(f'M {x:.2f} {y:.2f} L {x+w:.2f} {y:.2f} L {x+w:.2f} {y+h:.2f} L {x:.2f} {y+h:.2f} Z')
        elif tag == 'polygon' and elem.attrib.get('points'):
            nums = [float(v) for v in re.split(r'[\s,]+', elem.attrib['points'].strip()) if v]
            pts = [(nums[i], nums[i + 1]) for i in range(0, len(nums) - 1, 2)]
            if len(pts) >= 3:
                paths.append('M ' + ' L '.join(f'{px:.2f} {py:.2f}' for px, py in pts) + ' Z')
        elif tag == 'circle':
            cx = float(elem.attrib.get('cx', 0))
            cy = float(elem.attrib.get('cy', 0))
            r = float(elem.attrib.get('r', 0))
            if r > 0:
                paths.append(f'M {cx-r:.2f} {cy:.2f} A {r:.2f} {r:.2f} 0 1 0 {cx+r:.2f} {cy:.2f} A {r:.2f} {r:.2f} 0 1 0 {cx-r:.2f} {cy:.2f} Z')

    cx, cy = vx + vw / 2.0, vy + vh / 2.0
    r = min(vw, vh) * 0.46
    return 'shape', cx, cy, r, int(round(vw)), int(round(vh)), paths


def trace_bitmap(src_path: str, mode: str, scale: int, blur: float, thr: int, eps: float, min_area: float, preview: str):
    im = Image.open(src_path).convert('RGBA')
    arr = np.asarray(im, dtype=np.uint8)
    H, W = arr.shape[:2]
    al = arr[:, :, 3]

    # 如果图片无透明通道（全不透明），改用亮度反相作为前景掩码
    if int(al.min()) > 240:
        gray = cv2.cvtColor(arr[:, :, :3], cv2.COLOR_RGB2GRAY)
        bg = int(np.median(np.concatenate([gray[0, :], gray[-1, :], gray[:, 0], gray[:, -1]])))
        fg = (np.abs(gray.astype(np.int32) - bg) > 32).astype(np.uint8) * 255
    else:
        fg = (al > 128).astype(np.uint8) * 255

    cnts, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        raise RuntimeError('未在图像中检测到有效 Logo 前景，请检查源图透明度或对比度。')
    c = max(cnts, key=cv2.contourArea)
    x, y, w, h = cv2.boundingRect(c)
    cx, cy, r = x + w / 2.0, y + h / 2.0, (w + h) / 4.0

    # 自动判定圆盘模式还是自由几何模式
    if mode == 'auto':
        area = cv2.contourArea(c)
        circle_ratio = area / max(np.pi * r * r, 1.0)
        aspect = w / max(h, 1.0)
        resolved_mode = 'disc' if (0.88 <= aspect <= 1.12 and circle_ratio > 0.85) else 'shape'
    else:
        resolved_mode = mode

    if resolved_mode == 'disc':
        yy, xx = np.mgrid[0:H, 0:W]
        inside = ((xx - cx) ** 2 + (yy - cy) ** 2) <= (r - 1.5) ** 2
        art = np.where(inside & (fg < 128), 255, 0).astype(np.uint8)
    else:
        art = fg

    big = cv2.resize(art, (W * scale, H * scale), interpolation=cv2.INTER_LANCZOS4)
    if blur > 0:
        big = cv2.GaussianBlur(big, (0, 0), blur)
    _, th = cv2.threshold(big, thr, 255, cv2.THRESH_BINARY)

    contours, _ = cv2.findContours(th, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    paths = []
    for cc in contours:
        area = cv2.contourArea(cc)
        if area < min_area:
            continue
        ap_ = cv2.approxPolyDP(cc, eps, True)
        if len(ap_) < 3:
            continue
        pts = ap_.reshape(-1, 2).astype(np.float64) / scale
        paths.append((area, 'M' + 'L'.join(f'{px:.2f} {py:.2f}' for px, py in pts) + 'Z'))
    paths.sort(key=lambda p: -p[0])
    d_list = [d for _, d in paths]

    if preview:
        mask = np.zeros((H, W), np.uint8)
        for d in d_list:
            pts = np.array([[float(px), float(py)] for px, py in (seg.split() for seg in d[1:-1].split('L'))], dtype=np.float32)
            tmp = np.zeros((H, W), np.uint8)
            cv2.fillPoly(tmp, [np.round(pts * 8).astype(np.int32)], 255, lineType=cv2.LINE_AA, shift=3)
            mask = cv2.bitwise_xor(mask, tmp)
        out = np.full((H, W, 3), (9, 11, 16), np.uint8)
        if resolved_mode == 'disc':
            yy, xx = np.mgrid[0:H, 0:W]
            out[((xx - cx) ** 2 + (yy - cy) ** 2) <= r * r] = (255, 255, 255)
            out[mask > 128] = (29, 78, 216)
        else:
            out[mask > 128] = (245, 244, 240)
        Image.fromarray(out).resize((540, 540), Image.LANCZOS).save(preview)

    return resolved_mode, cx, cy, r, W, H, d_list


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', default='film/js/logopaths.js')
    ap.add_argument('--mode', choices=['auto', 'disc', 'shape'], default='auto')
    ap.add_argument('--scale', type=int, default=6)
    ap.add_argument('--blur', type=float, default=1.2)
    ap.add_argument('--thr', type=int, default=128)
    ap.add_argument('--eps', type=float, default=1.1)
    ap.add_argument('--min-area', type=float, default=40)
    ap.add_argument('--preview', default='')
    a = ap.parse_args()

    if a.src.lower().endswith('.svg'):
        mode, cx, cy, r, W, H, paths = parse_svg_file(a.src)
    else:
        mode, cx, cy, r, W, H, paths = trace_bitmap(
            a.src, a.mode, a.scale, a.blur, a.thr, a.eps, a.min_area, a.preview
        )

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write(f'// auto-generated by scripts/trace_logo.py from {a.src}\n')
        f.write(f"export const LOGO_MODE = '{mode}';\n")
        f.write(f'export const LOGO_CX = {cx:.2f};\nexport const LOGO_CY = {cy:.2f};\nexport const LOGO_R = {r:.2f};\n')
        f.write(f'export const LOGO_W = {W};\nexport const LOGO_H = {H};\n')
        f.write('export const LOGO_PATHS = [\n')
        for d in paths:
            f.write(f'  {json.dumps(d)},\n')
        f.write('];\n')

    print(f'logo mode={mode} {W}x{H} cx={cx:.1f} cy={cy:.1f} paths={len(paths)} -> {a.out}')
    if a.preview:
        print('preview ->', a.preview, '（务必目检：轮廓完整、孔洞未被填实）')


if __name__ == '__main__':
    main()
