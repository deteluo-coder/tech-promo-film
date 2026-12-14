// Keynote 6.0 数据契约 —— 默认示范数据：OpenAI GPT-6.3 Astra（全项数据溯源见 sources.md）

export const THEMES = {
  // 实验室松霜绿（OpenAI / 科研 AI）
  emerald: {
    paper: '#F7F7F5', ink: '#0F1211', dark: '#050708', panel: '#0B100E', surface: '#101714',
    accent: '#0E7C5B', accentSoft: '#10B981',
  },
  // 瑞士钛蓝（开发工具 / 云架构）
  cobalt: {
    paper: '#F6F7F9', ink: '#0F1218', dark: '#06080D', panel: '#0C1018', surface: '#121824',
    accent: '#1D4ED8', accentSoft: '#3B82F6',
  },
  // 曜石极简（苹果黑银工业风）
  obsidian: {
    paper: '#F6F6F5', ink: '#111113', dark: '#070709', panel: '#101013', surface: '#18181C',
    accent: '#27272A', accentSoft: '#A1A1AA',
  },
  // 工业暖琥珀（硬件 / 设计工具）
  amber: {
    paper: '#F6F3EE', ink: '#141210', dark: '#090807', panel: '#12100E', surface: '#1B1714',
    accent: '#B45309', accentSoft: '#EA580C',
  },
};

export const C = { ...THEMES.emerald };

// 可选：AI-MP4 背景序列融合（通过 `python scripts/beat_cut_mp4.py extract` 生成后填入即可自动叠加）
// 默认全部为 null，采用零素材实时 Canvas 参数化光学丝带；若填入 { dir: 'assets/seq/tunnel', n: 60 } 则无缝播 AI 视频！
export const MEDIA_BG = {
  tunnel: null,
  trio: null,
  outro: null,
};

// K02 开篇 8 拍高密度科技闪回（帧配额由 beats.js 的 flashOpenFrames 自动驱动）
export const FLASH_OPEN = [
  { theme: 'light',  wm: '01',    tag: 'RELEASE · 2026.12.11', kind: 'logo',   hero: 'OPENAI', sub: 'NEXT-GEN FRONTIER FLAGSHIP', chips: ['gpt-6.3-astra', 'CHATGPT WORK', 'CODEX', 'RESPONSES API'] },
  { theme: 'dark',   wm: '1.05M', tag: 'UNIFIED CONTEXT',      kind: 'bar',    hero: '1.05<em>M</em>', cls: 'mono', sub: '922,000 INPUT · 128,000 OUTPUT TOKENS', chips: ['87.8% INPUT', '12.2% OUTPUT', 'SINGLE PASS'] },
  { theme: 'light',  wm: 'AUDIO', tag: 'DIRECT STREAMING',     kind: 'wave',   hero: '原生<em>视听</em>', cls: 'cn', sub: 'END-TO-END AUDIO & CONTINUOUS VIDEO STREAM', chips: ['SPEECH & MUSIC', 'MULTI-FRAME VIDEO', 'ZERO STITCHING'] },
  { theme: 'accent', wm: '90.6%', tag: 'LONG-VIDEO SOTA',      kind: 'meter',  hero: '90.6%', pct: 90.6, cls: 'mono', sub: 'LVBENCH NATIVE VIDEO UNDERSTANDING', chips: ['NATIVE FRAMES', 'HOUR-SCALE VIDEO', 'LOW COST'] },
  { theme: 'light',  wm: '24:00', tag: 'PERSISTENT MODE',      kind: 'ring',   hero: '24<em>H</em>', cls: 'mono', sub: 'UNATTENDED LONG-HORIZON AUTONOMY', chips: ['HYPOTHESIS', 'REWRITE', 'SELF-TEST', 'DELIVER'] },
  { theme: 'accent', wm: '1/11',  tag: 'TERMINAL-BENCH 4.1',   kind: 'cost',   hero: '$4.40', old: '$49.98', sub: 'HIGHER ACCURACY (67.3% vs 65.8%) AT ~1/11 COST', chips: ['ASTRA $4.40', 'FABLE 5.2 $49.98', '91.2% SAVED'] },
  { theme: 'dark',   wm: 'DIFF',  tag: 'AUTONOMOUS CODEX',     kind: 'code',   file: 'pbr_shader.metal ← vulkan_pbr.glsl', lines: ['- layout(set=0, binding=1) uniform sampler2D albedoMap;', '+ texture2d<float, access::sample> albedoMap [[texture(0)]];', '+ float4 c = albedoMap.sample(linearSampler, uv);'], sub: 'VALS CODE MIGRATION v1.1 · 89.6%', chips: ['142/142 VERIFIED', 'VALS 89.6%'] },
  { theme: 'dark',   wm: '78.9%', tag: 'SCIENCE WORKFLOW',     kind: 'podium', hero: '78.9%', bars: [['GPT-6.3 Astra', 78.9, true], ['Gemini 4 Neon', 70.5, false], ['Claude Opus 5.5', 63.3, false]], sub: 'TERMINAL-BENCH-SCIENCE 0.1 · +8.4% LEAD', chips: ['RESEARCH', 'SCIENTIFIC COMPUTING'] },
];

