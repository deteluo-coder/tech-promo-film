# 确定性渲染与 BT.709 精确编码

## 1. 安装锁定依赖
在工程根目录执行 `npm i`，安装：
- `gsap`
- `@fontsource/noto-serif-sc`、`@fontsource/noto-sans-sc`、`@fontsource/jetbrains-mono`
- `puppeteer-core`

## 2. 抽帧目检与全片断点续渲
```bash
# 先抽 30 帧目检（耗时约 3 秒）
node render/capture.mjs --list 0,45,90,130,165,200,240,270,300,340,400,430,470,505,530,600,650,690,740,790,830,870,900,950,990,1015,1028,1036,1070,1140 --out render/chk

# 目检全通过后再全片渲染（支持断点续渲，已存在帧跳过；--force 强制重渲）
node render/capture.mjs
```
- 支持环境变量 `CHROME_PATH` 手动覆盖浏览器路径；
- 默认启用 `--force-color-profile=srgb --font-render-hinting=none --disable-lcd-text` 保障跨机渲染一致性；
- 任何 `console.error` / `pageerror` / `requestfailed` 都会将退出码置为 `1`，防止带错静默出片。

## 3. 广播级色彩校正编码
```bash
node scripts/encode.mjs render/frames _ref/audio.m4a out/promo.mp4
```
等价写死参数：
- 色彩矩阵：`scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p`
- 编码规格：`libx264 -preset slow -crf 16 -profile:v high -r 30` + 容器级 `bt709/tv` 标记 + `aac -b:a 256k -movflags +faststart`
- **绝对禁止 `-shortest`**，确保成片精确为 **1165 帧（38.833s）**。
