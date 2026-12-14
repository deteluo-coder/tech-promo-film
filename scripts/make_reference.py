#!/usr/bin/env python3
"""由验收通过的示范成片生成「标准答案（Golden Reference）」参考资产包。

已同步修复原版漂移：spec.json 统一输出 sequenceRanges 字段，与 qa.py 100% 对齐。

用法：
  python scripts/make_reference.py <成片.mp4> --out assets/reference
"""
import argparse
import json
import os
import shutil
import subprocess

from PIL import Image, ImageDraw

FPS = 30
FRAMES = 1165
DUR = FRAMES / FPS
SCENES = [
    ('s01', 0.0, 2.767, '开场：四切镜头 + 透明矢量标志 3D 弹倾成长到片尾'),
    ('s02', 2.767, 4.733, '认知闪卡：16 张高频切换，产品名锚点钉在正中'),
    ('s03', 4.733, 6.1, '身份展开：缩写拉宽 + 英文全称打字机'),
    ('s04', 6.1, 7.267, '四大核心能力场景交互切换'),
    ('s05', 7.267, 9.2, '品牌主色场：矢量 Logo 描线填充 + 字标划出'),
    ('s06', 9.067, 10.86, '终端检索窗自下推入 + Benchmark 性能档案卡'),
    ('s07', 10.467, 12.8, '精密轨道星系 + 生态模块拓扑星图'),
    ('s08', 12.8, 14.9, '极简协作光标群 + 拖选揭示指标大盘'),
    ('s09', 14.9, 17.1, '旗舰工作台特写 + 架构图层面板'),
    ('s10', 17.1, 18.5, '36 格生态矩阵墙连续拉远'),
    ('s11', 18.5, 21.0, '计算点阵正弦涟漪 + 8 射线坐标'),
    ('s12', 21.0, 22.7, '系统架构矢量蓝图描线 + 品牌色虹膜铺开'),
    ('s13', 22.7, 26.9, '分层 CSS 3D 里程碑卡片墙逐张停留'),
    ('s14', 26.9, 29.1, '技术栈无缝跑马灯 + 双栏核心对比'),
    ('s15', 29.1, 33.3, '能力流向贝塞尔脉冲 + 四卡数字滚动'),
    ('s16', 33.3, 34.35, '双平面真 3D 透视穿越缩写 + 0.26s 叠暗'),
    ('s18', 34.35, 36.767, '品牌理念三词静止悬浮 + 背景慢推溶解'),
    ('s19', 36.767, DUR, '极简 Lockup + Slogan / URL 收尾'),
]
TRANSITIONS = {
    'iris': (22.2, 22.75, '品牌色虹膜加速铺开'),
    'wallzoom': (17.1, 18.2, '生态矩阵墙连续拉远'),
    'fly': (33.85, 34.25, '双平面 3D 穿越缩写'),
    'landing': (34.1, 34.45, '穿越末段 0.26s 叠暗落地'),
    'pillars': (35.0, 35.45, '理念背景 0.44s 交叉溶解'),
}


def grab(video, n, out, w=1920):
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-i', video,
        '-vf', f"select='eq(n\\,{n})',scale={w}:-1", '-frames:v', '1',
        '-fps_mode', 'passthrough', out
    ], check=True)


def strip(video, t0, t1, out, cols=8):
    f0, f1 = int(round(t0 * FPS)), int(round(t1 * FPS))
    idx = list(range(f0, f1 + 1))
    tmp = '.ref_tmp'
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    try:
        for i in idx:
            grab(video, i, os.path.join(tmp, f'f_{i:05d}.jpg'), 480)
        ims = [(i, Image.open(os.path.join(tmp, f'f_{i:05d}.jpg'))) for i in idx]
        rows = (len(ims) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * 484, rows * 300), (16, 18, 22))
        d = ImageDraw.Draw(sheet)
        for k, (i, im) in enumerate(ims):
            x, y = (k % cols) * 484, (k // cols) * 300
            sheet.paste(im, (x, y))
            d.text((x + 6, y + 275), f'#{i}  t={i / FPS:.3f}s', fill=(226, 232, 240))
        sheet.save(out, quality=88)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video')
    ap.add_argument('--out', default='assets/reference')
    a = ap.parse_args()
    os.makedirs(os.path.join(a.out, 'keyframes'), exist_ok=True)
    os.makedirs(os.path.join(a.out, 'transitions'), exist_ok=True)

    spec = {
        'fps': FPS,
        'frames': FRAMES,
        'duration': round(DUR, 6),
        'encode': {
            'video': 'h264 high yuv420p bt709 tv 30fps crf16 preset slow',
            'audio': 'aac 44.1kHz stereo 256k',
            'note': '禁止 -shortest；JPEG full-range bt601 必须转 bt709 tv',
        },
        'scenes': [
            {'id': s, 't0': t0, 't1': round(t1, 6), 'f0': round(t0 * FPS), 'f1': round(t1 * FPS) - 1, 'desc': d}
            for s, t0, t1, d in SCENES
        ],
        'sequenceRanges': [[0, 82], [999, 1029]],
    }
    with open(os.path.join(a.out, 'spec.json'), 'w', encoding='utf-8') as f:
        json.dump(spec, f, ensure_ascii=False, indent=2)
    print('spec.json ok')

    for sid, t0, t1, _ in SCENES:
        mid = int(round((t0 + t1) / 2 * FPS))
        grab(a.video, mid, os.path.join(a.out, 'keyframes', f'{sid}_f{mid:04d}.jpg'))
    print('keyframes ok')

    for name, (t0, t1, _) in TRANSITIONS.items():
        strip(a.video, t0, t1, os.path.join(a.out, 'transitions', f'{name}.jpg'))
    print('transitions ok')

    for k in range(4):
        tmp = '.ref_tmp2'
        shutil.rmtree(tmp, ignore_errors=True)
        os.makedirs(tmp)
        try:
            picks = [s for idx, s in enumerate(SCENES) if idx % 4 == k]
            rows = []
            for sid, t0, t1, _ in picks:
                for t in (t0 + 0.14 * (t1 - t0), t0 + 0.76 * (t1 - t0)):
                    n = min(FRAMES - 1, int(round(t * FPS)))
                    p = os.path.join(tmp, f'f_{n:05d}.jpg')
                    grab(a.video, n, p, 640)
                    rows.append((n, sid, Image.open(p)))
            sheet = Image.new('RGB', (4 * 644, ((len(rows) + 3) // 4) * 384), (16, 18, 22))
            d = ImageDraw.Draw(sheet)
            for i, (n, sid, im) in enumerate(rows):
                x, y = (i % 4) * 644, (i // 4) * 384
                sheet.paste(im, (x, y))
                d.text((x + 6, y + 364), f'{sid}  #{n}  t={n / FPS:.3f}s', fill=(226, 232, 240))
            sheet.save(os.path.join(a.out, f'contact_sheet_{k + 1:02d}.jpg'), quality=88)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    print('contact sheets ok')

    shutil.copy(a.video, os.path.join(a.out, 'final.mp4'))
    print('final.mp4 copied（SKILL.md 已标注禁止 Agent 直接 Read 该视频文件）')


if __name__ == '__main__':
    main()