// K12 副歌收口 4 拍强力数据回闪（帧配额由 beats.js 的 flashClimaxFrames 自动驱动）
export const FLASH_CLIMAX = [
  { theme: 'dark',   wm: '1.05M', tag: '01 / CONTEXT WINDOW', kind: 'bar',   hero: '1.05<em>M</em>', cls: 'mono', sub: '922K INPUT + 128K OUTPUT · SINGLE PASS', chips: ['UNIFIED CONTEXT', '3× STANDARD USAGE'] },
  { theme: 'accent', wm: '90.6%', tag: '02 / NATIVE VIDEO',   kind: 'meter', hero: '90.6%', pct: 90.6, cls: 'mono', sub: 'LVBENCH LONG-VIDEO UNDERSTANDING', chips: ['DIRECT AUDIO & VIDEO', 'NO STITCHING'] },
  { theme: 'light',  wm: '24:00', tag: '03 / AUTONOMY',       kind: 'ring',  hero: '24<em>H</em>', cls: 'mono', sub: 'PERSISTENT MODE · VALS MIGRATION 89.6%', chips: ['CODEX', 'RESPONSES API', 'SELF-VERIFY'] },
  { theme: 'dark',   wm: '$4.40', tag: '04 / ECONOMICS',      kind: 'cost',  hero: '$4.40', old: '$49.98', sub: '11.4× TASK COST EFFICIENCY · API $8 / $40', chips: ['67.3% TB4.1', '78.9% SCIENCE', 'CRITICAL SAFETY'] },
];

export const HERO_SPECS = [
  { k: 'CONTEXT WINDOW', v: '1.05M', s: '922K 输入 + 128K 输出' },
  { k: 'LONG VIDEO SOTA', v: '90.6%', s: 'LVBench 原生视频理解' },
  { k: 'PERSISTENT MODE', v: '24H', s: '长程自主调试与验证' },
  { k: 'TASK EFFICIENCY', v: '$4.40', s: 'Terminal-Bench 4.1 约 1/11 成本' },
];

export const MULTIMODAL = {
  streams: [
    { name: 'VIDEO STREAM', desc: '连续多帧原生视频理解', badge: 'DIRECT', viz: 'film' },
    { name: 'AUDIO STREAM', desc: '语音与音乐端到端感知', badge: 'NATIVE', viz: 'eq' },
    { name: 'CODE & REPO', desc: '跨语言工程与着色器迁移', badge: 'CODEX', viz: 'code' },
    { name: 'TEXT & DOCS', desc: '长程专业文档深度推理', badge: '922K IN', viz: 'doc' },
  ],
  contextNum: '1.05M',
  contextLabel: 'UNIFIED CONTEXT',
  contextSub: '922K 输入 + 128K 长输出',
  prismTags: ['NATIVE ENCODER', 'ZERO STITCHING', '3× USAGE'],
  outHeader: 'UNIFIED TOKEN MATRIX / 实时输出',
  outTags: ['VIDEO FRAMES', 'AUDIO PCM', 'AST DIFF', 'REASONING'],
  lvbench: '90.6%',
  lvbenchLabel: 'LVBENCH 长视频理解',
  telemetry: [
    { k: 'INPUT CAPACITY', v: '922,000 TOKENS' },
    { k: 'MAX OUTPUT', v: '128,000 TOKENS' },
    { k: 'VIDEO BENCHMARK', v: 'LVBENCH 90.6%' },
    { k: 'MODEL ENDPOINT', v: 'gpt-6.3-astra' },
  ],
};

