#!/usr/bin/env python3
"""AI-MP4 自动卡点剪辑与 Keynote 序列融合工具（支持 Seedance / Veo / Sora / Kling / Runway 等任意 AI 视频）。

提供两大核心能力：
1. `montage` — 直接给 AI 生成的 MP4 做精准卡点剪辑：
   - 输入 1 个或多个 AI-MP4（支持文件夹批量扫描）+ 音乐/参考 MP4；
   - 自动分析音乐 BPM、鼓点与 Drop 爆发点，并自动检测每段 AI 视频的运动活跃度（自动跳过 AI 视频常见的开头静止/末尾冻帧）；
   - Drop 前按稳健节拍切镜（默认每 2 拍切一次），Drop 后切换高频强卡点切镜（默认每 1 拍切一次）；
   - 画面采用 Lanczos 满屏无变形居中裁切 + 零晃动稳定输出（可选 Drop 极简 2 帧洁白闪光），编码为标准 1920×1080 30fps BT.709 MP4。

2. `extract` — 把 AI-MP4 去重抽帧导出为 Keynote 6.0 背景序列（`film/assets/seq/<name>/`）：
   - 自动剔除重复/卡顿帧并均匀重定时为指定帧数，供 Keynote 6.0 在穿越幕、闪回幕或落幕中叠加瑞士极简排版。
"""
import argparse
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile

import cv2
import numpy as np

# 允许直接复用同目录 beat_sync.py 的节拍分析核心
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from beat_sync import analyze_beats, export_aligned_audio


def parse_size(s):
    w, h = s.lower().split('x')
    return int(w), int(h)


def cover_resize(frame, tw, th):
    """保持纵横比满屏居中裁切至目标分辨率（无拉伸、零抖动）。"""
    h, w = frame.shape[:2]
    scale = max(tw / float(w), th / float(h))
    nw, nh = int(round(w * scale)), int(round(h * scale))
    resized = cv2.resize(frame, (nw, nh), interpolation=cv2.INTER_LANCZOS4)
    x0 = max(0, (nw - tw) // 2)
    y0 = max(0, (nh - th) // 2)
    return resized[y0:y0 + th, x0:x0 + tw]


def load_active_frames(video_path, tw, th, target_fps=30, max_frames=900, min_mad=0.20):
    """读取 AI-MP4 并按目标帧率重采样，自动剔除首尾静止废帧与极低变化重复帧。"""
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f'无法打开视频文件: {video_path}')
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    raw = []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        raw.append(fr)
    cap.release()
    if not raw:
        raise RuntimeError(f'视频无有效帧: {video_path}')

    # 重采样到 target_fps 帧序
    dur = len(raw) / float(src_fps)
    n_out = min(max_frames, max(1, int(round(dur * target_fps))))
    sampled = []
    for i in range(n_out):
        idx = min(len(raw) - 1, int(round((i / float(target_fps)) * src_fps)))
        sampled.append(cover_resize(raw[idx], tw, th))

    # 计算相邻灰度 MAD，过滤 AI 视频常见的首尾静止冻帧
    if len(sampled) > 6:
        grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) for f in sampled]
        mads = [float(np.abs(grays[i] - grays[i - 1]).mean()) for i in range(1, len(grays))]
        # 找到首尾有效动态范围
        active = [i for i, m in enumerate(mads) if m >= min_mad]
        if len(active) >= 6:
            lo = max(0, active[0])
            hi = min(len(sampled), active[-1] + 2)
            sampled = sampled[lo:hi]
            # 去除中段连续静止重复帧（保留至少 1 帧）
            dedup = [sampled[0]]
            prev_g = cv2.cvtColor(sampled[0], cv2.COLOR_BGR2GRAY).astype(np.float32)
            for f in sampled[1:]:
                g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32)
                if float(np.abs(g - prev_g).mean()) >= min_mad * 0.65:
                    dedup.append(f)
                    prev_g = g
            if len(dedup) >= 6:
                sampled = dedup

    return sampled


