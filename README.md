# tech-promo-film (Keynote 6.0)

> 面向 **AI 产品、科技软件、开源项目与 AI 生成视频（AI-MP4）** 的 **高信息密度瑞士工业极简（Editorial Swiss Minimalism）** 宣传片自动化制作引擎、AI-MP4 自动卡点剪辑套件与 Agent Skill。

沿用并全面升级「引擎是常量，数据与节拍是变量，QA 回归是硬门槛」的 **Video-as-Code** 范式：

- **零抖动像素锁定**：彻底移除全局 DOM 缩放（`scale: 1` 整数像素锁定），文字与 1px 瑞士网格线在 1080p 渲染下清晰锐利、零晃动。
- **任意音频 / MP4 自动测速与 Drop 卡点**：内置 `scripts/beat_sync.py`，支持输入任意 `.mp4 / .mov / .m4a / .mp3 / .wav`，基于 10ms 频谱通量与低频能量自动测算 BPM、校准 0ms 首拍偏移并定位主副歌 Drop，自动驱动全片 13 幕与 Pre-Drop 空间穿越。
- **AI-MP4 直接卡点剪辑与融合**：内置 `scripts/beat_cut_mp4.py`，支持给 Veo / Sora / Kling / Seedance / Runway 等 AI 生成的 MP4 视频自动剔除首尾静止废帧、按音乐鼓点/Drop 精准切镜成片（`montage`），或去重抽帧无缝融入 Keynote 6.0 矢量排版背景（`extract`）。
- **高信息密度 × 极简克制美学**：严守 90% 纸白/曜石墨 + 10% 单一品牌主色（全量 `color-mix(in oklab, ...)` 派生），每一幕均内置真实数据微图表、双轨示波器、3 栏代码工作台、6 格微图 Bento、CSS 3D 等距架构与瑞士游标卡尺。

![GPT-6.3 Astra Keynote 6.0 24 帧全片联系表](assets/reference/contact_sheet.jpg)

---

## 技术规格

| 项目 | 规格 |
|---|---|
| 分辨率 / 帧率 | `1920×1080` / `30fps`（支持任意自定义时长与 BPM，默认 `30.000s` / `900 帧` / `120 BPM`） |
| 视频码流 | H.264 High / `yuv420p` / `bt709` TV Limited / CRF 16 / `+faststart` |
| 音频码流 | AAC 44.1kHz 立体声 256k（内置 100% 无版权电子卡点合成器，或通过 `beat_sync.py` 接入任意自有音轨/MP4） |
| 视觉引擎 | Keynote 6.0（13 幕 · 纯矢量 SVG + 实时 Canvas 光学丝带 + CSS 3D，零简陋位图贴图） |
| 主题预设 | `emerald`（松霜绿）、`cobalt`（瑞士钛蓝）、`obsidian`（苹果黑银）、`amber`（工业暖琥珀），换色零改引擎 |
| 回归验收 | `scripts/qa.py` 容器/码流/色域/精确帧数/音画同步/穿越段零重复帧硬性检验 |

---

## 环境依赖

- **Node.js** `>= 20`（用于 `puppeteer-core` 逐帧渲染与工程脚手架）
- **Python** `>= 3.10`，安装科学计算与视频处理包：
  ```bash
  pip install numpy scipy pillow opencv-python-headless
  ```
- **FFmpeg / FFprobe**（加入系统 `PATH`）
- **系统 Chrome 或 Edge**（自动探测，也可通过 `CHROME_PATH` 环境变量指定）

---

## 快速开始

### 方式一：制作科技 / AI 产品发布会宣传片（Keynote 6.0）

