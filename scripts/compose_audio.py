#!/usr/bin/env python3
"""Keynote 6.0 专属无版权电子卡点配乐合成器（默认 120.00 BPM · 30.000s · 16.00s Drop）。

100% 原创程序化合成（MIT 开源完全无版权风险），严格对齐 Keynote 6.0 的 15 小节节拍结构：
- 0.00–2.00s（Bar 1）：底鼓 + 干脆击掌引入
- 2.00–6.00s（Bars 2–3）：3.25/3.50/3.75s 切分闪回击打 + 4.50s 英雄落锤
- 6.00–14.00s（Bars 4–7）：稳定优雅的 120 BPM 极简电子主歌律动
- 14.00–16.00s（Bar 8）：低频抽离 + 高频上升蓄力（Pre-Drop 穿越 ASTRA）
- 16.00–26.00s（Bars 9–13）：饱满高能主副歌 Drop（重低音 + 晶莹琶音 + 强拍击掌）
- 26.00–30.00s（Bars 14–15）：优雅收束与最后 0.85s 柔滑淡出
"""
import argparse
import os
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100


def lp(sig, cut, order=3):
    sos = butter(order, min(cut, SR * 0.45), btype='low', fs=SR, output='sos')
    return sosfilt(sos, sig)


def bp(sig, lo, hi, order=2):
    sos = butter(order, [max(20.0, lo), min(hi, SR * 0.45)], btype='bandpass', fs=SR, output='sos')
    return sosfilt(sos, sig)


def mix(buf, t0, mono, gain=1.0, pan=0.0):
    n_tot = len(buf)
    i0 = int(round(t0 * SR))
    if i0 >= n_tot or i0 < 0:
        return
    i1 = min(n_tot, i0 + len(mono))
    seg = mono[:i1 - i0] * gain
    buf[i0:i1, 0] += seg * np.sqrt(0.5 * (1.0 - pan))
    buf[i0:i1, 1] += seg * np.sqrt(0.5 * (1.0 + pan))


def kick(punch=1.0):
    n = int(round(0.20 * SR))
    t = np.arange(n) / SR
    f = 45.0 + 115.0 * np.exp(-t * 42.0)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - np.exp(-t * 950)) * np.exp(-t * 16.5)
    click = np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 240) * 0.14
    return (body + click) * punch


def clap(rng, bright=1.0):
    n = int(round(0.14 * SR))
    t = np.arange(n) / SR
    raw = np.zeros(n, dtype=np.float64)
    for d in (0.0, 0.010, 0.021):
        i = int(d * SR)
        seg = rng.standard_normal(n - i) * np.exp(-np.arange(n - i) / SR * 38)
        raw[i:] += seg * 0.45
    return bp(raw, 950, 7200 * bright) * (1 - np.exp(-t * 1200))


def hat(rng):
    n = int(round(0.055 * SR))
    t = np.arange(n) / SR
    return bp(rng.standard_normal(n), 6800, 15000) * (1 - np.exp(-t * 1400)) * np.exp(-t * 74)


def bass_note(freq, dur=0.45):
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    w = np.sin(2 * np.pi * freq * t) + 0.42 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 9) + 0.18 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 14)
    return lp(w, 460.0, order=2) * (1 - np.exp(-t * 400)) * np.exp(-t * 5.2)


def pluck(freq, dur=0.28):
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    w = 0.72 * np.sin(2 * np.pi * freq * t) + 0.22 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 11) + 0.08 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 18)
    return w * (1 - np.exp(-t * 480)) * np.exp(-t * 8.4)


