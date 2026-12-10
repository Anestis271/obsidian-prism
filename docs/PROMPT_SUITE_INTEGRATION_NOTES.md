# Prompt Suite (`feat/v110-prompt-suite`) 主控仓集成提案清单

> **分支定位**：Obsidian Prism `v1.1.0` 独立实验分支 A（提示词工坊 ·「大减法 · 点一下就够了」终极版：`Ch11` Gemini Web 追问卡片 + `Ch23` 极简零面板一键右侧折耳）。  
> **对齐基线**：已无损变基对齐至当前 `v1.0.9` 统一基线 `539e0b3`（`origin/main`，含 `v1.0.9` 正式版 `59a3db1`、`61c7536` #347 自定义 `baseUrl` 不强拼 `/v1`、`832bc92`/`0bca680` 第三方兼容护栏、Wave 0a `2d2797f` 与 Wave 0b `539e0b3`）。  
> **存放说明**：依据 [`test/gates/repo-hygiene.test.mjs`](../test/gates/repo-hygiene.test.mjs) 根目录白名单门禁要求，本集成提案落盘于 `docs/` 目录以保持根目录洁净与全门禁通过。  
> **隔离边界**：本分支 0 触碰任何共享禁区文件（`ui-runtime.js`、`src/config/schema.cjs`、`config.example.json`、`src/channels/*`、`src/daemon/constants.mjs`、`src/daemon/rpc-dispatcher.mjs`、`src/daemon/channel-services.mjs`、`vendor/prism-dock/*`、`vendor/prompt-suggester/suggester-settings-ui.js`、`installer/*`、`test/gates/*`）。

---

## 一、「大减法」架构重塑与体积读数

1. **彻底砍除便签 CRUD 与臃肿大面板**：
   - 已删除 `vendor/prompt-enhancer/enhancer-notes-store.mjs`，并清理 `vendor/prompt-enhancer/enhancer-service.mjs` 与 `src/daemon/prompt-enhancer-rpc.mjs` 中全部 `notes-*` 冗余处理及跨窗广播（RPC 回归 `PROMPT_ENHANCER_ALLOWED_ACTIONS` 6 动作 + 56ms 流式分片推送 + `cancel`）。
   - 双路接入 `buildNoThinkingParams(model, baseUrl)`（以 `vendor/prompt-enhancer/enhancer-helpers.mjs` 为单一真源，跨 Ch23 与 Ch11 共享）：经本机 `glm-5.3-flash` 实测确认 `glm-5*` 必须使用 `{ reasoning_effort: 'low' }`（`thinking.type=disabled` / `reasoning_effort=none` 均报 HTTP 400），其余推理/思考模型自动抑思考提速；配套进程内按 `origin|model` 缓存精准被拒参数，支持中文 400/422 报错自适应重试；`enhancer-service.mjs` 非推理 `maxTokens` 下限提升至 `>= 1536`、流式总超时保持 `>= 55s`。
2. **`Ch11` 重塑为 Gemini Web 末轮追问卡片（`systemPrompt` 角色锁 × 双端 0ms 尾句/口语静默 × 严格锚定弹性 1–3 正交 × 抗同质化）**：
   - 彻底取消输入框幽灵灰字叠加层与 `Tab` 键劫持，升级 `parseSuggestions`（弹性返回 1–3 条互补追问，CJK `<= 48` 字 / 非 CJK `<= 96` 字符，兼容 `parseSingleSuggestion`，内置零依赖中文 2-gram + 英文实词 `Jaccard >= 0.45 || overlap >= 0.6` 抗同质化去重）并在 `[data-testid="autoscroll-viewport"] > div.mx-auto.w-full` 末端（含极简 DOM 兜底）渲染含 `↪` SVG 的轻量卡片，点击经 `allowReturnFocus` 直接填入输入框并聚焦。
   - **角色隔离与前后端 0ms 静默门控**：`suggester-llm-adapter.mjs` 透传独立 `systemPrompt` 锁定人类用户视角并将对话历史包入单条 `<conversation_transcript>`（加可选 `<changed_files>`），彻底杜绝小模型反串助手；`suggester-service.mjs`（缓存键 `v13`）与 `suggester-client.js` 对齐 0ms `shouldSilenceByAssistantTail`（拦截 `<6` 字/客套、索要报错日志/截图祈使句、选择题确认与自然口语征询尾句“需要我…吗”，移除 `<18` 字硬魔数，且不误杀纯方案对比陈述），`SELF_VOICE_RE` 精准剔除助手催贴日志话术同时放行合法日志指令。去除 `Zoom out` 幻觉教条，改为严格上下文/改动文件事实锚定，仅当助手已给结论且末尾未要求用户选择确认时允许首卡出推进实施项，绝不拆分子步骤凑数。