```bash
# 1. 创建新产品工程
node scripts/new_project.mjs examples/my_ai_product

# 2. 溯源采数写 sources.md，编辑以下 3 个数据文件（引擎 keynote.js/css 一行不改）：
#    - examples/my_ai_product/film/js/copy.js       （文案与穿越几何）
#    - examples/my_ai_product/film/js/data.js       （主题色、Benchmark、Bento、架构数据）
#    - examples/my_ai_product/film/js/logopaths.js  （官方真实 SVG 标志，可用 trace_logo.py 转换）

# 3. 准备配乐与节拍表（二选一）：
#    A) 生成 100% 无版权 120 BPM 电子卡点配乐
python scripts/compose_audio.py --out examples/my_ai_product/_ref/audio.m4a --bpm 120 --dur 30 --drop 16
#    B) 用任意自定义音频或参考 MP4 自动测速、校准首拍并生成 beats.js + spec.json
python scripts/beat_sync.py path/to/your_music_or_video.mp4 \
  --dur 30 \
  --out-audio examples/my_ai_product/_ref/audio.m4a \
  --out-beats-js examples/my_ai_product/film/js/beats.js \
  --out-spec examples/my_ai_product/spec.json

# 4. 安装锁定字体与渲染依赖
cd examples/my_ai_product
npm install

# 5. 逐帧极速渲染（~14 fps，支持断点续渲）→ BT.709 编码 → QA 硬性回归验收
node render/capture.mjs
node ../../scripts/encode.mjs render/frames _ref/audio.m4a out/promo.mp4
python ../../scripts/qa.py out/promo.mp4 --sheet out/qa_sheet.jpg --spec spec.json
```

### 方式二：直接给 AI 生成的 MP4 视频做音乐卡点剪辑（`beat_cut_mp4.py`）

支持 Veo / Sora / Kling / Seedance / Runway 等任意 AI 视频片段，自动剔除 AI 视频常见静止废帧，零抖动满屏居中裁切，严格卡在鼓点与主副歌 Drop 切镜：

```bash
# A) 直接把多个（或单个）AI-MP4 按音乐节拍精准卡点混剪成片
python scripts/beat_cut_mp4.py montage \
  --clips-dir ./my_ai_clips \
  --audio ./my_bgm_or_ref.mp4 \
  --dur 30 \
  --cut-every 2 \
  --drop-cut-every 1 \
  --transition none \
  --out out/ai_beat_montage.mp4

# B) 将 AI-MP4 去重抽帧，融合进 Keynote 6.0 穿越幕（K07）或落幕（K13）背景
python scripts/beat_cut_mp4.py extract \
  --clip ./ai_tunnel_clip.mp4 \
  --out-dir examples/my_ai_product/film/assets/seq/tunnel \
  --frames 60
# 然后在 examples/my_ai_product/film/js/data.js 中设置：
# export const MEDIA_BG = { tunnel: { dir: 'assets/seq/tunnel', n: 60 }, trio: null, outro: null };
```

### 方式三：作为 AI Agent Skill 一键调用

将本仓库路径加入支持 `SKILL.md` 的 AI 编程智能体技能目录后，直接下达指令即可：

> 用 tech-promo-film 为「XX AI / 开源项目」制作一条 30 秒高节奏零抖动科技宣传片，并用这份 MP4/音乐自动卡点

---

## 13 幕视觉结构（默认 120 BPM · 30.000s · 15 小节）

