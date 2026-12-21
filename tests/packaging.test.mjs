import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { collectPackage, sha256, validatePackage, writePackage } from '../lib/package.mjs';
import { atomicJson, installationPaths, installPlugin } from '../lib/lifecycle.mjs';


const FORBIDDEN_DOT_RE = /[\u00b7\u2022\u2027\u30fb]/;
const repoRoot = resolve('.');
const bundle = collectPackage(repoRoot);
const noopStop = async () => {};

function createSandbox(homeName = 'home') {
  const root = mkdtempSync(join(tmpdir(), 'agy-pack-'));
  const home = join(root, homeName);
  const paths = installationPaths(home);
  mkdirSync(join(paths.root, 'config'), { recursive: true });
  atomicJson(paths.config, { plugins: {}, userSettings: { language: 'zh-CN' } });
  return {
    root,
    home,
    paths,
    clean: () => rmSync(root, { recursive: true, force: true })
  };
}

test('Issue #138: repository sidecars/inspector/sidecar.json stays untouched with command "node"', () => {
  const repoSidecar = JSON.parse(readFileSync(join(repoRoot, 'sidecars', 'inspector', 'sidecar.json'), 'utf8'));
  assert.equal(repoSidecar.command, 'node');
});

test('collectPackage ships runtime files only and validatePackage enforces required modules', () => {
  const paths = new Set(bundle.files.map(f => f.path));
  for (const path of ['lib/native-host.mjs', 'lib/atomic-fs.mjs', 'lib/model-context.mjs', 'scripts/launch-macos.mjs', 'scripts/fork-session.mjs', 'sidecars/inspector/main.mjs']) {
    assert.equal(paths.has(path), true, path);
    const files = bundle.files.filter(file => file.path !== path);
    assert.throws(() => validatePackage({ ...bundle, files }), error => error.message.includes(path));
  }
  assert.equal([...paths].some(p => p.startsWith('themes/') || p.startsWith('assets/themes/') || p === 'lib/native-themes.js'), false, '不包含已移除的主题目录与模块');
  for (const path of ['hooks.json', 'mcp_config.json', 'skills/branch-session/SKILL.md', 'lib/worker-process.mjs']) assert.equal(paths.has(path), false, path);
  assert.equal([...paths].some(p => /^(tests|docs|skills)\//.test(p) || p.toLowerCase().endsWith('.vbs')), false);
});

test('scripts/install.mjs end-to-end CLI installs cleanly into a sandboxed home', () => {
  const s = createSandbox('cli-home');
  try {
    const run = spawnSync(process.execPath, [join(repoRoot, 'scripts', 'install.mjs'), '--home', s.home, '--json'], {
      cwd: repoRoot,
      encoding: 'utf8'
    });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const parsed = JSON.parse(run.stdout.trim());
    assert.equal(parsed.version, bundle.version);
    assert.deepEqual(parsed.activation, { state: 'skipped' }, '沙箱安装不应去探测真实客户端');
    assert.equal(existsSync(join(s.paths.installed, 'sidecars', 'inspector', 'sidecar.json')), true);
    assert.equal(existsSync(join(s.paths.installed, 'themes')), false);
    assert.equal(existsSync(join(s.paths.installed, 'assets', 'themes')), false);
    assert.equal(existsSync(join(s.paths.installed, 'lib', 'native-themes.js')), false);

    const installedSidecar = JSON.parse(readFileSync(join(s.paths.installed, 'sidecars', 'inspector', 'sidecar.json'), 'utf8'));
    assert.ok(installedSidecar.command === 'node' || !/[^\x20-\x7e]/.test(installedSidecar.command));
  } finally {
    s.clean();
  }
});

test('checkout and worktree destinations keep source files during install and live synchronization', async t => {
  const s = createSandbox();
  t.after(s.clean);
  writePackage(bundle, s.paths.installed);
  writeFileSync(join(s.paths.installed, '.git'), 'gitdir: example');
  const receiptPath = join(s.paths.installed, '.agy-install.json');
  atomicJson(receiptPath, { files: bundle.files.map(({ path, sha256 }) => ({ path, sha256 })) });
  await assert.rejects(installPlugin({ bundle, home: s.home, stop: noopStop }), /源码仓库/);
  for (const { path, sha256: hash } of bundle.files) {
    assert.equal(sha256(readFileSync(join(s.paths.installed, path))), hash);
  }
});