export const EFFORTS = [
  { id: 'low', label: 'LOW', depth: '22%', latency: 'ULTRA-LOW', desc: '极速低延迟 · 轻量高频交互与实时补全' },
  { id: 'medium', label: 'MEDIUM ★', depth: '48%', latency: 'BALANCED', desc: '官方推荐 · 日常成本与智力最佳平衡' },
  { id: 'high', label: 'HIGH', depth: '72%', latency: 'EXTENDED', desc: '深度推理 · 复杂专业研究与系统架构设计' },
  { id: 'xhigh', label: 'XHIGH', depth: '88%', latency: 'DEEP', desc: '前沿攻坚 · 跨仓库重构与多步科学验证' },
  { id: 'max', label: 'MAX', depth: '100%', latency: 'PERSISTENT', desc: '极限算力 · 配合 24h Persistent 全自主闭环' },
];

export const BENCHMARKS = [
  {
    name: 'TERMINAL-BENCH-SCIENCE 0.1',
    cat: '科研工作流',
    delta: '+8.4% LEAD',
    rows: [
      { model: 'GPT-6.3 Astra', score: 78.9, win: true },
      { model: 'Gemini 4 Neon', score: 70.5, win: false },
      { model: 'Claude Opus 5.5', score: 63.3, win: false },
    ],
  },
  {
    name: 'VALS INDEX v2.3',
    cat: '端到端专业工作 · 均价 $15.94',
    delta: '+1.3% LEAD',
    rows: [
      { model: 'GPT-6.3 Astra', score: 71.7, win: true },
      { model: 'Claude Fable 5.2', score: 70.4, win: false },
      { model: 'Claude Opus 5.5', score: 68.6, win: false },
    ],
  },
  {
    name: 'TERMINAL-BENCH 4.1',
    cat: 'Agent 工程编程',
    delta: '+1.5% @ 1/11 COST',
    rows: [
      { model: 'GPT-6.3 Astra', score: 67.3, win: true },
      { model: 'Claude Fable 5.2', score: 65.8, win: false },
      { model: 'Gemini 4 Neon', score: 61.2, win: false },
    ],
  },
];

export const EXTRA_BENCH = [
  { k: 'VALS MIGRATION v1.1', v: '89.6%' },
  { k: 'JULIUS DEEPFINANCE', v: '64.7%' },
  { k: 'FRONTIERCODE-AA 2.0', v: '48.4%' },
  { k: 'HARVEY LEGAL v1.1', v: '17.5%' },
];

export const COST_CMP = {
  k: 'COST EFFICIENCY / 任务经济学',
  title: 'Terminal-Bench 4.1 平均成本',
  mult: '11.4×',
  savedPct: '91.2%',
  astraLabel: 'GPT-6.3 Astra (67.3%)',
  astraCost: 4.40,
  rivalLabel: 'Claude Fable 5.2 (65.8%)',
  rivalCost: 49.98,
  unit: 'AVG COST PER TASK · 约 1/11 成本',
  foot: '<b>更高准确率，仅需约 1/11 任务成本。</b> API 定价 $8 / $40 每百万输入输出 Token，Work & Codex 标准额度提升 3 倍。',
};