def pad_chord(freqs, dur, bright=1050.0):
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    s = np.zeros(n, dtype=np.float64)
    for idx, f in enumerate(freqs):
        det = 1.0 + (idx - 1) * 0.0014
        s += np.sin(2 * np.pi * f * t) + 0.30 * np.sin(2 * np.pi * f * det * t) + 0.09 * np.sin(2 * np.pi * f * 2 * t)
    s = lp(s / max(len(freqs), 1), bright, order=2)
    atk, rel = min(int(0.35 * SR), n // 3), min(int(0.45 * SR), n // 3)
    env = np.ones(n, dtype=np.float64)
    if atk:
        env[:atk] = np.linspace(0, 1, atk) ** 1.4
    if rel:
        env[-rel:] = np.linspace(1, 0, rel) ** 1.4
    return s * env


def riser(rng, dur=1.95):
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    u = t / max(dur, 1e-6)
    f = 180.0 + 820.0 * (u ** 2.2)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * (u ** 2.0) * 0.16
    air = bp(rng.standard_normal(n), 500, 5200) * (u ** 2.4) * 0.28
    return (tone + air) * (1 - np.exp(-t * 30))


def sub_impact(dur=0.68):
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    f = 98.0 * np.exp(-t * 2.8) + 38.0
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - np.exp(-t * 240)) * np.exp(-t * 4.0)


