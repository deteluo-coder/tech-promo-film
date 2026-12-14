# 素材加工与无版权配乐管线

## 1. Logo 矢量化（SVG 优先，位图兜底）
```bash
python scripts/trace_logo.py --src brand.svg --out film/js/logopaths.js
# 若仅有位图 PNG/JPG：
python scripts/trace_logo.py --src brand.png --mode auto --out film/js/logopaths.js --preview logo_preview.png
```
务必目检 `logo_preview.png`，确认轮廓清晰、嵌套孔洞未被填实。

## 2. 系统架构 / 硬件蓝图线稿（S12）
```bash
python scripts/vecline.py --src architecture.svg --out film/js/blueprintpaths.js
# 位图线稿（支持 dark-on-light / light-on-dark / alpha / canny）：
python scripts/vecline.py --src blueprint.png --polarity dark-on-light --out film/js/blueprintpaths.js
```

## 3. 视频序列去重与重定时（有实拍/录屏时必做）
```bash
python scripts/probe_video.py demo.mp4 --cuts
python scripts/probe_video.py demo.mp4 --interval 4 --sheet probe.jpg
python scripts/reseq.py --src demo.mp4 --name hero --start 8.0 --dur 2.0 --out film/assets/seq
```
将终端打印出的无重复帧数 `n` 回写至 `film/js/data.js` 的 `SEQ.<name>.n`。

## 4. 无实拍时的极简科技视觉素材生成
```bash
python scripts/gen_demo_assets.py --out film/assets --accent "#1D4ED8" --soft "#3B82F6"
```
自动生成 5 组 30fps 平滑建筑光学序列帧与全套 1920×1080 极简科技界面静帧，可随时用真实产品高清截图替换 `film/assets/img/ui_*.jpg` 与 `rm_*.jpg`。

## 5. S16 缩写穿越几何标定（必做）
```bash
node scripts/measure_abbr.mjs <ABBR> --font-size 600 --x 960 --y 766 --project <工程根>
```
脚本自动起本地服务加载 `@fontsource/noto-sans-sc/900.css`，实测 `flyOrigin` 笔画内部中心与斜条坐标，复制输出回填 `copy.js` 的 `s16`。

## 6. 无版权 Minimal Tech 卡点配乐合成
```bash
python scripts/compose_audio.py --out _ref/audio.m4a
```
精准对齐 38.833s 与 18 镜切点，输出 44.1kHz 立体声 AAC 256k，零版权隐患。
