import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { atomicJson, installationPaths } from '../lib/lifecycle.mjs';
import { collectPackage, writePackage } from '../lib/package.mjs';
import {
  appendAutoAllowLog,
  nativeBundleHash,
  nativeSource,
  readAutoAllowLog,
  sanitizeAutoAllowLogEntry,
  startNativeIntegration
} from '../lib/native-host.mjs';
import { createSettingsStore, SETTINGS_EXPORT_FORMAT, SETTINGS_EXPORT_SCHEMA_VERSION } from '../lib/settings.mjs';

function createMockCdpClient({ origin, sshKind = '', sshHost = '', title = 'Antigravity', isBusy = () => false } = {}) {
  const listeners = new Set();
  const replies = [];
  const evals = [];
  const client = {
    listeners,
    replies,
    evals,
    onEvent(fn) { listeners.add(fn); },
    emit(event) { return Promise.all([...listeners].map(fn => fn(event))); },
    socket: { addEventListener() {}, close() {} },
    async send(method, params = {}) {
      if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main-frame' } } };
      if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script-1' };
      if (method === 'Runtime.evaluate') {
        const expr = String(params.expression || '');
        evals.push(expr);
        if (expr.includes('navigator.userAgent')) {
          return {
            result: {
              value: {
                ua: 'Mozilla/5.0 Antigravity/2.34.0', isHub: true,
                sshKind,
                sshHost,
                title: sshHost ? `Proj - Antigravity (SSH: ${sshHost})` : title
              }
            }
          };
        }
        if (expr.includes('ssh.getState')) {
          return { result: { value: { sshHost, title: '' } } };
        }
        if (expr.includes('adapter.runningConversationIds()')) {
          return { result: { value: !isBusy() } };
        }
        if (expr.includes('globalThis.__agyPowertoolsReceive')) {
          const m = expr.match(/globalThis\.__agyPowertoolsReceive\?\.\((\d+),([\s\S]+)\)$/);
          if (m) replies.push({ id: Number(m[1]), payload: JSON.parse(m[2]) });
          return { result: { value: true } };
        }
        return { result: { value: false } };
      }
      return {};
    }
  };
  return {
    client,
    async attachContext(contextId = 10) {
      await client.emit({
        method: 'Runtime.executionContextCreated',
        params: { context: { id: contextId, origin, auxData: { isDefault: true, frameId: 'main-frame' } } }
      });
    },
    async rpc(id, body, contextId = 10) {
      await client.emit({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: contextId, payload: JSON.stringify({ id, ...body }) }
      });
      return replies.find(r => r.id === id)?.payload;
    }
  };
}

test('nativeSource parses cleanly with vm.Script, exports project dashboard helpers, and inlines auto-allow helpers', () => {
  const origin = 'https://127.0.0.1:5000';
  const source = nativeSource(origin, ['sampleNativeName']);
  assert.doesNotThrow(() => new vm.Script(source));
  assert.ok(source.includes('function installAutoAllow('));
  assert.ok(source.includes('function classifyApprovalCard('));
  assert.ok(source.includes('function sanitizeAutoAllowLogEntry('));
  assert.ok(source.includes('projectIdentity,summarizeProjects,distributionProjects'));

  // Execute only the dashboard/helper bootstrap IIFE to verify runtime exports
  const ctx = vm.createContext({
    location: { origin },
    window: null,
    top: null,
    document: {},
    setTimeout: () => 0,
    console
  });
  ctx.window = ctx;
  ctx.top = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(source, ctx);

  assert.equal(typeof ctx.__agyDashboard?.projectIdentity, 'function');
  assert.equal(typeof ctx.__agyDashboard?.summarizeProjects, 'function');
  assert.equal(typeof ctx.__agyDashboard?.distributionProjects, 'function');

  const summary = ctx.__agyDashboard.summarizeProjects([
    { projectPath: '/srv/alpha', inputTokens: 100, cacheReadTokens: 50, outputTokens: 20, costUsd: 0.05, timestampMs: Date.now(), conversationId: 'c1' },
    { projectPath: '/srv/beta', inputTokens: 300, cacheReadTokens: 0, outputTokens: 10, costUsd: 0.1, timestampMs: Date.now(), conversationId: 'c2' }
  ]);
  assert.equal(summary.length, 2);
  assert.equal(summary[0].name, 'beta');
  const dist = ctx.__agyDashboard.distributionProjects(summary, { metric: 'tokens', limit: 1 });
  assert.equal(dist.length, 2);
  assert.equal(dist[0].name, 'beta');
  assert.equal(dist[1].id, '__other__');

  // Verify owned host/fs files contain zero forbidden middle dots
  for (const rel of ['lib/native-host.mjs', 'lib/atomic-fs.mjs']) {
    const content = readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
    for (const dot of ['\u00b7', '\u2022', '\u2027', '\u30fb']) {
      assert.equal(content.includes(dot), false, `${rel} must not contain forbidden middle dot`);
    }
  }
});