export const IDE_DEMO = {
  clockTag: 'PERSISTENT MODE · LONG-HORIZON AUTONOMY',
  file: 'renderer/pbr_shader.metal  ←  vulkan_pbr.glsl',
  meta: 'VALS CODE MIGRATION v1.1 · 89.6%',
  files: [
    { name: 'pbr_shader.metal', tag: 'DIFF', active: true },
    { name: 'lighting_pass.metal', tag: 'PASS' },
    { name: 'gbuffer_layout.h', tag: 'PASS' },
    { name: 'metal_pipeline.swift', tag: 'PASS' },
    { name: 'brdf_verify_test.mm', tag: '142/142' },
  ],
  lines: [
    ['ctx', '14', 'kernel void shade_pbr(device const FrameData& u [[buffer(0)]],'],
    ['del', '15', '- layout(set=0, binding=1) uniform sampler2D albedoMap;'],
    ['add', '15', '+ texture2d<float, access::sample> albedoMap [[texture(0)]],'],
    ['add', '16', '+ sampler linearSampler [[sampler(0)]], uint2 gid [[thread_position_in_grid]]) {'],
    ['ctx', '17', '  float2 uv = (float2(gid) + 0.5) / float2(u.viewport);'],
    ['del', '18', '- vec4 baseColor = texture(albedoMap, uv);'],
    ['add', '18', '+ float4 baseColor = albedoMap.sample(linearSampler, uv);'],
    ['ctx', '19', '  float3 N = normalize(unpack_normal(u.gbuffer, gid));'],
    ['add', '20', '+ outColor.write(evaluate_ggx_brdf(baseColor.rgb, N, u.light), gid);'],
    ['ctx', '21', '} // verified across 142 shaders · zero visual regression'],
  ],
  logs: [
    { ts: '02:14:09', tag: 'PARSE', msg: 'Indexed 922K repo tokens & SPIR-V descriptor bindings' },
    { ts: '09:42:51', tag: 'BUILD', msg: 'xcrun -sdk macosx metal pbr_shader.metal  →  0 warnings' },
    { ts: '16:28:17', tag: 'CHECK', msg: 'Frame MSE diff 0.00018 < 0.0010 threshold  →  PASS' },
    { ts: '23:54:40', tag: 'DONE ', msg: 'Autonomous suite 142/142 passed · Vals Migration 89.6%' },
  ],
  stages: [
    { k: '01 / HYPOTHESIS', t: '依赖与管线剖析', d: '完整载入 922K 源码上下文与编译日志' },
    { k: '02 / REWRITE', t: '跨语言精确迁移', d: 'DirectX / Vulkan → Metal 语法与内存对齐' },
    { k: '03 / SELF-CORRECT', t: '24 小时自主调试', d: '自动跑单测、定位像素误差并循环修复' },
    { k: '04 / VERIFIED', t: 'Vals 迁移 89.6%', d: '端到端零人工干预完成生产级交付' },
  ],
};

export const BENTO = [
  {
    k: 'CONTEXT WINDOW', v: '1.05', u: 'M', num: 1.05, dec: 2,
    t: '百万级统一上下文', s: '922,000 输入 Token + 128,000 长文本输出',
    viz: 'splitBar',
  },
  {
    k: 'NATIVE VIDEO', v: '90.6', u: '%', num: 90.6, dec: 1,
    t: 'LVBench 长视频理解', s: '原生帧流 Token 化，小时级视频分析成本骤降',
    style: 'acc', viz: 'filmstrip',
  },
  {
    k: 'USAGE ALLOWANCE', v: '3×', u: '', num: 3, dec: 0, suf: '×',
    t: '标准速度额度提升', s: '面向 Plus / Pro / Business 推送',
    style: 'inv', viz: 'tier3x',
  },
  {
    k: 'API PRICING', v: '$8', u: '/ $40',
    t: '每百万输入 / 输出 Token', s: 'Responses API 与 Codex 同步可用',
    viz: 'pricing',
  },
  {
    k: 'DOMAIN BENCHMARKS', v: '64.7', u: '%', num: 64.7, dec: 1,
    t: 'Julius DeepFinance', s: '专业金融、代码与法务智能体多维领先',
    viz: 'miniBars',
  },
  {
    k: 'SYSTEM CARD SAFETY', v: 'CRITICAL', u: '',
    t: '网络攻防严格级防护', s: 'Preparedness 框架多轮对抗越狱稳健防御',
    viz: 'safetyMatrix',
  },
];

