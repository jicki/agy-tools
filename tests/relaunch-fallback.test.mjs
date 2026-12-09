import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import net from 'node:net';
import vm from 'node:vm';
import { renderAuxPaneHtml, startSidecarWebUi } from '../lib/sidecar-ui.mjs';
import { getLocalePack, SUPPORTED_LANGUAGES } from '../lib/locales/index.mjs';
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
    'mac-auto-relaunch-desc', 'mac-auto-relaunch-toggle', 'feedback', 'update-box',
    'check-update-btn', 'install-update-btn', 'download-link', 'update-feedback', 'update-notes'
  ]) {
    makeEl(id);
  }
  elements.get('cmd-box').hidden = true;
  elements.get('copy-cmd-btn').hidden = true;
  elements.get('feedback').hidden = true;
  elements.get('install-update-btn').hidden = true;
  elements.get('download-link').hidden = true;
  elements.get('update-feedback').hidden = true;
  elements.get('update-notes').hidden = true;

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

test('Paused sidecar card can re-enable Powertools and reveal restart without a debug connection', async t => {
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
  assert.equal(elements.get('title').textContent, 'Powertools is paused');
  assert.equal(elements.get('primary-actions').hidden, false);
  assert.equal(reenable.hidden, false);
  assert.equal(reenable.textContent, 'Re-enable Powertools');
  assert.equal(restart.hidden, true);

  await reenable.trigger('click');
  assert.deepEqual(patches, [{ enabled: true }]);
  assert.deepEqual(settingsResponses, [{ ok: true, enabled: true }]);
  assert.equal(reenable.hidden, true);
  assert.equal(restart.hidden, false);
  assert.equal(restart.textContent, 'Restart to Enable');
});

