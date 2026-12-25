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

test('设置项收敛为 19 个键', async () => {
  const { DEFAULT_SETTINGS } = await import('../lib/settings.mjs');
  assert.deepEqual(Object.keys(DEFAULT_SETTINGS).sort(), [
    'compact', 'composerBeam', 'composerBeamPalette', 'composerBeamStyle', 'contextRing', 'enabled', 'fontSize', 'keepOverviewOpen',
    'localizeHostUi', 'overviewQuota', 'pinOverview', 'progress',
    'quickOverview', 'responseBranch', 'sidebarBeam', 'sidebarBeamPalette', 'sidebarBeamStyle', 'sidebarStatusPill', 'speedStats',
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

test('lib 与 scripts 仅允许白名单内的只读版本更新检查端点，不含其他出站端点', () => {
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
  const allowedOutbound = new Set([
    'lib/update-check.mjs: api.github.com/repos/jicki/agy-tools/contents/package.json?ref=main',
    'lib/update-check.mjs: github.com/jicki/agy-tools'
  ]);
  const offenders = [];
  for (const file of [...walk('lib'), ...walk('scripts')]) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const match of text.matchAll(/https?:\/\/([^\s'"`)]{1,120})/g)) {
      const hostPart = match[1];
      if (/^(127\.0\.0\.1|localhost)(:|\/|$)/.test(hostPart)) continue;
      const entry = `${file}: ${hostPart}`;
      if (allowedOutbound.has(entry)) continue;
      offenders.push(entry);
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

test('版本号只来自 package.json：元数据一致，渲染端不写死版本', () => {
  const version = JSON.parse(read('package.json')).version;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read('plugin.json')).version, version);
  assert.equal(JSON.parse(read('package-lock.json')).version, version);
  assert.equal(JSON.parse(read('sidecars/inspector/sidecar.json')).env.AGY_TOOLS_VERSION, version);
  for (const file of ['lib/native-ui.js', 'lib/native-client.js']) {
    assert.doesNotMatch(read(file), /const version\s*=\s*'\d+\.\d+\.\d+'/, `${file} 不应写死版本号`);
    assert.match(read(file), /globalThis\.__agyVersion/, `${file} 应读取注入的版本号`);
  }
  assert.match(read('lib/native-host.mjs'), /globalThis\.__agyVersion=\$\{JSON\.stringify\(pluginVersion\)\}/);
});

test('侧栏运行态与输入框流光在设置变更后立即同步，不依赖 1 秒轮询', () => {
  const ui = read('lib/native-ui.js');
  assert.ok(ui.includes('let composerBeamSync=()=>{}, sidebarMonitorSync=()=>{};'), '同步钩子先声明后赋值，避免设置路径提前调用时 TDZ');
  assert.match(ui, /const applyOptions=\(\)=>\{[\s\S]*?sidebarMonitorSync\(\);composerBeamSync\(\)/, '应用设置时立刻同步两处动效');
  assert.ok(ui.includes('if (sidebarMonitor) sidebarMonitorSync = () => sidebarMonitor.sync?.();'), '侧栏监控创建后接上真实实现');
  assert.ok(ui.includes('if (composerBeam) composerBeamSync = () => composerBeam.sync?.();'), '输入框流光创建后接上真实实现');
});