export const STACK_LAYERS = [
  {
    no: 'L1', short: 'NATIVE MULTIMODAL',
    chips: ['VIDEO', 'AUDIO', 'CODE', 'TEXT'],
    metric: 'LVBENCH 90.6%',
    title: '原生统一视听感知层',
    desc: '直接编码音频流、连续视频帧、图像与文本，告别外挂转写与抽帧',
  },
  {
    no: 'L2', short: '1.05M & 5-TIER REASONING',
    chips: ['922K IN', '128K OUT', 'LOW→MAX', 'MED ★'],
    metric: '1.05M CONTEXT',
    title: '百万上下文与 5 档推理核',
    desc: '从 low 到 max 精细调节思考深度，兼顾日常效率与科研极限',
  },
  {
    no: 'L3', short: '24H PERSISTENT LOOP',
    chips: ['PLAN', 'DIFF', 'TEST', 'VERIFY'],
    metric: 'VALS 89.6%',
    title: '长程自主工程闭环',
    desc: '支持长达 24 小时假设检验、代码修改、测试验证与自我纠错',
  },
  {
    no: 'L4', short: 'WORK · CODEX · API',
    chips: ['WORK', 'CODEX', 'API', '3× QUOTA'],
    metric: '$8 / $40 · 1M',
    title: '专业生产力与开发生态',
    desc: '原生集成 ChatGPT Work、Codex 与 Responses API，即刻投入生产',
  },
];

export const LINEAGE = [
  {
    date: '2026.09.03', ver: 'GEN 6.0', name: 'GPT-6 Astra',
    desc: '第六代前沿架构首发，登陆 ChatGPT 全系与企业版',
    tags: ['FRONTIER BASE', 'ENTERPRISE ROLLOUT'],
  },
  {
    date: '2026.11.17', ver: 'GEN 6.2', name: 'GPT-6.2 Astra',
    desc: '强化专业工程与代码分析，沉淀长任务反馈基线',
    tags: ['PRO CODING', 'LONG-TASK FEEDBACK'],
  },
  {
    date: '2026.12.11', ver: 'GEN 6.3 · FLAGSHIP', name: 'GPT-6.3 Astra',
    desc: '24 天极速跃迁 · 原生音视频理解 + 24h 持续自治 + 3× 额度',
    tags: ['NATIVE AUDIO/VIDEO', '24H PERSISTENT', '1.05M CTX', '$4.40/TASK'],
  },
];

// K11 精神三拍（时长比例 1:1:2，自动适配任意小节时长）
export const TRIO = [
  { no: '01', weight: 1, cn: '原生', en: 'NATIVE AUDIO & VIDEO STREAM', chips: ['DIRECT VIDEO', 'AUDIO STREAM', 'LVBENCH 90.6%', '1.05M CONTEXT'] },
  { no: '02', weight: 1, cn: '持久', en: '24-HOUR PERSISTENT AUTONOMY', chips: ['PERSISTENT MODE', 'CODEX AGENT', 'VALS 89.6%', 'SELF-VERIFY'] },
  { no: '03', weight: 2, cn: '前沿', en: 'HIGHER ACCURACY · LOWER COST', chips: ['SCIENCE 78.9%', 'TB4.1 $4.40', '3× USAGE', 'API $8/$40'] },
];

export const OUTRO_DOCK = [
  { k: 'CHATGPT WORK', v: 'PLUS · PRO · BUSINESS' },
  { k: 'CODEX & PERSISTENT', v: '24H AUTONOMY · 3× QUOTA' },
  { k: 'RESPONSES API', v: 'gpt-6.3-astra · $8 / $40' },
  { k: 'RELEASE DATE', v: 'DEC 11, 2026 · OPENAI.COM' },
];
