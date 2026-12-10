# agy-tools

Antigravity 2.0 的本地界面增强插件，只做五件事。

本仓库是 [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) v2.20.0（MIT）的裁剪分支：保留注入骨架与本地数据解析，删掉其余全部功能与所有出站网络，仅支持 macOS。

## 功能

**1. 界面汉化与布局**

把 Antigravity 原生界面的英文标签替换为简体中文（概览、审查、文件、终端、插件等），并在右侧概览中注入两行：「任务进度」与「当前额度」。默认开启紧凑排版。

**2. 上下文、缓存与用量**

- 输入框内联显示上下文占用百分比与实时速度（如 `44.3%`、`192.4 tok/s`）。
- 标题栏快捷卡片显示模型名、tok/s、子智能体完成数，以及三条进度条：上下文占用、5 小时额度剩余、周额度剩余（剩余 ≤20% 时转为警示色）。数值与右侧概览一致。
- `/agy-tools` 页面提供本机用量汇总：请求数、输入输出 token、缓存命中率、额度状态。

**3. 会话分支**

在任意历史回复或侧栏会话右键菜单中「分支会话」，从该处复制出一条新会话。分支由 Antigravity 自己的 `forkConversation` 完成，插件不写任何会话文件。

**4. 字号与主题**

聊天正文与侧栏会话列表的文字大小可调，范围 12–18px，默认 15px，修改即时生效并持久化。内置终端、宿主标题栏与插件自身的设置面板不缩放。

主题提供「跟随客户端」与四个预设：暖纸、莫兰迪、午夜、森林。主题只重定义插件自己界面（用量页、快捷卡片、输入框流光、各类浮层）上的配色变量，不触碰 Antigravity 原生界面的配色。

**5. 运行态与动效**

侧栏运行中的会话显示底部扫光（等待确认时转为琥珀色），未读会话显示圆点；当前会话运行时输入框边框显示流光。样式固定为 gemini 三色，不做 3D 粒子球，也没有配色、速度或粗细调节。

## 兼容性

界面注入依赖客户端内部结构，因此内置版本门禁：已验证 Antigravity 2.33–2.39。超出该范围时自动停用界面增强（只保留数据读取），并在状态里给出明确原因，而不是静默失灵。确认界面在新区间仍可用时，可用环境变量 `AGY_TOOLS_FORCE_UI=1` 临时放行。

插入点优先按语义特征解析（会话链接、可编辑输入框、容器结构），`data-testid` 只作为首选而非唯一依据。

## 安装

要求：已安装并启动过一次 Antigravity，本机有 Node.js ≥ 22.13（没有时使用客户端自带的 `agy-node`）。

```sh
sh ./install.sh
```

重启 Antigravity 后生效。macOS 冷启动时客户端没有调试端口，插件会自动带参数重启一次以建立注入通道。

更新：重新执行 `sh ./install.sh` 覆盖安装，设置与用量记录保留。

## 卸载

```sh
sh ./install.sh --uninstall
```

末尾加 `--keep-settings` 可保留个人配置。卸载只删除插件目录与两条配置键，不触碰聊天记录、其他插件与客户端文件。

## 配置

设置入口在左栏 `agy-tools` → 设置，配置保存在 `~/.gemini/antigravity/plugin_data/agy-tools/settings.json`。

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | 开启 | 插件总开关 |
| `fontSize` | `15` | 聊天与侧栏字号，12–18px |
| `theme` | 跟随客户端 | 插件界面主题：`auto` / `warm` / `morandi` / `midnight` / `forest` |
| `compact` | 开启 | 紧凑排版 |
| `contextRing` | 开启 | 输入框显示上下文百分比 |
| `speedStats` | 开启 | 输入框显示 tok/s |
| `quickOverview` | 开启 | 标题栏快捷概览卡片 |
| `overviewQuota` | 开启 | 概览显示「当前额度」行 |
| `progress` | 开启 | 概览显示「任务进度」行 |
| `pinOverview` | 关闭 | 窄窗口时固定概览面板 |
| `keepOverviewOpen` | 开启 | 切换会话时保持概览展开 |
| `responseBranch` | 开启 | 会话分支入口 |
| `localizeHostUi` | 开启 | 将宿主界面文案译为中文 |
| `sidebarBeam` | 开启 | 侧栏运行中流光与未读圆点 |
| `composerBeam` | 开启 | 工作时输入框流光 |

未知键会被忽略，越界值回落到默认值。

## 数据与隐私

- 会话数据只读：`~/.gemini/antigravity/conversations/*.db`（SQLite）与 `brain/*/.system_generated/logs/transcript.jsonl`。
- 额度从 Antigravity 已缓存的界面状态读取，不额外请求网络。
- 插件自身**没有任何出站连接**，只使用 `127.0.0.1` 回环与客户端通信。不采集、不上报、不检查更新。
- 写入位置仅限 `~/.gemini/antigravity/plugin_data/agy-tools`（设置、额度样本）与 `sidecar_data/agy-tools`（运行记录）。

## 不做

多账号切换、代理、SSH 远端、WSL2、外部子智能体、AI 翻译与提示词增强、意图预测、文档与网页预览、多设备同步、WebDAV、更新通道、自定义配色（只提供四个内置预设）、3D 任务进度粒子球、流光配色/速度/粗细调节、侧栏运行中会话分组、侧栏标题日期前缀、任务栏未读计数、拖拽建项目、长文本转附件、搜索增强、费用与汇率、简体中文之外的界面语言。

上游后续版本不合并。

## 许可

MIT。原版权归 WhiteBr1ck 及 agy-powertools 贡献者所有，裁剪与改动范围见 `NOTICE`。
