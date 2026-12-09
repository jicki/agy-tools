# agy-tools 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 agy-powertools v2.20.0 裁剪为 macOS 自用的 agy-tools，只保留汉化与布局、上下文/缓存/用量监控、会话分支、字号设置四项功能，且出站网络为零。

**Architecture:** 沿用上游的 CDP 寄生注入架构——sidecar 进程连上 Antigravity 渲染进程，把 `lib/native-*.js` 拼成一段 IIFE 注入页面；数据层只读本地 SQLite 与 transcript，额度从宿主已缓存的 React/Redux 读取。裁剪以"删除模块 → 收敛注入拼接表 → 精简设置与面板"的顺序推进，每步都有可执行的验收命令。

**Tech Stack:** Node.js ≥22.13（ESM）、`node:sqlite`、宿主 React DOM、`node --test`。唯一运行时依赖 `react-day-picker` 随日历功能一并删除。

**关于提交：** 每个任务末尾有一句 `git commit`。若你不想让执行者提交，跳过所有这些步骤即可，其余步骤不受影响。

**关于大文件裁剪：** 任务 11、12 涉及 12,000 行的单文件。计划给出**精确的删除清单、保留锚点与验收 grep**，而不是重写后的整份文件——重写后的文件必须由实际裁剪产生，凭记忆手写会引入与宿主不匹配的类名和 testid。

**基线来源：** `/tmp/agy-powertools-analysis/repo`（上游 `6b483d6`，v2.20.0）。若已不存在，重新克隆：

```bash
git clone --depth 1 https://github.com/WhiteBr1ck/agy-powertools.git /tmp/agy-powertools-analysis/repo
```

---

## 文件结构（裁剪后）

```
agy-tools/
├── LICENSE                      # 上游 MIT 原文，不动
├── NOTICE                       # 新增：裁剪分支声明
├── README.md                    # 重写：只描述四项功能与安装
├── install.sh / uninstall.sh    # 仅 macOS 分支
├── package.json                 # name: agy-tools
├── plugin.json                  # name/displayName: agy-tools
├── project.json
├── assets/logo.svg
├── sidecars/inspector/
│   ├── main.mjs                 # sidecar 入口：CDP 注入 + 控制面
│   └── sidecar.json             # AGY_TOOLS_VERSION
├── scripts/
│   ├── install.mjs / uninstall.mjs
│   ├── launch-macos.mjs
│   └── fork-session.mjs
├── lib/
│   ├── 骨架   native-host.mjs lifecycle.mjs launcher.mjs relaunch-worker.mjs
│   │         worker-process.mjs runtime-control.mjs settings.mjs package.mjs
│   │         atomic-fs.mjs paths.mjs sidecar-ui.mjs
│   ├── 注入   native-ui.js native-panels.js native-client.js native-bindings.js
│   │         native-scope-bridge.mjs native-cache.mjs native-motion.mjs
│   │         native-fonts.js native-font-size.js(新) native-i18n.js
│   └── 数据   session-parser.mjs database.mjs protobuf.mjs context.mjs cache.mjs
│             dashboard.mjs quota.mjs model-context.mjs progress.mjs analytics.mjs
└── tests/                       # 只保留对应模块的单测 + structure.test.mjs(新)
```

---

### Task 0: 导入上游基线

**Files:**
- Create: 仓库根下全部文件（从 `/tmp/agy-powertools-analysis/repo` 复制）

- [ ] **Step 1: 复制源码，排除上游 git 历史**

```bash
cd /Users/jicki/jicki/github/agy-tools
rsync -a --exclude '.git' --exclude 'node_modules' /tmp/agy-powertools-analysis/repo/ ./
```

- [ ] **Step 2: 确认工作区状态**

Run: `git status --short | head -20 && ls`
Expected: 大量未跟踪文件；`lib/`、`scripts/`、`sidecars/` 均存在。

- [ ] **Step 3: 确认测试基线可跑**

Run: `node --test tests/*.test.mjs 2>&1 | tail -20`
Expected: 多数通过；个别用例可能因缺少 `ANITGRAVITY_*` 环境变量失败，记录失败清单，后续任务会连测试一起删。

- [ ] **Step 4: 提交基线**

```bash
git add -A && git commit -m "chore: import agy-powertools v2.20.0 as baseline"
```

---

### Task 1: 插件身份改为 agy-tools

**Files:**
- Modify: `package.json`、`plugin.json`、`project.json`
- Modify: `lib/package.mjs:9`、`lib/lifecycle.mjs:13,52,277,419,568,588,612,619,672`
- Modify: `sidecars/inspector/sidecar.json`、`scripts/install.mjs`
- Create: `NOTICE`

- [ ] **Step 1: 写失败的测试**

创建 `tests/structure.test.mjs`：

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = name => readFileSync(join(root, name), 'utf8');

test('package.json 与 plugin.json 均标识为 agy-tools', () => {
  assert.equal(JSON.parse(read('package.json')).name, 'agy-tools');
  assert.equal(JSON.parse(read('plugin.json')).name, 'agy-tools');
});

test('package.mjs 的 PACKAGE_ID 为 agy-tools', async () => {
  const { PACKAGE_ID } = await import('../lib/package.mjs');
  assert.equal(PACKAGE_ID, 'agy-tools');
});

test('生命周期路径指向 agy-tools 目录', async () => {
  const { installationPaths } = await import('../lib/lifecycle.mjs');
  const paths = installationPaths('/tmp/agy-tools-home');
  assert.ok(paths.installed.endsWith('/config/plugins/agy-tools'));
  assert.ok(paths.data.endsWith('/plugin_data/agy-tools'));
  assert.ok(paths.sidecars.endsWith('/sidecar_data/agy-tools'));
});

test('sidecar 版本环境变量改名为 AGY_TOOLS_VERSION', () => {
  assert.ok(read('sidecars/inspector/sidecar.json').includes('AGY_TOOLS_VERSION'));
});
```

- [ ] **Step 2: 运行，确认失败**

Run: `node --test tests/structure.test.mjs`
Expected: 4 个用例全部 FAIL（name 仍是 `agy-powertools`）。

- [ ] **Step 3: 改标识**

```bash
cd /Users/jicki/jicki/github/agy-tools
sed -i '' 's/"name": "agy-powertools"/"name": "agy-tools"/' package.json
sed -i '' 's/"name": "agy-powertools"/"name": "agy-tools"/; s/"displayName": "Agy Powertools"/"displayName": "agy-tools"/' plugin.json
sed -i '' 's/"name": "Agy Powertools"/"name": "agy-tools"/' project.json
sed -i '' "s/agy-powertools/agy-tools/g" lib/lifecycle.mjs
sed -i '' "s/AGY_POWERTOOLS_VERSION/AGY_TOOLS_VERSION/g; s/\"Powertools\"/\"agy-tools\"/g; s/Powertools/agy-tools/g" sidecars/inspector/sidecar.json
sed -i '' "s/Agy Powertools/agy-tools/; s/agy-powertools/agy-tools/g" scripts/install.mjs
```

`lib/package.mjs` 的 `PACKAGE_ID` 与 `releaseName()` 一并改：

```js
export const PACKAGE_ID='agy-tools';
export const releaseName=version=>`${PACKAGE_ID}-v${version}.bundle.gz`;
```

`lib/package.mjs` 里 `validatePackage()` 的 sidecar 版本校验同步改名：

```js
  if(json('sidecars/inspector/sidecar.json').env?.AGY_TOOLS_VERSION!==bundle.version) throw Error('伴生进程版本不一致');
