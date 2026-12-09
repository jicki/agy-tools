import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import net from 'node:net';
import vm from 'node:vm';
import { renderAuxPaneHtml, startSidecarWebUi } from '../lib/sidecar-ui.mjs';
import { startNativeIntegration } from '../lib/native-host.mjs';
import { scheduleRelaunchWithDebugPort } from '../lib/launcher.mjs';

const FORBIDDEN_DOTS = /[\u00b7\u2022\u2027\u30fb]/u;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

function createSidecarDomSandbox(html, { fetchImpl, clock = Date }) {
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length >= 1, 'Expected inline script in sidecar HTML');
  const scriptCode = scriptMatches[scriptMatches.length - 1][1];

  const elements = new Map();
  const makeEl = id => {
    const el = {
      id,
      hidden: false,
      disabled: false,
      checked: false,
      textContent: '',
      href: '',
      dataset: {},
      listeners: new Map(),
      addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, []);
        this.listeners.get(type).push(fn);
      },
      async trigger(type) {
        const list = this.listeners.get(type) || [];
        for (const fn of list) await fn();
      }
    };
    elements.set(id, el);
    return el;
  };
  for (const id of [
    'dot', 'state-text', 'title', 'desc', 'compat-box', 'primary-actions', 'reenable-btn', 'relaunch-btn',
    'copy-cmd-btn', 'copy-diag-btn', 'cmd-box', 'mac-auto-relaunch-row', 'mac-auto-relaunch-title',
    'mac-auto-relaunch-desc', 'mac-auto-relaunch-toggle', 'feedback'
  ]) {
    makeEl(id);
  }
  elements.get('cmd-box').hidden = true;
  elements.get('copy-cmd-btn').hidden = true;
  elements.get('feedback').hidden = true;

  const timeouts = [];
  const intervals = [];
  const ctx = vm.createContext({
    Date: clock,
    URLSearchParams,
    location: { search: '?token=test-tok', reload() {} },
    document: {
      documentElement: { lang: 'zh-CN' },
      getElementById: id => elements.get(id) || null
    },
    navigator: { clipboard: { writeText: async () => {} } },
    fetch: fetchImpl,
    setTimeout: (fn, ms) => {
      const entry = { id: timeouts.length + 1, fn, ms, cleared: false };
      timeouts.push(entry);
      return entry.id;
    },
    clearTimeout: id => {
      const entry = timeouts.find(t => t.id === id);
      if (entry) entry.cleared = true;
    },
    setInterval: (fn, ms) => {
      const entry = { id: intervals.length + 1, fn, ms, cleared: false };
      intervals.push(entry);
      return entry.id;
    },
    clearInterval: id => {
      const entry = intervals.find(t => t.id === id);
      if (entry) entry.cleared = true;
    }
  });
  vm.runInContext(scriptCode, ctx);
  return { elements, timeouts, intervals };
}

test('Paused sidecar card can re-enable agy-tools and reveal restart without a debug connection', async t => {
  let enabled = false;
  const patches = [];
  const port = await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
  const close = await startSidecarWebUi({
    port, token: 'test-tok',
    getStatus: () => ({ healthy: false, connected: false, enabled, language: 'en' }),
    onSetSettings: patch => { patches.push(patch); enabled = patch.enabled; return { enabled }; }
  });
  t.after(close);
  const headers = { 'x-sidecar-token': 'test-tok', 'Content-Type': 'application/json' };
  const fetchSidecar = (path, options) => fetch(close.origin + path, options);
  for (const patch of [{}, { enabled: 'true' }, { enabled: true, unknown: false }]) {
    const res = await fetchSidecar('/api/settings', { method: 'POST', headers, body: JSON.stringify(patch) });
    assert.equal(res.status, 400);
  }
  assert.deepEqual(patches, []);
  const settingsResponses = [];
  const { elements, intervals } = createSidecarDomSandbox(renderAuxPaneHtml({ language: 'en' }), {
    async fetchImpl(path, options) {
      const response = await fetchSidecar(path, options);
      if (path.startsWith('/api/settings')) settingsResponses.push(await response.clone().json());
      return response;
    }
  });
  await intervals.find(interval => interval.ms === 3000).fn();
  const reenable = elements.get('reenable-btn');
  const restart = elements.get('relaunch-btn');
  assert.equal(elements.get('title').textContent, 'agy-tools is paused');
  assert.equal(elements.get('primary-actions').hidden, false);
  assert.equal(reenable.hidden, false);
  assert.equal(reenable.textContent, 'Re-enable agy-tools');
  assert.equal(restart.hidden, true);

  await reenable.trigger('click');
  assert.deepEqual(patches, [{ enabled: true }]);
  assert.deepEqual(settingsResponses, [{ ok: true, enabled: true }]);
  assert.equal(reenable.hidden, true);
  assert.equal(restart.hidden, false);
  assert.equal(restart.textContent, 'Restart to Enable');
});

