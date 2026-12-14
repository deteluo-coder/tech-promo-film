# 数据与规格溯源清单（OpenAI · GPT-6.3 Astra 宣传片）

所有数字、性能评测、日期、架构与定价均源自 2026-12-11 OpenAI 发布资料及主流科技报道，零编造：

| 指标 / 事实 | 核验值 | 来源 |
|---|---|---|
| 模型名称 / API ID / 发布日期 | **GPT-6.3 Astra** (`gpt-6.3-astra`)，**2026-12-11** 发布 | OpenAI Release Announcement / Wikipedia (2026-12) |
| 上下文窗口 | **1.05M tokens**（最高 922K 输入 + 128K 输出） | OpenAI Model Specs / Kie.ai / CometAPI |
| 原生多模态能力 | Astra 系列首个原生理解 **音频流（语音/音乐）与多帧视频流** 的模型，不再依赖转写或抽帧拼装 | OpenAI / ChatGPT Release Notes / VentureBeat |
| Persistent Mode | 在 Codex 与 Responses API 中支持最长 **24 小时** 持续自主推理、调试与多步工程任务 | DataCamp / CometAPI / MarkTechPost |
| 推理深度档位 | **5 档** `reasoning_effort`：`low` / `medium` / `high` / `xhigh` / `max`（推荐 `medium`） | OpenAI API Docs / Kie.ai |
| API 定价 | 输入 **\$8 / 1M tokens**，输出 **\$40 / 1M tokens** | OpenAI API Pricing / FelloAI |
| 产品接入与额度 | 面向 ChatGPT **Plus / Pro / Business** 在 **Work** 与 **Codex** 推送；标准速度额度较 6.2 提升约 **3 倍** | Notebookcheck / OpenAI |
| **LVBench**（长视频理解） | **90.6%**（原生视频 tokenization 大幅降低小时级视频分析成本） | VentureBeat / OpenAI Eval |
| **Vals Code Migration v1.1** | **89.6%**（跨语言大型代码库与着色器迁移） | OpenAI Official Eval |
| **Terminal-Bench-Science 0.1** | **78.9%**（领先 Gemini 4 Neon 70.5% 与 Claude Opus 5.5 63.3%） | OpenAI Official Eval |
| **Vals Index v2.3**（专业工作） | **71.7%**（平均任务成本 \$15.94，领先 Claude Fable 5.2 70.4%） | OpenAI Official Eval |
| **Terminal-Bench 4.1**（Agent 编程） | **67.3%**（平均成本 \$4.40，显著低于 Fable 5.2 的 \$49.98） | OpenAI Official Eval |
| **Julius DeepFinance** | **64.7%**（领先 Claude Fable 5.2 62.0% 与 Opus 5.5 54.8%） | OpenAI Official Eval |
| **FrontierCode-AA 2.0** | **48.4%** | OpenAI Official Eval |
| **Harvey Legal Agent v1.1** | **17.5%**（多步法律推理） | OpenAI Official Eval |
| 家族演进时间线 | 2026-09-03/04 GPT-6 Astra 首发 → 2026-11-17 GPT-6.2 Astra → 2026-12-11 GPT-6.3 Astra（仅隔三周极速迭代） | OpenAI / DataCamp / Wikipedia |
| 安全框架评估 | System Card：网络安全达 **Critical** 级防护；生化与自主改进达 **High** 级 | OpenAI GPT-6.3 Astra System Card |
