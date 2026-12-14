#!/usr/bin/env python3
"""通用音频 / MP4 自动节拍检测、Drop 识别与零误差首拍对齐工具。

支持任意音频或视频输入（.mp4 / .mov / .m4a / .mp3 / .wav / .flac）：
1. 提取单声道 44.1kHz PCM，基于 10ms 频谱通量（Spectral Flux）与低频能量（<160Hz）自动测算精确 BPM；
2. 网格相位搜索精确找到首拍偏移 offset（自动裁去开头静音/前导杂音，使第 1 拍严格落在 0.000s）；
3. 自动定位主副歌爆发点（Drop 小节），将 Pre-Drop 穿越幕（K07）严丝合缝卡在 Drop 前 1 小节；
4. 输出：
   - 校准并柔滑尾淡出的 `_ref/audio.m4a`（AAC 256k 44.1kHz 立体声）
   - 供 `beat_cut_mp4.py` 使用的 `beats.json`
   - 供 Keynote 6.0 引擎直接读取的 `film/js/beats.js`
   - 供 `qa.py` 回归验收使用的 `spec.json`
"""
import argparse
import json
import os
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt


def extract_mono_pcm(src_path, start=0.0, dur=35.0, sr=44100):
    """使用 ffmpeg 提取单声道浮点 PCM 波形。"""
    tmp = tempfile.NamedTemporaryFile(suffix='.wav', delete=False).name
    try:
        cmd = ['ffmpeg', '-v', 'error', '-y']
        if start > 0:
            cmd += ['-ss', f'{start:.3f}']
        cmd += ['-i', src_path, '-t', f'{dur:.3f}', '-vn', '-ar', str(sr), '-ac', '1', tmp]
        subprocess.run(cmd, check=True)
        got_sr, data = wavfile.read(tmp)
        if data.dtype == np.int16:
            y = data.astype(np.float64) / 32768.0
        elif data.dtype == np.int32:
            y = data.astype(np.float64) / 2147483648.0
        else:
            y = data.astype(np.float64)
        return got_sr, y
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def analyze_beats(src_path, target_dur=30.0, start=0.0, force_bpm=None, fps=30):
    """核心算法：测算 BPM、首拍相位偏移、每拍/每小节时刻与 Drop 爆发点。"""
    sr, y = extract_mono_pcm(src_path, start=start, dur=target_dur + 2.5)
    actual_avail = len(y) / sr
    if actual_avail < 4.0:
        raise ValueError(f'输入音频有效时长过短（仅 {actual_avail:.2f}s），至少需要 4 秒。')
    dur = min(target_dur, max(4.0, actual_avail - 0.15))

    hop = int(round(sr * 0.010))  # 10ms 步长（441 samples @ 44.1kHz）
    win = 1024
    n_hops = max(1, (len(y) - win) // hop)
    hann = np.hanning(win)

    low_sig = sosfilt(butter(4, 160.0, btype='low', fs=sr, output='sos'), y)
    low_env = np.zeros(n_hops, dtype=np.float64)
    tot_env = np.zeros(n_hops, dtype=np.float64)
    flux = np.zeros(n_hops, dtype=np.float64)

    prev_mag = None
    for i in range(n_hops):
        s0 = i * hop
        seg = y[s0:s0 + win]
        lseg = low_sig[s0:s0 + win]
        tot_env[i] = np.sqrt(np.mean(seg * seg))
        low_env[i] = np.sqrt(np.mean(lseg * lseg))
        mag = np.abs(np.fft.rfft(seg * hann))
        if prev_mag is not None:
            flux[i] = np.maximum(0.0, mag - prev_mag).sum()
        prev_mag = mag

    # 1. 测算 BPM（85–165 BPM 对应 lag = 36..71 hops）
    if force_bpm is not None and force_bpm > 0:
        bpm = float(force_bpm)
    else:
        f0 = flux - flux.mean()
        ac = np.correlate(f0, f0, mode='full')[len(f0) - 1:]
        lo_lag, hi_lag = 36, min(72, len(ac) - 2)
        best_lg = int(np.argmax(ac[lo_lag:hi_lag]) + lo_lag)
        if 1 <= best_lg < len(ac) - 1:
            denom = ac[best_lg - 1] - 2.0 * ac[best_lg] + ac[best_lg + 1]
            delta = 0.5 * (ac[best_lg - 1] - ac[best_lg + 1]) / denom if abs(denom) > 1e-9 else 0.0
            lg_f = best_lg + np.clip(delta, -0.5, 0.5)
        else:
            lg_f = float(best_lg)
        bpm = 60.0 / (lg_f * 0.010)
        # 若极其接近整数 BPM（误差 < 0.35 BPM），自动吸附到干净整数，避免长程累积漂移
        if abs(bpm - round(bpm)) < 0.35:
            bpm = float(round(bpm))

    beat_sec = 60.0 / bpm
    bar_sec = beat_sec * 4.0

    # 2. 相位网格搜索：寻找最佳首拍偏移 offset（范围 0 .. beat_sec），让最多强拍落在整数网格
    max_off_hops = max(1, int(round(beat_sec * 100)))
    best_off_hop = 0
    best_score = -1.0
    n_beats_eval = int(min(dur, len(flux) * 0.01 - beat_sec) / beat_sec)
    for oh in range(max_off_hops):
        idxs = [int(round(oh + k * beat_sec * 100)) for k in range(n_beats_eval)]
        idxs = [ix for ix in idxs if 0 <= ix < len(flux)]
        if not idxs:
            continue
        # 统计落点 ±10ms 窗口的通量之和
        sc = sum(float(np.max(flux[max(0, ix - 1):min(len(flux), ix + 2)])) for ix in idxs)
        if sc > best_score:
            best_score = sc
            best_off_hop = oh
    offset_sec = best_off_hop * 0.010
    # 若偏移大于 0.75 拍且开头前 0.08s 已有强能量，改取近 0 相位，避免裁掉开篇重音
    if offset_sec > beat_sec * 0.75 and float(np.max(flux[:8])) > float(np.percentile(flux, 75)):
        offset_sec = float(np.argmax(flux[:8])) * 0.010

    # 确保裁剪后可用时长不越界（若原音频正好等于 target_dur 且 offset=0，不平白丢掉最后一帧）
    trim_start = start + offset_sec
    avail_after = (start + actual_avail) - trim_start
    if avail_after >= target_dur - 0.03:
        final_dur = target_dur
    else:
        final_dur = max(4.0, avail_after)
    total_frames = int(round(final_dur * fps))
    final_dur = total_frames / float(fps)

    # 3. 对齐后能量曲线，探测主副歌爆发点（Drop 小节）
    off_idx = int(round(offset_sec * 100))
    aligned_low = low_env[off_idx:]
    aligned_tot = tot_env[off_idx:]
    aligned_flux = flux[off_idx:]

    n_bars = max(4, int(final_dur // bar_sec))
    bar_energies = []
    for b in range(n_bars):
        i0 = int(round(b * bar_sec * 100))
        i1 = min(len(aligned_tot), int(round((b + 1) * bar_sec * 100)))
        if i1 <= i0:
            bar_energies.append(0.0)
        else:
            bar_energies.append(float(0.6 * aligned_low[i0:i1].mean() + 0.4 * aligned_tot[i0:i1].mean()))

    # 在 35%–70% 区间寻找能量跃升最猛烈的小节作为 Drop
    lo_b = max(3, int(round(n_bars * 0.35)))
    hi_b = min(n_bars - 3, max(lo_b + 1, int(round(n_bars * 0.70))))
    drop_bar = int(round(n_bars * 0.53))
    best_jump = -1e9
    for b in range(lo_b, hi_b + 1):
        prev_e = bar_energies[b - 1]
        cur_e = bar_energies[b]
        # 同时考虑跃升幅度与绝对能量
        jump = (cur_e - prev_e) * 2.0 + cur_e * 0.4
        if jump > best_jump:
            best_jump = jump
            drop_bar = b

    drop_time = round(drop_bar * bar_sec, 4)

    # 4. 生成所有拍点与小节列表（含每拍能量强度，供 AI-MP4 卡点剪辑器使用）
    beats = []
    k = 0
    while True:
        t = round(k * beat_sec, 4)
        if t >= final_dur - 1e-4:
            break
        ih = min(len(aligned_flux) - 1, max(0, int(round(t * 100))))
        w0, w1 = max(0, ih - 2), min(len(aligned_flux), ih + 3)
        strength = float(np.max(aligned_flux[w0:w1])) if w1 > w0 else 0.0
        beats.append({
            'index': k,
            'bar': k // 4,
            'beatInBar': k % 4,
            'time': t,
            'frame': int(round(t * fps)),
            'strength': round(strength, 1),
            'isDownbeat': (k % 4 == 0),
            'isDrop': (k == drop_bar * 4),
        })
        k += 1

    # 归一化强度 0..1
    max_st = max((b['strength'] for b in beats), default=1.0) or 1.0
    for b in beats:
        b['normStrength'] = round(b['strength'] / max_st, 3)

    # 5. 计算 Keynote 6.0 13 幕自适应时间表（把 K07 穿越幕精准锁在 Drop 前 1 小节！）
    # 标准 15 小节模板按比例映射到任意 n_bars，且保证每一幕均严格落在整数帧与节拍点上
    def snap_t(t):
        return round(int(round(t * fps)) / float(fps), 4)

    # 若接近 30s / 120 BPM（15 小节且 drop_bar == 8），直接采用黄金 15 小节布局；否则自适应按小节分配
    if abs(bpm - 120.0) < 1.0 and total_frames == 900 and drop_bar == 8:
        acts = {
            'k01': [0.0, 2.0],
            'k02': [2.0, 6.0],
            'k02HeroStart': 4.5,
            'k03': [6.0, 8.0],
            'k04': [8.0, 10.0],
            'k05': [10.0, 12.0],
            'k06': [12.0, 14.0],
            'k07': [14.0, 16.0],
            'k08': [16.0, 18.0],
            'k09': [18.0, 20.0],
            'k10': [20.0, 22.0],
            'k11': [22.0, 24.0],
            'k12': [24.0, 26.0],
            'k13': [26.0, 30.0],
        }
        flash_open = [15, 15, 8, 7, 8, 7, 8, 7]
        flash_climax = [15, 15, 15, 15]
    else:
        # 自适应节拍规划：前段（0..drop_time）分配 K01..K07，后段（drop_time..final_dur）分配 K08..K13
        pre_dur = max(6.0, drop_time)
        post_dur = max(6.0, final_dur - drop_time)
        k07_dur = min(bar_sec, pre_dur * 0.18)
        k07_t0 = snap_t(drop_time - k07_dur)
        k01_t1 = snap_t(min(bar_sec, k07_t0 * 0.16))
        k02_t1 = snap_t(k01_t1 + min(bar_sec * 2.0, (k07_t0 - k01_t1) * 0.36))
        hero_dur = min(beat_sec * 3.0, (k02_t1 - k01_t1) * 0.4)
        k02_hero = snap_t(k02_t1 - hero_dur)
        mid_span = (k07_t0 - k02_t1) / 4.0

        post_unit = post_dur / 7.0  # K08..K12 各占 1 份，K13 占 2 份
        acts = {
            'k01': [0.0, k01_t1],
            'k02': [k01_t1, k02_t1],
            'k02HeroStart': k02_hero,
            'k03': [k02_t1, snap_t(k02_t1 + mid_span)],
            'k04': [snap_t(k02_t1 + mid_span), snap_t(k02_t1 + mid_span * 2)],
            'k05': [snap_t(k02_t1 + mid_span * 2), snap_t(k02_t1 + mid_span * 3)],
            'k06': [snap_t(k02_t1 + mid_span * 3), k07_t0],
            'k07': [k07_t0, snap_t(drop_time)],
            'k08': [snap_t(drop_time), snap_t(drop_time + post_unit)],
            'k09': [snap_t(drop_time + post_unit), snap_t(drop_time + post_unit * 2)],
            'k10': [snap_t(drop_time + post_unit * 2), snap_t(drop_time + post_unit * 3)],
            'k11': [snap_t(drop_time + post_unit * 3), snap_t(drop_time + post_unit * 4)],
            'k12': [snap_t(drop_time + post_unit * 4), snap_t(drop_time + post_unit * 5)],
            'k13': [snap_t(drop_time + post_unit * 5), final_dur],
        }
        # 计算前段 8 张闪卡与高潮 4 张闪卡的精确整数帧配额
        f_open_tot = max(16, int(round((k02_hero - k01_t1) * fps)))
        w_open = [2, 2, 1, 1, 1, 1, 1, 1]
        flash_open = [max(2, int(round(f_open_tot * w / sum(w_open)))) for w in w_open]
        flash_open[-1] += f_open_tot - sum(flash_open)

        f_clx_tot = max(12, int(round((acts['k12'][1] - acts['k12'][0]) * fps)))
        q, r = divmod(f_clx_tot, 4)
        flash_climax = [q + (1 if i < r else 0) for i in range(4)]

    return {
        'source': os.path.basename(src_path),
        'bpm': round(bpm, 2),
        'fps': fps,
        'duration': round(final_dur, 4),
        'frames': total_frames,
        'beatSec': round(beat_sec, 4),
        'barSec': round(bar_sec, 4),
        'trimStart': round(trim_start, 4),
        'offsetSec': round(offset_sec, 4),
        'dropBar': drop_bar,
        'dropTime': drop_time,
        'dropFrame': int(round(drop_time * fps)),
        'acts': acts,
        'flashOpenFrames': flash_open,
        'flashClimaxFrames': flash_climax,
        'beats': beats,
    }


def export_aligned_audio(src_path, out_audio, trim_start, duration, fade_out=0.85):
    """按精确首拍偏移裁切音频，并加上自然柔和的尾声淡出。"""
    os.makedirs(os.path.dirname(os.path.abspath(out_audio)), exist_ok=True)
    fade_st = max(0.0, duration - fade_out)
    cmd = ['ffmpeg', '-v', 'error', '-y']
    if trim_start > 0:
        cmd += ['-ss', f'{trim_start:.4f}']
    cmd += ['-i', src_path, '-t', f'{duration:.4f}', '-vn']
    if fade_out > 0.05 and duration > fade_out + 0.5:
        cmd += ['-af', f'afade=t=out:st={fade_st:.4f}:d={fade_out:.4f}:curve=qsin']
    cmd += ['-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2', out_audio]
    subprocess.run(cmd, check=True)


def write_beats_js(info, out_js):
    """写出 Keynote 6.0 引擎可直接 import 的 film/js/beats.js。"""
    os.makedirs(os.path.dirname(os.path.abspath(out_js)), exist_ok=True)
    slim = {
        'source': info['source'],
        'bpm': info['bpm'],
        'fps': info['fps'],
        'frames': info['frames'],
        'duration': info['duration'],
        'beatSec': info['beatSec'],
        'barSec': info['barSec'],
        'dropTime': info['dropTime'],
        'dropFrame': info['dropFrame'],
        'acts': info['acts'],
        'flashOpenFrames': info['flashOpenFrames'],
        'flashClimaxFrames': info['flashClimaxFrames'],
    }
    js = (
        '// 由 scripts/beat_sync.py 自动生成的节拍与场景时间表契约（支持任意 MP4 / 音频卡点）\n'
        f'export const BEATS = {json.dumps(slim, ensure_ascii=False, indent=2)};\n'
    )
    with open(out_js, 'w', encoding='utf-8') as f:
        f.write(js)


def write_spec_json(info, out_spec):
    """写出供 scripts/qa.py 验收的 spec.json。"""
    os.makedirs(os.path.dirname(os.path.abspath(out_spec)), exist_ok=True)
    k07 = info['acts']['k07']
    fps = info['fps']
    spec = {
        'fps': fps,
        'frames': info['frames'],
        'duration': info['duration'],
        'bpm': info['bpm'],
        'dropTime': info['dropTime'],
        'engine': 'keynote-v6',
        'encode': {
            'video': 'h264 high yuv420p bt709 tv 30fps crf16 preset slow',
            'audio': 'aac 44.1kHz stereo 256k',
        },
        'sequenceRanges': [[int(round(k07[0] * fps)), max(int(round(k07[0] * fps)) + 1, int(round(k07[1] * fps)) - 1)]],
    }
    with open(out_spec, 'w', encoding='utf-8') as f:
        json.dump(spec, f, ensure_ascii=False, indent=2)
        f.write('\n')


def main():
    ap = argparse.ArgumentParser(description='通用音频 / MP4 自动测速、Drop 识别与卡点同步工具')
    ap.add_argument('input', help='输入音频或 MP4/MOV 视频路径')
    ap.add_argument('--dur', type=float, default=30.0, help='目标截取时长（秒，默认 30.0）')
    ap.add_argument('--start', type=float, default=0.0, help='从原文件第几秒开始截取（默认 0.0）')
    ap.add_argument('--bpm', type=float, default=None, help='可选：手动指定 BPM（默认自动检测）')
    ap.add_argument('--fps', type=int, default=30, help='视频帧率（默认 30）')
    ap.add_argument('--fade-out', type=float, default=0.85, help='尾部淡出秒数（默认 0.85）')
    ap.add_argument('--out-audio', default=None, help='输出对齐后的 AAC 音频路径（如 _ref/audio.m4a）')
    ap.add_argument('--out-beats-js', default=None, help='输出 Keynote 引擎节拍文件（如 film/js/beats.js）')
    ap.add_argument('--out-beats-json', default=None, help='输出完整节拍 JSON（供 beat_cut_mp4.py 使用）')
    ap.add_argument('--out-spec', default=None, help='输出 qa.py 验收 spec.json')
    a = ap.parse_args()

    info = analyze_beats(a.input, target_dur=a.dur, start=a.start, force_bpm=a.bpm, fps=a.fps)
    print(f"[beat_sync] source={info['source']} | BPM={info['bpm']} | offset={info['offsetSec']:.3f}s "
          f"| dur={info['duration']:.3f}s ({info['frames']}f) | Drop={info['dropTime']:.3f}s (bar {info['dropBar']})")

    if a.out_audio:
        export_aligned_audio(a.input, a.out_audio, info['trimStart'], info['duration'], fade_out=a.fade_out)
        print(f"  -> audio aligned: {a.out_audio}")
    if a.out_beats_js:
        write_beats_js(info, a.out_beats_js)
        print(f"  -> beats JS:      {a.out_beats_js}")
    if a.out_beats_json:
        os.makedirs(os.path.dirname(os.path.abspath(a.out_beats_json)), exist_ok=True)
        with open(a.out_beats_json, 'w', encoding='utf-8') as f:
            json.dump(info, f, ensure_ascii=False, indent=2)
            f.write('\n')
        print(f"  -> beats JSON:    {a.out_beats_json}")
    if a.out_spec:
        write_spec_json(info, a.out_spec)
        print(f"  -> QA spec:       {a.out_spec}")


if __name__ == '__main__':
    main()