test('renderAuxPaneHtml includes relaunchBlocked copy across the tested languages and preserves blocked/timeout feedback across healthy polls', async () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const html = renderAuxPaneHtml({ version: '2.18.0', language: lang });
    assert.ok(html.includes('relaunchBlocked'), `${lang} HTML missing relaunchBlocked`);
    const pack = getLocalePack(lang);
    if (pack) {
      assert.ok(pack.sidecar?.relaunchBlocked?.trim(), `${lang} pack missing sidecar.relaunchBlocked`);
      assert.doesNotMatch(pack.sidecar.relaunchBlocked, FORBIDDEN_DOTS, `${lang} sidecar.relaunchBlocked has forbidden dot`);
      assert.ok(html.includes(JSON.stringify(pack.sidecar.relaunchBlocked)), `${lang} HTML should embed localized relaunchBlocked`);
    }
  }

  // Case 1: Proxy mismatch + relaunch-blocked -> shows relaunchBlocked + manual command immediately,
  // persists across subsequent healthy+proxy-mismatch 3s polls, and clears once proxy resolves!
  let statusPayload = {
    healthy: true,
    enabled: true,
    language: 'zh-CN',
    manualCommand: 'Antigravity.exe --remote-debugging-port=9222',
    proxy: { configured: true, mismatch: true }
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

  // Subsequent 3s poll with healthy: true & proxy still pending MUST NOT wipe feedback or cmdBox
  await pollInterval1.fn();
  assert.equal(feedback1.hidden, false, '3s poll must not hide blocked feedback');
  assert.equal(cmdBox1.hidden, false, '3s poll must not hide manual command box');
  assert.equal(copyBtn1.hidden, false, '3s poll must not hide copy command button');

  // Once proxy mismatch is resolved, 3s poll clears the proxy relaunch notice cleanly
  statusPayload = { ...statusPayload, proxy: { configured: true, mismatch: false } };
  await pollInterval1.fn();
  assert.equal(feedback1.hidden, true, 'Resolved proxy mismatch should clear feedback');
  assert.equal(cmdBox1.hidden, true, 'Resolved proxy mismatch should hide cmdBox');
  assert.equal(copyBtn1.hidden, true, 'Resolved proxy mismatch should hide copyBtn');

  // Case 2: Non-proxy timeout preserves feedback + cmdBox even when a later poll returns healthy: true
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

test('Issue #100: Aux Pane resets update progress on installing -> idle, updates version badge, stops 900ms poll, and preserves manual check feedback across idle polls', async () => {
  // Case 1: installing -> idle via /api/status poll after new sidecar boots
  let statusPayload = {
    version: '2.18.0',
    healthy: true,
    enabled: true,
    language: 'zh-CN',
    update: { status: 'idle' }
  };
  let updateStatusPayload = { status: 'installing', version: '2.18.1' };
  let checkResponse = {
    status: 'available',
    version: '2.18.1',
    canInstall: true,
    releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.18.1',
    notes: 'Fix Aux Pane stuck progress'
  };
  const sb = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload };
      if (String(url).startsWith('/api/update/check')) return { ok: true, json: async () => checkResponse };
      if (String(url).startsWith('/api/update/install')) return { ok: true, json: async () => ({ status: 'preparing', version: '2.18.1' }) };
      if (String(url).startsWith('/api/update/status')) return { ok: true, json: async () => updateStatusPayload };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));

  const stateText = sb.elements.get('state-text');
  const checkBtn = sb.elements.get('check-update-btn');
  const installBtn = sb.elements.get('install-update-btn');
  const downloadLink = sb.elements.get('download-link');
  const updateFeedback = sb.elements.get('update-feedback');
  const updateNotes = sb.elements.get('update-notes');
  const statusPoll = sb.intervals.find(i => i.ms === 3000);
  assert.ok(statusPoll);

  await checkBtn.trigger('click');
  await new Promise(r => setImmediate(r));
  assert.equal(installBtn.hidden, false);
  assert.equal(updateFeedback.hidden, false);
  assert.ok(updateFeedback.textContent.includes('2.18.1'));

  await installBtn.trigger('click');
  await new Promise(r => setImmediate(r));
  const updatePoll = sb.intervals.find(i => i.ms === 900);
  assert.ok(updatePoll, 'Expected 900ms update poll timer');
  assert.equal(updatePoll.cleared, false);
  assert.equal(checkBtn.disabled, true);
  assert.equal(installBtn.disabled, true);

  // Move to installing state
  await updatePoll.fn();
  assert.equal(updateFeedback.hidden, false);
  assert.equal(updateFeedback.textContent, '正在安装并启动新版本…');
  assert.equal(checkBtn.disabled, true);

  // New sidecar v2.18.1 comes online and reports idle via /api/status
  statusPayload = {
    version: '2.18.1',
    healthy: true,
    enabled: true,
    language: 'zh-CN',
    update: { status: 'idle' }
  };
  await statusPoll.fn();

  assert.equal(stateText.textContent, 'Agy Powertools 2.18.1', 'Version badge must reflect new sidecar version');
  assert.equal(updatePoll.cleared, true, '900ms update poll timer must stop on installing -> idle');
  assert.equal(checkBtn.disabled, false, 'Check update button must re-enable after installing -> idle');
  assert.equal(installBtn.hidden, true, 'Stale install button must hide once on latest version');
  assert.equal(downloadLink.hidden, true);
  assert.equal(updateNotes.hidden, true);
  assert.equal(updateFeedback.hidden, true, 'Progress feedback must clear and hide on installing -> idle');
  assert.equal(updateFeedback.textContent, '');

  // Manual check returning upToDate MUST NOT be wiped by subsequent idle status polls
  checkResponse = { status: 'current', version: '2.18.1' };
  await checkBtn.trigger('click');
  await new Promise(r => setImmediate(r));
  assert.equal(updateFeedback.hidden, false);
  assert.equal(updateFeedback.textContent, '已是最新版本');

  await statusPoll.fn();
  assert.equal(updateFeedback.hidden, false, 'Idle status poll must not wipe manual upToDate feedback');
  assert.equal(updateFeedback.textContent, '已是最新版本');

  // Case 2: installing -> idle arriving via 900ms /api/update/status poll first also resets and triggers /api/status refresh
  let statusPayload2 = {
    version: '2.18.0',
    healthy: true,
    enabled: true,
    language: 'en',
    update: { status: 'idle' }
  };
  let updateStatusPayload2 = { status: 'installing', version: '2.18.2' };
  const sb2 = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'en' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload2 };
      if (String(url).startsWith('/api/update/check')) {
        return {
          ok: true,
          json: async () => ({ status: 'available', version: '2.18.2', canInstall: true })
        };
      }
      if (String(url).startsWith('/api/update/install')) return { ok: true, json: async () => ({ status: 'installing', version: '2.18.2' }) };
      if (String(url).startsWith('/api/update/status')) return { ok: true, json: async () => updateStatusPayload2 };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));
  await sb2.elements.get('check-update-btn').trigger('click');
  await new Promise(r => setImmediate(r));
  await sb2.elements.get('install-update-btn').trigger('click');
  await new Promise(r => setImmediate(r));
  const updatePoll2 = sb2.intervals.find(i => i.ms === 900);
  assert.ok(updatePoll2);
  assert.equal(sb2.elements.get('check-update-btn').disabled, true);

  // New sidecar answers /api/update/status with idle before 3s /api/status fires
  statusPayload2 = { ...statusPayload2, version: '2.18.2', update: { status: 'idle' } };
  updateStatusPayload2 = { status: 'idle' };
  await updatePoll2.fn();
  await new Promise(r => setImmediate(r));

  assert.equal(updatePoll2.cleared, true);
  assert.equal(sb2.elements.get('check-update-btn').disabled, false);
  assert.equal(sb2.elements.get('install-update-btn').hidden, true);
  assert.equal(sb2.elements.get('update-feedback').hidden, true);
  assert.equal(sb2.elements.get('update-feedback').textContent, '');
  assert.equal(sb2.elements.get('state-text').textContent, 'Agy Powertools 2.18.2');
});