def build_cut_plan(beat_info, pre_beats=2, drop_beats=1):
    """基于音乐节拍与 Drop 爆发点生成切镜区间列表 [(f0, f1, is_drop_hit, is_bar_hit), ...]。"""
    beats = beat_info['beats']
    total_frames = beat_info['frames']
    drop_time = beat_info['dropTime']

    cut_frames = [0]
    cut_meta = {0: (False, True)}
    idx = 0
    while idx < len(beats):
        b = beats[idx]
        step = drop_beats if b['time'] >= drop_time - 1e-4 else pre_beats
        nxt = idx + max(1, step)
        if nxt < len(beats):
            nf = beats[nxt]['frame']
            if 0 < nf < total_frames and nf != cut_frames[-1]:
                cut_frames.append(nf)
                cut_meta[nf] = (beats[nxt]['isDrop'], beats[nxt]['isDownbeat'])
        idx = nxt

    # 确保 Drop 精确帧必在切镜列表中
    df = beat_info['dropFrame']
    if 0 < df < total_frames and df not in cut_frames:
        cut_frames.append(df)
        cut_meta[df] = (True, True)
        cut_frames.sort()

    cut_frames.append(total_frames)
    segments = []
    for i in range(len(cut_frames) - 1):
        f0, f1 = cut_frames[i], cut_frames[i + 1]
        if f1 <= f0:
            continue
        is_drop, is_bar = cut_meta.get(f0, (False, False))
        segments.append((f0, f1, is_drop, is_bar))
    return segments