| 幕次 | 时间码（小节） | 视觉主题与原创组件 |
|---|---|---|
| `K01` | `0.0–2.0s` (Bar 1) | 精密光学 HUD 快门 + 反向旋转虚线准星 + 官方真实 SVG 描线点亮 |
| `K02` | `2.0–6.0s` (Bars 2–3) | 8 拍零抖动高密度科技闪回 + 击掌切入纸白旗舰海报与 4 列规格坞 |
| `K03` | `6.0–8.0s` (Bar 4) | 原生多模态融合棱镜（4 路动态微图 + 贝塞尔光脉冲 + 48 格 Token 矩阵 + 遥测带） |
| `K04` | `8.0–10.0s` (Bar 5) | Dieter Rams 5 档无过冲平滑旋钮 + 双轨示波器 + 实时 Responses API JSON |
| `K05` | `10.0–12.0s` (Bar 6) | Benchmark Pro 竞品对比（含领先差值）+ 成本骤降冲击卡 + 4 格扩展榜单 |
| `K06` | `12.0–14.0s` (Bar 7) | 24h 自治工程三栏工作台（文件树 + 语法 Diff + 嵌入式实时测试终端 + 4 阶段回路） |
| `K07` | `14.0–16.0s` (Bar 8 · Pre-Drop) | 三层 Z 轴空间穿越品牌缩写（支持叠加 AI-MP4），精确在 Drop 破壁爆发 |
| `K08` | `16.0–18.0s` (Bar 9 · Drop 1) | 6 格专属内联微图表 Bento 规格矩阵（切分条 / 视频胶片 / 3× 柱 / 评级矩阵） |
| `K09` | `18.0–20.0s` (Bar 10 · Drop 2) | CSS 3D 等距四层悬浮架构 + 垂直光纤能量柱 + 芯片标签与指标徽章 |
| `K10` | `20.0–22.0s` (Bar 11 · Drop 3) | 瑞士毫米级游标卡尺演进轴 + 里程碑特性卡片 + 迭代周期徽章 |
| `K11` | `22.0–24.0s` (Bar 12 · Drop 4) | 极简高能三拍宣言（章节编号水印 + 4 枚实测数据证据胶囊） |
| `K12` | `24.0–26.0s` (Bar 13 · Drop 5) | 4 拍稳重终极数据强回闪（每拍整 0.5s，零抖动收口） |
| `K13` | `26.0–30.0s` (Bars 14–15) | 官方真实矢量标志旋转虚线星环落幕 + 4 列发布渠道信息坞 |

---

## 目录结构

```text
tech-promo-film/
├── SKILL.md                  # AI Agent 技能定义（硬约束、美学红线与流水线）
├── README.md                 # 项目文档与完整用法
├── LICENSE                   # MIT 开源协议
├── template/                 # Keynote 6.0 统一主模板（零改引擎，数据+节拍驱动）
│   ├── film/
│   │   ├── index.html
│   │   ├── css/keynote.css   # 像素锁定零抖动样式 + @layer + color-mix(in oklab)
│   │   └── js/
│   │       ├── keynote.js    # 常量动效引擎（动态读取 beats.js + 可选 MEDIA_BG）
│   │       ├── beats.js      # 节拍与场景时间表契约（可由 beat_sync.py 自动生成）
│   │       ├── data.js       # 结构化数据、4 套极简主题与可选 AI-MP4 背景配置
│   │       ├── copy.js       # 文案与穿越几何标定
│   │       └── logopaths.js  # 官方真实 SVG 矢量路径
│   └── render/capture.mjs    # 确定性逐帧捕获器（--disable-gpu 极速软件光栅）
├── scripts/
│   ├── new_project.mjs       # 一键新建产品宣传片工程
│   ├── beat_sync.py          # 任意音频 / MP4 自动测速、首拍校准与 Drop 识别
│   ├── beat_cut_mp4.py       # AI-MP4 直接卡点混剪（montage）与序列提取（extract）
│   ├── compose_audio.py      # 100% 无版权电子卡点配乐合成器（任意 BPM/Drop）
│   ├── encode.mjs            # BT.601 Full → BT.709 TV Limited 精确编码（禁用 -shortest）
│   ├── qa.py                 # 码流 / 色域 / 精确帧数 / 音画差 / 重复帧硬性回归验收
│   ├── trace_logo.py         # 官方 SVG / 位图标志矢量化工具
│   ├── measure_abbr.mjs      # WebFont 实测标定穿越镜头几何中心
│   └── ...                   # probe_video.py / reseq.py / extract_assets.py / vecline.py
├── examples/gpt63_astra/     # 完整跑通的 OpenAI GPT-6.3 Astra 无版权示范工程
├── assets/reference/         # 标准答案联系表（contact_sheet.jpg）与 spec.json
└── references/               # 7 份工程与视觉规范手册
```

---

## 致谢与设计灵感

本项目最初受 [`sqyCoder/school-promo-film`](https://github.com/sqyCoder/school-promo-film) 的「引擎即常量、数据即变量、回归即验收」Video-as-Code 工程理念启发，并面向科技与 AI 发布会场景从零原创重构了整套 **Keynote 6.0 视觉系统** 与 **AI-MP4 自动卡点剪辑工具链**。

## License

[MIT](LICENSE) © 2026 deteluo-coder