test('PR #106: Aux Pane guards submitting phase, out-of-order status/progress polls, non-active POST replies, and retry failure timestamps', async () => {
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const idle = { status: 'idle' };
  const available = { status: 'available', version: '2.20.0', canInstall: true, notes: 'Release notes', releaseUrl: 'https://example.org/release' };

  async function makeSidecar(initial = idle, clock = Date, version = '') {
    const replies = {
      '/api/status': { healthy: true, update: initial, ...(version ? { version } : {}) },
      '/api/update/check': available,
      '/api/update/install': { status: 'preparing' },
      '/api/update/status': idle
    };
    const { elements, intervals } = createSidecarDomSandbox(renderAuxPaneHtml({ version, language: 'en' }), {
      clock,
      fetchImpl: async url => {
        const data = await replies[url.split('?')[0]];
        return { ok: !data.error || !!data.status, json: async () => data };
      }
    });
    await tick();
    const el = id => elements.get(id);
    return {
      replies,
      el,
      check: el('check-update-btn'),
      install: el('install-update-btn'),
      feedback: el('update-feedback'),
      click: async btn => { await btn.trigger('click'); await tick(); },
      fastPoll: () => intervals.find(i => i.ms === 900 && !i.cleared),
      poll: () => intervals.find(i => i.ms === 3000).fn()
    };
  }

  // 1. Out-of-order submitting POST, delayed idle /api/status, and stale installing /api/status vs fast idle /api/update/status
  const ui = await makeSidecar();
  await ui.click(ui.check);
  const post = Promise.withResolvers();
  ui.replies['/api/update/install'] = post.promise;
  await ui.click(ui.install);
  await ui.poll(); // idle while POST is still pending (submitting phase)
  assert.equal(ui.check.disabled, true);
  assert.equal(ui.install.disabled, true);
  assert.match(ui.feedback.textContent, /Preparing/);

  const delayed = Promise.withResolvers();
  ui.replies['/api/status'] = delayed.promise;
  const oldIdle = ui.poll();
  post.resolve({ status: 'preparing' });
  await tick();
  delayed.resolve({ healthy: true, update: idle });
  await oldIdle;
  assert.match(ui.feedback.textContent, /Preparing/);
  assert.equal(ui.check.disabled, true);

  const stale = Promise.withResolvers();
  ui.replies['/api/status'] = stale.promise;
  const oldProgress = ui.poll();
  const fast = ui.fastPoll();
  await fast.fn(); // dedicated /api/update/status returns idle with higher requestId
  stale.resolve({ healthy: true, update: { status: 'installing' } });
  await oldProgress;
  assert.equal(fast.cleared, true);
  assert.equal(ui.feedback.hidden, true);
  assert.equal(ui.check.disabled, false);
  for (const id of ['install-update-btn', 'download-link', 'update-notes']) assert.equal(ui.el(id).hidden, true, id);

  // 2. Non-active POST reply (failed/error) preserves retry error without starting fast poll
  const uiErr = await makeSidecar({ status: 'completed' });
  assert.match(uiErr.feedback.textContent, /completed/i);
  uiErr.replies['/api/status'].update = idle;
  await uiErr.poll();
  assert.equal(uiErr.feedback.hidden, true);

  await uiErr.click(uiErr.check);
  uiErr.replies['/api/update/install'] = { error: 'Worker could not start' };
  await uiErr.click(uiErr.install);
  await uiErr.poll();
  assert.equal(uiErr.feedback.textContent, 'Worker could not start');
  assert.equal(uiErr.feedback.hidden, false);
  assert.equal(uiErr.install.hidden, false);
  assert.equal(uiErr.install.disabled, false);
  assert.equal(uiErr.fastPoll(), undefined);

  // 3. Older persisted failure (at < lastUpdateActionAt) cannot clobber a newer retry install POST error
  let now = 1000;
  const uiRetry = await makeSidecar(idle, { now: () => now });
  await uiRetry.click(uiRetry.check);
  await uiRetry.click(uiRetry.install);
  now += 100;
  const previousFailure = { status: 'failed', at: now, error: 'Invalid package' };
  uiRetry.replies['/api/update/status'] = previousFailure;
  await uiRetry.fastPoll().fn();
  assert.match(uiRetry.feedback.textContent, /Invalid package/);

  now += 100;
  uiRetry.replies['/api/update/install'] = { error: 'Worker could not start' };
  await uiRetry.click(uiRetry.install);
  uiRetry.replies['/api/status'].update = previousFailure;
  await uiRetry.poll();
  assert.equal(uiRetry.feedback.textContent, 'Worker could not start');
  assert.equal(uiRetry.install.disabled, false);

  // 4. Non-active HTTP 200 POST reply ({ status: 'failed', error: 'bad' }) does not start fast poll
  const uiNonActive = await makeSidecar();
  await uiNonActive.click(uiNonActive.check);
  uiNonActive.replies['/api/update/install'] = { status: 'failed', error: 'checksum invalid' };
  await uiNonActive.click(uiNonActive.install);
  assert.match(uiNonActive.feedback.textContent, /checksum invalid/);
  assert.equal(uiNonActive.fastPoll(), undefined);

  // 5. Version check before clearing availableUpdate preserves Install button if version did NOT advance
  const uiVersionGuard = await makeSidecar(idle, Date, '2.19.0');
  await uiVersionGuard.click(uiVersionGuard.check);
  await uiVersionGuard.click(uiVersionGuard.install);
  uiVersionGuard.replies['/api/status'] = { healthy: true, version: '2.19.0', update: idle };
  await uiVersionGuard.poll();
  assert.equal(uiVersionGuard.install.hidden, false, 'Install button stays available if version did not advance');
});

