#!/usr/bin/env python3
"""高级简约科技视觉素材生成器（专治纯软件/AI 工具缺乏实拍视频素材的痛点）。

产出两类零水印、零乱码、1920x1080 高级简约（Swiss Minimalist Tech）素材：
  1. 5 组流畅 30fps 动态序列帧（cut1..cut4 用于 s01 四切，hero 用于 s16/s18 穿越落地）
     ——采用极简建筑光影、等高波面与精密网格空间慢推，每帧平滑演进绝无重复帧；
  2. 全套高清静帧（4 张核心 UI 界面、1 张旗舰工作台、6+1 张里程碑卡图、32 张风格统一生态矩阵图、3 张极简光学暗调背景）。

用法：
  python scripts/gen_demo_assets.py --out <工程>/film/assets [--accent "#1D4ED8"] [--soft "#3B82F6"]
"""
import argparse
import math
import os
import shutil

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def hex_rgb(h: str):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def load_font(size: int, mono: bool = False):
    cands = (
        ['C:/Windows/Fonts/consolab.ttf', 'C:/Windows/Fonts/consola.ttf']
        if mono else
        ['C:/Windows/Fonts/msyhbd.ttc', 'C:/Windows/Fonts/msyh.ttc', 'C:/Windows/Fonts/segoeui.ttf']
    )
    for p in cands:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_optical_frame(w, h, u, mode, acc, soft):
    """用 NumPy 矢量场生成极简高级建筑光学/波面帧（抗锯齿细腻、绝对高级简约）。"""
    # 先在 960x540 高速计算光场，再 Lanczos 升采样至 1920x1080（极度平滑零锯齿）
    gw, gh = w // 2, h // 2
    x = np.linspace(-1.0, 1.0, gw, dtype=np.float32)[None, :]
    y = np.linspace(-1.0, 1.0, gh, dtype=np.float32)[:, None]

    ar, ag, ab = [c / 255.0 for c in acc]
    sr, sg, sb = [c / 255.0 for c in soft]

    if mode == 'cut1':
        # 深墨空间 + 斜向建筑玻璃折射光带（缓慢平移）
        d = x * 0.85 + y * 0.55 - 0.35 + u * 0.55
        band1 = np.exp(-((d * 4.2) ** 2))
        band2 = np.exp(-(((d - 0.38) * 6.5) ** 2)) * 0.55
        grid = (np.abs(np.sin((x + u * 0.14) * np.pi * 10)) > 0.988).astype(np.float32) * 0.08
        grid = grid + (np.abs(np.sin((y - u * 0.08) * np.pi * 6)) > 0.988).astype(np.float32) * 0.08
        r = 0.035 + band1 * (ar * 0.65 + 0.12) + band2 * (sr * 0.5 + 0.25) + grid
        g = 0.043 + band1 * (ag * 0.65 + 0.14) + band2 * (sg * 0.5 + 0.28) + grid
        b = 0.062 + band1 * (ab * 0.72 + 0.18) + band2 * (sb * 0.55 + 0.34) + grid
    elif mode == 'cut2':
        # 温润纸白建筑极简光影（亮面柔和弧光，形成明暗高级对比）
        rad = np.sqrt((x - 0.3 + u * 0.5) ** 2 + (y + 0.2) ** 2)
        wave = 0.5 + 0.5 * np.cos(rad * 14.0 - u * 5.0)
        shadow = np.exp(-((x * 0.6 - y * 0.8 + 0.2 - u * 0.35) * 3.0) ** 2)
        r = 0.94 - shadow * (0.14 - ar * 0.06) - (1 - wave) * 0.035
        g = 0.935 - shadow * (0.12 - ag * 0.05) - (1 - wave) * 0.03
        b = 0.92 - shadow * (0.06 - ab * 0.05) - (1 - wave) * 0.02
    elif mode == 'cut3':
        # 深空精密等高线声波/算力曲面推进
        z = np.sin(x * 5.5 + u * 3.2) * np.cos(y * 4.2 - u * 2.4) + 0.45 * np.sin((x + y) * 7.0 + u * 4.0)
        contour = np.exp(-(((z * 6.0) % 1.0 - 0.5) * 26.0) ** 2)
        glow = np.exp(-((x ** 2) * 1.4 + (y ** 2) * 2.2))
        r = 0.032 + glow * ar * 0.32 + contour * (sr * 0.62 + 0.22) * (0.45 + 0.55 * glow)
        g = 0.040 + glow * ag * 0.32 + contour * (sg * 0.62 + 0.26) * (0.45 + 0.55 * glow)
        b = 0.058 + glow * ab * 0.42 + contour * (sb * 0.68 + 0.34) * (0.45 + 0.55 * glow)
    elif mode == 'cut4':
        # 同心光学光圈慢推 + 极简钛银高光环
        rad = np.sqrt((x * 1.35) ** 2 + (y * 0.95) ** 2)
        ring1 = np.exp(-(((rad - (0.34 + u * 0.26)) * 22.0) ** 2))
        ring2 = np.exp(-(((rad - (0.64 + u * 0.22)) * 28.0) ** 2)) * 0.55
        core = np.exp(-(rad * 2.4) ** 2)
        r = 0.030 + core * (ar * 0.55 + 0.08) + ring1 * (sr * 0.55 + 0.38) + ring2 * 0.36
        g = 0.038 + core * (ag * 0.55 + 0.10) + ring1 * (sg * 0.55 + 0.40) + ring2 * 0.38
        b = 0.055 + core * (ab * 0.68 + 0.15) + ring1 * (sb * 0.62 + 0.45) + ring2 * 0.44
    else:
        # hero：面向 s16 透视穿越 & s18 校训落地的极简立体透视建筑光廊
        # 地面与天顶双透视网格向前匀速推进 + 远方温润地平线主色光晕
        depth = np.maximum(0.08, np.abs(y) + 0.04)
        px = x / depth
        pz = 0.45 / depth + u * 2.8
        gx = np.exp(-(((px * 1.4) % 1.0 - 0.5) * 32.0) ** 2) * np.clip(np.abs(y) * 2.6, 0, 1)
        gz = np.exp(-(((pz * 1.0) % 1.0 - 0.5) * 28.0) ** 2) * np.clip(np.abs(y) * 2.6, 0, 1)
        horizon = np.exp(-((y * 4.5) ** 2)) * np.exp(-((x * 1.2) ** 2))
        beam = np.exp(-(((x - 0.18 + u * 0.22) * 3.8) ** 2)) * np.exp(-((y * 2.2) ** 2)) * 0.45
        grid = np.clip(gx + gz, 0, 1) * 0.24
        r = 0.042 + horizon * (ar * 0.72 + 0.16) + beam * (sr * 0.55 + 0.26) + grid * (sr * 0.6 + 0.35)
        g = 0.052 + horizon * (ag * 0.72 + 0.18) + beam * (sg * 0.55 + 0.28) + grid * (sg * 0.6 + 0.38)
        b = 0.078 + horizon * (ab * 0.85 + 0.26) + beam * (sb * 0.65 + 0.36) + grid * (sb * 0.7 + 0.45)

    rgb = np.stack([np.clip(r, 0, 1), np.clip(g, 0, 1), np.clip(b, 0, 1)], axis=-1)
    im = Image.fromarray((rgb * 255).astype(np.uint8), 'RGB')
    return im.resize((w, h), Image.LANCZOS)


