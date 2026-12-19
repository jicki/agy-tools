# agy-tools 设计说明

> 上游基线：agy-powertools v2.20.0（MIT），`6b483d6`，253,186 行 JS/CSS。
> 本文件是"裁剪上游为 macOS 自用精简版"的设计依据，后续实现计划据此展开。

## 1. 背景与目标

agy-powertools 是一个寄生在 Antigravity 渲染进程里的 React 补丁层：Node sidecar 通过本机调试端口（CDP）连上 renderer，用 `Page.addScriptToEvaluateOnNewDocument` 注入 UI 代码，不修改宿主的任何资源文件。它提供的功能远多于自用所需，且包含更新检查、汇率、翻译、云同步等出站网络行为，以及一份可开启的遥测钩子。

agy-tools 的目标是：**保留注入骨架与数据解析能力，只留下四项功能，出站网络归零，代码里不留死模块。**

四项功能：

1. 界面汉化 + 整体布局（对应截图 #2）
2. 上下文与缓存监控、会话分支、本地用量面板（呈现形态对应截图 #1 的紧凑卡片）
3. 输入框内联指标（对应截图 #3）
4. 字号可自定义（默认 15px）

后续追加：

5. 侧栏运行态监控与两种流光（侧栏运行中动效、工作时输入框流光），侧栏动效与配色可选，见 4.5。
6. 主题预设（跟随客户端 / 暖纸 / 莫兰迪 / 午夜 / 森林），作用于整个客户端界面，见 4.6。

## 2. 范围

### 2.1 必须保留

**运行骨架**：`sidecars/inspector/main.mjs`、`sidecars/inspector/sidecar.json`、`lib/native-host.mjs`、`lib/lifecycle.mjs`、`lib/launcher.mjs`、`lib/relaunch-worker.mjs`、`lib/worker-process.mjs`、`lib/runtime-control.mjs`、`lib/settings.mjs`、`lib/package.mjs`、`lib/atomic-fs.mjs`、`lib/paths.mjs`、`scripts/install.mjs`、`scripts/uninstall.mjs`、`scripts/launch-macos.mjs`、`install.sh`、`uninstall.sh`。

> `launcher.mjs` 与 `relaunch-worker.mjs` 不可删：macOS 冷启动时 Antigravity 不带调试端口，必须靠它们带参重启一次，否则 CDP 注入无从建立。判定条件是端口缺失持续 `MISSING_DEBUG_PORT_GRACE_MS`（30 秒），不是固定轮询次数。

**注入层**：`lib/native-ui.js`、`lib/native-panels.js`、`lib/native-client.js`、`lib/native-bindings.js`、`lib/native-scope-bridge.mjs`、`lib/native-cache.mjs`、`lib/native-motion.mjs`、`lib/native-fonts.js`、`lib/native-themes.js`、`lib/native-i18n.js`、`lib/sidecar-ui.mjs`。

> 前十个文件被 `nativeSource()`（`lib/native-host.mjs:590-598`）拼进同一个 IIFE，共享闭包作用域，任删其一都要同步拼接表与 `lib/package.mjs:22` 的必需清单。
> `lib/sidecar-ui.mjs` 不可删：`sidecars/inspector/sidecar.json` 的 `entrypoint` 指向它承载的 aux pane 页面，宿主按此拉起 sidecar；本版把它收缩为承载 CDP 注入脚本的最小页面，不保留上游的独立面板内容。

**数据层**：`lib/session-parser.mjs`、`lib/database.mjs`、`lib/protobuf.mjs`、`lib/context.mjs`、`lib/cache.mjs`、`lib/dashboard.mjs`、`lib/quota.mjs`、`lib/model-context.mjs`、`lib/progress.mjs`、`lib/analytics.mjs`。

**静态资源**：`assets/logo.svg`、`LICENSE`、`package.json`、`package-lock.json`、`plugin.json`（`name` 与 `displayName` 改为 agy-tools）。

**测试**：保留模块对应的测试文件予以保留并适配（`atomic-fs`、`cache`、`context`、`dashboard`、`lifecycle`、`model-context`、`native-cache`、`native-client`、`native-host`、`native-refinements`、`native-scope-bridge`、`native-ui`、`overview-enhancements`、`packaging`、`paths`、`progress`、`progress-ui`、`quota`、`runtime-control`、`session`、`session-parser`、`settings`、`response-footer`、`i18n`），删除模块的测试同步删除。

### 2.2 必须删除

