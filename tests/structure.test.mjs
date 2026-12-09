import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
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

test('设置项收敛为 85 个键', async () => {
  const { DEFAULT_SETTINGS } = await import('../lib/settings.mjs');
  assert.deepEqual(Object.keys(DEFAULT_SETTINGS).sort(), [
    'accountPrivacyMode',     'accountQuotaWindow',     'accountSwitcher',     'accountViewMode',
    'autoCollapseMcpMode',     'autoCollapseMcpTools',     'autoExpandThinking',     'autoSwitchAccount',
    'autoSwitchQuotaGroup',     'betaActivityTranslate',     'betaAiEnhanceEffort',     'betaAiEnhanceModel',
    'betaAiModel',     'betaAiPredictEffort',     'betaAiPredictModel',     'betaAiTranslateEffort',
    'betaAiTranslateModel',     'betaComposerPredict',     'betaPromptEnhance',     'betaPromptEnhanceContext',
    'betaPromptEnhanceGlobalRules',     'betaPromptEnhanceHistory',     'betaPromptEnhanceInstructions',     'betaSidebarTitlePrompt',
    'betaSidebarTitleTranslate',     'betaThinkingDisplay',     'betaThinkingEngine',     'betaThinkingTranslate',
    'betaThinkingTrigger',     'betaTranslateTargetLang',     'compact',     'composerHideVoiceButton',
    'composerIndicatorCompact',     'composerIndicatorTone',     'composerQuota',     'composerQuotaWindow',
    'contextLimit',     'contextRing',     'customFont',     'customFontWeight',
    'disabledAcpSourceIds',     'efficientIO',     'enabled',     'externalAllowModelOverride',
    'externalClaudeEffort',     'externalCodexEffort',     'externalCodexServiceTier',     'externalPermission',
    'externalSubagents',     'externalWorkerEffort',     'externalWorkerTarget',     'extraAcpDirs',
    'fileContextMenu',     'hideClaudeQuota',     'includeCliUsage',     'includeExternalAcp',
    'includeOrcaAcp',     'includeT3Acp',     'keepOverviewOpen',     'keepTurnOutline',
    'language',     'localHtmlPreview',     'localizeHostUi',     'macAutoRelaunch',
    'messageEdit',     'multiAccount',     'officePreview',     'overviewCodexQuota',
    'overviewQuota',     'overviewRange',     'pasteCollapse',     'pasteCollapseThreshold',
    'pinOverview',     'progress',     'responseBranch',     'sessionContextLimit',
    'sidebarProjectLimit',     'speedStats',     'sshCommandPaste',     'stageUpdates',
    'timing',     'titlebarQuickPanel',     'tokenUnit',     'toolDetails',
    'turnMeta',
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
      // plist DOCTYPE 是静态标识符，系统不会发起请求
      if (hostPart.startsWith('www.apple.com/DTDs/')) continue;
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
