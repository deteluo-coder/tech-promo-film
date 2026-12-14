// Keynote 6.0 文案与几何契约 —— 默认示范数据：OpenAI GPT-6.3 Astra
// 更换产品只需修改本文件、data.js 与 logopaths.js，引擎 keynote.js / keynote.css 零改动。

export const COPY = {
  brand: 'OPENAI',
  nameCn: 'GPT-6.3 Astra',
  nameEn: 'FLAGSHIP MULTIMODAL REASONING MODEL',
  abbr: 'ASTRA',
  releaseDate: '2026.12.11',

  k01: {
    tl: 'MODEL_ID // gpt-6.3-astra',
    tr: 'KEYNOTE 6.0 // BEAT LOCK',
    bl: 'NATIVE MULTIMODAL · 1.05M CONTEXT',
    br: 'RELEASE // 2026.12.11',
  },

  k02Hero: {
    tag: 'INTRODUCING · DEC 11, 2026 · OPENAI FLAGSHIP',
    title: 'GPT-6.3 <em>Astra</em>',
    subCn: '原生视听理解 · 24 小时持续自治 · 旗舰多模态推理模型',
    subEn: 'CHATGPT WORK · CODEX · RESPONSES API',
  },

  k03: {
    k: 'UNIFIED TOKENIZATION / 告别工具拼接',
    t: '多模态原生汇流',
  },

  k04: {
    k: 'ADAPTIVE COMPUTE / 5 档推理深度',
    t: '按需调节思考算力',
    p: '支持 low / medium / high / xhigh / max 五档精细控制，官方推荐 medium 平衡日常效率与成本。',
  },

  k05: {
    k: 'FRONTIER BENCHMARKS / 官方实测对比',
    t: '精准领先 · 成本骤降',
  },

  // K07 Pre-Drop 空间穿越（更换 abbr 后运行 node scripts/measure_abbr.mjs <ABBR> --project . 标定）
  k07Tunnel: {
    preLabel: 'OPENAI · GPT-6.3 · DEC 11 2026',
    hudChips: ['1.05M CONTEXT', 'LVBENCH 90.6%', '24H PERSISTENT', '$4.40 / TASK'],
    fontSize: 440,
    textX: 960,
    textY: 710,
    flyOrigin: [942, 546],
  },

  k09Arch: {
    k: 'ISOMETRIC ARCHITECTURE / 四层系统解构',
    t: '从原生感知到持续自治',
    footL: 'UNIFIED TRANSFORMER BACKBONE · ZERO EXTERNAL GLUE',
    footR: 'READY FOR COMPLEX ENGINEERING, SCIENCE & DESIGN',
  },

  k10Lineage: {
    k: 'RAPID EVOLUTION / 24 天极速代际跃迁',
    t: 'Astra 家族演进标尺',
    paceNum: '24 DAYS',
    paceSub: 'GPT-6.2 → GPT-6.3 迭代周期',
    footL: 'RELEASE CADENCE · SEP 03, 2026 → DEC 11, 2026',
    footR: 'NEXT-GEN FLAGSHIP · NOW ROLLING OUT',
  },

  k13Outro: {
    avail: 'CHATGPT WORK · CODEX · RESPONSES API · OPENAI.COM',
  },
};