def draw_minimal_ui_card(path, title, subtitle, kicker, variant, acc, soft, dark=True):
    """绘制高级简约的 1920x1080 瑞士科技界面静帧（零花哨、极高留白与秩序感）。"""
    w, h = 1920, 1080
    bg = (10, 13, 20) if dark else (245, 244, 240)
    panel = (16, 21, 31) if dark else (255, 255, 255)
    border = (32, 40, 56) if dark else (218, 216, 210)
    fg = (242, 245, 250) if dark else (18, 20, 24)
    mute = (116, 128, 148) if dark else (120, 118, 112)

    im = Image.new('RGB', (w, h), bg)
    # 轻微径向背景呼吸光
    glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((w * 0.52, -160, w * 1.12, h * 0.72), fill=acc + (38 if dark else 22,))
    glow = glow.filter(ImageFilter.GaussianBlur(130))
    im.paste(glow, (0, 0), glow)

    d = ImageDraw.Draw(im)
    # 极细背景坐标网格
    grid_col = (19, 24, 34) if dark else (234, 232, 226)
    for x in range(120, w, 120):
        d.line([(x, 0), (x, h)], fill=grid_col, width=1)
    for y in range(120, h, 120):
        d.line([(0, y), (w, y)], fill=grid_col, width=1)

    # 主窗口框架
    d.rounded_rectangle((120, 110, 1800, 970), radius=18, fill=panel, outline=border, width=2)
    d.line([(120, 186), (1800, 186)], fill=border, width=1)
    # 窗口三点指示灯
    d.ellipse((160, 141, 174, 155), fill=soft)
    d.ellipse((188, 141, 202, 155), fill=border)
    d.ellipse((216, 141, 230, 155), fill=border)

    f_mono_sm = load_font(20, mono=True)
    f_mono_md = load_font(28, mono=True)
    f_title = load_font(66, mono=False)
    f_sub = load_font(30, mono=False)
    f_num = load_font(56, mono=True)

    d.text((264, 136), kicker, fill=mute, font=f_mono_sm)
    d.text((168, 244), title, fill=fg, font=f_title)
    d.text((168, 336), subtitle, fill=mute, font=f_sub)

    if variant == 'timeline':
        # 精密多轨时间轴面板
        tracks = [('S01–S05  OPENING & BRAND', 0.0, 0.28, acc),
                  ('S06–S10  METRICS & WORKSPACE', 0.24, 0.56, soft),
                  ('S11–S15  BLUEPRINT & 3D WALL', 0.52, 0.84, acc),
                  ('S16–S19  FLY-THROUGH & OUTRO', 0.78, 1.00, soft)]
        for i, (lbl, a0, a1, col) in enumerate(tracks):
            y0 = 438 + i * 110
            d.rounded_rectangle((168, y0, 1752, y0 + 78), radius=8, fill=bg, outline=border, width=1)
            bx0 = int(580 + a0 * 1120)
            bx1 = int(580 + a1 * 1120)
            d.rounded_rectangle((bx0, y0 + 16, bx1, y0 + 62), radius=6, fill=col)
            d.text((196, y0 + 24), lbl, fill=fg, font=f_mono_sm)
        # 垂直播放指针
        d.line([(1090, 412), (1090, 910)], fill=(255, 255, 255) if dark else acc, width=2)
    elif variant == 'code':
        # 极简双栏数据契约编辑器
        d.rounded_rectangle((168, 424, 940, 912), radius=10, fill=bg, outline=border, width=1)
        d.rounded_rectangle((978, 424, 1752, 912), radius=10, fill=bg, outline=border, width=1)
        lines_l = [
            'export const C = { ...THEMES.cobalt };',
            'export const MODULES = [12 nodes];',
            'export const STATS = [18, 1165, 2, 100];',
            'export const PILLARS = ["极简","确定","极致"];',
            '// ENGINE: film.js -> 0 lines changed',
        ]
        for i, ln in enumerate(lines_l):
            d.text((204, 476 + i * 76), f'0{i+1}  {ln}', fill=soft if i == 0 else fg, font=f_mono_sm)
        # 右侧主题色块卡
        swatches = [(29, 78, 216), (39, 39, 42), (4, 120, 87), (180, 83, 9), (91, 33, 182)]
        for i, sw in enumerate(swatches):
            x0 = 1026 + i * 138
            d.rounded_rectangle((x0, 480, x0 + 114, 620), radius=10, fill=sw, outline=fg if i == 0 else border, width=2 if i == 0 else 1)
        d.text((1026, 668), 'OKLAB DYNAMIC TOKEN DERIVATION', fill=mute, font=f_mono_sm)
        d.rounded_rectangle((1026, 720, 1704, 868), radius=8, fill=panel, outline=border, width=1)
        d.text((1060, 766), '0.000s  ->  38.833s  [LOCKED]', fill=fg, font=f_mono_md)
    elif variant == 'vector':
        # 矢量节点与曲线工作台
        d.rounded_rectangle((168, 424, 1120, 912), radius=10, fill=bg, outline=border, width=1)
        cx, cy = 644, 668
        for rr in (180, 125, 70):
            d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=border if rr != 125 else soft, width=2)
        d.line([(cx - 240, cy), (cx + 240, cy)], fill=border, width=1)
        d.line([(cx, cy - 200), (cx, cy + 200)], fill=border, width=1)
        d.polygon([(cx - 72, cy - 110), (cx + 126, cy), (cx - 72, cy + 110)], outline=fg, width=4)
        # 右侧属性卡
        specs = [('FILL RULE', 'EVENODD'), ('SKELETON', 'ZHANG-SUEN'), ('ORIGIN', 'WEBFONT MEASURED')]
        for i, (k, v) in enumerate(specs):
            y0 = 424 + i * 168
            d.rounded_rectangle((1160, y0, 1752, y0 + 144), radius=10, fill=bg, outline=border, width=1)
            d.text((1200, y0 + 30), k, fill=mute, font=f_mono_sm)
            d.text((1200, y0 + 74), v, fill=soft if i == 0 else fg, font=f_mono_md)
    else:
        # QA / 遥测仪表盘
        cards = [('1920×1080', 'RESOLUTION · OK'), ('1165', 'EXACT FRAMES · OK'),
                 ('BT.709', 'COLOR MATRIX · OK'), ('0 DUP', 'SEQUENCE MAD · OK')]
        for i, (val, lbl) in enumerate(cards):
            x0 = 168 + (i % 2) * 804
            y0 = 428 + (i // 2) * 246
            d.rounded_rectangle((x0, y0, x0 + 768, y0 + 216), radius=12, fill=bg, outline=soft if i == 0 else border, width=2)
            d.text((x0 + 40, y0 + 42), val, fill=soft if i == 0 else fg, font=f_num)
            d.text((x0 + 40, y0 + 132), lbl, fill=mute, font=f_mono_sm)

    im.save(path, quality=94)


def draw_mosaic_tile(path, idx, acc, soft):
    """生成 640x360 高级简约微缩科技视觉图（32 张风格统一但几何结构各异，绝不廉价）。"""
    w, h = 640, 360
    dark = (idx % 3 != 0)
    bg = (11, 14, 21) if dark else (244, 243, 239)
    border = (30, 38, 54) if dark else (214, 212, 205)
    fg = (232, 238, 246) if dark else (22, 24, 28)

    im = Image.new('RGB', (w, h), bg)
    d = ImageDraw.Draw(im)
    # 细网格
    gcol = (18, 23, 33) if dark else (232, 230, 224)
    for x in range(40, w, 40):
        d.line([(x, 0), (x, h)], fill=gcol, width=1)
    for y in range(40, h, 40):
        d.line([(0, y), (w, y)], fill=gcol, width=1)

    pat = idx % 6
    cx, cy = w // 2, h // 2 - 10
    if pat == 0:
        for r in (42, 82, 122):
            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=soft if r == 82 else border, width=2)
        d.ellipse((cx - 8, cy - 8, cx + 8, cy + 8), fill=acc)
    elif pat == 1:
        for i in range(6):
            bh = 40 + ((idx * 37 + i * 53) % 130)
            x0 = 120 + i * 70
            d.rounded_rectangle((x0, 250 - bh, x0 + 42, 250), radius=4, fill=acc if i == 3 else (border if dark else (180, 184, 192)))
    elif pat == 2:
        pts = [(80 + i * 48, int(175 + 62 * math.sin(i * 0.7 + idx))) for i in range(11)]
        d.line(pts, fill=soft, width=3)
        for px, py in pts[::2]:
            d.ellipse((px - 5, py - 5, px + 5, py + 5), fill=fg)
    elif pat == 3:
        d.rounded_rectangle((110, 64, 530, 276), radius=10, fill=(16, 21, 30) if dark else (255, 255, 255), outline=border, width=2)
        d.line([(110, 108), (530, 108)], fill=border, width=1)
        d.rounded_rectangle((144, 134, 340, 152), radius=4, fill=acc)
        d.rounded_rectangle((144, 174, 470, 188), radius=4, fill=border)
        d.rounded_rectangle((144, 206, 410, 220), radius=4, fill=border)
    elif pat == 4:
        for k in range(8):
            ang = k * math.pi / 4 + idx * 0.15
            x2 = cx + int(math.cos(ang) * 116)
            y2 = cy + int(math.sin(ang) * 116)
            d.line([(cx, cy), (x2, y2)], fill=soft if k % 2 == 0 else border, width=2)
            d.ellipse((x2 - 5, y2 - 5, x2 + 5, y2 + 5), fill=acc if k % 2 == 0 else fg)
    else:
        for r in range(3):
            for c in range(5):
                x0, y0 = 136 + c * 78, 86 + r * 66
                hot = (r * 5 + c) == (idx % 15)
                d.rounded_rectangle((x0, y0, x0 + 54, y0 + 42), radius=6, fill=acc if hot else border)

    im.save(path, quality=90)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True, help='输出 assets 根目录（包含 img/ 与 seq/）')
    ap.add_argument('--accent', default='#1D4ED8')
    ap.add_argument('--soft', default='#3B82F6')
    a = ap.parse_args()

    acc = hex_rgb(a.accent)
    soft = hex_rgb(a.soft)
    img_dir = os.path.join(a.out, 'img')
    seq_dir = os.path.join(a.out, 'seq')
    os.makedirs(img_dir, exist_ok=True)
    os.makedirs(seq_dir, exist_ok=True)

    # 1. 生成 5 组流畅 30fps 动态序列（每帧严格不同，无重复帧）
    seqs = [('cut1', 36), ('cut2', 30), ('cut3', 30), ('cut4', 42), ('hero', 60)]
    for name, count in seqs:
        d = os.path.join(seq_dir, name)
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
        for i in range(count):
            u = i / max(count - 1, 1)
            frame = render_optical_frame(1920, 1080, u, name, acc, soft)
            frame.save(os.path.join(d, f'f_{i + 1:03d}.jpg'), quality=92)
        print(f'seq {name:<6s} {count} frames ok')

    # 2. 生成核心高清 UI 静帧与里程碑卡片
    draw_minimal_ui_card(os.path.join(img_dir, 'ui_engine.jpg'), '确定性渲染主轴', 'GSAP Paused Timeline · 1165 Frames @ 30fps', 'ENGINE / 01', 'timeline', acc, soft, dark=True)
    draw_minimal_ui_card(os.path.join(img_dir, 'ui_contract.jpg'), '双文件数据契约', 'copy.js + data.js · Zero Engine Diff', 'CONTRACT / 02', 'code', acc, soft, dark=False)
    draw_minimal_ui_card(os.path.join(img_dir, 'ui_vector.jpg'), '矢量重建与标定', 'SVG evenodd + Zhang-Suen + WebFont Origin', 'VECTOR / 03', 'vector', acc, soft, dark=True)
    draw_minimal_ui_card(os.path.join(img_dir, 'ui_qa.jpg'), '广播级硬性回归', 'BT.709 Limited · CRF 16 · MAD Zero-Dup Gate', 'QA GATE / 04', 'qa', acc, soft, dark=True)
    draw_minimal_ui_card(os.path.join(img_dir, 'ui_workspace.jpg'), 'RENDER WORKSPACE', '30fps Deterministic Timeline · Contact Sheet Regression', 'GOLDEN ORACLE / V2.0', 'timeline', acc, soft, dark=True)
    draw_minimal_ui_card(os.path.join(img_dir, 'ui_terminal_bg.jpg'), 'CLI 自动化管线', 'new_project → capture → encode → qa', 'TERMINAL / LIVE', 'code', acc, soft, dark=True)

    rm_specs = [
        ('rm_01.jpg', 'P0–P1 官网与仓库采数', '提取指标、架构与链接，写入 sources.md', 'STAGE 01', 'code', True),
        ('rm_02.jpg', 'P2 数据契约与换肤', '仅改 copy.js 与 data.js，自动派生主题色', 'STAGE 02', 'code', False),
        ('rm_03.jpg', 'P3 矢量与序列加工', 'Logo 矢量化、线稿细化与笔画穿透标定', 'STAGE 03', 'vector', True),
        ('rm_04.jpg', 'P3.5 无版权卡点配乐', 'Minimal Tech 电子合成配乐 + 18 镜 SFX', 'STAGE 04', 'timeline', True),
        ('rm_05.jpg', 'P4–P5 抽检与断点续渲', '30 帧视觉对照通过后再全量渲染 1165 帧', 'STAGE 05', 'timeline', False),
        ('rm_06.jpg', 'P6–P7 编码与硬性 QA', 'BT.709 色彩校正与自动化全项回归校验', 'STAGE 06', 'qa', True),
        ('rm_next.jpg', '广播级宣传片交付', '1920×1080 · 30fps · 38.833s · Ready to Ship', 'DELIVER', 'qa', True),
    ]
    for fn, t, sub, k, var, dk in rm_specs:
        draw_minimal_ui_card(os.path.join(img_dir, fn), t, sub, k, var, acc, soft, dark=dk)

    # 3. S18 理念背景与 S19 暗调收尾光学背景
    render_optical_frame(1920, 1080, 0.25, 'cut1', acc, soft).save(os.path.join(img_dir, 'bg_pillar_1.jpg'), quality=93)
    render_optical_frame(1920, 1080, 0.52, 'cut3', acc, soft).save(os.path.join(img_dir, 'bg_pillar_2.jpg'), quality=93)
    render_optical_frame(1920, 1080, 0.65, 'cut4', acc, soft).save(os.path.join(img_dir, 'bg_pillar_3.jpg'), quality=93)
    render_optical_frame(1920, 1080, 0.40, 'cut4', acc, soft).save(os.path.join(img_dir, 'bg_outro.jpg'), quality=93)

    # 4. S10 生态矩阵墙剩余 32 张微缩卡片
    for i in range(5, 37):
        draw_mosaic_tile(os.path.join(img_dir, f'm_{i:02d}.jpg'), i, acc, soft)

    print('all minimalist demo assets generated ->', a.out)


if __name__ == '__main__':
    main()