3. **`Ch23` 重塑为零面板右侧背面微折耳（物理拆离 `concise` × `streamTruncated` / 占位符 / 纯散文过扩安全预览卡 × 近 3 轮干净上下文）**：
   - 挂载于 `.surface-composer` Shadow DOM（`z-index: 1` 物理退在积雪 `z:2` / 蟹猫 `z:22` / Dock `z:9992` 后方），宽窗贴右侧外缘 `bottom: 16px`，窄窗或右侧概览重叠时自动切顶缘微药丸并动态对齐 `[data-testid="holiday-frost-dismiss-button"]` 同高；单点/`Alt+Shift+E` 后台极速流式优化并原地替换草稿 + 零跳动侧挂「`↶ 撤回`」微胶囊，右键/`▾` 按需展开迷你风格菜单。
   - **`concise` 物理拆离与安全预览门控**：`enhancer-presets.mjs` 将 `concise` 独立为 ≤8 行纯润色/消歧提示词（禁标题/验收清单/占位符/无指代塞路径/缩窄负向边界），重型预设注入可自主读仓的 IDE Coding Agent 认知并解除 `debug` 行号编辑锁定；`enhancer-helpers.mjs` 支持 `{{var}}`、`@file#L...`、`--flag=value` 与通用相对路径词边界防误报校验，新增纯散文增量 `over-expanded`、占位符 `[待补充`/`【待补充`/`[TBD` 检测，`_finalizeEnhancedOutput` 修复 `streamTruncated=true` 必带 `'truncated'` 警告，客户端以 `warnCode` 门控一律进 `safety` 安全预览卡（且 `draftChanged && warnCode` 并列合并提示不吞警告），9 语种补齐非 CJK 零汉字提示。
   - **默认启用近 3 轮对话上下文与 DOM 提取修复**：`DEFAULT_PROMPT_ENHANCER_CONFIG`、`sanitizePromptEnhancerConfig`、`PromptEnhancerService.enhance()` 与 `prompt-enhancer-client.js` 默认 `includeRecentContext: true, recentContextCount: 3`（显式 `false` 同步屏蔽 `changedFiles`）；修复 `aBuf` 同轮多助手气泡合并与无 `rootEl` 所属视图返回 `[]` 防跨窗格串话；双端新增**倒序遍历 `extractChangedFilesSummary`**（≤240 字优先保留最新改动文件，跳过 `button/svg/hidden` 与噪声 token）送入独立 `<changed_files>` 而不污染正文。
4. **通道编译与三轮双盲外审最终读数（28/28 门禁通过）**：
   - `Ch11 suggester`：**`66,909 B / 73,728 B`**（`suggester-client.js = 53,745 B / 53,927 B`，`suggester-service.mjs = 31,018 B`，通道余量 `6,819 B`）；
   - `Ch23 promptEnhancer`：**`62,757 B / 65,536 B`**（`prompt-enhancer-panel.js = 38,427 B / 40,960 B`，`prompt-enhancer-client.js = 39,009 B`，`enhancer-service.mjs = 38,761 B`，`enhancer-helpers.mjs = 38,620 B`，`enhancer-presets.mjs = 7,875 B`，通道余量 `2,779 B`）；
   - 默认关闭态（`off`）维持 `0 B` 编译 / `0` 注入三零契约；
   - **独立双盲外审演进（`gemini-4-carbon high` × `gpt-6.2-astra max` · 18 组实跑样本）**：五维均分 **`5.85` (R1) → `7.70` (R2) → `8.65 / 10` (R3：Carbon `9.00` / Astra `8.30`，0 P0)**，封板再补连字符文件名/flag/锚点边界、`SELF_VOICE_RE` 与去过拟合 3 处确定性补丁并经 `glm-5.3-flash` 实机复验 `E4`/`E8`（`tokensPreserved: true`, `warning: ""`）与 `E3` 克制无膨胀通过。

