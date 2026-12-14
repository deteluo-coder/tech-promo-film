# 01 · Keynote 6.0 端到端标准工作流

## 场景 A：制作科技 / AI 产品发布会宣传片

1. **建工程**：`node scripts/new_project.mjs examples/<slug>`
2. **采数溯源**：写 `sources.md`，记录所有公开数据来源 URL 与发布日期（严禁编造指标）。
3. **填数据与标志**：
   - 编辑 `film/js/copy.js` 与 `film/js/data.js`（选择 `emerald` / `cobalt` / `obsidian` / `amber` 主题）。
   - 获取官方真实 SVG 标志填入 `film/js/logopaths.js`（或通过 `scripts/trace_logo.py` 转换并目检）。
   - 修改 `COPY.abbr` 后运行 `node scripts/measure_abbr.mjs <ABBR> --project examples/<slug>` 标定 `k07Tunnel.flyOrigin`。
4. **节拍与配乐同步（二选一）**：
   - 无版权默认合成：`python scripts/compose_audio.py --out _ref/audio.m4a --bpm 120 --dur 30 --drop 16`
   - 任意音频 / MP4 自动卡点：`python scripts/beat_sync.py <input.mp4|m4a|mp3> --dur 30 --out-audio _ref/audio.m4a --out-beats-js film/js/beats.js --out-spec spec.json`
5. **可选 AI-MP4 背景融合**：
   - `python scripts/beat_cut_mp4.py extract --clip ai.mp4 --out-dir film/assets/seq/tunnel --frames 60`
   - 在 `film/js/data.js` 中设置 `MEDIA_BG.tunnel = { dir: 'assets/seq/tunnel', n: 60 }`。
6. **抽帧目检 → 全量渲染 → 编码 → QA 回归**：
   - `cd examples/<slug> && npm i`
   - `node render/capture.mjs --list 30,60,135,180,240,300,360,420,480,540,600,660,720,780 --out render/chk`
   - `node render/capture.mjs`
   - `node ../../scripts/encode.mjs render/frames _ref/audio.m4a out/<slug>_promo.mp4`
   - `python ../../scripts/qa.py out/<slug>_promo.mp4 --sheet out/qa_sheet.jpg --spec spec.json`

## 场景 B：直接给 AI 生成的 MP4（Seedance / Kling / Veo / Sora）做卡点混剪

```bash
python scripts/beat_cut_mp4.py montage \
  --clips-dir ./ai_clips \
  --audio ./bgm_or_ref.mp4 \
  --dur 30 --cut-every 2 --drop-cut-every 1 \
  --transition none \
  --out out/ai_beat_cut.mp4 \
  --out-plan out/cut_plan.json
```

脚本会自动测算音频 BPM 与 Drop、过滤 AI 视频开头/结尾静止帧、按节拍精准切镜并输出广播级 `1920×1080 / 30fps / BT.709 / AAC 256k` 成片。