test('autoAllow.log / autoAllow.history RPCs sanitize entries, rotate JSONL at 200 lines, and reject invalid events', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-autoallow-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12391\n');
  const originalFetch = globalThis.fetch;
  const targets = [
    { id: 'local-1', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5031/c/c-1', webSocketDebuggerUrl: 'ws://127.0.0.1:12391/devtools/page/local' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });
  const mock = createMockCdpClient({ origin: 'https://127.0.0.1:5031' });
  let stop;
  try {
    stop = startNativeIntegration({
      portFile,
      dataDir: dir,
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      discover: async () => ['sampleNativeName'],
      connect: async () => mock.client
    });
    await stop.ready;
    await mock.attachContext();

    // Empty history initially
    const emptyHist = await mock.rpc(1, { method: 'autoAllow.history' });
    assert.deepEqual(emptyHist, { ok: true, items: [] });

    // Invalid event rejected cleanly
    const bad = await mock.rpc(2, { method: 'autoAllow.log', entry: { event: 'unknown-event' } });
    assert.deepEqual(bad, { ok: false, entry: null });

    // Valid entry strips control characters and forbidden middle dots
    const logged = await mock.rpc(3, {
      method: 'autoAllow.log',
      entry: {
        event: 'approved',
        conversationId: 'conv-1',
        mode: 'options',
        scope: 'once',
        optionKind: 'once',
        turboOnly: true,
        attempt: 1,
        optionText: 'Yes, allow once\n\u00b7clean',
        promptSummary: 'Run\r\ncommand \u2022 safe'
      }
    });
    assert.equal(logged.ok, true);
    assert.equal(logged.entry.event, 'approved');
    assert.equal(logged.entry.conversationId, 'conv-1');
    assert.equal(logged.entry.optionText.includes('\u00b7'), false);
    assert.equal(logged.entry.promptSummary.includes('\u2022'), false);
    assert.equal(logged.entry.promptSummary.includes('\n'), false);

    // Direct helper export sanity
    assert.equal(sanitizeAutoAllowLogEntry({ event: 'skipped', reason: 'not-turbo' }).event, 'skipped');

    // Fill 205 entries to verify rotation to latest 200
    for (let i = 0; i < 205; i++) {
      appendAutoAllowLog(dir, { event: 'skipped', reason: 'not-turbo', promptSummary: `entry-${i}` });
    }
    const allStored = readAutoAllowLog(dir, { limit: 0 });
    assert.equal(allStored.length, 200);
    assert.equal(allStored[0].promptSummary, 'entry-5');
    assert.equal(allStored.at(-1).promptSummary, 'entry-204');

    const hist5 = await mock.rpc(4, { method: 'autoAllow.history', limit: 5 });
    assert.equal(hist5.ok, true);
    assert.equal(hist5.items.length, 5);
    assert.equal(hist5.items[0].promptSummary, 'entry-200');
    assert.equal(hist5.items[4].promptSummary, 'entry-204');

    // Limit > 200 clamped cleanly
    const histMax = await mock.rpc(5, { method: 'autoAllow.history', limit: 999 });
    assert.equal(histMax.ok, true);
    assert.equal(histMax.items.length, 200);
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('nativeSource and startNativeIntegration fingerprint bundles with bundleHash so same-version hot-installs reload live UI and health rejects stale hashes', async () => {
  const pkgVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  const expectedHash = nativeBundleHash();
  assert.match(expectedHash, /^[a-f0-9]{16}$/);

  const origin = 'https://127.0.0.1:5055';
  const source = nativeSource(origin, ['sampleNativeName']);
  assert.ok(source.includes(`globalThis.__agyBundleHash=${JSON.stringify(expectedHash)};`));

  // 1. Same version + SAME bundleHash + healthy -> outer guard stays idempotent (no dispose/boot)
  let sameDisposed = false;
  const sameCtx = vm.createContext({
    location: { origin },
    window: null,
    top: null,
    document: {},
    setTimeout: () => 0,
    console,
    __agyPowertools: { version: pkgVersion, bundleHash: expectedHash, status: { healthy: true }, dispose() { sameDisposed = true; } }
  });
  sameCtx.window = sameCtx; sameCtx.top = sameCtx; sameCtx.globalThis = sameCtx;
  vm.runInContext(source, sameCtx);
  assert.equal(sameDisposed, false);
  assert.equal(sameCtx.__agyBundleHash, undefined);

  // 2. Same version + STALE/MISSING bundleHash -> outer guard enters boot, sets __agyBundleHash, and disposes old instance
  let staleDisposed = false;
  const staleCtx = vm.createContext({
    location: { origin },
    window: null,
    top: null,
    document: { head: {}, body: {} },
    ReactDOM: { createRoot() {} },
    createFileRoute() {},
    setTimeout: () => 0,
    console: { ...console, error() {} },
    __agyPowertools: { version: pkgVersion, bundleHash: '0000000000000000', status: { healthy: true }, dispose() { staleDisposed = true; } }
  });
  staleCtx.window = staleCtx; staleCtx.top = staleCtx; staleCtx.globalThis = staleCtx;
  vm.runInContext(source, staleCtx);
  assert.equal(staleCtx.__agyBundleHash, expectedHash);
  assert.equal(staleDisposed, true);

  // 3. startNativeIntegration health() rejects stale same-version bundleHash and poll() restores when bundleHash mismatches
  const dir = mkdtempSync(join(tmpdir(), 'agy-bundle-hash-host-'));
  const portFile = join(dir, 'DevToolsActivePort');
  writeFileSync(portFile, '12455\n/devtools/browser/test\n');
  const originalFetch = globalThis.fetch;
  let reportedHash = '0000000000000000';
  let restoreEvals = 0;
  let stop;
  try {
    globalThis.fetch = async url => {
      if (String(url).includes('/json/list')) {
        return {
          ok: true,
          async json() {
            return [{
              id: 'win-hash',
              type: 'page',
              title: 'Antigravity',
              url: `${origin}/workspace`,
              webSocketDebuggerUrl: 'ws://127.0.0.1:12455/devtools/page/win-hash'
            }];
          }
        };
      }
      throw new Error(`unexpected fetch: ${url}`);
    };
    stop = startNativeIntegration({
      parseSessionData: () => ({}),
      portFile,
      dataDir: dir,
      onStatus() {},
      discover: async () => ['sampleNativeName'],
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent() {},
        async send(method, params = {}) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame-1' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script-1' };
          if (method === 'Runtime.evaluate') {
            const expr = String(params.expression || '');
            if (expr.includes(`globalThis.__agyBundleHash=${JSON.stringify(expectedHash)};`)) {
              restoreEvals += 1;
              if (restoreEvals >= 2) reportedHash = expectedHash;
              return { result: { value: true } };
            }
            if (expr.includes('navigator.userAgent') && expr.includes('isHub')) {
              return { result: { value: { ua: 'Mozilla/5.0 Antigravity/2.34.0', isHub: true, sshKind: '', sshHost: '', title: 'Antigravity' } } };
            }
            if (expr.includes('compatibilityError')) {
              return {
                result: {
                  value: {
                    version: pkgVersion,
                    bundleHash: reportedHash,
                    healthy: true,
                    mounted: 1,
                    conversationId: 'c-1',
                    compatibilityError: '',
                    clientVersion: '2.34.0'
                  }
                }
              };
            }
            if (expr.includes('__agyPowertoolsPending')) {
              assert.ok(expr.includes(JSON.stringify(expectedHash)), 'poll restore check must compare against expectedBundleHash');
              return { result: { value: { restore: reportedHash !== expectedHash, cssReady: true, cssRev: 0, cssActive: false } } };
            }
          }
          return {};
        }
      })
    });
    await stop.ready;
    assert.equal(restoreEvals, 1, 'initial attach injects nativeSource once');

    const staleHealth = await stop.health();
    assert.equal(staleHealth.bundleHash, expectedHash);
    assert.equal(staleHealth.healthy, false, 'stale same-version bundleHash must not report healthy');
    assert.equal(staleHealth.windows[0].healthy, false);
    assert.equal(staleHealth.windows[0].bundleHash, '0000000000000000');

    await stop.check();
    assert.equal(restoreEvals, 2, 'poll check must re-inject nativeSource when bundleHash mismatches');

    const freshHealth = await stop.health();
    assert.equal(freshHealth.healthy, true);
    assert.equal(freshHealth.bundleHash, expectedHash);
    assert.equal(freshHealth.windows[0].healthy, true);
    assert.equal(freshHealth.windows[0].bundleHash, expectedHash);
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('local and SSH windows share animation settings but WebDAV RPCs require local beta', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-motion-windows-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12349\n');
  const originalFetch = globalThis.fetch;
  const localOrigin = 'https://127.0.0.1:5021';
  const sshOrigin = 'https://127.0.0.1:5022';
  const local = createMockCdpClient({ origin: localOrigin });
  const ssh = createMockCdpClient({ origin: sshOrigin, sshKind: 'ssh', sshHost: 'myserver' });
  globalThis.fetch = async () => ({ json: async () => [
    { id: 'local', type: 'page', title: 'Local - Antigravity', url: localOrigin + '/c/local', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/local' },
    { id: 'ssh', type: 'page', title: 'Remote - Antigravity (SSH: myserver)', url: sshOrigin + '/c/remote', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/ssh' }
  ] });

  let stop;
  try {
    stop = startNativeIntegration({
      portFile, dataDir: dir, onStatus() {},
      parseSessionData: () => ({}),
      discover: async () => ['sampleNativeName'],
      connect: async endpoint => (endpoint.endsWith('/ssh') ? ssh : local).client
    });
    await stop.ready;
    await Promise.all([local.attachContext(), ssh.attachContext()]);
    assert.equal((await local.rpc(1, { method: 'settings.set', settings: { animationFps: 45 } })).animationFps, 45);
    assert.equal((await ssh.rpc(2, { method: 'settings.set', settings: { animationFps: 15 } })).animationFps, 15);
    assert.deepEqual(await local.rpc(3, { method: 'webdav.status' }), { enabled: false, passwordSaved: false });
    const configuration = { method: 'webdav.configure', settings: { webdavEnabled: true } };
    assert.equal((await local.rpc(4, configuration)).errorCode, 'webdavDisabled');
    await local.rpc(5, { method: 'settings.set', settings: { updateChannel: 'beta' } });
    assert.equal((await ssh.rpc(3, configuration)).errorCode, 'webdavSsh');
    assert.equal((await local.rpc(6, configuration)).settings.webdavEnabled, true);
    assert.deepEqual(await local.rpc(7, { method: 'webdav.status' }), { enabled: true, passwordSaved: false });
    assert.equal((await ssh.rpc(4, { method: 'webdav.status' })).errorCode, 'webdavSsh');
    for (const window of [local, ssh]) {
      assert.ok(window.client.evals.includes('globalThis.__agyPowertools?.setAnimationFps?.(45)'));
      assert.ok(window.client.evals.includes('globalThis.__agyPowertools?.setAnimationFps?.(15)'));
    }
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});


test('settings RPCs synchronize installed MCP and skills', async t => {
  const home = mkdtempSync(join(tmpdir(), 'agy-optional-settings-'));
  const paths = installationPaths(home);
  let stop;
  t.after(async () => { await stop?.(); rmSync(home, { recursive: true, force: true }); });
  const receipt = writePackage(collectPackage(resolve('.')), paths.installed);
  atomicJson(join(paths.installed, '.agy-install.json'), receipt);
  mkdirSync(paths.data, { recursive: true });
  const origin = 'https://127.0.0.1:5031';
  const mock = createMockCdpClient({ origin });
  const portFile = join(paths.data, 'debug-port');
  writeFileSync(portFile, '7654\n');
  t.mock.method(globalThis, 'fetch', async () => ({ json: async () => [
    { id: 'optional-settings', type: 'page', title: 'Antigravity', url: origin, webSocketDebuggerUrl: 'ws://127.0.0.1:7654/devtools/page/local' }
  ] }));
  stop = startNativeIntegration({
    home, pluginDir: paths.installed, dataDir: paths.data, portFile,
    parseSessionData: async () => null, onStatus() {}, wsl: false,
    discover: async () => ['sampleNativeName'], connect: async () => mock.client
  });
  await stop.ready;
  await mock.attachContext();
  const installed = path => existsSync(join(paths.installed, path));
  assert.equal(installed('mcp_config.json'), false);
  assert.equal(installed('rules/AGENTS.md'), false);
  await mock.rpc(1, { method: 'settings.set', settings: { externalSubagents: true } });
  assert.equal(installed('mcp_config.json'), true);
  assert.equal(installed('skills/external-subagent/SKILL.md'), true);
  assert.equal(installed('rules/AGENTS.md'), false);
  const imported = await mock.rpc(2, { method: 'settings.import', payload: {
    format: SETTINGS_EXPORT_FORMAT, schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    settings: { responseBranch: false }
  } });
  assert.equal(imported.settings.responseBranch, false);
  assert.equal(installed('skills/branch-session/SKILL.md'), false);
  assert.equal(installed('rules/AGENTS.md'), false);
  await mock.rpc(3, { method: 'settings.reset' });
  assert.equal(installed('mcp_config.json'), false);
  assert.equal(installed('skills/external-subagent/SKILL.md'), false);
  assert.equal(installed('skills/branch-session/SKILL.md'), true);
});