test('Issue #124: Aux Pane adopts latest release or re-checks on VERSION_CHANGED and sidecar HTTP route returns structured 409 payload', async () => {
  const tick = () => new Promise(resolve => setImmediate(resolve));

  // 1. Direct VERSION_CHANGED payload with latest release updates Aux Pane immediately without triggering 900ms poll
  let checkCalls = 0;
  const latestRelease = {
    status: 'available',
    version: '2.21.0',
    canInstall: true,
    releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.21.0',
    notes: 'Fresh release notes'
  };
  const sbDirect = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.19.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      const path = String(url).split('?')[0];
      if (path === '/api/status') return { ok: true, json: async () => ({ version: '2.19.0', healthy: true, enabled: true, language: 'zh-CN', update: { status: 'idle' } }) };
      if (path === '/api/update/check') {
        checkCalls++;
        return { ok: true, json: async () => ({ status: 'available', version: '2.20.0', canInstall: true }) };
      }
      if (path === '/api/update/install') {
        return {
          ok: false,
          status: 409,
          json: async () => ({ ok: false, status: 'failed', code: 'VERSION_CHANGED', latest: latestRelease, error: '版本信息已变化，请重新检查' })
        };
      }
      return { ok: true, json: async () => ({}) };
    }
  });
  await tick();
  await sbDirect.elements.get('check-update-btn').trigger('click');
  await tick();
  assert.equal(sbDirect.elements.get('install-update-btn').textContent, '立即更新到 v2.20.0');
  await sbDirect.elements.get('install-update-btn').trigger('click');
  await tick();
  assert.equal(checkCalls, 1, 'Should adopt embedded latest release directly without extra check call');
  assert.equal(sbDirect.elements.get('install-update-btn').hidden, false);
  assert.equal(sbDirect.elements.get('install-update-btn').disabled, false);
  assert.equal(sbDirect.elements.get('install-update-btn').textContent, '立即更新到 v2.21.0');
  assert.ok(sbDirect.elements.get('update-feedback').textContent.includes('2.21.0'));
  assert.equal(sbDirect.elements.get('update-notes').textContent, 'Fresh release notes');
  assert.equal(sbDirect.intervals.find(i => i.ms === 900 && !i.cleared), undefined);

  // 2. Legacy VERSION_CHANGED error message without latest triggers checkUpdates() automatically
  let fallbackChecks = 0;
  const sbFallback = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.19.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      const path = String(url).split('?')[0];
      if (path === '/api/status') return { ok: true, json: async () => ({ version: '2.19.0', healthy: true, enabled: true, language: 'zh-CN', update: { status: 'idle' } }) };
      if (path === '/api/update/check') {
        fallbackChecks++;
        return {
          ok: true,
          json: async () => ({ status: 'available', version: fallbackChecks === 1 ? '2.20.0' : '2.22.0', canInstall: true })
        };
      }
      if (path === '/api/update/install') {
        return { ok: false, status: 500, json: async () => ({ error: '版本信息已变化，请重新检查' }) };
      }
      return { ok: true, json: async () => ({}) };
    }
  });
  await tick();
  await sbFallback.elements.get('check-update-btn').trigger('click');
  await tick();
  await sbFallback.elements.get('install-update-btn').trigger('click');
  await tick();
  await tick();
  assert.equal(fallbackChecks, 2, 'Should trigger automatic re-check when latest payload is absent');
  assert.equal(sbFallback.elements.get('install-update-btn').textContent, '立即更新到 v2.22.0');
  assert.equal(sbFallback.elements.get('install-update-btn').disabled, false);

  // 3. startSidecarWebUi POST /api/update/install maps thrown VERSION_CHANGED error to HTTP 409 JSON with latest
  const freePort = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
  const close = await startSidecarWebUi({
    port: freePort,
    token: 'tok-124',
    version: '2.19.0',
    getStatus: async () => ({ healthy: true, enabled: true, language: 'zh-CN' }),
    onInstallUpdate: async () => {
      const err = new Error('版本信息已变化，请重新检查');
      err.code = 'VERSION_CHANGED';
      err.latestRelease = latestRelease;
      throw err;
    }
  });
  try {
    const res = await fetch(`http://127.0.0.1:${freePort}/api/update/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sidecar-token': 'tok-124' },
      body: JSON.stringify({ version: '2.20.0' })
    });
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.code, 'VERSION_CHANGED');
    assert.equal(body.latest?.version, '2.21.0');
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
