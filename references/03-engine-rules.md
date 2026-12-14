# 确定性引擎规则与排错速查

## 确定性帧步进模型
- 主轴：`tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })`
- `window.__ready`：显式预热 10 个 `@fontsource` 字重 → 等待 `document.fonts.ready` → 执行全部 `FONTJOBS`。
- `window.__seek(t)`：先执行 `FRAMEJOBS(t)` → `tl.seek(clamp(t, 0, DUR) + 1e-4)` → `await settleImgs()` → `await requestAnimationFrame`。
- 初始态统一用 CSS / `gsap.set()` 声明，时间轴仅用 `tl.to` / `tl.set`，**禁用 `from` / `fromTo`**。

## 排错对照表

| 症状 | 根因 | 解法 |
|---|---|---|
| 换产品色后仍有旧色残留 | 没走 `data.js` 主题变量 | 在 `data.js` 中修改 `C.accent` / `C.accentSoft`（引擎已 100% 动态注入，无需改 CSS/JS） |
| Logo 孔洞被填实 | 轮廓分多条 path 独立填充 | `film.js` 已合并为单 path + `evenodd`，检查 `trace_logo.py` 预览图确认内外轮廓均存在 |
| 长产品名在 `s02` 换行或挤出框 | `--anchor-w` 偏窄 | 调大 `copy.s02.anchorWidth`（如 420–520） |
| 穿越 `s16` 后看到深色背景而非画面 | `flyOrigin` 未落在字母笔画内部 | 重新运行 `node scripts/measure_abbr.mjs <ABBR> --project .` 回写 `copy.s16` |
| 视频序列卡顿 / `qa.py` 报重复帧 | 源视频为伪高帧率或低帧率录屏 | 必须过 `scripts/reseq.py` 并回写 `SEQ.<name>.n` |
| 打字机/跑马灯错位 | 字体未就绪即测量 DOM | 确保 `npm i` 装齐 `@fontsource` 且采集前等待 `window.__ready` |
| 成片 1164 帧 | 编码加了 `-shortest` | 使用 `scripts/encode.mjs`，禁止 `-shortest` |
| 成片色彩偏暗发闷 | JPEG BT.601 Full 未转 BT.709 TV | 使用 `scripts/encode.mjs` 固定色彩矩阵滤镜 |
| `s05` 或 `s19` 居中偏移 | CSS `transform` 与 GSAP `x/y` 叠加 | 引擎已采用无 `transform` 纯 Flex 居中，请勿手动加 CSS `translate` |
