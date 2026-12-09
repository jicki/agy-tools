import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { createQuotaTracker } from '../lib/quota.mjs';
import { buildBurnCurveSparkline, formatBurnSpan } from '../lib/account-helpers.mjs';
import { startNativeIntegration } from '../lib/native-host.mjs';
import { getLocalePack, SUPPORTED_LANGUAGES } from '../lib/locales/index.mjs';
import { wave3UiEntries } from '../lib/locales/wave3.mjs';
import { toZhTw } from '../lib/zh-tw.mjs';

const FORBIDDEN_DOTS = /[\u00b7\u2022\u2027\u30fb]/;

function createFakeVault(initial = {}, ownerMap = { 'tok-alpha': 'alpha@example.com', 'tok-a': 'alice@example.com' }) {
  const slots = new Map(Object.entries(initial));
  return {
    supported: true,
    has: k => slots.has(k),
    inspect: k => {
      const val = slots.get(k);
      const email = ownerMap[val] || '';
      return slots.has(k) ? { exists: true, hash: `H_${val}`, ...(email ? { email } : {}) } : { exists: false, hash: '' };
    },
    copy: (from, to) => {
      if (!slots.has(from)) return { ok: false, error: 'missing' };
      slots.set(to, slots.get(from));
      return { ok: true, bytes: 64, hash: `H_${slots.get(to)}` };
    },
    remove: k => { slots.delete(k); return { ok: true }; },
    saveActiveTo(id) { return this.copy('gemini:antigravity', `agy-powertools:account:${id}`); },
    restoreToActive(id) { return this.copy(`agy-powertools:account:${id}`, 'gemini:antigravity'); },
    hasSaved(id) { return this.has(`agy-powertools:account:${id}`); },
    inspectSaved(id) { return this.inspect(`agy-powertools:account:${id}`); },
    inspectActive() { return this.inspect('gemini:antigravity'); },
    removeSaved(id) { return this.remove(`agy-powertools:account:${id}`); }
  };
}