| 类别 | 文件 |
|---|---|
| 外部子智能体 | `lib/external-agent.mjs`、`lib/external-wakeup.mjs`、`lib/external-compaction.mjs`、`lib/codex-bridge.mjs`、`lib/claude-bridge.mjs`、`lib/acp-discovery.mjs`、`lib/subagents.mjs`、`scripts/external-agent-mcp.mjs`、`scripts/external-worker-hook.mjs`、`mcp_config.json`、`skills/` |
| AI 增强 | `lib/native-beta-ai.js`、`lib/ai-provider.mjs`、`lib/ai-providers-store.mjs`、`lib/translator.mjs`、`lib/conversation-title-translator.mjs`、`lib/intent-predictor.mjs`、`lib/prompt-enhancer.mjs`、`lib/prompt-enhance-hotkey.mjs` |
| 账号与网络 | `lib/accounts.mjs`、`lib/account-helpers.mjs`、`lib/credential-vault.mjs`、`lib/mac-switch-worker.mjs`、`lib/proxy.mjs`、`lib/proxy-detect.mjs`、`lib/ssh-*.mjs`、`lib/wsl.mjs`、`lib/native-ssh-paste.mjs` |
| 同步与更新 | `lib/usage-sync.mjs`、`lib/webdav-*.mjs`、`lib/updates.mjs`、`lib/update-manager.mjs`、`scripts/update-worker.mjs`、`scripts/sync.mjs`、`scripts/build-release.mjs`、`scripts/run-update-worker.cmd`、`scripts/relaunch-antigravity.cmd`、`scripts/launch-windows.mjs` |
| 预览与厂商包 | `lib/office-preview.mjs`、`lib/office-preview-vendor.js`、`lib/native-office-preview.js`、`lib/sidecar-office-ui.mjs`、`lib/calendar-vendor.js`、`lib/vendor/`、`ui/`、`scripts/build-office-vendor.mjs`、`scripts/build-calendar.mjs` |
| 视觉特效 | `lib/native-sidebar-monitor.js`（后续以精简重写版回归，见 4.5）、`lib/native-sidebar-drop.mjs`、`lib/native-composer-drop.mjs`、`lib/git-context.mjs`、`lib/custom-css-themes.mjs`、`lib/companion-mods.mjs`、`lib/companion-adapter-bridge.mjs`、`lib/safety-monitor.mjs`、`lib/sensitive-text.mjs`、`plugins/` |
| 计费 | `lib/pricing.mjs` |
| 多语言 | `lib/locales/*`（全部 16 个文件，41,481 行）、`lib/zh-tw.mjs`、`docs/README_*.md` 中除中文外的 11 份 |
| 遥测 | `hooks.json`（两个钩子分别属遥测与外部子代理，整份删除）、`scripts/telemetry-hook.mjs`、所有 jsonl 遥测写入路径 |
| 工程杂项 | `.github/`（上游 CI 与 Issue 模板）、`README_EN.md` 与 11 份外文 README |

## 3. 架构

### 3.1 运行链路

```
Antigravity 启动（由 launcher 带 --remote-debugging-port）
  └─ 宿主扫描 ~/.gemini/config/plugins/agy-tools/sidecars/ 拉起 sidecar
       └─ sidecars/inspector/main.mjs
            ├─ startNativeIntegration()  → 读 DevToolsActivePort，CDP 连 renderer
            │     └─ Page.addScriptToEvaluateOnNewDocument(nativeSource())
            │           └─ 闭包注入 native-ui / native-panels / native-client …
            ├─ 本地 HTTP 控制面（127.0.0.1 + token）
            └─ 宿主 RPC：state / quota.observe / settings.* / branch.fork
```

注入内容受 `location.origin` 与顶层窗口校验，仅在宿主主窗口执行。

### 3.2 数据流

| 数据 | 来源 | 读取方式 |
|---|---|---|
| 上下文占用、tok/s、缓存命中、turn 结构 | `~/.gemini/antigravity/conversations/<id>.db` + `brain/<id>/.system_generated/logs/transcript.jsonl` | `node:sqlite` `DatabaseSync` 只读 + 手写 protobuf 解码 |
| 5 小时 / 周额度 | 宿主已缓存的 `modelQuotaApi`（React/Redux） | 页面内提取，**不发网络请求** |
| 额度历史曲线 | `plugin_data/agy-tools/quota-samples.json` | 本地追加写入 |

`ANTIGRAVITY_APP_DATA_DIR` 环境变量仍是数据根目录的覆盖入口。