---

## 二、后续收拢建议与共享接线（待合入主控仓）

1. **建议通道收拢方案**：
   - **方案 A（随 `v1.1.0` 下线 `Ch9` 统一收拢为按需通道 `Ch27 promptSuite`）**：摘除 `Ch11` 内废弃 `vendor/prompt-suggester/suggester-settings-ui.js`（立省 `27,135 B`），将双路「点一下就够了」能力统一领号 `Ch27` 并对老配置做无损迁移；
   - **方案 B（保留独立双通道）**：当前 `Ch23`（`54,273 / 65,536 B`）与 `Ch11`（`65,998 / 73,728 B`）均已具备充足余量，可直接双通道并存发布。

| 共享禁区文件 | 待合入变更内容 | 优先级 |
| :--- | :--- | :---: |
| `src/channels/channel-specs.cjs` & `src/channels/builders-addons.cjs` | 随 `Ch9` 下线移除 `suggester-settings-ui.js` 打包条目与 `hasSuggesterUi` 探针，立省 `27,135 B`。 | P0 |
| `src/daemon/channel-services.mjs` | 在 `ensureSuggesterService` 初始化 `PromptSuggesterService` 时直接注入共享 `llmProfilesService` 实例，消除重复读盘并共享内存缓存。 | P0 |
| `src/channels/channel-teardowns.cjs` | 在 `PROMPT_ENHANCER_REMOVE_EXPRESSION` 移除 `[data-ag-prism-pe-owned]` 节点前显式调用 `window.__agPrismPromptEnhancer?.destroy?.()` 并置空 `__agPrismPromptEnhancerChunk`。 | P1 |
| `src/config/schema.cjs` & `config.example.json` | 补齐结构化配置键（默认增强预设、上下文携带开关及统一通道开关，保持新装默认 `off`）。 | P1 |
| `vendor/prism-dock/dock-tab-ai.js` | 对齐 AI 页签快捷配置项及历史 TTL 选项。 | P1 |
| `docs/ROADMAP.md` | 更新 `Ch11`/`Ch23`/`Ch27+` 槽位登记里程碑状态。 | P2 |

---

## 三、提示词增强策略后续研究插槽（可插拔架构）

所有增强提示词策略仍完全解耦于数据驱动模块：
- **唯一策略文件**：[`vendor/prompt-enhancer/enhancer-presets.mjs`](../vendor/prompt-enhancer/enhancer-presets.mjs)
- **当前落地基线**：4 枚研发高频预设 `concise`（默认，`temp=0.20`）、`architecture`（`temp=0.30`）、`debug`（`temp=0.20`）、`elaborate`（`temp=0.35`），内置 Scoping + Anti-Boilerplate（简明直白或结合上下文已清晰时自然顺滑补全，不强塞八股模板）+ Context-First Disambiguation（优先用 `<recent_context>` 消歧「这个 / 刚才那个报错 / above component」为精确路径与符号，同时隔离无关历史任务）+ 严格占位符克制（仅当决定性前提在草稿与上下文中均缺失且阻塞执行时才标注 `[待补充: ...]` / `[TBD: ...]`）。
- **未来迭代方式**：只需调整 `PROMPT_ENHANCER_PRESETS` 或 `buildEnhancementSystemPrompt()` 即可实时生效，无需改动流式传输（`enhancer-stream.mjs`）、RPC（`prompt-enhancer-rpc.mjs`）或前端折耳 UI。

---

## 四、Anti-AI-Slop 原生单色桌面工艺定案（给主线 Wave 0a 参考）

