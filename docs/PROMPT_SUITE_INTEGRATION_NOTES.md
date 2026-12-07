# Prompt Suite (`feat/v110-prompt-suite`) 主控仓集成提案清单

> **分支定位**：Obsidian Prism `v1.1.0` 独立实验分支 A（提示词工坊：`Ch11` 提示词建议 + `Ch23` 提示词增强 WorkBuddy 式随手便签重塑）。  
> **对齐基线**：已无损变基对齐至当前 `v1.0.9` 统一基线 `539e0b3`（`origin/main`，含 `v1.0.9` 正式版 `59a3db1`、`61c7536` #347 自定义 `baseUrl` 不强拼 `/v1`、`832bc92`/`0bca680` 第三方兼容护栏、Wave 0a `2d2797f` 与 Wave 0b `539e0b3`）。  
> **存放说明**：依据 [`test/gates/repo-hygiene.test.mjs`](../test/gates/repo-hygiene.test.mjs) 根目录白名单门禁要求，本集成提案落盘于 `docs/` 目录以保持根目录洁净与全门禁通过。  
> **隔离边界**：本分支 0 触碰任何共享禁区文件（`ui-runtime.js`、`src/config/schema.cjs`、`config.example.json`、`src/channels/*`、`src/daemon/constants.mjs`、`src/daemon/rpc-dispatcher.mjs`、`src/daemon/channel-services.mjs`、`vendor/prism-dock/*`、`vendor/prompt-suggester/suggester-settings-ui.js`、`installer/*`、`test/gates/*`）。

---

## 一、北极星架构归属与通道收拢提案（`docs/ROADMAP.md` & `src/channels/registry.cjs`）

1. **默认 `off = 0 B` 三零契约**：本模块成熟合入 `v1.1.0` 时，应遵循「克制光学工作台」北极星宪章，保持默认 `off`（0 编译、0 注入、0 常驻内存）。
2. **统一通道演进建议（二选一，推荐方案 A）**：
   - **方案 A（推荐 · 随 `v1.1.0` Step 1 下线 `Ch9` 统一收拢为新按需通道 `Ch27 promptSuite`）**：
     - 正式摘除 `Ch11` 内废弃的旧 `Ch9` 设置页 `vendor/prompt-suggester/suggester-settings-ui.js`（实测立省 **`27,135 B`** 打包体积）；
     - 将重塑后的 WorkBuddy 随手便签（建议 + 便签 + 流式增强 + 词级 Diff）与精简后的幽灵词引擎统一领号 `Ch27`（`promptSuite`），逐步替代割裂的旧 `Ch11` + `Ch23`；
     - 老用户若原配置开启了 `promptEnhancer` 或 `suggester`，在 `src/config/schema.cjs` 做无损迁移继承。
   - **方案 B（渐进双通道保留）**：保留 `Ch11` 与 `Ch23` 独立开关，但仍建议在 `v1.1.0` Step 1 剥离 `suggester-settings-ui.js` 并将 `Ch23` 打包预算由 `64 KB` 酌情评审（对齐 `539e0b3` 并吸收 `data-agi18n-ignore` 后，当前 `Ch23` 编译总包 `65,460 / 65,536 B`，剩余余量 `76 B`，`Ch11` 编译总包 `63,398 / 73,728 B`；若未来扩展多模态/更多预设本地词典建议配齐合理余量并走 ADR 审批）。

---

## 二、共享禁区待合入改动清单（逐文件精确锚点）