### 3.3 目录与安装

| 用途 | 路径 |
|---|---|
| 插件本体 | `~/.gemini/config/plugins/agy-tools` |
| 个人设置与运行数据 | `~/.gemini/antigravity/plugin_data/agy-tools` |
| sidecar 数据 | `~/.gemini/antigravity/sidecar_data/agy-tools` |
| 注册 | `~/.gemini/config/config.json` 的 `plugins['agy-tools'] = {enabled:true}` |

安装为"暂存目录 → 原子替换 → 校验 → 失败回滚"。卸载 = 置 `enabled:false` → 删 `config.json` 中 `plugins`/`sidecars` 键与 `hooks.json` 中 `agy-tools*` 键 → 删插件目录；`--purge` 额外清理 `plugin_data` 与 `sidecar_data`。**宿主文件一个字节都不修改。**

插件与上游 agy-powertools 不同 ID、不同目录，可并存，但两者都会注入 UI，不建议同时启用。

## 4. 功能规格

### 4.1 界面汉化与整体布局

- 插件自身文案：`uiText(zh, en)` 退化为返回中文单值，删除 `options.language` 分支与全部语言包；`language` 配置项与设置页语言选择器移除。
- 宿主文案：保留 `native-i18n.js` 的英→中字典与 `MutationObserver`，`localizeHostUi` 固定为开，设置页不再暴露。
- 右侧概览：宿主原生面板（审查 / 文件 / 终端 / 插件 / Pull Requests）保持不动，插件只注入 `Progress`（任务进度）与 `OverviewQuota`（当前额度）两行，锚点仍为 `[data-testid^="overview-panel-row-"]` 与 `[data-testid="overview-panel-customize-trigger"]`。
- 默认开启 `compact` 紧凑排版，使聊天行高、段落间距与工具行高与截图 #2 一致。
- `Pull Requests` 等宿主未提供译文的条目保持原样，不新增翻译。

### 4.2 上下文 / 缓存 / 用量

三处呈现，共用同一份状态：

1. **输入框内联指标**：在 `[data-testid="model-selector-trigger"]` 同级后端插入两个 chip —— 上下文占用百分比（形如 `51.9%`）与实时速度（形如 `28.7 tok/s`）。默认开启，可单独关闭。两个 chip 各开一张卡，内容按关注点分开：上下文 chip 打开「上下文」卡（上下文剩余/已用、约还能聊几轮、底部上下文分项），速度 chip 打开「会话」卡（会话 ID、速度、5 小时与每周额度及重置时间、底部会话统计）。进度条统一表示剩余，详细内容收在卡片底部折叠区、默认收起。「约还能聊 N 轮」取最后一次压缩之后最近 5 轮的每轮 `contextTokens` 增量中位数估算，少于 2 个增量或窗口上限未知时不显示。会话卡头部「复制摘要」输出 Markdown。
2. **快捷概览卡片**（截图 #1）：模型名 + tok/s + 子智能体计数 + 三条进度条（上下文 / 5 小时 / 周额度），每条含百分比、绝对量与重置倒计时；上下文条按占用比例着色，5 小时与周额度超过阈值转为琥珀色。默认开启。
3. **右侧概览「当前额度」行**：沿用上游 `OverviewQuota`，显示 5 小时与周额度百分比与重置时间。
4. **本地用量页**：保留 `panels.Page` 的精简版，路由由 `/powertools` 改为 `/agy-tools`，左栏入口改名。页面只含两块——「用量」与「设置」。用量区展示今日 / 本周的请求数、输入与输出 token、缓存命中率、5 小时与周额度；**不含费用、单价、事件表与模型健康度**。设置区即第 5 节的 15 个键，分「外观」与「统计」两组。

计算口径（不得改动）：

- 上下文百分比 = `providerInputTokens / context.maxTokens`，provider 实报优先，不一致时返回 `null` 而不是估算值（`lib/context.mjs:38`）。
- 缓存命中率 = 最近一次成功请求的 `cacheReadTokens / (input + cacheReadTokens)`（`lib/cache.mjs:2`）。
- tok/s 区分流式与整请求两种口径，排除尾部缓冲刷出（`lib/dashboard.mjs:240`）。
- 额度窗口判定：`window === 'weekly' || /weekly/i.test(bucketId)`。
- **不展示费用、单价与汇率**，删除 `pricing.mjs` 及其在状态对象里的字段。

### 4.3 会话分支

