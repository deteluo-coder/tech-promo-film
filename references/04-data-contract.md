# 数据契约与降级策略

换任何科技 / AI 产品，**只改 `film/js/copy.js` 与 `film/js/data.js`**，`film.js` 与 `film.css` 保持零改动。

## data.js 导出字段

| 导出 | 结构 | 说明 |
|---|---|---|
| `THEMES` / `C` | `{ paper, ink, dark, panel, surface, accent, accentSoft, silver, silverSoft }` | 5 套内置高级简约色板（`cobalt`/`obsidian`/`emerald`/`amber`/`violet`），可覆写主色自动派生全片 |
| `SEQ` | `{ [name]: { dir, n } }` | 序列帧目录与精确帧数（`cut1`..`cut4` + `hero`） |
| `MODULES` | `{ name, tag, hot? }[]` | `s07` 生态/架构模块，支持 **6–13 个任意数量**（与 `nodePos` 长度不同时自动椭圆排布） |
| `SCENARIOS` | `{ no, cn, en, img, cap }[]` | `s04` 四大核心场景（建议 4 项） |
| `ROADMAP` | `{ y, t, c, img }[]` | `s13` 演进里程碑，支持 **5–8 条动态长度**（引擎自动均分 4.2s） |
| `MOSAIC` | `[imgName, title, sub][]` | `s10` 36 格生态墙（不足 36 时引擎循环填充，前 4 项落中央 Hero 格） |
| `ROUTES` / `HUB` | 4 条汇聚节点 + 中心坐标 `{x:960, y:560}` | `s15` 四向能力/部署流向 |
| `STATS` | `{ v, u, k, prefix? }[]` ×4 | `s15` 四大核心滚数指标（支持小数与前缀如 `<`、`+`） |
| `PILLARS` | `{ word, en?, bg, img? }[]` | `s18` 理念词（支持纯矢量排版大字，也支持可选艺术字 `img`） |

## copy.js 关键约束
- `s02.cards.length === s02.B.length - 1`（16 张卡）；长品牌名通过 `s02.anchorWidth` 放宽锚点宽度。
- `s05.wordmark` / `s19.wordmark`：传 `null` 自动启用高级极简矢量排版字标；传文件名则使用透明 PNG 字标。
- `s08.rows`：数值右对齐至 `x=650`，可放心填入 `99.9%`、`12ms`、`100K+` 等科技格式且零重叠。
- `s16` 几何字段必须由 `scripts/measure_abbr.mjs <ABBR>` 标定后回填。
- `s18.WT.length === PILLARS.length + 1`（字数变化时在 `34.35–36.767` 间均分）。

## 降级策略（自主适配，在交付说明写明即可）
- **无实拍演示视频**：运行 `scripts/gen_demo_assets.py` 生成高级简约光学与 UI 序列，并用真实软件高清截图覆盖 `ui_*.jpg`。
- **无 PNG 字标 / 无书法理念图**：将 `wordmark` 设为 `null`、`PILLARS[i].img` 留空，直接使用内置高雅排版字标与大字。
- **产品只有位图 Logo**：用 `trace_logo.py --mode auto` 自动区分圆形圆盘与自由几何外轮廓并输出预览目检。
- **无官方架构线稿**：用 Mermaid/SVG 导出极简方框线稿后交 `vecline.py`，或基于真实产品骨架图用 `--polarity canny` 提取。