1. **竞品调研与工艺准则融合**：综合 Linear / Raycast / Cursor 原生桌面菜单、Gemini Web 无框哑光紧凑追问卡与 `impeccable/craft-floor.md` 工艺基线，落地**四项清零铁律**：
   - **0 彩色外发光**（移除全部呼吸光晕圈，运行态仅保留星标温和明暗脉冲）；
   - **0 侧边装饰彩条**（移除菜单 `inset 2px 0 0` / `inset 0 -2px 0` 竖条与底条）；
   - **0 塑料顶高光线**（移除卡片和菜单生硬 `inset 0 1px 0` 亮线）；
   - **0 满屏蓝框蓝底块**（卡片改无框紧凑哑光 `border:0`；菜单单选改原生 6% 微灰选中态+柔和白勾，开关改柔和中灰滑动条 `.ag-pe-sw`）。
2. **二轮原生质感精修（Native V2 定案，已通过 4 主题 2× 实拍与 `perceptual_lens.py` 0 红牌验收）**：
   - **暗色追问卡压黑融入画布**：`FOLLOWUP_CSS` 暗色静置底色压黑至 `color-mix(in srgb,var(--card,#141418) 88%,var(--background,#0b0b0e))`（Obsidian 约 `#131317`、Warm 落深暖炭 `#1A1917`），悬停柔和微抬至 `color-mix(in srgb,var(--foreground,#f2f2f5) 4%,var(--card,#141418))`（约 `#1C1C20`）并提亮文字到 `var(--foreground)`；
   - **右键菜单 1:1 回归 Antigravity 原生浮层格式**：`EAR_CSS` 底面对齐 `var(--ag-cs-popover-bg, #17181eed)`（浅色 `#fffffff5`）+ 极轻顶部柔光泽 + `blur(16px) saturate(135%)` + 原生多层柔影与渐隐分隔线；`.ag-pe-sw` 开关改用温润中灰轨（暗色 `rgba(255,255,255,.26)` + `#e4e6ec` 柔亮钮，浅色 `rgba(15,23,42,.38)` + `#ffffff` 钮），彻底消除死黑底面与过曝纯白开关。
3. **为何直连 `style.css` 原生炭黑系而非 `src/theme/prism-theme-tokens.css`（供主线 Wave 0a 后续参考）**：
   - 实机复验发现 `src/theme/prism-theme-tokens.css` 中 Obsidian 默认底面 `--ag-prism-bg-card: #131824db` 与 `--ag-prism-bg-popover: #10141ef5` 偏向冷海军蓝，且自带 `#60a5fa` 蓝框与光晕，与 `style.css` 真实渲染的主画布/输入框炭黑色系（`#0E0E11` / `--card: #141418`）产生明显色温断层；
   - 因此 `FOLLOWUP_CSS` 与 `EAR_CSS` 直接消费 `style.css` 原生宿主变量（`--card`、`--secondary`、`--ag-cs-menu-bg(-l)`、`--foreground`、`--secondary-foreground`、`--muted-foreground`、`--ag-cs-border-1/2`、`--ag-cs-hover-wash`），天然无缝适配 Obsidian 暗炭 / Warm 暖炭 / Crystal 浅纸 / Alabaster 暖石浅纸 / Host。主线后续修订 Wave 0a 令牌层时建议同步将 `prism-theme-tokens.css` 的 Obsidian 默认底色对齐回中性炭黑。

---

## 五、实机验收与热同步核验要点

1. 跑绿 `npm run version:check`、`npm run test:gates`（28/28）及全部域单测后，经 `tools/install-plugin.cjs` 执行 0-DIFF 原子热同步（核验 `config.json` SHA-256 零变化，确认已移除的 `enhancer-notes-store.mjs` 在目标插件目录同步清理干净）；
2. 清 `.bundle-cache` 重启 Prism daemon，运行 `node scripts/probe-host-compat.mjs --live`（`brokenCritical=0`）；
3. 通过实时 CDP 与双路只读冒烟核验：输入框右侧折耳（`z-index: 1`）与窄窗顶置胶囊同高避让 `holiday-frost-dismiss-button`、`autoscroll-viewport > div.mx-auto.w-full` 末端的 Gemini Web 追问卡片、`ghostOverlayCount === 0`（零幽灵字/Tab 劫持）、`glm-5.3-flash` 秒级流式增强 + 3 追问返回，以及切换 `off` 后 0 残留销毁。
