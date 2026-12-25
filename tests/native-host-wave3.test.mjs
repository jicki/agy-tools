import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { atomicJson, installationPaths } from '../lib/lifecycle.mjs';
import { collectPackage, writePackage } from '../lib/package.mjs';
import {
  nativeBundleHash,
  nativeSource,
  startNativeIntegration,
  FAST_POLL_INTERVAL_MS,
  STEADY_POLL_INTERVAL_MS
} from '../lib/native-host.mjs';
import { createSettingsStore } from '../lib/settings.mjs';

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

test('nativeSource parses cleanly with vm.Script, exports project dashboard helpers, and no longer inlines auto-allow helpers', () => {
  const origin = 'https://127.0.0.1:5000';
  const source = nativeSource(origin, ['sampleNativeName']);
  assert.doesNotThrow(() => new vm.Script(source));
  assert.equal(source.includes('function installAutoAllow('), false);
  assert.equal(source.includes('function installSidebarFolderDrop('), false);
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

test('nativeSource applies host localization at document start before React boot wait', () => {
  const origin = 'https://127.0.0.1:5000';
  const source = nativeSource(origin, [], { settingsObj: { enabled: true, localizeHostUi: true } });
  const applyIdx = source.indexOf('globalThis.__agyLocalization?.apply("zh-CN",false)');
  const bootIdx = source.indexOf('globalThis.__agyNativeBootPending=true');
  assert.ok(applyIdx > 0, 'nativeSource should apply host localization');
  assert.ok(bootIdx > applyIdx, 'localization must run before boot wait');
  const off = nativeSource(origin, [], { settingsObj: { enabled: true, localizeHostUi: false } });
  assert.ok(off.includes('globalThis.__agyLocalization?.apply("en",false)'), 'disabled localization should apply en');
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

test('startNativeIntegration 未接入窗口时以 500ms 快速重连，接入后保持 4000ms 稳态巡检', async () => {
  assert.equal(FAST_POLL_INTERVAL_MS, 500);
  assert.equal(STEADY_POLL_INTERVAL_MS, 4000);
  const dir = mkdtempSync(join(tmpdir(), 'agy-fast-poll-'));
  const portFile = join(dir, 'DevToolsActivePort');
  let missingCalls = 0;
  let stop;
  try {
    stop = startNativeIntegration({
      dataDir: dir,
      home: dir,
      portFile,
      onStatus() {},
      onMissingDebugPort() { missingCalls += 1; }
    });
    await stop.ready;
    assert.equal(missingCalls, 1, '首轮探测立即上报端口缺失');
    await new Promise(resolve => setTimeout(resolve, 1250));
    assert.ok(missingCalls >= 3, `未接入时应按 500ms 快速探测，实际 ${missingCalls} 次`);
  } finally {
    await stop?.();
    rmSync(dir, { recursive: true, force: true });
  }
});