def main():
    ap = argparse.ArgumentParser(description='无版权 120 BPM 电子卡点配乐合成器（对齐 Keynote 6.0）')
    ap.add_argument('--out', default='_ref/audio.m4a', help='输出 AAC 路径')
    ap.add_argument('--bpm', type=float, default=120.0, help='BPM（默认 120.0）')
    ap.add_argument('--dur', type=float, default=30.0, help='总时长秒数（默认 30.0）')
    ap.add_argument('--drop', type=float, default=16.0, help='主副歌 Drop 时刻秒数（默认 16.0）')
    ap.add_argument('--seed', type=int, default=6306, help='随机种子')
    a = ap.parse_args()

    rng = np.random.default_rng(a.seed)
    beat = 60.0 / a.bpm
    bar = beat * 4.0
    n_tot = int(round(a.dur * SR))
    buf = np.zeros((n_tot, 2), dtype=np.float64)

    chords = [
        [164.81, 246.94, 293.66, 369.99],  # Em9
        [130.81, 196.00, 246.94, 329.63],  # Cmaj7
        [196.00, 246.94, 293.66, 369.99],  # Gmaj7
        [146.83, 220.00, 293.66, 329.63],  # Dsus2
    ]
    roots = [82.41, 65.41, 98.00, 73.42]
    arp_notes = [659.25, 739.99, 587.33, 493.88, 659.25, 783.99, 739.99, 587.33]

    # 1. 铺底和声（每小节交替叠化，绝不断档）
    n_bars = int(np.ceil(a.dur / bar))
    for b in range(n_bars):
        t0 = b * bar
        in_drop = (t0 >= a.drop - 0.05) and (t0 < a.dur - bar * 2.0 + 0.05)
        pre_drop = (a.drop - bar - 0.05 <= t0 < a.drop - 0.05)
        br = 1320.0 if in_drop else (920.0 if pre_drop else 1040.0)
        g = 0.24 if in_drop else 0.19
        mix(buf, t0, pad_chord(chords[b % 4], bar + 0.35, br), gain=g)

    # 2. 逐拍鼓组、贝斯与晶莹琶音（精确卡死每一拍与 Drop！）
    n_beats = int(np.floor(a.dur / beat))
    for k in range(n_beats):
        t = k * beat
        b_idx = k // 4
        b_in = k % 4
        in_pre = (a.drop - bar - 0.05 <= t < a.drop - 0.05)
        in_drop = (a.drop - 0.05 <= t < a.dur - bar * 2.0 + 0.05)
        in_outro = (t >= a.dur - bar * 2.0 + 0.05)

        if in_pre:
            # Pre-Drop 小节：前两拍压低频，后两拍抽空低频让位上升 Riser！
            if b_in < 2:
                mix(buf, t, kick(0.85), gain=0.32)
            mix(buf, t, hat(rng), gain=0.10)
            mix(buf, t + beat * 0.5, hat(rng), gain=0.12)
            continue

        if in_outro:
            # 最后两小节优雅收束（仅柔和脉冲 + 晶莹钟音）
            if b_in == 0:
                mix(buf, t, sub_impact(0.60), gain=0.26)
            if b_in % 2 == 0 and t < a.dur - 1.2:
                mix(buf, t, kick(0.65), gain=0.22)
            mix(buf, t, pluck(arp_notes[k % len(arp_notes)], 0.36), gain=0.09, pan=-0.2 if k % 2 == 0 else 0.2)
            continue

        # 常规主歌与高能副歌 Drop
        if b_in % 2 == 0:
            mix(buf, t, kick(1.08 if in_drop else 0.92), gain=0.40 if in_drop else 0.34)
        else:
            mix(buf, t, clap(rng, 1.15 if in_drop else 0.95), gain=0.34 if in_drop else 0.26)
            if in_drop:
                mix(buf, t, kick(0.82), gain=0.28)

        # 8 分音符闭合踩镲 + 切分闪回鼓点
        mix(buf, t + beat * 0.5, hat(rng), gain=0.14 if in_drop else 0.10, pan=0.18 if k % 2 == 0 else -0.18)

        # 贝斯脉冲
        root = roots[b_idx % 4]
        mix(buf, t, bass_note(root, beat * 0.85), gain=0.30 if in_drop else 0.21)
        if in_drop:
            mix(buf, t + beat * 0.5, bass_note(root * 1.5, beat * 0.45), gain=0.15)

        # 晶莹立体声八分琶音
        mix(buf, t, pluck(arp_notes[(k * 2) % len(arp_notes)], 0.24), gain=0.11 if in_drop else 0.08, pan=-0.24)
        mix(buf, t + beat * 0.5, pluck(arp_notes[(k * 2 + 1) % len(arp_notes)], 0.22), gain=0.10 if in_drop else 0.07, pan=0.24)

    # 3. 开篇闪回切分重音（3.25 / 3.75 / 4.25s）+ 4.50s 英雄锁标落锤 + Pre-Drop Riser + 16.00s 大 Drop 爆发！
    for ts in [3.25, 3.75, 4.25]:
        if ts < a.dur:
            mix(buf, ts, clap(rng, 1.25), gain=0.22, pan=0.15)
    if 4.5 < a.dur:
        mix(buf, 4.5, sub_impact(0.58), gain=0.34)
    if a.drop - bar >= 0:
        mix(buf, a.drop - bar, riser(rng, bar - 0.04), gain=0.95)
    if a.drop < a.dur:
        mix(buf, a.drop, sub_impact(0.75), gain=0.46)
        mix(buf, a.drop, pluck(987.77, 0.72), gain=0.18)

    # 4. 精确 8 分音符立体声空间延迟 + 平滑尾淡出 + 软限幅
    d1 = int(round(beat * 0.5 * SR))
    wet = np.zeros_like(buf)
    if d1 < n_tot:
        wet[d1:, 0] += buf[:-d1, 1] * 0.16
        wet[d1:, 1] += buf[:-d1, 0] * 0.16
    buf = buf + wet

    fade_n = min(n_tot, int(round(0.85 * SR)))
    buf[-fade_n:] *= np.linspace(1.0, 0.0, fade_n)[:, None] ** 1.6
    peak = float(np.max(np.abs(buf)))
    if peak > 0:
        buf = np.tanh(buf / peak * 1.15) * 0.86

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf:
        wav_path = tf.name
    try:
        pcm = np.clip(buf * 32767.0, -32768, 32767).astype(np.int16)
        wavfile.write(wav_path, SR, pcm)
        subprocess.run([
            'ffmpeg', '-v', 'error', '-y', '-i', wav_path,
            '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2', a.out
        ], check=True)
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)
    print(f'[compose_audio] 无版权卡点配乐生成成功 ({a.bpm:.1f} BPM, {a.dur:.3f}s, Drop@{a.drop:.2f}s) -> {a.out}')


if __name__ == '__main__':
    main()