test('renderAuxPaneHtml includes relaunchBlocked copy across the tested languages and preserves blocked/timeout feedback across healthy polls', async () => {
  for (const lang of ['zh-CN', 'en']) {
    const html = renderAuxPaneHtml({ version: '2.18.0', language: lang });
    assert.ok(html.includes('relaunchBlocked'), `${lang} HTML missing relaunchBlocked`);
    const sb = createSidecarDomSandbox(html, {
      fetchImpl: async url => {
        if (String(url).startsWith('/api/status')) return { ok: true, json: async () => ({ healthy: false, enabled: true, language: lang }) };
        if (String(url).startsWith('/api/relaunch')) return { ok: true, json: async () => ({ ok: true, scheduled: false, manualRestartRequired: true, reason: 'relaunch-blocked' }) };
        return { ok: true, json: async () => ({}) };
      }
    });
    await new Promise(r => setImmediate(r));
    const feedback = sb.elements.get('feedback');
    await sb.elements.get('relaunch-btn').trigger('click');
    assert.equal(feedback.hidden, false, `${lang} relaunchBlocked feedback must be visible`);
    const expected = lang === 'en' ? 'blocked by security software' : '安全软件拦截';
    assert.ok(feedback.textContent.includes(expected), `${lang} relaunchBlocked copy should be "${expected}", got "${feedback.textContent}"`);
    assert.doesNotMatch(feedback.textContent, FORBIDDEN_DOTS, `${lang} relaunchBlocked copy has forbidden dot`);
  }

  // Case 1: relaunch-blocked -> shows relaunchBlocked + manual command immediately
  // and persists across subsequent healthy 3s polls.
  let statusPayload = {
    healthy: false,
    enabled: true,
    language: 'zh-CN',
    manualCommand: 'Antigravity.exe --remote-debugging-port=9222'
  };
  let relaunchResponse = {
    ok: true,
    scheduled: false,
    manualRestartRequired: true,
    reason: 'relaunch-blocked'
  };
  const sb1 = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload };
      if (String(url).startsWith('/api/relaunch')) return { ok: true, json: async () => relaunchResponse };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));

  const btn1 = sb1.elements.get('relaunch-btn');
  const feedback1 = sb1.elements.get('feedback');
  const cmdBox1 = sb1.elements.get('cmd-box');
  const copyBtn1 = sb1.elements.get('copy-cmd-btn');
  const pollInterval1 = sb1.intervals.find(i => i.ms === 3000);
  assert.ok(pollInterval1);

  await btn1.trigger('click');
  assert.equal(btn1.disabled, false, 'Button must re-enable immediately when relaunch is blocked');
  assert.equal(feedback1.hidden, false);
  assert.ok(feedback1.textContent.includes('安全软件拦截'));
  assert.equal(cmdBox1.hidden, false);
  assert.equal(cmdBox1.textContent, 'Antigravity.exe --remote-debugging-port=9222');
  assert.equal(copyBtn1.hidden, false);

  // Subsequent 3s poll with healthy: true MUST NOT wipe feedback or cmdBox
  statusPayload = { ...statusPayload, healthy: true };
  await pollInterval1.fn();
  assert.equal(feedback1.hidden, false, '3s poll must not hide blocked feedback');
  assert.equal(cmdBox1.hidden, false, '3s poll must not hide manual command box');
  assert.equal(copyBtn1.hidden, false, '3s poll must not hide copy command button');

  // Case 2: timeout preserves feedback + cmdBox even when a later poll returns healthy: true
  let statusPayload2 = {
    healthy: false,
    enabled: true,
    language: 'en',
    manualCommand: '/Applications/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port=9222'
  };
  const sb2 = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'en' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload2 };
      if (String(url).startsWith('/api/relaunch')) return { ok: true, json: async () => ({ ok: true, scheduled: true }) };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));
  await sb2.elements.get('relaunch-btn').trigger('click');
  const relaunchTimeoutEntry = sb2.timeouts.find(t => t.ms === 15000 && !t.cleared);
  assert.ok(relaunchTimeoutEntry, 'Expected 15s relaunch timeout');
  relaunchTimeoutEntry.fn();

  assert.equal(sb2.elements.get('feedback').hidden, false);
  assert.ok(sb2.elements.get('feedback').textContent.includes('Relaunch timed out'));
  assert.equal(sb2.elements.get('cmd-box').hidden, false);
  assert.equal(sb2.elements.get('copy-cmd-btn').hidden, false);

  statusPayload2 = { ...statusPayload2, healthy: true };
  await sb2.intervals.find(i => i.ms === 3000).fn();
  assert.equal(sb2.elements.get('feedback').hidden, false, 'Healthy poll must preserve timeout notice');
  assert.equal(sb2.elements.get('cmd-box').hidden, false, 'Healthy poll must preserve manual command box');
  assert.equal(sb2.elements.get('copy-cmd-btn').hidden, false, 'Healthy poll must preserve copy button');

  // Case 3: startSidecarWebUi /api/relaunch forwards async manualRestartRequired response verbatim
  const port = await getFreePort();
  const close = await startSidecarWebUi({
    port,
    token: 'tok-fallback',
    version: '2.18.0',
    getStatus: async () => ({ healthy: false, enabled: true, language: 'en' }),
    onRelaunch: async () => ({ scheduled: false, confirmed: false, manualRestartRequired: true, reason: 'relaunch-blocked' })
  });
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/relaunch`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'tok-fallback', 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.scheduled, false);
    assert.equal(body.manualRestartRequired, true);
    assert.equal(body.reason, 'relaunch-blocked');
  } finally {
    await close();
  }
});

test('Issue #145: native-host hot-reloads custom-i18n.json into hub and swarm clients', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-v2172-'));
  const portFile = join(dataDir, 'port');
  const origin = 'https://127.0.0.1:5088';
  const fetchBefore = globalThis.fetch;
  let stop, hubReceiveEvent;
  const replies = new Map();
  const hubEvals = [];
  const swarmEvals = [];
  try {
    writeFileSync(portFile, '12388\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      language: 'zh-CN'
    }));
    globalThis.fetch = async () => ({
      json: async () => [
        {
          id: 'hub-1',
          type: 'page',
          title: 'Antigravity',
          url: origin + '/c/a',
          webSocketDebuggerUrl: 'ws://127.0.0.1:12388/devtools/page/a'
        },
        {
          id: 'swarm-1',
          type: 'iframe',
          title: 'Swarm',
          url: 'plugin://swarm--swarm_board-1/index.html',
          webSocketDebuggerUrl: 'ws://127.0.0.1:12388/devtools/page/swarm'
        }
      ]
    });

    stop = startNativeIntegration({
      portFile,
      dataDir,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      scheduleRelaunch: () => ({ scheduled: true, target: join(dataDir, 'Antigravity.exe') }),
      verifyRelaunch: async scheduled => ({ ...scheduled, scheduled: true, confirmed: true, manualRestartRequired: false }),
      connect: async wsUrl => {
        const isSwarm = wsUrl.includes('/swarm');
        return {
          socket: { addEventListener() {}, close() {} },
          onEvent(cb) { if (!isSwarm) hubReceiveEvent = cb; },
          async send(method, params) {
            if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
            if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
            if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
            if (method === 'Runtime.evaluate') {
              const expr = String(params?.expression || '');
              if (isSwarm) swarmEvals.push(expr);
              else hubEvals.push(expr);
              if (expr.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
                vm.runInNewContext(expr, {
                  __agyPowertoolsReceive: (id, data) => { replies.set(id, JSON.parse(JSON.stringify(data))); }
                });
              }
              if (expr.includes('ready:Boolean(globalThis.__agyLocalization)')) {
                return { result: { value: { ready: true, lang: 'zh-CN' } } };
              }
            }
            return { result: { value: false } };
          }
        };
      }
    });

    await stop.ready;
    await hubReceiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 1, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const callRpc = async (id, payload) => {
      replies.delete(id);
      await hubReceiveEvent({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: 1, payload: JSON.stringify({ id, ...payload }) }
      });
      return replies.get(id);
    };

    // Issue #145: editing custom-i18n.json hot-reloads into both hub and swarm clients on next poll
    hubEvals.length = 0;
    swarmEvals.length = 0;
    writeFileSync(join(dataDir, 'custom-i18n.json'), JSON.stringify({ 'Hello World': '你好世界' }));
    await stop.check();
    assert.ok(hubEvals.some(e => e.includes('globalThis.__agyCustomI18n=[["Hello World","你好世界"]]') && e.includes('rescan?.()')));
    assert.ok(swarmEvals.some(e => e.includes('globalThis.__agyCustomI18n=[["Hello World","你好世界"]]') && e.includes('rescan?.()')));
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dataDir, { recursive: true, force: true });
  }
});