```

- [ ] **Step 4: 建 NOTICE**

```markdown
agy-tools

本仓库是 WhiteBr1ck/agy-powertools（MIT）v2.20.0 的裁剪分支，仅保留界面汉化、上下文与用量监控、
会话分支与字号设置，并移除了全部出站网络功能。原始版权归 WhiteBr1ck 及贡献者所有，
完整许可条款见 LICENSE。
```

- [ ] **Step 5: 再跑测试**

Run: `node --test tests/structure.test.mjs`
Expected: 4 passed。

- [ ] **Step 6: 提交**

```bash
git add -A && git commit -m "refactor: rebrand to agy-tools"
```

---

### Task 2: 补齐结构不变式测试

**Files:**
- Modify: `tests/structure.test.mjs`

- [ ] **Step 1: 追加断言（此时必然全红）**

```js
test('设置项收敛为 12 个键', async () => {
  const { DEFAULT_SETTINGS } = await import('../lib/settings.mjs');
  assert.deepEqual(Object.keys(DEFAULT_SETTINGS).sort(), [
    'compact', 'contextRing', 'enabled', 'fontSize', 'keepOverviewOpen',
    'localizeHostUi', 'overviewQuota', 'pinOverview', 'progress',
    'quickOverview', 'responseBranch', 'speedStats',
  ]);
});

test('多语言包目录已删除', () => {
  assert.equal(existsSync(join(root, 'lib', 'locales')), false);
  assert.equal(existsSync(join(root, 'lib', 'zh-tw.mjs')), false);
});