function createQuotaPanelHarness({
  accountsData = null,
  account = null,
  quotaSnapshots = {},
  quotaHistory = {},
  opts = {},
  onSetAccountNote
} = {}) {
  const states = new Map();
  let activeKey = 'root';
  let hookIdx = 0;
  const React = {
    Component: class Component { constructor(props) { this.props = props; this.state = {}; } },
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'grad-w3',
    useRef: init => {
      if (!states.has(activeKey)) states.set(activeKey, []);
      return states.get(activeKey)[hookIdx++] ??= { current: init };
    },
    useState: init => {
      if (!states.has(activeKey)) states.set(activeKey, []);
      const arr = states.get(activeKey);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], val => { arr[i] = typeof val === 'function' ? val(arr[i]) : val; }];
    },
    useEffect() {},
    useSyncExternalStore: (_, snap) => snap()
  };
  const dashboardCode = readFileSync(new URL('../lib/dashboard.mjs', import.meta.url), 'utf8').replaceAll('export function', 'function');
  const helperCode = readFileSync(new URL('../lib/account-helpers.mjs', import.meta.url), 'utf8').replaceAll('export function', 'function');
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const currentOpts = {
    enabled: true,
    language: 'zh-CN',
    multiAccount: true,
    accountViewMode: 'card',
    accountQuotaWindow: '5h',
    autoSwitchAccount: false,
    ...opts
  };
  const context = vm.createContext({
    React,
    Intl,
    URL,
    innerWidth: 1280,
    innerHeight: 800,
    __agyToZhTw: toZhTw,
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/' },
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} }, querySelector: () => null },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: () => 1,
    clearTimeout() {},
    UP: 'row', TP: 'card', VP: 'section', Uy: 'button', XP: 'switch', k0: 'disclosure',
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: 'tooltip', HC: 'popover', IC: 'popover-trigger', JC: 'popover-content',
    kT: 'select', lT: 'select-trigger', mT: 'select-menu', nT: 'select-item'
  });
  vm.runInContext(`(() => { ${dashboardCode}\n${helperCode}\nglobalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels, summarizeDevices, distributionDevices, projectIdentity, summarizeProjects, distributionProjects }; globalThis.__agyAccounts = { resolveCurrentAccount, quotaGroupMeta, resolveModelQuotaGroup, accountBucketStatus, summarizeAccountQuota, formatRelativeTime, formatResetCountdown, formatCompactCountdown, buildBurnCurveSparkline, formatBurnSpan }; })();`, context);
  vm.runInContext(panelsCode, context);
  const panels = context.__agyPanels({
    version: '2.38.0',
    t: v => v,
    defaults: currentOpts,
    options: () => currentOpts,
    settingsError: () => '',
    state: () => ({}),
    accounts: () => accountsData,
    account: () => account,
    accountFetchedAt: () => Date.now() - 60_000,
    quotaSnapshots: () => quotaSnapshots,
    quotaHistory: () => quotaHistory,
    loadQuotaHistory: async () => ({ snapshots: quotaSnapshots, history: quotaHistory }),
    setAccountNote: (id, note) => (onSetAccountNote ? onSetAccountNote(id, note) : Promise.resolve({ ok: true })),
    dashboard: () => null,
    capabilities: () => ({ plan: 'Google AI Pro', email: 'alice@example.com', name: 'Alice' }),
    estimates: () => [],
    subscribe: () => () => {},
    revision: () => 0,
    request: async () => ({}),
    change: patch => { Object.assign(currentOpts, patch); return Promise.resolve(); },
    loadDashboard: async () => null,
    loadAccounts: async () => accountsData
  });
  const expand = (node, prefix = 'root') => {
    if (node == null || typeof node === 'boolean') return null;
    if (Array.isArray(node)) return node.map((c, idx) => expand(c, `${prefix}.${idx}`));
    if (typeof node !== 'object') return node;
    if (typeof node.type === 'function') {
      const prevK = activeKey, prevI = hookIdx;
      activeKey = `${prefix}:${node.type.name || 'fn'}`;
      hookIdx = 0;
      const out = node.type({ ...node.props, children: node.children });
      activeKey = prevK;
      hookIdx = prevI;
      return expand(out, activeKey);
    }
    return { ...node, children: (node.children || []).map((c, idx) => expand(c, `${prefix}.${idx}`)) };
  };
  const findAll = (tree, pred, out = []) => {
    if (!tree || typeof tree !== 'object') return out;
    if (Array.isArray(tree)) { for (const c of tree) findAll(c, pred, out); return out; }
    if (pred(tree)) out.push(tree);
    for (const c of tree.children || []) findAll(c, pred, out);
    return out;
  };
  const find = (tree, testId) => findAll(tree, n => n?.props?.['data-testid'] === testId)[0] || null;
  const textOf = tree => {
    if (tree == null || typeof tree === 'boolean') return '';
    if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
    if (Array.isArray(tree)) return tree.map(textOf).join('');
    return (tree.children || []).map(textOf).join('');
  };
  return {
    renderQuotas: () => { activeKey = 'quotas'; hookIdx = 0; return expand(panels.Quotas(), 'quotas'); },
    find,
    findAll,
    textOf,
    currentOpts
  };
}