| 共享禁区文件 | 待合入变更内容 | 优先级 |
| :--- | :--- | :---: |
| `src/channels/channel-specs.cjs` & `src/channels/builders-addons.cjs` | 随 `Ch9` 下线移除 `vendor/prompt-suggester/suggester-settings-ui.js` 打包条目与 `hasSuggesterUi` 探针，立省 `27,135 B`；若采方案 A 则登记统一通道及文件清单。 | P0 |
| `src/daemon/constants.mjs` | 将目前由 `src/daemon/prompt-enhancer-rpc.mjs` 本地放行的 4 个便签动作（`'notes-list'`, `'notes-upsert'`, `'notes-delete'`, `'notes-restore'`）正式并入 `PROMPT_ENHANCER_ALLOWED_ACTIONS` 唯一常量表（并同步更新对应镜像单测）。 | P0 |
| `src/daemon/channel-services.mjs` | 在 `ensureSuggesterService` 初始化 `PromptSuggesterService` 时直接注入共享 `llmProfilesService` 实例（当前实验期由 `vendor/prompt-suggester/suggester-llm-adapter.mjs` 惰性只读加载 `obsidian-prism-llm-profiles.json` 已可独立运行，合入期复用单例可消除重复磁盘读取并即时共享内存缓存）。 | P0 |
| `src/channels/channel-teardowns.cjs` | 在 `PROMPT_ENHANCER_REMOVE_EXPRESSION` 移除 `[data-ag-prism-pe-owned]` 节点前显式调用 `window.__agPrismPromptEnhancer?.destroy?.()`，并补充置空 `window.__agPrismPromptEnhancerChunk` 全局回调，强化热卸载零残留。 | P1 |
| `src/config/schema.cjs` & `config.example.json` | 补齐结构化配置键：`promptEnhancerPreset`（`'architecture' \| 'debug' \| 'concise' \| 'elaborate'`）、`promptEnhancerContextCount`（`1..5`）、快捷键自定义及统一通道开关（保持老用户无损迁移、新装默认 `off`）。 | P1 |
| `vendor/prism-dock/dock-tab-ai.js` | 在右侧统一 Prism Dock 的 AI 页签补齐：默认增强预设选择、上下文携带条数（1–5 轮）、便签数据文件路径与导出入口；同时统一历史 TTL 选项分歧（旧设置页 `[5, 15, 30]` vs Dock `[5, 15, 30, 60]`）。 | P1 |
| `src/platform/install-manifest.cjs` | 新增保护断言，确认用户便签持久化文件 `obsidian-prism-prompt-notes.json`（匹配 `obsidian-prism-*.json` 受保护模式）在原子升级与热同步时 100% 不可覆盖删除。 | P1 |
| `docs/ROADMAP.md` | 更新 `Ch27+` 槽位登记表，标明 `Ch11`/`Ch23` 向统一 `promptSuite` 收拢的里程碑状态。 | P2 |

---

## 三、提示词增强策略后续研究插槽（可插拔架构）

为了便于维护者后续持续研究“提示词增强最佳深度与意图保真策略”并零成本引入成果，所有增强提示词策略已解耦至独立数据驱动模块：
- **唯一策略文件**：[`vendor/prompt-enhancer/enhancer-presets.mjs`](../vendor/prompt-enhancer/enhancer-presets.mjs)
- **当前落地基线**（基于 2025–2026 现代推理模型最佳实践）：
  - 4 枚研发高频预设：`architecture`（`temp=0.35`）、`debug`（`temp=0.20`）、`concise`（`temp=0.20`）、`elaborate`（`temp=0.40`）；
  - 内置黄金三要素（定焦消歧 Scoping + 正向边界盒 Constraint Box + 验收闭环 Verification Loop）、动态反膨胀倍率守卫（短句 `<=3x`、中长句不注水、`concise` 主动减法）、零虚构依赖/路径/堆栈禁令、零过时八股词禁令与零前摇直出流式规范。
- **未来迭代方式**：只需调整 `PROMPT_ENHANCER_PRESETS` 或 `buildEnhancementSystemPrompt()` 即可实时生效，无需改动流式传输（`enhancer-stream.mjs`）、RPC（`prompt-enhancer-rpc.mjs`）或前端词级 Diff 便签 UI。

---

## 四、合入前实机验真检查剧本（当前实验分支边界说明）

本实验分支遵守隔离红线，**未执行本机插件热同步、未修改 `config.json`、未连接真实 Antigravity 宿主窗口或真实外部 LLM API**。主控仓决定合入试跑时，建议按以下 5 步完成实机真验：
1. 在主控集成仓合入本分支并完成第二节 P0 共享接线，运行 `npm run test:gates`、`npm run version:check` 与 `node scripts/run-tests.mjs --all` 全绿；
2. 经 `src/platform/install-manifest.cjs` 执行 0-DIFF 原子热同步（核验 `config.json` SHA-256 零变化）；
3. 实机运行 `node scripts/probe-host-compat.mjs --live` 与 `profile-live-perf.mjs`，核验 `composerContainer` 多锚点（主对话、侧栏窄输入、Subagent Tab）顶缘耳标对齐与 0px 穿框、300Hz 零回流；
4. 在真实 Antigravity 窗口实测深/浅双主题切换、`Alt+Shift+E` 快捷键避让、OpenAI/Anthropic/Gemini 三协议真实 SSE 流式出字 + 中途点击「停止」瞬时取消 + 词级 Diff 替换 Lexical 草稿 + 便签跨窗广播同步 + 拔网线/无效 Key 三段式报错恢复；
5. 切换功能开关为 `off`，确认 DOM / ShadowRoot / 监听器和内存 100% 零残留。