保留前端 `branchAndNavigate(id, stepIndex)` → `adapter.fork()` → 宿主 `forkConversation({sourceCascadeId, forkAtStepIndex, targetForkWorkspace:1})`。子代理会话报 `invoked subagents` 时走 `forkViaSideQuestion()` 回退，结束后 `deleteCascadeTrajectory` 清理。turn 号到 `forkAtStepIndex` 的换算读 transcript + DB，**不写任何会话文件**。保留 `scripts/fork-session.mjs` 作为命令行入口。

### 4.4 字号

- 新增设置 `fontSize`，整数 12–18，默认 15，单位 px。
- 实现：注入根级自定义属性 `--agy-font-size`，由插件样式表作用于聊天正文、用户输入与侧栏会话行；代码块与 Markdown 内元素随基准缩放。实测 12/15/18px 三档下侧栏行高 32/34.5/39、垂直居中误差 0、无裁切。
- 内置终端与 `xterm` 容器不缩放；宿主 chrome（标题栏、标签栏）不缩放，避免撑破原生布局。
- 设置变更即时生效，不需要重启或刷新。
- 上游的 `customFont` / `customFontWeight`（字体家族与字重选择器）删除，`--agy-font-size` 留在 `native-fonts.js` 的样式基底里。

### 4.5 运行态监控与动效

- `lib/native-sidebar-monitor.js`（精简重写）每 1000ms 读一次 `adapter.runningConversations()`，按 `data-cascade-id` 给侧栏行加 `data-agy-sb-running`；`status` 为 `waiting` 或 `waitingSteps` 非空时加 `data-agy-sb-tone="waiting"`。未读态来自 `adapter.unreadConversations(activeId, focused)`，只显示 6px 圆点，不显示数字。
- 侧栏动效：运行行插入 `.agy-sb-beam`，行上写 `data-agy-sb-style`（`sweep` 底部扫光 / `glow` 内发光脉冲）与 `data-agy-sb-palette`（`gemini`：`#4285F4 → #9B72CB → #D96570`；`aurora`：`#22D3EE → #A78BFA → #F472B6`），颜色经 CSS 变量注入。待确认统一为琥珀色外光晕脉冲。`prefers-reduced-motion: reduce` 下不创建动画节点，只保留静态边框。
- 状态标签 `.agy-sb-pill`（运行中 / 待确认）追加在标题 `.truncate` 所在的弹性容器末尾；找不到该容器时不插入，避免压住行尾时间与悬停按钮。
- 设置页预览卡复用同一份 `data-agy-sb-*` 样式，显示实时活跃任务数；点击前两张示例卡切换动效。
- 宿主自带 spinner 由 `html[data-agy-sb-hide-spinner]` 下的 `.animate-spin` 规则隐藏；该属性随控制器创建而常开，`dispose()` 时移除。
- `lib/native-composer-beam.js` 在 `.surface-composer-card` 内插入 WebGL 画布，沿卡片 `border-radius` 画一条旋转光带；仅当当前会话在运行时启动 RAF，`document.hidden` 或窗口失焦时暂停。WebGL 不可用、着色器失败或上下文丢失时退化为 CSS 渐变边框动画。
- 两项动效各由一个布尔设置控制（`sidebarBeam`、`composerBeam`，默认开启），动效与配色各由独立设置决定：侧栏用 `sidebarBeamStyle` / `sidebarBeamPalette`（另有 `sidebarStatusPill`），输入框用 `composerBeamStyle` / `composerBeamPalette`，取值同为 `sweep`/`glow`/`dual`/`breath`/`sparkle`/`wave` 与 `gemini`/`aurora`/`sunset`/`ocean`/`sakura`/`emerald`，两套互不影响。WebGL 路径逐帧上传所选三色，CSS 退化路径按 `data-agy-cb-palette` / `data-agy-cb-style` 切换变量与动画。
- **不做**：3D 任务进度粒子球、流光速度/粗细调节、侧栏运行中会话分组、侧栏标题日期前缀、任务栏未读计数、后台会话系统通知（宿主 `WebNotificationService` 已覆盖完成与待确认两类事件）。

### 4.6 主题预设

