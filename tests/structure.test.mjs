import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