def run_montage(args):
    tw, th = parse_size(args.size)
    clips = list(args.clips or [])
    if args.clips_dir:
        for ext in ('*.mp4', '*.mov', '*.mkv', '*.webm'):
            clips.extend(sorted(glob.glob(os.path.join(args.clips_dir, ext))))
    clips = [os.path.abspath(c) for c in clips if os.path.isfile(c)]
    if not clips:
        raise SystemExit('错误：请通过 --clips 或 --clips-dir 提供至少一个 AI-MP4 视频文件。')

    # 1. 节拍分析与音频对齐
    tmp_dir = tempfile.mkdtemp(prefix='beat_cut_')
    try:
        if args.beats and os.path.isfile(args.beats):
            with open(args.beats, 'r', encoding='utf-8') as f:
                beat_info = json.load(f)
            audio_src = args.audio or clips[0]
            aligned_audio = os.path.join(tmp_dir, 'audio.m4a')
            export_aligned_audio(audio_src, aligned_audio, beat_info.get('trimStart', 0.0), beat_info['duration'], fade_out=args.fade_out)
        else:
            audio_src = args.audio or clips[0]
            beat_info = analyze_beats(audio_src, target_dur=args.dur, start=args.start, force_bpm=args.bpm, fps=args.fps)
            aligned_audio = os.path.join(tmp_dir, 'audio.m4a')
            export_aligned_audio(audio_src, aligned_audio, beat_info['trimStart'], beat_info['duration'], fade_out=args.fade_out)

        print(f"[beat_cut_mp4] 节拍锁定: BPM={beat_info['bpm']}, dur={beat_info['duration']:.3f}s "
              f"({beat_info['frames']}f), Drop={beat_info['dropTime']:.3f}s")

        # 2. 预加载全部 AI-MP4 活跃帧池
        pools = []
        for cp in clips:
            frs = load_active_frames(cp, tw, th, target_fps=args.fps, min_mad=args.min_mad)
            pools.append({'name': os.path.basename(cp), 'frames': frs, 'cursor': 0})
            print(f"  + 载入素材: {os.path.basename(cp)} -> 活跃有效帧 {len(frs)} 帧")

        # 3. 生成节拍切镜计划并逐帧合成到临时 JPEG 序列（零抖动、零黑帧）
        segments = build_cut_plan(beat_info, pre_beats=args.cut_every, drop_beats=args.drop_cut_every)
        print(f"[beat_cut_mp4] 共规划 {len(segments)} 个卡点切镜段（Drop 前每 {args.cut_every} 拍，Drop 后每 {args.drop_cut_every} 拍）")

        frame_dir = os.path.join(tmp_dir, 'frames')
        os.makedirs(frame_dir, exist_ok=True)

        written = 0
        for seg_idx, (f0, f1, is_drop, is_bar) in enumerate(segments):
            seg_len = f1 - f0
            # 若仅有 1 个长视频，自动按黄金偏移跳转到不同镜头位置；多视频则轮切
            pool = pools[seg_idx % len(pools)]
            p_frames = pool['frames']
            n_avail = len(p_frames)
            if len(pools) == 1 and n_avail > seg_len * 2:
                start_i = int((seg_idx * 0.6180339887 * n_avail) % max(1, n_avail - seg_len))
            else:
                start_i = pool['cursor'] % n_avail
                pool['cursor'] = (start_i + seg_len) % n_avail

            for k in range(seg_len):
                # 若素材比段落短，自动平滑往返播放（ping-pong），避免生硬回跳卡顿
                if n_avail <= 1:
                    src_i = 0
                else:
                    period = 2 * (n_avail - 1)
                    pos = (start_i + k) % period
                    src_i = pos if pos < n_avail else period - pos
                img = p_frames[src_i]

                # 可选极简 Drop / 小节洁白闪光（仅前 2 帧柔和叠亮，绝不晃动画面）
                if args.transition == 'flash' and k < 2 and (is_drop or (is_bar and seg_idx > 0)):
                    alpha = 0.38 if (is_drop and k == 0) else 0.16
                    img = np.clip(img.astype(np.float32) * (1.0 - alpha) + 255.0 * alpha, 0, 255).astype(np.uint8)
                elif args.transition == 'dip' and k == 0 and seg_idx > 0:
                    img = (img.astype(np.float32) * 0.45).astype(np.uint8)

                out_jpg = os.path.join(frame_dir, f'f_{written:05d}.jpg')
                cv2.imwrite(out_jpg, img, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
                written += 1

        # 4. 编码为广播级 BT.709 Limited MP4（严禁 -shortest，保证精确帧数）
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        vf = (
            f'scale={tw}:{th}:in_color_matrix=bt601:in_range=full:'
            'out_color_matrix=bt709:out_range=tv,format=yuv420p'
        )
        subprocess.run([
            'ffmpeg', '-v', 'error', '-y',
            '-framerate', str(args.fps),
            '-i', os.path.join(frame_dir, 'f_%05d.jpg'),
            '-i', aligned_audio,
            '-vf', vf,
            '-c:v', 'libx264', '-profile:v', 'high', '-crf', '16', '-preset', 'slow',
            '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
            '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2',
            '-movflags', '+faststart',
            args.out,
        ], check=True)
        print(f"[beat_cut_mp4] 卡点成片输出成功: {args.out} ({written} 帧 / {written / args.fps:.3f}s)")

        if args.out_plan:
            os.makedirs(os.path.dirname(os.path.abspath(args.out_plan)), exist_ok=True)
            with open(args.out_plan, 'w', encoding='utf-8') as f:
                json.dump({
                    'bpm': beat_info['bpm'],
                    'duration': beat_info['duration'],
                    'frames': written,
                    'dropTime': beat_info['dropTime'],
                    'clips': [os.path.basename(c) for c in clips],
                    'segments': [{'f0': a, 'f1': b, 'isDrop': d, 'isBar': r} for a, b, d, r in segments],
                }, f, ensure_ascii=False, indent=2)
                f.write('\n')
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def run_extract(args):
    """导出可供 Keynote 6.0 引擎 MEDIA_BG 叠加的去重 AI-MP4 帧序列。"""
    tw, th = parse_size(args.size)
    frames = load_active_frames(args.clip, tw, th, target_fps=args.fps, max_frames=max(args.frames * 2, 300), min_mad=args.min_mad)
    os.makedirs(args.out_dir, exist_ok=True)
    # 均匀重定时为目标帧数
    n_avail = len(frames)
    for i in range(args.frames):
        idx = min(n_avail - 1, int(round((i / float(max(1, args.frames - 1))) * (n_avail - 1)))) if args.frames > 1 else 0
        out_jpg = os.path.join(args.out_dir, f'f_{i + 1:04d}.jpg')
        cv2.imwrite(out_jpg, frames[idx], [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    meta = {'source': os.path.basename(args.clip), 'n': args.frames, 'width': tw, 'height': th, 'fps': args.fps}
    with open(os.path.join(args.out_dir, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f"[beat_cut_mp4] 已导出 Keynote 背景序列: {args.out_dir} ({args.frames} 帧, {tw}x{th})")


def main():
    ap = argparse.ArgumentParser(description='AI-MP4 自动卡点剪辑与 Keynote 序列融合工具')
    sub = ap.add_subparsers(dest='mode', required=True)

    pm = sub.add_parser('montage', help='直接把 1 个或多个 AI-MP4 按音乐节拍精准卡点混剪成片')
    pm.add_argument('--clips', nargs='*', help='AI-MP4 视频路径列表')
    pm.add_argument('--clips-dir', default=None, help='包含多个 AI-MP4 的目录')
    pm.add_argument('--audio', default=None, help='卡点音乐或带音轨的参考 MP4（默认取首个视频音轨）')
    pm.add_argument('--beats', default=None, help='可选：直接复用 beat_sync.py 生成的 beats.json')
    pm.add_argument('--out', required=True, help='输出卡点 MP4 路径')
    pm.add_argument('--out-plan', default=None, help='可选：输出切镜方案 JSON')
    pm.add_argument('--dur', type=float, default=30.0, help='目标成片时长（秒，默认 30.0）')
    pm.add_argument('--start', type=float, default=0.0, help='音频起始秒数（默认 0.0）')
    pm.add_argument('--bpm', type=float, default=None, help='可选：手动覆盖 BPM')
    pm.add_argument('--fps', type=int, default=30, help='输出帧率（默认 30）')
    pm.add_argument('--size', default='1920x1080', help='目标分辨率（默认 1920x1080）')
    pm.add_argument('--cut-every', type=int, default=2, help='Drop 前每几拍切一次镜（默认 2 拍）')
    pm.add_argument('--drop-cut-every', type=int, default=1, help='Drop 后每几拍切一次镜（默认 1 拍）')
    pm.add_argument('--transition', choices=['none', 'flash', 'dip'], default='none', help='大拍/Drop 极简转场（默认 none 干脆硬切）')
    pm.add_argument('--fade-out', type=float, default=0.85, help='尾部音频淡出秒数')
    pm.add_argument('--min-mad', type=float, default=0.18, help='过滤 AI 视频静止帧的最小灰度 MAD 阈值')

    pe = sub.add_parser('extract', help='把 AI-MP4 去重抽帧导出为 Keynote 6.0 背景序列')
    pe.add_argument('--clip', required=True, help='输入 AI-MP4 路径')
    pe.add_argument('--out-dir', required=True, help='输出序列目录（如 film/assets/seq/tunnel）')
    pe.add_argument('--frames', type=int, default=60, help='目标导出帧数（默认 60）')
    pe.add_argument('--fps', type=int, default=30, help='采样帧率（默认 30）')
    pe.add_argument('--size', default='1920x1080', help='目标分辨率（默认 1920x1080）')
    pe.add_argument('--min-mad', type=float, default=0.18, help='过滤静止帧阈值')

    args = ap.parse_args()
    if args.mode == 'montage':
        run_montage(args)
    else:
        run_extract(args)


if __name__ == '__main__':
    main()
