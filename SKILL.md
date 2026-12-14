---
name: tech-promo-film
description: >
  面向 AI 产品、科技软件、开源项目与 AI 生成视频（AI-MP4）的高信息密度瑞士工业极简宣传片制作引擎与自动卡点工具链（Keynote 6.0）。
  当用户要求「为 XX AI/软件制作高级简约发布会宣传片」「用这份音乐/MP4 前 30s 卡点做宣传片」「给 AI 生成的 MP4 做音乐卡点混剪」或提供产品官网、仓库、Logo 与配乐要求出片时，必须使用本 skill。
  完整流水线：官网/仓库采数溯源 → 填数据与官方真实 SVG 标志 → 音频/MP4 自动测速校准（beat_sync.py）或 AI-MP4 卡点剪辑（beat_cut_mp4.py）→ 逐帧渲染 → BT.709 编码 → qa.py 硬性回归验收。
---

# Tech Promo Film · Keynote 6.0 技能执行手册

产出广播级 `1920×1080 / 30fps / H.264 High yuv420p BT.709 Limited / AAC 256k` 科技宣传片或 AI-MP4 精准卡点视频。

**核心铁律：引擎是常量，数据与节拍是变量，QA 回归是硬门槛。**
- `template/film/js/keynote.js` 与 `template/film/css/keynote.css` **原则上零改动**。
- 换产品只改 `copy.js`、`data.js`（含 4 套 `oklab` 极简主题）与官方真实 `logopaths.js`；换音乐/卡点只需运行 `scripts/beat_sync.py` 重写 `film/js/beats.js` 与 `_ref/audio.m4a`。

## 10 条不可协商的工程与美学红线

1. **高级简约 × 高信息密度**：严守 90% 纸白/曜石墨 + 10% 单一品牌主色（CSS 全量使用 `color-mix(in oklab, ...)`），拒绝霓虹杂乱，同时每一屏须包含结构化数据微图/遥测条/指标胶囊，拒绝空旷简陋。
2. **零抖动像素锁定**：**严禁给全屏 DOM UI 容器或闪卡叠加小数倍 `scale()` 缓慢缩放**，防止软件光栅下文字与 1px 细线跨像素晃动；动态效果仅作用于 Canvas 光学丝带、指针、进度条、波形、扫光与 3D 独立层。
3. **官方真实矢量标志**：严禁凭空手绘几何图形冒充知名品牌 Logo！优先拉取官网或 `simple-icons` 官方真实 SVG 路径（注意 `nonzero` vs `evenodd` 填充规则），必要时经 `scripts/trace_logo.py` 矢量化并抽帧目检。
4. **绝不编造产品数据**：所有 Benchmark、价格、上下文长度、发布日期与安全评级均须可回溯到 `sources.md` 原文链接。
5. **严格整数帧节拍锁点**：所有场景硬切严格按 `Math.round(t * FPS)` 整数帧切换（严禁 `tl.set(s, { autoAlpha: 1 })` 提前覆盖造成 6–8 帧空屏），无任何中段死静卡顿。
6. **任意音频 / MP4 自动卡点**：用户提供自定义音乐或参考 MP4 时，必须运行 `python scripts/beat_sync.py <input> --dur <N> --out-audio _ref/audio.m4a --out-beats-js film/js/beats.js --out-spec spec.json` 校准 0ms 首拍并把 `K07` 穿越幕精准锁在主 Drop 前 1 小节；无自定义音轨时用 `scripts/compose_audio.py` 生成 100% 无版权电子卡点配乐。
7. **AI-MP4 卡点双模式**：
   - 纯 AI 视频卡点混剪：直接运行 `python scripts/beat_cut_mp4.py montage --clips ... --audio ... --out ...`，自动剔除 AI 视频首尾静止帧并按鼓点/Drop 切镜；
   - AI 视频 + Keynote 融合：运行 `python scripts/beat_cut_mp4.py extract --clip ... --out-dir film/assets/seq/tunnel --frames 60` 并填入 `data.js` 的 `MEDIA_BG`。
8. **穿越镜头 WebFont 实测标定**：修改 `COPY.abbr` 后运行 `node scripts/measure_abbr.mjs <ABBR> --project <工程目录>` 实测中心笔画坐标 `flyOrigin`。
9. **极速软件光栅渲染**：`capture.mjs` 强制开启 `--disable-gpu` + 断点续渲，渲染速度可达 ~14 fps，且自动从 `window.__frames` 读取总帧数。
10. **编码与 QA 双红线**：严禁 `-shortest`；强制通过 `scripts/encode.mjs` 输出 BT.709 Limited 并运行 `scripts/qa.py <out.mp4> --sheet out/qa_sheet.jpg --spec spec.json` 全项通过后再交付。

## 开源与版权合规提醒

公开上传 GitHub 或分发示例工程时，严禁打包受版权保护的第三方商业音乐文件；示范工程与 `assets/reference/` 必须使用 `scripts/compose_audio.py` 生成的无版权合成配乐。

## 目录导航

| 路径 | 用途 |
|---|---|
| `template/` | Keynote 6.0 常量引擎骨架（零抖动、动态 `beats.js`、可选 `MEDIA_BG`） |
| `scripts/new_project.mjs` | 创建新产品工程 |
| `scripts/beat_sync.py` | 任意音频 / MP4 自动测速、首拍校准与 Drop 卡点生成 |
| `scripts/beat_cut_mp4.py` | AI-MP4 直接卡点剪辑（`montage`）与 Keynote 背景序列抽取（`extract`） |
| `scripts/compose_audio.py` | 无版权电子卡点配乐合成器 |
| `scripts/encode.mjs` & `scripts/qa.py` | BT.709 精确编码与硬性回归验收 |
| `examples/gpt63_astra/` | 官方实测数据完整示范工程 |
| `assets/reference/` | 标准答案 24 帧联系表与 `spec.json` |
| `references/` | 详细流程与逐镜规范文档 |