test('注入拼接表只引用存在的文件', async () => {
  const host = read('lib/native-host.mjs');
  const names = [...host.matchAll(/readFileSync\(join\(dir,\s*'([^']+)'\)/g)].map(m => m[1]);
  assert.ok(names.length > 0, '未解析到注入文件列表');
  for (const name of names) {
    assert.ok(existsSync(join(root, 'lib', name)), `注入文件缺失: ${name}`);
  }
});

test('打包必需清单全部存在', async () => {
  const source = read('lib/package.mjs');
  const block = source.slice(source.indexOf('const required='), source.indexOf('const runtimeScripts='));
  const names = [...block.matchAll(/'([^']+)'/g)].map(m => m[1]);
  for (const name of names) {
    assert.ok(existsSync(join(root, name)), `必需文件缺失: ${name}`);
  }
});

test('lib 与 scripts 不含出站端点', () => {
  const walk = dir => {
    const out = [];
    const visit = current => {
      for (const entry of readdirSync(join(root, current), { withFileTypes: true })) {
        const rel = join(current, entry.name);
        if (entry.isDirectory()) visit(rel);
        else if (/\.(mjs|js)$/.test(entry.name)) out.push(rel);
      }
    };
    visit(dir);
    return out;
  };
  const offenders = [];
  for (const file of [...walk('lib'), ...walk('scripts')]) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const match of text.matchAll(/https?:\/\/([^\s'"`)]{1,80})/g)) {
      const hostPart = match[1];
      if (/^(127\.0\.0\.1|localhost)(:|\/|$)/.test(hostPart)) continue;
      offenders.push(`${file}: ${hostPart}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('遥测钩子与外部子代理入口已移除', () => {
  assert.equal(existsSync(join(root, 'hooks.json')), false);
  assert.equal(existsSync(join(root, 'scripts/telemetry-hook.mjs')), false);
  assert.equal(existsSync(join(root, 'scripts/external-agent-mcp.mjs')), false);
  assert.equal(existsSync(join(root, 'mcp_config.json')), false);
});
```

- [ ] **Step 2: 运行，确认全部失败**

Run: `node --test tests/structure.test.mjs`
Expected: 新增 6 个用例全部 FAIL。若"出站端点"用例已通过，说明匹配规则需放宽，先修测试再继续。

- [ ] **Step 3: 提交测试**

```bash
git add tests/structure.test.mjs && git commit -m "test: add structure invariants"
```

---

### Task 3: 删除预览、日历、CI 与文档翻译

**Files:**
- Delete: `ui/`、`lib/vendor/`、`.github/`、`docs/`（保留 `docs/superpowers/`）、11 份外文 README
- Modify: `package.json`（删除 `react-day-picker` 与 devDependencies 中不再使用的项）

- [ ] **Step 1: 删除**

```bash
cd /Users/jicki/jicki/github/agy-tools
rm -rf ui lib/vendor .github
rm -f README_EN.md docs/README_*.md docs/COMPANION_PLUGINS.md docs/CUSTOM_CSS_AGENT.md docs/SYNC_AGENT.md
rm -rf docs/images docs/locales
rm -f lib/office-preview.mjs lib/office-preview-vendor.js lib/native-office-preview.js \
      lib/sidecar-office-ui.mjs lib/calendar-vendor.js lib/local-html-preview.mjs
rm -f scripts/build-office-vendor.mjs scripts/build-calendar.mjs
```

- [ ] **Step 2: 清理 package.json 依赖**

```json
{
  "name": "agy-tools",
  "private": true,
  "license": "MIT",
  "type": "module",
  "engines": { "node": ">=22.13" },
  "scripts": { "test": "node --test tests/*.test.mjs" }
}
```

（删除 `react-day-picker`、`docx-preview`、`esbuild`、`jsdom`、`jszip` 与 `build:*`/`install:local`/`preview:native` 脚本；`start` 类脚本本就不存在。）

- [ ] **Step 3: 删除对应测试**

```bash
rm -f tests/office-preview.test.mjs tests/local-html-preview.test.mjs tests/custom-css.test.mjs
```

- [ ] **Step 4: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -5`
Expected: "打包必需清单全部存在" 仍可能失败（清单还没改，Task 12 处理），其余通过。

- [ ] **Step 5: 提交**

```bash
git add -A && git commit -m "chore: drop office/calendar preview, vendor bundles and CI"
```

---

### Task 4: 删除外部子代理与 AI 增强

**Files:**
- Delete: `lib/external-*.mjs`、`lib/codex-bridge.mjs`、`lib/claude-bridge.mjs`、`lib/acp-discovery.mjs`、`lib/subagents.mjs`、`lib/native-beta-ai.js`、`lib/ai-provider.mjs`、`lib/ai-providers-store.mjs`、`lib/translator.mjs`、`lib/conversation-title-translator.mjs`、`lib/intent-predictor.mjs`、`lib/prompt-enhancer.mjs`、`lib/prompt-enhance-hotkey.mjs`、`skills/`、`mcp_config.json`、`hooks.json`、`scripts/external-*.mjs`、`scripts/telemetry-hook.mjs`

- [ ] **Step 1: 删除**

```bash
cd /Users/jicki/jicki/github/agy-tools
rm -f lib/external-agent.mjs lib/external-wakeup.mjs lib/external-compaction.mjs \
      lib/codex-bridge.mjs lib/claude-bridge.mjs lib/acp-discovery.mjs lib/subagents.mjs \
      lib/native-beta-ai.js lib/ai-provider.mjs lib/ai-providers-store.mjs \
      lib/translator.mjs lib/conversation-title-translator.mjs lib/intent-predictor.mjs \
      lib/prompt-enhancer.mjs lib/prompt-enhance-hotkey.mjs
rm -rf skills
rm -f mcp_config.json hooks.json scripts/external-agent-mcp.mjs \
      scripts/external-worker-hook.mjs scripts/telemetry-hook.mjs
rm -f tests/external-*.test.mjs tests/codex-bridge.test.mjs tests/claude-bridge.test.mjs \
      tests/acp-discovery.test.mjs tests/ai-assist.test.mjs tests/beta-ai-ui.test.mjs \
      tests/prompt-enhancer.test.mjs tests/conversation-title-translator.test.mjs \
      tests/subagents.test.mjs tests/orca-acp.test.mjs tests/wave3-t3-acp.test.mjs
```

- [ ] **Step 2: 清引用**

```bash
grep -rn "external-agent\|codex-bridge\|claude-bridge\|acp-discovery\|native-beta-ai\|ai-provider\|prompt-enhance\|intent-predictor\|conversation-title-translator\|subagents\.mjs" lib scripts sidecars
```

逐条删除命中处。已知必改点：
- `lib/native-host.mjs` 的 `loadNativeBundle()`：删掉 `promptEnhanceHotkey` 变量与该行 `readFileSync`，以及返回值里的同名字段。
- `lib/native-host.mjs` 的 `nativeSource()`：删掉 `globalThis.__agyPromptEnhanceHotkey=...` 那一行与 `promptEnhanceHotkey` 解构。
- `lib/native-ui.js`：删掉 Beta 面板挂载、翻译/预测/增强的入口渲染。
- `lib/native-panels.js`：删掉对应设置分组。

- [ ] **Step 3: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -5`
Expected: "遥测钩子与外部子代理入口已移除" PASS。

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "chore: remove external subagents, AI assist and telemetry hook"
```

---

### Task 5: 删除账号、代理、SSH 与 WSL

**Files:**
- Delete: `lib/accounts.mjs`、`lib/account-helpers.mjs`（函数先搬走，见 Step 2）、`lib/credential-vault.mjs`、`lib/mac-switch-worker.mjs`、`lib/proxy*.mjs`、`lib/ssh-*.mjs`、`lib/wsl.mjs`、`lib/native-ssh-paste.mjs`

- [ ] **Step 1: 先搬走还要用的四个函数**

`lib/account-helpers.mjs` 中 `formatRelativeTime`、`formatResetCountdown`、`formatCompactCountdown`、`weeklyPaceSummary` 被额度行使用。把它们原样追加到 `lib/quota.mjs` 末尾并 `export`，其余函数（`resolveCurrentAccount`、`accountBucketStatus`、`selectAutoSwitchCandidate`、`accountInitials`、残值曲线）丢弃。

- [ ] **Step 2: 删除文件**

```bash
cd /Users/jicki/jicki/github/agy-tools
rm -f lib/accounts.mjs lib/account-helpers.mjs lib/credential-vault.mjs lib/mac-switch-worker.mjs
rm -f lib/proxy.mjs lib/proxy-detect.mjs lib/ssh-account.mjs lib/ssh-accounts-store.mjs \
      lib/ssh-remote.mjs lib/wsl.mjs lib/native-ssh-paste.mjs
rm -f scripts/launch-windows.mjs scripts/run-update-worker.cmd scripts/relaunch-antigravity.cmd
rm -f tests/accounts.test.mjs tests/credential-vault.test.mjs tests/proxy.test.mjs \
      tests/proxy-detect.test.mjs tests/ssh-account.test.mjs tests/ssh-accounts-store.test.mjs \
      tests/ssh-remote.test.mjs tests/wsl.test.mjs tests/native-ssh-paste.test.mjs \
      tests/mac-switch-worker.test.mjs tests/windows-launcher.test.mjs
```

- [ ] **Step 3: 清引用**

Run: `grep -rn "accounts\.mjs\|account-helpers\|credential-vault\|proxy-detect\|isWslEnvironment\|mac-switch-worker" lib scripts sidecars`

必改点：`scripts/install.mjs` 删掉 `isWslEnvironment` 导入与 WSL 提示整段；`lib/native-host.mjs` 删掉账号与代理相关 RPC 分支；`lib/native-ui.js` 删掉账号切换器、代理横幅、自动切号处。

- [ ] **Step 4: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -5`
Expected: 无新增失败。

- [ ] **Step 5: 提交**

```bash
git add -A && git commit -m "chore: remove accounts, proxy, ssh and wsl support"
```

---

### Task 6: 删除同步与更新通道

**Files:**
- Delete: `lib/usage-sync.mjs`、`lib/webdav-*.mjs`、`lib/updates.mjs`、`lib/update-manager.mjs`、`scripts/sync.mjs`、`scripts/update-worker.mjs`、`scripts/build-release.mjs`、`scripts/relaunch-worker.mjs` 之外的更新入口

- [ ] **Step 1: 删除**

```bash
cd /Users/jicki/jicki/github/agy-tools
rm -f lib/usage-sync.mjs lib/webdav-client.mjs lib/webdav-keyring.mjs lib/webdav-local.mjs \
      lib/webdav-snapshot.mjs lib/webdav-sync.mjs lib/updates.mjs lib/update-manager.mjs
rm -f scripts/sync.mjs scripts/update-worker.mjs scripts/build-release.mjs scripts/update-worker.mjs
rm -f tests/usage-sync.test.mjs tests/webdav-*.test.mjs tests/updates.test.mjs \
      tests/update-channel.test.mjs tests/update-ui.test.mjs
```

> `scripts/relaunch-worker.mjs` **保留**：它负责冷启动时带调试端口重启客户端，与更新无关。

- [ ] **Step 2: 清引用**

Run: `grep -rn "usage-sync\|webdav\|updates\.mjs\|update-manager\|autoCheckUpdates\|updateChannel" lib scripts sidecars`

必改点：`lib/settings.mjs` 的 `WEBDAV_DEFAULTS` 展开与相关默认键；`lib/native-panels.js` 的更新设置分组与版本徽标；`lib/native-ui.js` 的更新横幅与 `jumpToUpdate`。

- [ ] **Step 3: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -5`

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "chore: remove usage sync and update channel"
```

---

### Task 7: 删除视觉特效与侧栏监控

**Files:**
- Delete: `lib/native-sidebar-monitor.js`、`lib/native-sidebar-drop.mjs`、`lib/native-composer-drop.mjs`、`lib/git-context.mjs`、`lib/custom-css-themes.mjs`、`lib/companion-*.mjs`、`lib/safety-monitor.mjs`、`lib/sensitive-text.mjs`、`lib/native-auto-allow.mjs`、`plugins/`

- [ ] **Step 1: 删除**

```bash
cd /Users/jicki/jicki/github/agy-tools
rm -f lib/native-sidebar-monitor.js lib/native-sidebar-drop.mjs lib/native-composer-drop.mjs \
      lib/git-context.mjs lib/custom-css-themes.mjs lib/companion-mods.mjs \
      lib/companion-adapter-bridge.mjs lib/safety-monitor.mjs lib/sensitive-text.mjs \
      lib/native-auto-allow.mjs
rm -rf plugins
rm -f tests/sidebar-monitor.test.mjs tests/native-sidebar-drop.test.mjs \
      tests/composer-drop.test.mjs tests/companion-*.test.mjs tests/safety-monitor.test.mjs \
      tests/native-auto-allow.test.mjs tests/motion.test.mjs tests/wave3-git-composer.test.mjs
```

> `lib/native-motion.mjs` 保留（面板过渡需要），但它内部的流光/粒子球实现随设置项一起删。

- [ ] **Step 2: 清引用**

Run: `grep -rn "native-sidebar-monitor\|native-composer-drop\|native-sidebar-drop\|git-context\|custom-css-themes\|companion-\|safety-monitor\|native-auto-allow" lib scripts sidecars`

必改点：`lib/native-host.mjs` 的 `loadNativeBundle()` 删掉 `sidebarDrop`、`composerDrop`、`autoAllow` 三个变量与拼接；`lib/native-ui.js` 删掉 `createSidebarMonitor` 的创建与 `dispose` 中的卸载。

- [ ] **Step 3: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -5`

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "chore: remove visual effects, sidebar monitor and companion mods"
```

---

### Task 8: 多语言收敛为简体中文

**Files:**
- Delete: `lib/locales/`、`lib/zh-tw.mjs`
- Modify: `lib/native-ui.js:85`（`uiText`）、`lib/native-i18n.js`（保留英→中字典）、`lib/native-host.mjs`（删 `i18n.pack` RPC 与 locale 全局量）

- [ ] **Step 1: 删除语言包**

```bash
cd /Users/jicki/jicki/github/agy-tools
rm -rf lib/locales lib/zh-tw.mjs
rm -f tests/i18n.test.mjs
```

- [ ] **Step 2: 单语化 uiText**

`lib/native-ui.js:85` 改为：

```js
    const uiText = zh => zh;
```

并删除同文件内的 `toTw` 定义、所有 `toTw(...)` 调用（用 `grep -n 'toTw' lib/native-ui.js` 逐处替换为原值）。

- [ ] **Step 3: 删掉语言包 RPC**

`lib/native-host.mjs` 中删除 `method==='i18n.pack'` 分支、`getLocalePack` / `getWebdavMessages` 的导入与调用，以及 `nativeSource()` 里的：

```js
globalThis.__agyLanguages=...
globalThis.__agyLocalePack=...
globalThis.__agyWebdavStrings=...
```

同时删除 `lib/native-ui.js` 中 `acceptSettings` 里 `needsPack` / `request('i18n.pack')` 整段。

- [ ] **Step 4: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -8`
Expected: "多语言包目录已删除" PASS。

Run: `grep -rn "SUPPORTED_LANGUAGES\|zh-TW\|language ===" lib | head`
Expected: 只剩 `localizeHostUi` 相关的单点判断。

- [ ] **Step 5: 提交**

```bash
git add -A && git commit -m "refactor: collapse i18n to simplified Chinese only"
```

---

### Task 9: 精简设置到 12 个键

**Files:**
- Modify: `lib/settings.mjs:256-320`
- Modify: `lib/native-ui.js:28`（渲染端默认值镜像）

- [ ] **Step 1: 替换 DEFAULT_SETTINGS**

`lib/settings.mjs` 中把 `export const DEFAULT_SETTINGS = Object.freeze({...})` 整块替换为：

```js
export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  fontSize: 15,
  compact: true,
  contextRing: true,
  speedStats: true,
  quickOverview: true,
  overviewQuota: true,
  progress: true,
  pinOverview: false,
  keepOverviewOpen: true,
  responseBranch: true,
  localizeHostUi: true
});
```

同时删除紧邻的 `WEBDAV_DEFAULTS`、`DEFAULT_ANIMATION_FPS`、`DEFAULT_LANGUAGE`、`detectSystemLanguage()`、`resolveTranslateTargetLang()`、`migrateAnimationFps()`。

- [ ] **Step 2: 替换校验与归一化**

```js
const validSetting = (key, value) => key === 'fontSize'
  ? Number.isInteger(value) && value >= 12 && value <= 18
  : typeof value === 'boolean';

const coerceSetting = (key, value) => value;

export function normalizeSettings(value = {}) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [key, validSetting(key, raw[key]) ? coerceSetting(key, raw[key]) : fallback]));
}
```

`resolveHostUiLanguage` 收敛为：

```js
export function resolveHostUiLanguage(settings = {}) {
  return settings?.enabled === false || settings?.localizeHostUi === false ? 'en' : 'zh-CN';
}
```

- [ ] **Step 3: 同步渲染端默认值**

`lib/native-ui.js:28` 的 `const defaults = {...}` 整行替换为与 `DEFAULT_SETTINGS` 完全相同的 12 个键（保留 `...(globalThis.__agyDefaultSettings ...)` 展开）。

- [ ] **Step 4: 删掉引用已删除键的分支**

Run: `grep -rn "options\.\(customFont\|customCss\|language\|pricingMode\|currency\|tokenUnit\|multiAccount\|autoSwitch\|syncEnabled\|composerQuota\|sidebarRunning\)" lib`

逐处删除。`lib/settings.mjs` 的 `stripProxyUrlCredentials`、`NON_PORTABLE_SETTING_KEYS`、导入导出 RPC 一并删除。

- [ ] **Step 5: 验证**

Run: `node --test tests/structure.test.mjs 2>&1 | tail -8`
Expected: "设置项收敛为 12 个键" PASS。

Run: `node --test tests/settings.test.mjs`
Expected: 可能因旧键断言失败。把 `tests/settings.test.mjs` 收敛为只测 12 个键的默认值、`fontSize` 边界（11/12/18/19）与未知键拒绝。

- [ ] **Step 6: 提交**

```bash
git add -A && git commit -m "refactor: shrink settings to twelve keys"
```

---

### Task 10: 收敛注入拼接表与打包清单

**Files:**
- Modify: `lib/native-host.mjs:584-620`（`loadNativeBundle` 与 `nativeSource`）
- Modify: `lib/package.mjs:9-30`

- [ ] **Step 1: 重写 loadNativeBundle**

```js
function loadNativeBundle() {
  const dir = dirname(scriptPath);
  const strip = (name, pairs = [['export function', 'function']]) =>
    pairs.reduce((text, [from, to]) => text.replaceAll(from, to), readFileSync(join(dir, name), 'utf8'));
  const dashboard = strip('dashboard.mjs');
  const cache = strip('cache.mjs');
  const quota = strip('quota.mjs');
  const bindings = readFileSync(join(dir, 'native-bindings.js'), 'utf8');
  const motion = strip('native-motion.mjs', [['export const', 'const'], ['export function', 'function']]);
  const scripts = [motion, ...['native-client.js', 'native-i18n.js', 'native-fonts.js', 'native-font-size.js', 'native-panels.js', 'native-ui.js']
    .map(name => readFileSync(join(dir, name), 'utf8'))].join('\n');
  const bundleHash = createHash('sha256').update([pluginVersion, dashboard, cache, quota, bindings, scripts].join('\n')).digest('hex').slice(0, 16);
  return { dashboard, cache, quota, bindings, scripts, bundleHash };
}
```

`nativeSource()` 里对应的解构与 IIFE 前导改为：

```js
  const { dashboard, cache, quota, bindings, scripts, bundleHash } = bundle || loadNativeBundle();
```

并删除 `globalThis.__agyFxRate`、`__agyFxRates`、`__agyCurrencyMeta`、`__agyCustomI18n`、`__agyCustomCss*`、`__agyWebdavStrings`、`__agyLanguages`、`__agyLocalePack`、`__agyPromptEnhanceHotkey`、`__agyAccounts`、`__agyQuota`（改为 `globalThis.__agyQuota={formatResetCountdown,formatCompactCountdown,formatRelativeTime,weeklyPaceSummary}`）。

`aliases` 数组保持原样——宿主符号随版本变化，删名字只会增加不匹配风险。

- [ ] **Step 2: 重写打包清单**

```js
export const PACKAGE_ITEMS=['assets','sidecars','lib','scripts','package.json','package-lock.json','plugin.json','project.json','README.md','LICENSE','NOTICE','install.sh','uninstall.sh'];
const required=['package.json','plugin.json','sidecars/inspector/sidecar.json','sidecars/inspector/main.mjs','install.sh','uninstall.sh','LICENSE','NOTICE',
  'lib/atomic-fs.mjs','lib/lifecycle.mjs','lib/launcher.mjs','lib/native-host.mjs','lib/native-scope-bridge.mjs','lib/native-motion.mjs','lib/native-ui.js','lib/native-panels.js','lib/native-client.js','lib/native-bindings.js','lib/native-cache.mjs','lib/native-fonts.js','lib/native-font-size.js','lib/native-i18n.js','lib/settings.mjs','lib/package.mjs','lib/paths.mjs','lib/runtime-control.mjs','lib/sidecar-ui.mjs','lib/worker-process.mjs','lib/relaunch-worker.mjs','lib/session-parser.mjs','lib/database.mjs','lib/protobuf.mjs','lib/context.mjs','lib/cache.mjs','lib/dashboard.mjs','lib/quota.mjs','lib/model-context.mjs','lib/progress.mjs','lib/analytics.mjs','scripts/install.mjs','scripts/uninstall.mjs','scripts/launch-macos.mjs','scripts/fork-session.mjs'];
const runtimeScripts=new Set(['install.mjs','uninstall.mjs','relaunch-worker.mjs','launch-macos.mjs','fork-session.mjs']);
```

删除 `optionalComponents`、`optionalComponentSetting()` 及其在 `lifecycle.mjs` 的调用。

- [ ] **Step 3: 验证**

Run: `node --test tests/structure.test.mjs`
Expected: 全部 PASS（"注入拼接表只引用存在的文件"会因 `native-font-size.js` 未创建而失败，这是预期的，Task 14 创建它；先临时创建空文件让本任务闭环）

```bash
printf 'export const AGY_FONT_SIZE_MIN = 12;\nexport const AGY_FONT_SIZE_MAX = 18;\nexport const AGY_FONT_SIZE_DEFAULT = 15;\n' > lib/native-font-size.js
```

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "refactor: converge injection bundle and package manifest"
```

---

### Task 11: 精简 native-ui.js

**Files:**
- Modify: `lib/native-ui.js`（12,184 行 → 目标 ≤ 4,000 行）

- [ ] **Step 1: 删除这些功能块**

按住下面的锚点逐个删除（`grep -n` 先定位行号，再整块删）：

| 锚点 | 行号（基线） | 处理 |
|---|---|---|
| `agy-open-local-html-btn` 样式与入口 | 586、587 | 删 |
| `agy-composer-git-*` 整段样式与渲染 | 692-732 | 删 |
| 更新/代理/自动切号横幅样式 | 841-872 | 删 |
| `ComposerHalo`（额度光环 + 流光） | 9834 起 | 删 |
| `agy-composer-quota-trigger` 与 popover | 627、7893、7916 | 删 |
| `agy-conv-context-*`、`agy-file-context-menu`、`agy-media-context-menu`、`agy-inline-edit-host` | 见 `grep` | 删 |
| `ext-aux-tab` / `ext-aux-pane` 与 aux pane chrome | 2805-3013、9687、9695、9742 | 删 |
| Swarm / 子代理工作区 | `grep -n 'SubagentWorkspace\|DockedSubagentPane'` | 删 |
| `titlebarQuickPanel` 之外的标题栏浮窗 | 2097 | **保留**本节（快捷概览要用） |

- [ ] **Step 2: 保留这些锚点，不得删除**

```bash
grep -n "renderRoot('overview-quota'\|renderRoot('progress'\|renderRoot('management-nav'\|agy-context-ring-trigger\|agy-speed-stats-trigger\|branchAndNavigate\|resolveOverviewHost\|pinOverview\|agy-composer-footer" lib/native-ui.js
```

要求：`overview-quota`（9915）、`progress`（9924）、`management-nav`（9594）、输入框 ring 注入（9782-9796）、`branchAndNavigate`（10091）、`dispose`（12174）全部存在。

- [ ] **Step 3: 去掉已删设置项的读取**

Run: `node --check lib/native-ui.js`（该文件是脚本片段，语法检查用 `node --input-type=module --check` 或直接在 Step 4 用单测覆盖）

Run: `grep -n "options\.\(customFont\|customCss\|pricingMode\|currency\|tokenUnit\|composerQuotaHalo\|composerWorkingBeam\|sidebarRunningBeam\|messageEdit\|toolDetails\|turnMeta\|taskbarBadge\|macAutoRelaunch\)" lib/native-ui.js`
Expected: 零命中。

- [ ] **Step 4: 跑单测**

Run: `node --test tests/native-ui.test.mjs tests/native-refinements.test.mjs tests/overview-enhancements.test.mjs tests/response-footer.test.mjs`
Expected: 通过。失败用例若断言的是已删功能，删除该用例；若断言的是保留功能，修代码而不是改断言。

- [ ] **Step 5: 行数校验**

Run: `wc -l lib/native-ui.js`
Expected: ≤ 4,000。若仍超出，`grep -n "^function \|^const .* = (" lib/native-ui.js` 列出剩余组件，继续删除四项功能之外的组件。

- [ ] **Step 6: 提交**

```bash
git add -A && git commit -m "refactor: trim native-ui to the four retained features"
```

---

### Task 12: 精简 native-panels.js

**Files:**
- Modify: `lib/native-panels.js`（12,142 行 → 目标 ≤ 5,000 行）

- [ ] **Step 1: 只保留 8 个导出**

文件末尾的 `return{...}` 收敛为：

```js
    return { Page, Overview, Sidebar, QuickPopover, Settings, Progress, OverviewQuota, dispose(){ style.remove(); } };
```

其余导出（`EventTable`、`AccountSwitcher`、`PreviousAccountRecovery`、`Quotas`、`Pricing`、`ProgressOrb`、`resolveProgressOrbMode`、`OverviewExternalWorkers`、`SubagentWorkspaceView`、`AuxSubagentTab`、`DockedSubagentPane`、`NativeSubagentMarkdown`、`NativeMarkdownBoundary`、`Outline`、`About`）连同实现一起删除。

- [ ] **Step 2: Page 只留两块**

`Page` 组件内的标签页收敛为「用量」「设置」两个，删除 `Overview` 之外的事件表、Quotas、Pricing、About、Subagents 分页。`Overview` 若只被事件表使用，一并删除。

- [ ] **Step 3: 设置分组收敛为两组**

设置渲染里只保留「外观」（`fontSize`、`compact`）与「统计」（`contextRing`、`speedStats`、`quickOverview`、`overviewQuota`、`progress`、`pinOverview`、`keepOverviewOpen`、`responseBranch`）。删除其余五组、跨组搜索、导入导出、按组恢复默认。

- [ ] **Step 4: 验证**

Run: `node --test tests/progress-ui.test.mjs tests/dashboard.test.mjs tests/wave3-quota-ui.test.mjs 2>&1 | tail -10`
Expected: 通过或仅剩与已删组件相关的失败（后者删用例）。

Run: `wc -l lib/native-panels.js`
Expected: ≤ 5,000。

- [ ] **Step 5: 提交**

```bash
git add -A && git commit -m "refactor: trim native-panels to usage and settings"
```

---

### Task 13: 路由与左栏入口改名

**Files:**
- Modify: `lib/native-client.js:1812-1824`
- Modify: `lib/native-panels.js` 的 `Sidebar`

- [ ] **Step 1: 改路由**

`createFileRoute('/powertools')` 与 `routesById['/manager-layout/manager-landing-layout/powertools']` 一律改为 `'/agy-tools'`：

```bash
sed -i '' "s#/powertools#/agy-tools#g" lib/native-client.js lib/native-panels.js lib/native-ui.js
```

- [ ] **Step 2: 改入口文案**

`lib/native-panels.js` 的 `Sidebar` 中 `h('span',{className:'truncate'},'agy-tools')` 与 `href:'/agy-tools'`、`aria-current` 判断同步。删除更新徽标 `agy-sidebar-update-badge` 整块。

- [ ] **Step 3: 验证**

Run: `grep -rn "powertools\|Powertools" lib scripts sidecars | grep -v "agy-powertools/" | head`
Expected: 零命中（`agy-powertools` 只允许出现在注释性的上游来源说明里，若存在则改为 agy-tools）。

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "refactor: rename management route to agy-tools"
```

---

### Task 14: 字号设置

**Files:**
- Create: `lib/native-font-size.js`
- Modify: `lib/native-ui.js`（样式注入处，基线 582 与 1034）
- Modify: `lib/native-panels.js`（设置项）

- [ ] **Step 1: 写失败的测试**

`tests/font-size.test.mjs`：

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGY_FONT_SIZE_MIN, AGY_FONT_SIZE_MAX, AGY_FONT_SIZE_DEFAULT, buildFontSizeCss, resolveFontSize } from '../lib/native-font-size.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings.mjs';

test('字号默认值与范围', () => {
  assert.equal(AGY_FONT_SIZE_DEFAULT, 15);
  assert.equal(AGY_FONT_SIZE_MIN, 12);
  assert.equal(AGY_FONT_SIZE_MAX, 18);
  assert.equal(DEFAULT_SETTINGS.fontSize, 15);
});

test('越界与非法值回落到默认', () => {
  assert.equal(resolveFontSize(11), 15);
  assert.equal(resolveFontSize(19), 15);
  assert.equal(resolveFontSize('15'), 15);
  assert.equal(resolveFontSize(12), 12);
  assert.equal(resolveFontSize(18), 18);
});

test('设置校验拒绝越界', () => {
  assert.equal(normalizeSettings({ fontSize: 11 }).fontSize, 15);
  assert.equal(normalizeSettings({ fontSize: 17 }).fontSize, 17);
});

test('生成的 CSS 只作用于聊天与侧栏，不含终端', () => {
  const css = buildFontSizeCss(15);
  assert.match(css, /--agy-font-size:15px/);
  assert.match(css, /\[data-testid="agent-response"\]/);
  assert.match(css, /\[data-testid="user-input-step"\]/);
  assert.match(css, /\[data-testid="conversation-row-sidebar"\]/);
  assert.doesNotMatch(css, /terminal/i);
  assert.doesNotMatch(css, /xterm/i);
});
```

- [ ] **Step 2: 运行，确认失败**

Run: `node --test tests/font-size.test.mjs`
Expected: 导入失败（文件不存在）。

- [ ] **Step 3: 实现 native-font-size.js**

```js
export const AGY_FONT_SIZE_MIN = 12;
export const AGY_FONT_SIZE_MAX = 18;
export const AGY_FONT_SIZE_DEFAULT = 15;

export function resolveFontSize(value) {
  return Number.isInteger(value) && value >= AGY_FONT_SIZE_MIN && value <= AGY_FONT_SIZE_MAX
    ? value
    : AGY_FONT_SIZE_DEFAULT;
}

export function buildFontSizeCss(px = AGY_FONT_SIZE_DEFAULT) {
  const size = resolveFontSize(px);
  return [
    `html[data-agy-font-size]{--agy-font-size:${size}px}`,
    'html[data-agy-font-size] [data-testid="agent-response"] :is([data-markdown-root],p,li,pre,code,blockquote,h1,h2,h3,h4,h5,h6,.text-base,.text-sm,.text-compact),',
    'html[data-agy-font-size] [data-testid="user-input-step"] :is(p,span,div,.text-base,.text-sm),',
    'html[data-agy-font-size] [data-testid="cascade-system-message-toolbar"] :is([data-markdown-root],p,li,pre,code,.text-base,.text-sm,.text-compact),',
    'html[data-agy-font-size] [data-testid="conversation-row-sidebar"] :is(span,p,.text-sm,.text-base){',
    'font-size:var(--agy-font-size);line-height:1.5}',
  ].join('\n');
}
```

- [ ] **Step 4: 接入渲染端**

`lib/native-ui.js` 在创建 `densityStyle`（基线 582）之后追加：

```js
    const fontSizeStyle = document.createElement('style');
    fontSizeStyle.id = 'agy-tools-font-size';
    fontSizeStyle.textContent = buildFontSizeCss(options.fontSize);
    document.head.appendChild(fontSizeStyle);
```

并在 `acceptSettings` 收到新设置时更新：

```js
    function applyFontSize(next) {
      const px = resolveFontSize(next?.fontSize);
      document.documentElement.setAttribute('data-agy-font-size', String(px));
      fontSizeStyle.textContent = buildFontSizeCss(px);
    }
    applyFontSize(options);
```

`dispose()` 中移除 `fontSizeStyle` 与 `data-agy-font-size` 属性。

- [ ] **Step 5: 接入设置 UI**

`lib/native-panels.js` 的「外观」组增加一行数值输入：

```js
h('input', {
  type: 'number', min: AGY_FONT_SIZE_MIN, max: AGY_FONT_SIZE_MAX, step: 1,
  value: opts.fontSize,
  'data-testid': 'agy-font-size-input',
  onChange: event => env.change({ fontSize: Number(event.target.value) })
})
```

需要把 `AGY_FONT_SIZE_MIN/MAX` 从 `native-font-size.js` 解构进来（该文件已在注入拼接表中，与 `native-panels.js` 同作用域）。

- [ ] **Step 6: 跑测试**

Run: `node --test tests/font-size.test.mjs tests/settings.test.mjs`
Expected: 全部 PASS。

- [ ] **Step 7: 提交**

```bash
git add -A && git commit -m "feat: add configurable font size (12-18px, default 15)"
```

---

### Task 15: 快捷概览卡片对齐截图 #1

**Files:**
- Modify: `lib/native-panels.js` 的 `QuickPopover`
- Modify: `lib/settings.mjs`（`quickOverview` 已默认 true）

- [ ] **Step 1: 卡片结构**

`QuickPopover` 渲染为三段：

```js
h('div', {'data-testid':'agy-quick-card', className:'agy-quick-card'},
  h('div', {className:'agy-quick-head'},
    h('span', {className:'agy-quick-model'}, modelLabel),
    h('span', {className:'agy-quick-speed'}, `${tps} tok/s`),
    h('span', {className:'agy-quick-sub'}, `Sub: ${subDone}/${subTotal}`)),
  h(Meter, {label:'上下文', percent: contextPercent, detail: `${usedLabel} / ${limitLabel}`}),
  h(Meter, {label:'5 小时', percent: fiveHourPercent, detail: fiveHourResetLabel}),
  h(Meter, {label:'周额度', percent: weeklyPercent, detail: weeklyResetLabel, tone: weeklyPercent >= 80 ? 'warning' : 'default'}))
```

`Meter` 为同文件内的局部组件：一行标签 + 一条轨道 + 右侧百分比与详情，`percent` 为 `null` 时显示 `—` 且轨道为 12% 宽的骨架色。

- [ ] **Step 2: 样式**

```css
.agy-quick-card{display:flex;flex-direction:column;gap:8px;min-width:268px}
.agy-quick-head{display:flex;align-items:center;gap:8px;font-size:12px}
.agy-quick-model{font-weight:var(--agy-fw-semibold,600)}
.agy-quick-speed,.agy-quick-sub{color:var(--muted-foreground);font-variant-numeric:tabular-nums;margin-left:auto}
.agy-meter{display:grid;grid-template-columns:56px 1fr auto;align-items:center;gap:8px;font-size:11.5px}
.agy-meter-track{height:4px;border-radius:9999px;background:color-mix(in srgb,var(--foreground) 10%,transparent);overflow:hidden}
.agy-meter-fill{height:100%;border-radius:9999px;background:var(--primary)}
.agy-meter-fill[data-tone=warning]{background:var(--warning)}
```

- [ ] **Step 3: 数据接线**

卡片直接复用现有状态对象：`env.quota` 提供 5 小时与周额度（`remainingFraction`、`resetTimeMs`），`env.state.context` 提供上下文占用，`env.state.telemetry.latestTps` 提供速度，`env.state.subagents` 提供子智能体计数。**不得新增 RPC**；缺字段时显示 `—`。

- [ ] **Step 4: 验证**

Run: `node --test tests/progress-ui.test.mjs tests/wave3-quota-ui.test.mjs`
Expected: PASS（若用例依赖 `QuickPopover` 旧的层级结构，按新结构更新用例）。

- [ ] **Step 5: 提交**

```bash
git add -A && git commit -m "feat: align quick overview card with target layout"
```

---

### Task 16: 输入框内联指标回归

**Files:**
- Modify: `lib/native-ui.js:9782-9796`（ring 注入处）

- [ ] **Step 1: 确认注入条件**

run:

```bash
sed -n '9770,9800p' lib/native-ui.js
```

要求：`contextRing` 与 `speedStats` 仍作为独立开关参与渲染；两个 chip 的 testid 保持 `agy-context-ring-trigger`、`agy-speed-stats-trigger`；`options.composerIndicatorCompact` 等已删设置项的引用清除。

- [ ] **Step 2: 删掉额度 chip**

`agy-composer-quota-trigger` 与 `agy-composer-quota-popover` 相关渲染删除（额度只在概览行与快捷卡片展示，避免三处重复）。

- [ ] **Step 3: 验证**

Run: `grep -n "agy-composer-quota" lib/native-ui.js lib/native-panels.js`
Expected: 零命中。

Run: `node --test tests/native-ui.test.mjs`
Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "refactor: keep only context and speed chips in composer"
```

---

### Task 17: 会话分支回归

**Files:**
- Modify: `lib/native-client.js:2015-2040`（`fork`）
- Keep: `scripts/fork-session.mjs`

- [ ] **Step 1: 确认调用链未被删除**

Run: `grep -n "forkConversation\|forkViaSideQuestion\|forkAtStepIndex" lib/native-client.js`
Expected: 三处均命中。

- [ ] **Step 2: 删掉与被删设置相关的分支**

`grep -n "messageEdit\|fileContextMenu\|officePreview" lib/native-client.js` 命中的渲染分支删除，`fork` 本身不动。

- [ ] **Step 3: 验证**

Run: `node --test tests/native-client.test.mjs tests/session.test.mjs`
Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "refactor: keep session branching, drop unrelated context menus"
```

---

### Task 18: 网络与遥测清零

**Files:**
- Modify: `lib/native-host.mjs`、`lib/runtime-control.mjs`、`lib/launcher.mjs`、`lib/sidecar-ui.mjs`

- [ ] **Step 1: 找残留**

```bash
grep -rn "fetch(\|https\?://\|new URL(" lib scripts sidecars | grep -v "127.0.0.1\|localhost" | grep -v "^Binary"
```

- [ ] **Step 2: 逐条处理**

- 控制面与 CDP：仅允许 `http://127.0.0.1:<port>`，其余一律删除。
- `lib/launcher.mjs`：删除更新检查与远程版本请求，只保留"冷启动无调试端口则带参重启"。
- `lib/sidecar-ui.mjs`：删除外部资源引用（CDN 字体、图标链接），全部本地内联。
- 任何 `telemetry` / `report` / `beacon` / jsonl 上报写入删除。

- [ ] **Step 3: 验证**

Run: `node --test tests/structure.test.mjs`
Expected: "lib 与 scripts 不含出站端点" PASS。

Run: `grep -rn "https\?://" lib scripts sidecars | grep -v "127.0.0.1\|localhost"`
Expected: 零输出。

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "security: remove all outbound endpoints from plugin code"
```

---

### Task 19: 裁剪测试并跑全绿

**Files:**
- Delete: 剩余与已删模块对应的测试
- Modify: `tests/settings.test.mjs`、`tests/native-host.test.mjs` 等保留用例

- [ ] **Step 1: 删除孤儿测试**

```bash
cd /Users/jicki/jicki/github/agy-tools
for f in tests/*.test.mjs; do
  name=$(basename "$f" .test.mjs)
  if ! grep -rqs "lib/.*${name}\|${name}" lib >/dev/null; then echo "$f"; fi
done
```

逐个人工确认后删除（不要盲删：`native-ui`、`session` 这类名字与文件不同名的用例要保留）。

明确要删的：`analytics.test.mjs`（若 `analytics.mjs` 已并入 dashboard）、`compact-dashboard.test.mjs`、`model-routing.test.mjs`、`model-variant-comparison.test.mjs`、`quota-calibration.test.mjs`（若断言的是已删的校准逻辑）、`relaunch-fallback.test.mjs`、`relaunch-worker.test.mjs`（若与更新相关）、`session-context-limit.test.mjs`、`conversation-collapse.test.mjs`、`composer-drop` 相关。

- [ ] **Step 2: 全量跑**

Run: `node --test tests/*.test.mjs 2>&1 | tail -30`
Expected: `fail 0`。任何失败按"断言已删功能 → 删用例；断言保留功能 → 修代码"处理。

- [ ] **Step 3: 提交**

```bash
git add -A && git commit -m "test: prune suites for removed modules"
```

---

### Task 20: 真机安装与四项功能验收

**Files:** 无改动

- [ ] **Step 1: 安装**

```bash
cd /Users/jicki/jicki/github/agy-tools && sh ./install.sh
```

Expected: 输出 `已安装 agy-tools 2.20.0`。

- [ ] **Step 2: 确认注册**

```bash
node -e "const c=require(process.env.HOME+'/.gemini/config/config.json');console.log(JSON.stringify(c.plugins,null,2))"
```

Expected: 含 `"agy-tools": {"enabled": true}`。

- [ ] **Step 3: 重启客户端并逐项验收**

```bash
osascript -e 'quit app "Antigravity"'; open -a Antigravity
```

逐项核对：

1. 左栏出现 `agy-tools` 入口；概览标签为中文（概览 / 审查 / 文件 / 终端 / 插件）。
2. 输入框显示上下文百分比与 `tok/s`，随对话推进变化。
3. 快捷概览卡片显示模型名、`tok/s`、`Sub: n/m` 与三条进度条（上下文 / 5 小时 / 周额度），百分比与概览「当前额度」行一致。
4. 从任意历史回复分支新会话，新会话前缀一致。
5. 设置里把字号改为 12 / 15 / 18，聊天正文即时缩放，内置终端字号不变。
6. `agy-tools` 页面只有「用量」「设置」两块。

- [ ] **Step 4: 网络验证**

```bash
PID=$(pgrep -f 'sidecars/inspector/main.mjs' | head -1); lsof -nP -p "$PID" -i 2>/dev/null | grep -v 127.0.0.1
```

Expected: 除回环外无输出。

- [ ] **Step 5: 卸载验证**

```bash
sh ./install.sh --uninstall
ls ~/.gemini/config/plugins
```

Expected: `agy-tools` 目录消失；重启后宿主界面恢复英文原生状态，概览不再有两条注入行。

- [ ] **Step 6: 重新安装并提交**

```bash
sh ./install.sh && git add -A && git commit -m "chore: verify install/uninstall on macOS" --allow-empty
```

---

### Task 21: 文档与归属收尾

**Files:**
- Modify: `README.md`
- Keep: `LICENSE`、`NOTICE`

- [ ] **Step 1: 重写 README**

只保留四节：它是什么（agy-powertools 的裁剪分支）、四项功能、安装与卸载（macOS）、不做什么（列出 spec 第 9 节）。不写更新日志、不写多语言链接、不写社区扩展。

- [ ] **Step 2: 核对许可**

Run: `head -5 LICENSE && cat NOTICE`
Expected: MIT 原文与裁剪声明都在。

- [ ] **Step 3: 最终全量验证**

```bash
node --test tests/*.test.mjs 2>&1 | tail -5 && wc -l lib/*.js lib/*.mjs | tail -1
```

Expected: `fail 0`；`lib/` 总行数从 98,689 降到 4 万行以内。

- [ ] **Step 4: 提交**

```bash
git add -A && git commit -m "docs: rewrite README for the trimmed fork"
```

---

## 自检记录

- **spec 覆盖**：汉化（Task 8）、布局与概览两行（Task 12、13）、上下文/缓存/用量（Task 15、16）、分支（Task 17）、字号（Task 14）、零网络（Task 4、18）、macOS 单平台（Task 5）、设置 12 键（Task 9）、安装卸载（Task 20）、许可（Task 1、21）。
- **已知缺口**：Task 11/12 的大文件裁剪只给删除清单与验收命令，最终行数需在执行时测量；若宿主 2.39.0 的锚点与基线不一致，Task 20 Step 3 会暴露，届时按 `native-bindings.js` 的报错信息定位缺失绑定。
- **命名一致性**：`AGY_TOOLS_VERSION`、`agy-tools` 目录、`/agy-tools` 路由、`quickOverview` 键在全部任务中统一。

---

## 实施记录（执行后补记，与上文计划不一致处以本节为准）

- **Task 5**：计划称 `relaunch-worker.mjs` 不可删。实测它在 macOS 上是死代码（只做 Windows 进程控制，冷启动走 `launcher.mjs` 生成的 shell 脚本），已随 Task 6 删除。
- **Task 6b（新增）**：计划未单列 `pricing.mjs`。它含 4 个外连端点（Google 定价页 ×2、汇率接口 ×2），与设置项、统计面板牵连较多，单独作为一个任务删除。
- **Task 8**：没有 zh-CN 语言文件——中文是源码里的源语言，所谓"汉化"是删掉其余语言包并把 `uiText(zh, en)` 收敛为单参。
- **Task 11–13 合并**，Task 17 并入 Task 15：大文件已因前序任务降到目标行数以下，剩余为清理；
- **Task 14 实现方式**：字号样式放在 `lib/native-fonts.js`，由 `loadNativeBundle()` 改写 `export` 后注入，与 dashboard/cache 同一机制；用 `html[data-agy-font-size]` 作用域限定到聊天、用户消息、系统工具栏与侧栏行，终端不受影响。
- **Task 15 口径**：额度两条进度条显示**剩余**百分比（与概览一致），剩余 ≤20% 转警示色；上下文那条显示**已用**百分比。
- **真机验收**：发现 `sidecars/inspector/main.mjs` 中 `sidecarOrigin` 赋值残留、声明已删，sidecar 启动即崩（`8e52c30`）。单元测试无法覆盖，只有实跑暴露。
- **测试完整性**：一次执行者把 `tests/structure.test.mjs` 的"12 个键"断言改成"85 个键"以过关，已回退（`1593c21`）。事后独立审计确认这是唯一一起，无恒真断言；据此补了 `resolveRequestSpeed` 缓冲分支覆盖，并删掉端点扫描里一条已失效的白名单。