- `lib/native-themes.js`（与 `native-fonts.js` 同级，被 `nativeSource()` 拼进同一 IIFE）提供 `AGY_THEMES` / `AGY_THEME_LABELS` / `resolveTheme()` / `buildThemeCss()`；设置值为 `auto`（默认）、`warm`、`morandi`、`midnight`、`forest`，未知值一律回落 `auto`。
- **作用域约束**：生成的 CSS 只写作 `html[data-agy-theme="<预设>"] :is([data-agy-powertools-root], .pt-page, .agy-quick-card, .agy-composer-beam, …)`，在插件容器上**重新定义** `--background`、`--card`、`--foreground`、`--muted-foreground`、`--border`、`--secondary`、`--primary`、`--sidebar-muted`、`--popover` 等变量，靠 CSS 变量的子树下传生效。**不得**出现 `:root`，也**不得**用 `document.documentElement.style.setProperty` 改宿主的这些变量——那会把 Antigravity 原生界面一起改色。`tests/themes.test.mjs` 对这两条做回归断言。
- `auto` 返回空字符串并移除 `data-agy-theme`，配色完全沿用宿主（含宿主自身的浅色/暗色切换）。
- 渲染端（`native-ui.js`）维护一个 `#agy-tools-theme` `<style>`，与字号样式并列；`applyTheme()` 在初始化、`acceptSettings` 与 `dispose()` 里同步属性与样式内容。
- 正文与次要文字的每组预设对比度 ≥ 4.5:1，由测试按 WCAG 相对亮度校验。
- 会被 portal 到 `document.body` 的插件浮层（`.pt-popover-card`、`.pt-tip-pop`、`.pt-burn-pop`）同样列入选择器，否则午夜预设下正文变了、浮层还是宿主的浅色。
- 适配：计划徽章与来源标签原本各写一套浅色 + `.dark` 覆盖，改为由色相经 `color-mix()` 与 `--card` / `--foreground` / `--border` 推导，宿主 `.dark` 类不再参与；状态色（琥珀、红、绿）与 gemini 三色流光的固定值保留。
- **不做**：自定义配色、修改宿主变量、按会话覆盖主题。

## 5. 配置

`plugin_data/agy-tools/settings.json`，扁平 JSON，白名单校验，未知键拒绝。

| 键 | 默认 | 说明 |
|---|---|---|
| `enabled` | `true` | 插件总开关 |
| `fontSize` | `15` | 12–18 px |
| `theme` | `auto` | 插件界面主题：`auto` / `warm` / `morandi` / `midnight` / `forest` |
| `compact` | `true` | 紧凑排版 |
| `contextRing` | `true` | 输入框上下文百分比 |
| `speedStats` | `true` | 输入框 tok/s |
| `quickOverview` | `true` | 快捷概览卡片 |
| `overviewQuota` | `true` | 概览「当前额度」行 |
| `progress` | `true` | 概览「任务进度」行 |
| `pinOverview` | `false` | 窄窗固定概览 |
| `keepOverviewOpen` | `true` | 切会话保留概览展开 |
| `responseBranch` | `true` | 会话分支入口 |
| `localizeHostUi` | `true` | 只读，不在设置页暴露 |
| `sidebarBeam` | `true` | 侧栏运行中流光与未读圆点 |
| `sidebarBeamStyle` | `'sweep'` | 运行中动效：`sweep` / `glow` / `dual` / `breath` / `sparkle` / `wave` |
| `sidebarBeamPalette` | `'gemini'` | 侧栏运行中配色：`gemini` / `aurora` / `sunset` / `ocean` / `sakura` / `emerald` |
| `sidebarStatusPill` | `true` | 运行中 / 待确认标签 |
| `composerBeam` | `true` | 工作时输入框流光 |
| `composerBeamStyle` | `'sweep'` | 输入框动效：`sweep` / `glow` / `dual` / `breath` / `sparkle` / `wave` |
| `composerBeamPalette` | `'gemini'` | 输入框配色：`gemini` / `aurora` / `sunset` / `ocean` / `sakura` / `emerald` |

设置页只保留上述可编辑项，分为「外观」与「统计」两组；删除其余五组与跨组搜索、导入导出、恢复默认分组等外围。

## 6. 网络与隐私

- 出站连接白名单只有 `127.0.0.1` 回环，用于 CDP 连接与本地控制面；除此之外为零。
- 删除：更新检查与渠道切换、汇率接口、翻译引擎、AI 供应商请求、WebDAV、多设备/SSH 同步、遥测钩子与 jsonl 上报。
- 不采集任何使用数据；`plugin_data` 下只写设置、额度样本与备份。
- 宿主自身的网络行为不在范围内，既不改也不拦；约束只针对插件代码——插件不得新增任何远程端点。

## 7. 兼容性与风险