test('Issue #375 Part C: buildBurnCurveSparkline handles 0, 1, 2, many, same-timestamp, and NaN points without broken SVG', t => {
  const base = 1_796_500_000_000;
  for (const pts of [[], null, [{ atMs: NaN, fraction: 0.5 }], [{ atMs: base, fraction: 0.8 }]]) {
    const c = buildBurnCurveSparkline(pts, { width: 200, height: 56 });
    assert.equal(c.hasCurve, false);
    assert.equal(c.linePath, '');
    assert.equal(c.areaPath, '');
    assert.equal(c.refLines.length, 3);
    assert.equal(Number.isNaN(c.deltaPercent), false);
  }

  // 2 samples with burn
  const two = buildBurnCurveSparkline([
    { atMs: base, fraction: 0.9 },
    { atMs: base + 30 * 60_000, fraction: 0.65 }
  ], { width: 200, height: 56 });
  assert.equal(two.hasCurve, true);
  assert.equal(two.sampleCount, 2);
  assert.equal(two.consumedPercent, 25);
  assert.equal(two.deltaPercent, -25);
  assert.equal(two.linePath.includes('NaN'), false);
  assert.equal(two.areaPath.includes('NaN'), false);
  assert.ok(two.linePath.startsWith('M '));
  assert.ok(two.areaPath.endsWith(' Z'));
  assert.ok(two.latestPoint && Number.isFinite(two.latestPoint.x) && Number.isFinite(two.latestPoint.y));

  // Many samples including identical timestamps and clamped out-of-range values
  const many = buildBurnCurveSparkline([
    { atMs: base, fraction: 1.2 },
    { atMs: base, fraction: 0.95 },
    { atMs: base + 60_000, fraction: 0.72 },
    { atMs: base + 120_000, fraction: 0.78 },
    { atMs: base + 180_000, fraction: 0.08 }
  ], { width: 200, height: 56 });
  assert.equal(many.hasCurve, true);
  assert.equal(many.tone, 'critical');
  assert.equal(many.linePath.includes('NaN'), false);
  assert.equal(many.areaPath.includes('NaN'), false);
  assert.equal(many.polylinePoints.includes('NaN'), false);

  // Reset jump (>= +15% upward spike from cross-cycle mixing) slices to post-reset segment only
  const crossCycle = buildBurnCurveSparkline([
    { atMs: base, fraction: 0.0 },
    { atMs: base + 3 * 86400_000, fraction: 1.0 }
  ], { width: 200, height: 56 });
  assert.equal(crossCycle.hasCurve, false, 'cross-cycle 0% -> 100% jump must not draw upward rocket curve');
  assert.equal(crossCycle.sampleCount, 1);

  const postResetBurn = buildBurnCurveSparkline([
    { atMs: base, fraction: 0.05 },
    { atMs: base + 86400_000, fraction: 1.0 },
    { atMs: base + 86400_000 + 3600_000, fraction: 0.82 }
  ], { width: 200, height: 56 });
  assert.equal(postResetBurn.hasCurve, true);
  assert.equal(postResetBurn.sampleCount, 2);
  assert.equal(postResetBurn.consumedPercent, 18);

  // formatBurnSpan never contains forbidden middle dots
  for (const span of [90_000, 45 * 60_000, 3 * 3600_000 + 20 * 60_000, 2 * 86400_000 + 4 * 3600_000]) {
    assert.equal(FORBIDDEN_DOTS.test(formatBurnSpan(span, 'zh-CN')), false);
    assert.equal(FORBIDDEN_DOTS.test(formatBurnSpan(span, 'en')), false);
  }

  // Quota tracker burnHistory records compact curve points and caps length cleanly
  const dir = mkdtempSync(join(tmpdir(), 'agy-w3-curve-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const tracker = createQuotaTracker(dir);
  const reset = base + 5 * 3600_000;
  for (let i = 0; i < 40; i++) {
    tracker.observe(
      [{ displayName: 'Gemini', buckets: [{ bucketId: 'gemini-5h', window: '5h', remainingFraction: Math.max(0.1, 1 - i * 0.02), resetTimeMs: reset }] }],
      [], [], base + i * 2 * 60_000, 'alice@example.com'
    );
  }
  const hist = tracker.burnHistory('alice@example.com', base + 90 * 60_000);
  assert.ok(Array.isArray(hist['gemini-5h']?.points));
  assert.ok(hist['gemini-5h'].points.length >= 2 && hist['gemini-5h'].points.length <= 32);
});

test('Wave 3 13-language locales cover every new string with zero forbidden middle dots', () => {
  const keys = Object.keys(wave3UiEntries('ja'));
  assert.ok(keys.length >= 25);
  assert.equal(SUPPORTED_LANGUAGES.length, 13);
  for (const lang of SUPPORTED_LANGUAGES) {
    if (lang === 'zh-CN' || lang === 'en') continue;
    if (lang === 'zh-TW') {
      for (const k of keys) {
        const converted = toZhTw(k);
        assert.equal(FORBIDDEN_DOTS.test(converted), false, `zh-TW contains forbidden dot for: ${k}`);
      }
      continue;
    }
    const pack = getLocalePack(lang);
    const uiMap = pack?.uiEntries || {};
    for (const k of keys) {
      assert.equal(typeof uiMap[k], 'string', `Missing key "${k}" in locale ${lang}`);
      assert.ok(uiMap[k].length > 0, `Empty key "${k}" in locale ${lang}`);
      assert.equal(FORBIDDEN_DOTS.test(uiMap[k]), false, `Forbidden middle dot in ${lang}["${k}"]: ${uiMap[k]}`);
    }
  }
});