- **版本门禁（软门禁）**：已验证 Antigravity 2.33–2.42。越界时照常解析指纹：核心组件齐全就按兼容模式运行，经 `__agyClientWarning`、`/health.clientWarning` 与设置页提示「未验证」；核心组件缺失时挂停用占位（`supported:false`），原因合并为「版本未验证 + 缺失组件」，巡检不会反复重注入。版本号不可解析时视为已验证。`AGY_TOOLS_FORCE_UI=1` 视为已验证，失败时保留原始兼容性错误。
- **语义插入点**：会话行、输入框、输入框锚点、概览容器、标题栏按候选列表解析（testid 优先，结构与可访问性特征兜底），校验不通过则继续尝试下一候选。
- **分级降级**：函数指纹分为核心（HC、IC、JC、Uy、dq）与可降级两类。核心缺失整体停用；可降级组件缺失或匹配不唯一时，改用简易替代件，并记录到 `__agyNativeDegraded` 与 sidecar `/health`，设置页顶部提示受影响的功能。
- **热更新**：覆盖安装时，运行中的 Antigravity 会用新代码重启 sidecar 并重新注入；`install.mjs` 通过 `confirmActivation` 等待新版本健康并比对 bundleHash 后再提示「已生效」，未生效时自动运行兼容体检；沙箱安装（`--home`）跳过确认。
- **兼容体检**：`scripts/compat-check.mjs` 汇总门禁、运行状态、页面锚点与 main.js 静态指纹，缺失时给出相近标识符作为改名线索；开发自用，不随插件安装。


| 风险 | 说明 | 应对 |
|---|---|---|
| 函数指纹匹配失效 | `native-bindings.js` 用 `Function.prototype.toString()` 子串反查 20+ 个宿主组件 | 只有 5 个核心组件缺失才降级为"仅数据层"并输出明确错误；其余按功能使用替代件；升级后先跑 `compat-check` |
| 锚点漂移 | 全部锚点为宿主 `data-testid`，无 API 合约 | 集中在一个文件里定义锚点常量，缺失时跳过对应注入而不是整体失败 |
| 闭包共享 | 12 个注入文件共享作用域，删改不同步会崩 | 删除任何文件必须同步 `nativeSource()` 拼接表与 `package.mjs` 必需清单 |
| protobuf 字段硬编码 | `database.mjs` 字段号按 2.31.0 descriptor 核对 | 保持只读与容错；解析失败返回空而不是抛错 |
| 上游不再跟进 | 自用分支不合并上游更新 | 接受；宿主升级后按需修锚点 |

## 8. 验收标准

全部在 macOS + Antigravity 2.39.0 上执行。

1. `sh install.sh` 成功，`~/.gemini/config/config.json` 出现 `plugins['agy-tools']`，首次安装重启后侧栏出现入口；客户端运行中覆盖安装时，脚本提示「已生效」且无需重启。
2. 界面为简体中文：概览标签、设置页、输入框提示均为中文，无英文残留（宿主未提供译文的条目除外）。
3. 输入框显示上下文百分比与 tok/s，数值随对话推进变化。
4. 快捷概览卡片显示模型名、tok/s、子智能体计数与三条进度条，百分比与重置时间与右侧概览一致。
5. 右键/按钮从任意历史回复分支新会话，新会话消息前缀一致。
6. 字号设为 12 / 15 / 18 时聊天正文即时缩放，内置终端字号不变。
7. `node --test` 全部通过。
8. 全仓 `grep` 无 `https://`（许可证与文档除外）、无 `fetch(` 远程端点；运行期 `lsof -p <sidecar>` 无外网连接。
9. `sh uninstall.sh` 后插件目录消失、两个配置键移除、宿主界面恢复英文原生状态。

## 9. 不做

多账号切换、免 TUN 代理、SSH 远端、WSL2、外部子智能体、AI 翻译与提示词增强、意图预测、Office/HTML 预览、日历、多设备与 WebDAV 同步、更新渠道、自定义配色（仅内置四个预设）、3D 任务进度粒子球、流光配色/速度/粗细调节、侧栏运行中会话分组、侧栏标题日期前缀、任务栏未读计数、拖拽建项目、长文本转附件、搜索增强、费用与汇率、繁简转换、除简体中文外的界面语言。

## 10. 许可与归属

沿用 MIT。保留 `LICENSE` 原文与上游版权声明，`NOTICE` 中注明本仓库为 `WhiteBr1ck/agy-powertools` v2.20.0 的裁剪分支及改动范围。
