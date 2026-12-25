import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { summarizeRequests } from '../lib/dashboard.mjs';

const FORBIDDEN_DOTS = /[\u00b7\u2022\u2027\u30fb]/;
const fontsCode = readFileSync(new URL('../lib/native-fonts.js', import.meta.url), 'utf8').replaceAll('export const', 'var').replaceAll('export function', 'function');
const anchorsCode = readFileSync(new URL('../lib/native-anchors.js', import.meta.url), 'utf8').replaceAll('export const', 'var').replaceAll('export function', 'function');
const compatCode=readFileSync(new URL('../lib/native-compat.js', import.meta.url), 'utf8').replaceAll('export const', 'var').replaceAll('export function', 'function');
const sidebarCode=readFileSync(new URL('../lib/native-sidebar-monitor.js', import.meta.url), 'utf8').replaceAll('export const', 'var').replaceAll('export function', 'function');

function createOverviewHarness(accountsData = null, opts = {}, hooks = {}) {
  const panelsCode = fontsCode + anchorsCode + compatCode + sidebarCode + readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const dashboardCode = readFileSync(new URL('../lib/dashboard.mjs', import.meta.url), 'utf8').replace(/^export\s+/gm, '');
  const helperCode = readFileSync(new URL('../lib/account-helpers.mjs', import.meta.url), 'utf8').replace(/^export\s+/gm, '');
  const i18nCode = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');

  const componentStates = new Map();
  const componentEffects = new Map();
  const pendingEffects = [];
  let activeComponent = 'root';
  let hookIdx = 0;

  const React = {
    Fragment: Symbol.for('react.fragment'),
    Component: class { constructor(props) { this.props = props; } },
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useState: init => {
      const key = activeComponent;
      if (!componentStates.has(key)) componentStates.set(key, []);
      const states = componentStates.get(key);
      const i = hookIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], v => { states[i] = typeof v === 'function' ? v(states[i]) : v; }];
    },
    useEffect: (fn, deps) => {
      hooks.useEffect?.(fn, deps);
      const key = activeComponent;
      const i = hookIdx++;
      pendingEffects.push({ key, i, fn, deps });
    },
    useLayoutEffect: (fn, deps) => { hooks.useLayoutEffect?.(fn, deps); },
    useMemo: fn => fn(),
    useRef: v => {
      const key = activeComponent;
      if (!componentStates.has(key)) componentStates.set(key, []);
      const states = componentStates.get(key);
      const i = hookIdx++;
      if (!(i in states)) states[i] = { current: v };
      return states[i];
    },
    useId: () => 'id-test',
    useSyncExternalStore: (_, get) => get()
  };

  function flushEffects() {
    const batch = pendingEffects.splice(0);
    for (const { key, i, fn, deps } of batch) {
      if (!componentEffects.has(key)) componentEffects.set(key, []);
      const slots = componentEffects.get(key);
      const prev = slots[i];
      const same = deps && prev?.deps && prev.deps.length === deps.length && deps.every((d, idx) => Object.is(d, prev.deps[idx]));
      if (same) continue;
      prev?.cleanup?.();
      slots[i] = { deps, cleanup: typeof fn === 'function' ? fn() : undefined };
    }
  }

  const doc = {
    nodeType: 9,
    hidden: false,
    createTreeWalker: () => ({ nextNode: () => null }),
    querySelectorAll: () => [],
    createElement: () => ({ dataset: {}, remove() {} }),
    head: { append() {} },
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {}
  };

  const lang = opts.language || 'zh-CN';
  const context = vm.createContext({
    React,
    URL,
    Date,
    Intl,
    Math,
    Number,
    String,
    Array,
    Map,
    Set,
    Object,
    JSON,
    Promise,
    Error,
    RegExp,
    Symbol,
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    __agyInitialSettings: { language: lang },
    location: { pathname: '/' },
    document: doc,
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    UP: 'row',
    TP: 'card',
    VP: 'section',
    Uy: 'button',
    XP: 'switch',
    k0: 'disclosure',
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: 'tooltip',
    navigator: { clipboard: { writeText: async () => {} } },
    HC: 'popover',
    IC: 'popover-trigger',
    JC: 'popover-content',
    kT: 'select',
    lT: 'select-trigger',
    mT: 'select-menu',
    nT: 'select-item',
    ...(hooks.contextOverrides || {})
  });

  vm.runInContext(i18nCode, context);
  vm.runInContext(`(() => { ${dashboardCode}\n${helperCode}\nglobalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels, summarizeDevices, distributionDevices, projectIdentity, summarizeProjects, distributionProjects }; globalThis.__agyAccounts = { resolveCurrentAccount, quotaGroupMeta, accountBucketStatus, summarizeAccountQuota, formatRelativeTime, formatResetCountdown }; })();`, context);
  vm.runInContext(panelsCode, context);

  const currentOpts = {
    enabled: true,
    language: lang,
    quickOverview: true,
    ...opts
  };

  const panels = context.__agyPanels({
    version: '2.20.0-beta.7',
    t: v => context.__agyI18n.t(v, currentOpts.language),
    defaults: currentOpts,
    options: () => currentOpts,
    settingsError: () => '',
    degraded: () => hooks.degraded ?? [],
    clientWarning: () => hooks.clientWarning ?? '',
    updateInfo: () => hooks.updateInfo ?? null,
    updateChecking: () => Boolean(hooks.updateChecking),
    checkUpdate: force => (hooks.onCheckUpdate ? hooks.onCheckUpdate(force) : Promise.resolve(hooks.updateInfo ?? null)),
    dismissUpdate: ver => (hooks.onDismissUpdate ? hooks.onDismissUpdate(ver) : Promise.resolve(hooks.updateInfo ?? null)),
    state: () => hooks.state ?? { contextWindow: { maxTokens: 200000 } },
    accounts: () => accountsData,
    account: () => hooks.account ?? null,
    accountFetchedAt: () => hooks.accountFetchedAt ?? null,
    dashboard: () => (typeof hooks.dashboard === 'function' ? hooks.dashboard() : (hooks.dashboard ?? null)),
    proxyStatus: () => null,
    capabilities: () => hooks.capabilities ?? { plan: 'Google AI Ultra', planId: 'g1-ultra-tier', email: 'alice@example.com', name: 'Alice' },
    estimates: () => hooks.estimates ?? [],
    subscribe: () => () => {},
    revision: () => 0,
    request: () => Promise.resolve({ status: 'idle' }),
    change: patch => { Object.assign(currentOpts, patch); hooks.onChange?.(patch); return Promise.resolve(); },
    loadDashboard: () => Promise.resolve(typeof hooks.dashboard === 'function' ? hooks.dashboard() : hooks.dashboard),
    loadAccounts: () => Promise.resolve(accountsData),
    loadProxyStatus: () => Promise.resolve(null),
    isRemoteSsh: () => false,
    consumeRequestedTab: () => '',
    consumeRequestedExternalSubagent: () => '',
    currentConversationId: () => hooks.conversationId ?? 'c1',
    adapter: hooks.adapter ?? {},
    openManagementTab: tabName => { hooks.onOpenManagement?.(tabName); }
  });

  function renderChild(node) {
    const prevComp = activeComponent;
    const prevIdx = hookIdx;
    activeComponent = `${prevComp}>${node.type.name || 'fn'}:${node.props?.key ?? ''}`;
    hookIdx = 0;
    try {
      const props = { ...node.props, children: node.children };
      return node.type(props);
    } finally {
      activeComponent = prevComp;
      hookIdx = prevIdx;
    }
  }

  function expand(node) {
    if (node == null || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(renderChild(node));
    return {
      ...node,
      children: Array.isArray(node.children) ? node.children.map(expand) : expand(node.children)
    };
  }

  function collectText(node) {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object') {
      if (typeof node.type === 'function') return collectText(renderChild(node));
      const children = Array.isArray(node.children) ? node.children : [node.children];
      return [collectText(children), collectText(node.props?.label), collectText(node.props?.rightElement)].filter(Boolean).join(' ');
    }
    return '';
  }

  function find(node, id) {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const item of node) { const r = find(item, id); if (r) return r; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    if (typeof node.type === 'function') return find(renderChild(node), id);
    for (const value of [...(Array.isArray(node.children) ? node.children : [node.children]), node.props?.label, node.props?.rightElement]) {
      const r = find(value, id);
      if (r) return r;
    }
    return null;
  }

  function findAll(node, pred, out = []) {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const item of node) findAll(item, pred, out); return out; }
    if (pred(node)) out.push(node);
    if (typeof node.type === 'function') return findAll(renderChild(node), pred, out);
    for (const value of [...(Array.isArray(node.children) ? node.children : [node.children]), node.props?.label, node.props?.rightElement]) {
      findAll(value, pred, out);
    }
    return out;
  }

  function unmountPrefix(prefix) {
    for (const k of [...componentStates.keys()]) {
      if (k === prefix || k.startsWith(`${prefix}>`)) componentStates.delete(k);
    }
    for (const k of [...componentEffects.keys()]) {
      if (k === prefix || k.startsWith(`${prefix}>`)) {
        for (const slot of componentEffects.get(k) || []) slot?.cleanup?.();
        componentEffects.delete(k);
      }
    }
  }

  const runRender = (name, fn) => {
    activeComponent = name;
    hookIdx = 0;
    pendingEffects.length = 0;
    const out = expand(fn());
    flushEffects();
    return out;
  };

  return {
    renderOverview: (dashboard, extraProps = {}) => runRender('overview', () => panels.Overview({ dashboard, ...extraProps })),
    renderEventTable: (dashboard, errors = false, initialFilter = null) => runRender(errors ? 'errors' : 'requests', () => panels.EventTable({ dashboard, errors, initialFilter })),
    renderPage: () => runRender('page', () => panels.Page()),
    renderQuickPopover: () => runRender('quick', () => panels.QuickPopover()),
    renderStatusCard: props => runRender('status', () => panels.StatusCard(props)),
    renderSettings: () => runRender('settings', () => panels.Settings()),
    unmountPrefix,
    setOptions: patch => Object.assign(currentOpts, patch),
    collectText,
    find,
    findAll,
    dispose: () => panels.dispose()
  };
}

test('Issue #275 Item 1a: Project & Model cross-filtering, dismissible active filter chips, clear-all, and stale filter reset', () => {
  const day = 86_400_000;
  const now = Date.now();
  const dash = {
    devices: [
      { deviceId: 'dev-1', deviceName: 'Desktop', isLocal: true },
      { deviceId: 'dev-2', deviceName: 'Laptop', isLocal: false }
    ],
    requests: [
      // Today: alpha + neon on dev-1
      { id: 'r1', conversationId: 'c1', projectName: 'alpha', projectPath: '/work/alpha', deviceId: 'dev-1', deviceName: 'Desktop', timestampMs: now - 30_000, model: 'Gemini 4 Neon (High)', inputTokens: 1000, cacheReadTokens: 2000, outputTokens: 500, costUsd: 0.10, status: 'success' },
      // Today: alpha + claude on dev-1
      { id: 'r2', conversationId: 'c1', projectName: 'alpha', projectPath: '/work/alpha', deviceId: 'dev-1', deviceName: 'Desktop', timestampMs: now - 20_000, model: 'Claude Opus 5.5 (High)', inputTokens: 500, cacheReadTokens: 0, outputTokens: 200, costUsd: 0.25, status: 'success' },
      // 10 days ago: beta + neon on dev-2 (NOT in 'today')
      { id: 'r3', conversationId: 'c2', projectName: 'beta', projectPath: '/work/beta', deviceId: 'dev-2', deviceName: 'Laptop', timestampMs: now - 10 * day, model: 'Gemini 4 Neon (Medium)', inputTokens: 4000, cacheReadTokens: 1000, outputTokens: 1000, costUsd: 0.50, status: 'success' }
    ]
  };

  const ui = createOverviewHarness(null, { language: 'zh-CN' });
  let tree = ui.renderOverview(dash);
  ui.find(tree, 'agy-range-30d').props.onClick();
  tree = ui.renderOverview(dash);

  // Initially 3 requests, no active filter chips
  const kpiReqVal = t => ui.collectText(ui.findAll(ui.findAll(t, n => n.props?.className === 'pt-card pt-metric')[0], n => n.props?.className === 'pt-value')[0]).trim();
  assert.equal(kpiReqVal(tree), '3');
  assert.equal(ui.find(tree, 'agy-overview-active-filters'), null);

  // Click project row 0 (beta, highest tokens = 6000) -> filters entire Overview to beta (1 request)
  const projRow0 = ui.find(tree, 'agy-project-row-0');
  assert.equal(projRow0.props['data-project-id'], '/work/beta');
  projRow0.props.onClick();
  tree = ui.renderOverview(dash);
  assert.equal(kpiReqVal(tree), '1');
  assert.ok(ui.find(tree, 'agy-overview-chip-project'));
  assert.ok(ui.collectText(ui.find(tree, 'agy-overview-chip-project')).includes('beta'));
  // ProjectUsage still shows both projects so user can toggle/switch easily
  assert.ok(ui.find(tree, 'agy-project-row-1'));
  // Model statistics only shows models used in beta (gemini-4-neon, NOT claude-opus-5-5)
  assert.ok(ui.find(tree, 'agy-model-row-gemini-4-neon'));
  assert.equal(ui.find(tree, 'agy-model-row-claude-opus-5-5'), null);

  // Clicking same project row again toggles it off -> back to 3 requests
  ui.find(tree, 'agy-project-row-0').props.onClick();
  tree = ui.renderOverview(dash);
  assert.equal(kpiReqVal(tree), '3');
  assert.equal(ui.find(tree, 'agy-overview-chip-project'), null);

  // Click model row 'gemini-4-neon' -> filters Overview to 2 requests, dims claude row, shows chip
  ui.find(tree, 'agy-model-row-gemini-4-neon').props.onClick();
  tree = ui.renderOverview(dash);
  assert.equal(kpiReqVal(tree), '2');
  assert.equal(ui.find(tree, 'agy-model-row-gemini-4-neon').props['data-selected'], 'true');
  assert.equal(ui.find(tree, 'agy-model-row-claude-opus-5-5').props['data-dim'], 'true');
  assert.ok(ui.find(tree, 'agy-overview-chip-model'));

  // Combine with project filter '/work/beta' -> 1 request + Clear All button
  ui.find(tree, 'agy-project-row-0').props.onClick();
  tree = ui.renderOverview(dash);
  assert.equal(kpiReqVal(tree), '1');
  assert.ok(ui.find(tree, 'agy-overview-chip-project'));
  assert.ok(ui.find(tree, 'agy-overview-chip-model'));
  assert.ok(ui.find(tree, 'agy-overview-chips-clear-all'));

  // Stale filter reset: switch range from 30d to 'today' where '/work/beta' does NOT exist!
  ui.find(tree, 'agy-range-today').props.onClick();
  tree = ui.renderOverview(dash);
  // beta is stale in 'today' -> cleared automatically; gemini-4-neon STILL exists in 'today' (r1)!
  assert.equal(ui.find(tree, 'agy-overview-chip-project'), null);
  assert.ok(ui.find(tree, 'agy-overview-chip-model'));
  assert.equal(kpiReqVal(tree), '1');

  // Switch back to 30d, filter by claude + alpha, then clear-all
  ui.find(tree, 'agy-range-30d').props.onClick();
  tree = ui.renderOverview(dash);
  ui.find(tree, 'agy-model-row-claude-opus-5-5').props.onClick();
  tree = ui.renderOverview(dash);
  ui.find(tree, 'agy-project-row-0').props.onClick();
  tree = ui.renderOverview(dash);
  assert.ok(ui.find(tree, 'agy-overview-chips-clear-all'));
  ui.find(tree, 'agy-overview-chips-clear-all').props.onClick();
  tree = ui.renderOverview(dash);
  assert.equal(ui.find(tree, 'agy-overview-active-filters'), null);
  assert.equal(kpiReqVal(tree), '3');

  // Zero forbidden middle dots anywhere
  assert.equal(FORBIDDEN_DOTS.test(ui.collectText(tree)), false);
  ui.dispose();
});

test('Issue #275 Item 1b & 1c: One-click drill-down (Model, Project, Errors) and Overview filter state persistence across tab switches in Page', () => {
  const now = Date.now();
  const accountsData = {
    activeId: 'a1',
    accounts: [
      { id: 'a1', email: 'alice@example.com', alias: 'Alice' },
      { id: 'a2', email: 'bob@example.com', alias: 'Bob' }
    ]
  };
  const dash = {
    activeAccountEmail: 'alice@example.com',
    accountEmails: ['alice@example.com', 'bob@example.com'],
    devices: [
      { deviceId: 'dev-1', deviceName: 'WorkMac', isLocal: true },
      { deviceId: 'dev-2', deviceName: 'HomePC', isLocal: false }
    ],
    requests: [
      { id: 'r1', conversationId: 'c1', projectName: 'alpha', projectPath: '/work/alpha', accountEmail: 'alice@example.com', deviceId: 'dev-1', deviceName: 'WorkMac', timestampMs: now - 60_000, model: 'Gemini 4 Neon (High)', inputTokens: 1000, cacheReadTokens: 0, outputTokens: 200, costUsd: 0.05, status: 'success' },
      { id: 'r2', conversationId: 'c2', projectName: 'alpha', projectPath: '/work/alpha', accountEmail: 'alice@example.com', deviceId: 'dev-1', deviceName: 'WorkMac', timestampMs: now - 40_000, model: 'Gemini 4 Neon (Medium)', inputTokens: 1000, cacheReadTokens: 0, outputTokens: 200, costUsd: 0.05, status: 'success' },
      { id: 'r3', conversationId: 'c3', projectName: 'beta', projectPath: '/work/beta', accountEmail: 'alice@example.com', deviceId: 'dev-1', deviceName: 'WorkMac', timestampMs: now - 30_000, model: 'Claude Opus 5.5 (High)', inputTokens: 500, cacheReadTokens: 0, outputTokens: 100, costUsd: 0.10, status: 'error', error: '503 overloaded' },
      { id: 'r4', conversationId: 'c4', projectName: 'gamma', projectPath: '/work/gamma', accountEmail: 'bob@example.com', deviceId: 'dev-2', deviceName: 'HomePC', timestampMs: now - 10_000, model: 'Gemini 4 Neon (High)', inputTokens: 800, cacheReadTokens: 0, outputTokens: 100, costUsd: 0.04, status: 'success' }
    ],
    errors: [
      { id: 'r3', conversationId: 'c3', projectName: 'beta', projectPath: '/work/beta', accountEmail: 'alice@example.com', deviceId: 'dev-1', deviceName: 'WorkMac', timestampMs: now - 30_000, model: 'Claude Opus 5.5 (High)', status: 'error', error: '503 overloaded' }
    ]
  };

  // Test in Page
  const ui = createOverviewHarness(accountsData, { language: 'en' }, { dashboard: dash });
  let tree = ui.renderPage();
  ui.find(tree, 'agy-range-today').props.onClick();
  tree = ui.renderPage();

  // Switch Overview to 'all' accounts, 'custom' range, heatmap metric 'requests', filter by project '/work/alpha'
  ui.find(tree, 'agy-overview-account-filter-all').props.onClick();
  tree = ui.renderPage();
  ui.find(tree, 'agy-range-custom').props.onClick();
  tree = ui.renderPage();
  const heatCard = ui.findAll(tree, n => n.type === 'section' && ui.collectText(n).includes('Usage heatmap'))[0];
  const heatRequestsTab = ui.findAll(heatCard, n => n.type === 'button' && ui.collectText(n).trim() === 'Requests')[0];
  heatRequestsTab.props.onClick();
  tree = ui.renderPage();

  // Drill down from Model row 'gemini-4-neon' (which has BOTH High & Medium variants!) -> lands on Requests tab with modelGroup chip matching all 3 Neon rows
  ui.find(tree, 'agy-model-drill-gemini-4-neon').props.onClick({ stopPropagation() {} });
  // Simulate React unmount of Overview child hooks when switching tab
  ui.unmountPrefix('page>Overview:');
  tree = ui.renderPage();
  assert.ok(ui.find(tree, 'agy-requests-table'));
  assert.ok(ui.find(tree, 'agy-events-chip-model'));
  assert.ok(ui.collectText(ui.find(tree, 'agy-events-chip-model')).includes('gemini-4-neon'));
  const reqRows = ui.findAll(tree, n => n.type === 'tr' && typeof n.props?.key === 'string' && n.props.key.startsWith('req:'));
  assert.equal(reqRows.length, 3, 'Matches all Gemini 4 Neon variants across all accounts');
  assert.equal(ui.collectText(ui.find(tree, 'agy-requests-table')).includes('Claude Opus'), false);

  // Switch back to Overview -> ALL state (custom range, All accounts, heatmap requests tab) is PRESERVED even after Overview unmounted!
  ui.find(tree, 'agy-tab-overview').props.onClick();
  tree = ui.renderPage();
  assert.equal(ui.find(tree, 'agy-range-custom').props.selected, true);
  assert.equal(ui.find(tree, 'agy-overview-account-filter-all').props.selected, true);
  const heatCardAfter = ui.findAll(tree, n => n.type === 'section' && ui.collectText(n).includes('Usage heatmap'))[0];
  const heatRequestsTabAfter = ui.findAll(heatCardAfter, n => n.type === 'button' && ui.collectText(n).trim() === 'Requests')[0];
  assert.equal(heatRequestsTabAfter.props['aria-current'], 'page');
  assert.equal(ui.findAll(heatCardAfter, n => n.type === 'button' && ui.collectText(n).trim() === 'Cost').length, 0);

  // Switch back to 'today' so we can test Project drill-down & Errors drill-down cleanly
  ui.find(tree, 'agy-range-today').props.onClick();
  tree = ui.renderPage();

  // Drill down from Project row 0 (alpha) -> lands on Requests with agy-events-chip-project and ONLY alpha's 2 rows
  const alphaRow = ui.findAll(tree, n => n.props?.['data-project-id'] === '/work/alpha')[0];
  const alphaDrill = ui.findAll(alphaRow, n => typeof n.props?.['data-testid'] === 'string' && n.props['data-testid'].startsWith('agy-project-drill-'))[0];
  alphaDrill.props.onClick({ stopPropagation() {} });
  ui.unmountPrefix('page>Overview:');
  tree = ui.renderPage();
  assert.ok(ui.find(tree, 'agy-events-chip-project'));
  assert.ok(ui.collectText(ui.find(tree, 'agy-events-chip-project')).includes('alpha'));
  assert.equal(ui.findAll(tree, n => n.type === 'tr' && typeof n.props?.key === 'string' && n.props.key.startsWith('req:')).length, 2);

  // Clear project chip -> all 4 requests shown
  ui.find(tree, 'agy-events-chip-project-clear').props.onClick();
  tree = ui.renderPage();
  assert.equal(ui.findAll(tree, n => n.type === 'tr' && typeof n.props?.key === 'string' && n.props.key.startsWith('req:')).length, 4);

  // Return to Overview and click top Errors drill-down trigger -> lands on Errors tab with matching error row
  ui.find(tree, 'agy-tab-overview').props.onClick();
  tree = ui.renderPage();
  const errDrill = ui.find(tree, 'agy-overview-errors-drill');
  assert.ok(errDrill);
  errDrill.props.onClick();
  tree = ui.renderPage();
  assert.ok(ui.find(tree, 'agy-errors-table'));
  assert.ok(ui.collectText(ui.find(tree, 'agy-errors-table')).includes('503 overloaded'));

  ui.dispose();
});

test('QuickPopover renders the compact context and quota card', () => {
  const now = Date.now();
  const state = {
    conversationId: 'c1',
    modelName: 'Gemini 4 Neon (High)',
    contextWindow: { usedTokens: 191000, maxTokens: 1000000, usedPercent: 19.1 },
    telemetry: { latestTps: 5.9 }
  };
  const account = {
    groups: [
      { displayName: 'Claude/GPT', buckets: [
        { bucketId: 'five-hour', window: '5h', remainingFraction: 0.01, resetTimeMs: now + (296 * 60 + 30) * 1000 },
        { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.654, resetTimeMs: now + (4 * 1440 + 23 * 60) * 60000 }
      ] },
      { displayName: 'Gemini', buckets: [
        { bucketId: 'five-hour', window: '5h', remainingFraction: 0.5, resetTimeMs: now + 3 * 3600_000 },
        { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.2, resetTimeMs: now + ((1440 + 120) * 60 + 30) * 1000 }
      ] }
    ]
  };
  const adapter = {
    subagents: () => [
      { id: 's1', status: 'done' },
      { id: 's2', status: 'running' },
      { id: 's3', status: 'stopping' }
    ]
  };
  let opened = null;
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, { state, account, adapter, conversationId: 'c1', onOpenManagement: tabName => { opened = tabName; } });
  let tree = ui.renderQuickPopover();
  ui.find(tree, 'agy-titlebar-quick-trigger').props.onClick();
  tree = ui.renderQuickPopover();

  const card = ui.find(tree, 'agy-quick-card');
  assert.ok(card, 'card root is rendered');
  assert.equal(card.props['data-agy-powertools-root'], 'quick-popover');

  // Header: model name, speed, subagent progress
  assert.ok(ui.collectText(tree).includes('Gemini 4 Neon (High)'));
  assert.equal(ui.collectText(ui.find(tree, 'agy-quick-speed')).trim(), '5.9 tok/s');
  assert.equal(ui.collectText(ui.find(tree, 'agy-quick-sub')).trim(), 'Sub: 1/3');

  // Three meters, tightest bucket per window; quota meters show remaining share like the overview quota row
  const contextText = ui.collectText(ui.find(tree, 'agy-quick-meter-context'));
  assert.ok(contextText.includes('上下文'));
  assert.ok(contextText.includes('19.1%'), 'context meter keeps the used percentage');
  assert.ok(contextText.includes('191K / 1M'));
  assert.equal(ui.find(tree, 'agy-quick-meter-context').props['data-tone'], undefined);

  const fiveText = ui.collectText(ui.find(tree, 'agy-quick-meter-5h'));
  assert.ok(fiveText.includes('5 小时'));
  assert.ok(fiveText.includes('1%'), 'tightest 5h bucket keeps 1% remaining');
  assert.ok(fiveText.includes('4h 57m'));
  assert.equal(ui.find(tree, 'agy-quick-meter-5h').props['data-tone'], 'warning', '5h quota at 1% remaining is warned');

  const weeklyMeter = ui.find(tree, 'agy-quick-meter-weekly');
  const weeklyText = ui.collectText(weeklyMeter);
  assert.ok(weeklyText.includes('周额度'));
  assert.ok(weeklyText.includes('20%'), 'tightest weekly bucket keeps 20% remaining');
  assert.ok(weeklyText.includes('1d 2h'));
  assert.equal(weeklyMeter.props['data-tone'], 'warning', 'weekly quota at 20% remaining is warned');

  // Footer link opens the full page
  const footLink = ui.find(tree, 'agy-quick-foot-link');
  assert.equal(footLink.props.href, '/agy-tools');
  assert.equal(ui.collectText(footLink), '用量与设置');
  footLink.props.onClick({ preventDefault() {} });
  assert.equal(opened, 'overview');
  ui.dispose();
});

test('QuickPopover quota meters warn only when 20% or less remains', () => {
  const now = Date.now();
  const state = { conversationId: 'c1', modelName: 'Gemini 4 Neon (High)', contextWindow: { usedTokens: 1000, maxTokens: 1000000, usedPercent: 0.1 }, telemetry: {} };
  const pctOf = (ui, tree, id) => ui.collectText(ui.find(tree, id).children[2]).trim();
  const openCard = ui => {
    let tree = ui.renderQuickPopover();
    ui.find(tree, 'agy-titlebar-quick-trigger').props.onClick();
    return ui.renderQuickPopover();
  };

  // Comfortable headroom: 80% / 50% remaining stays on the primary tone
  const roomy = createOverviewHarness(null, { language: 'zh-CN' }, {
    state,
    account: { groups: [{ displayName: 'Claude/GPT', buckets: [
      { bucketId: 'five-hour', window: '5h', remainingFraction: 0.8, resetTimeMs: now + 4 * 3600_000 },
      { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.5, resetTimeMs: now + 3 * 86400_000 }
    ] }] },
    adapter: {}
  });
  let tree = openCard(roomy);
  assert.equal(pctOf(roomy, tree, 'agy-quick-meter-5h'), '80%');
  assert.equal(pctOf(roomy, tree, 'agy-quick-meter-weekly'), '50%');
  assert.equal(roomy.find(tree, 'agy-quick-meter-5h').props['data-tone'], undefined, '80% remaining is not warned');
  assert.equal(roomy.find(tree, 'agy-quick-meter-weekly').props['data-tone'], undefined, '50% remaining is not warned');
  roomy.dispose();

  // Edges: a full window reads 100%, an exhausted one reads 0% and warns
  const edges = createOverviewHarness(null, { language: 'zh-CN' }, {
    state,
    account: { groups: [{ displayName: 'Claude/GPT', buckets: [
      { bucketId: 'five-hour', window: '5h', remainingFraction: 1, resetTimeMs: now + 5 * 3600_000 },
      { bucketId: 'weekly', window: 'weekly', remainingFraction: 0, resetTimeMs: now + 60_000 }
    ] }] },
    adapter: {}
  });
  tree = openCard(edges);
  assert.equal(pctOf(edges, tree, 'agy-quick-meter-5h'), '100%');
  assert.equal(edges.find(tree, 'agy-quick-meter-5h').props['data-tone'], undefined, '100% remaining is not warned');
  assert.equal(pctOf(edges, tree, 'agy-quick-meter-weekly'), '0%');
  assert.equal(edges.find(tree, 'agy-quick-meter-weekly').props['data-tone'], 'warning', '0% remaining is warned');
  edges.dispose();
});

test('QuickPopover falls back to dashes and a skeleton track without quota or context data', () => {
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, {
    state: { conversationId: 'c1', modelName: 'Claude Opus 5.5 (High)', contextWindow: { usedTokens: 0, maxTokens: null, usedPercent: null }, telemetry: {} },
    account: null,
    adapter: {}
  });
  let tree = ui.renderQuickPopover();
  ui.find(tree, 'agy-titlebar-quick-trigger').props.onClick();
  tree = ui.renderQuickPopover();
  for (const id of ['agy-quick-meter-context', 'agy-quick-meter-5h', 'agy-quick-meter-weekly']) {
    const meter = ui.find(tree, id);
    assert.ok(meter, `${id} exists`);
    assert.ok(ui.collectText(meter).includes('—'), `${id} shows a dash`);
    const fill = ui.findAll(meter, node => node.props?.className === 'agy-quick-meter-fill')[0];
    assert.equal(fill.props['data-empty'], 'true');
    assert.equal(fill.props.style.width, '10%');
  }
  assert.equal(ui.find(tree, 'agy-quick-meter-weekly').props['data-tone'], undefined);
  assert.equal(ui.find(tree, 'agy-quick-speed'), null);
  assert.equal(ui.find(tree, 'agy-quick-sub'), null);
  assert.ok(ui.collectText(tree).includes('Claude Opus 5.5 (High)'));
  ui.dispose();
});

test('Issue #275 Item 2: Model statistics TTFT P50/P90 sub-second tooltip and Token breakdown tooltip (with optional Thinking tokens)', () => {
  const now = Date.now();
  const requests = [
    // Model A: 3 genuine sub-second/second samples + 1 buffered tail excluded + thinking tokens
    { id: 'a1', timestampMs: now - 5000, model: 'Gemini 4 Neon (High)', inputTokens: 1000, cacheReadTokens: 4000, outputTokens: 800, thinkingTokens: 300, ttftMs: 420, streamingMs: 1200, durationMs: 1620, costUsd: 0.02, status: 'success' },
    { id: 'a2', timestampMs: now - 4000, model: 'Gemini 4 Neon (High)', inputTokens: 1500, cacheReadTokens: 3500, outputTokens: 900, thinkingTokens: 450, ttftMs: 850, streamingMs: 1400, durationMs: 2250, costUsd: 0.03, status: 'success' },
    { id: 'a3', timestampMs: now - 3000, model: 'Gemini 4 Neon (High)', inputTokens: 2000, cacheReadTokens: 3000, outputTokens: 700, thinkingTokens: 250, ttftMs: 1650, streamingMs: 1100, durationMs: 2750, costUsd: 0.02, status: 'success' },
    { id: 'a4-buf', timestampMs: now - 2500, model: 'Gemini 4 Neon (High)', inputTokens: 500, cacheReadTokens: 0, outputTokens: 1200, thinkingTokens: 0, ttftMs: 19000, streamingMs: 100, durationMs: 19100, costUsd: 0.01, status: 'success' },
    // Model B: all buffered samples, 0 thinking tokens
    { id: 'b1', timestampMs: now - 2000, model: 'Claude Opus 5.5 (High)', inputTokens: 2000, cacheReadTokens: 1000, outputTokens: 1000, thinkingTokens: 0, ttftMs: 12450, streamingMs: 100, durationMs: 12550, costUsd: 0.15, status: 'success' }
  ];

  // Verify summarizeRequests aggregates thinkingTokens without double counting in tokens
  const summary = summarizeRequests(requests, { start: now - 10_000, end: now + 1000 });
  const neonStat = summary.models.find(m => m.id === 'gemini-4-neon');
  assert.equal(neonStat.thinkingTokens, 1000);
  assert.equal(neonStat.tokens, 5000 + 10500 + 3600);
  assert.equal(neonStat.ttftCount, 3);
  assert.equal(neonStat.genuineTtftCount, 3);
  assert.equal(neonStat.bufferedTtftCount, 1);

  // Render in zh-CN
  const zhUi = createOverviewHarness(null, { language: 'zh-CN' });
  let zhTree = zhUi.renderOverview({ requests });
  zhUi.find(zhTree, 'agy-range-today').props.onClick();
  zhTree = zhUi.renderOverview({ requests });
  const zhNeonRow = zhUi.find(zhTree, 'agy-model-row-gemini-4-neon');
  const zhTtftTip = zhUi.find(zhNeonRow, 'agy-model-avg-ttft').props['data-pt-tip'];
  const zhTokTip = zhUi.find(zhNeonRow, 'agy-model-tokens').props['data-pt-tip'];
  assert.ok(zhTtftTip.includes('平均: 973ms'));
  assert.ok(zhTtftTip.includes('已排除短尾缓冲: 1'));
  assert.ok(zhTokTip.includes('未缓存输入: 5K'));
  assert.ok(zhTokTip.includes('思考 Token: 1K'));
  assert.equal(FORBIDDEN_DOTS.test(zhTtftTip + zhTokTip), false);

  zhUi.dispose();
});

test('Issue #275 UI polish: Original 371-cell Heatmap restored & Usage distribution is a single Token card', () => {
  const day = 86_400_000;
  const now = Date.now();
  const sampleReq = (ts, extra = {}) => ({
    id: `r-${ts}`, timestampMs: ts, model: 'Gemini 4 Neon',
    inputTokens: 500, cacheReadTokens: 0, outputTokens: 100, status: 'success',
    ...extra
  });

  // 1. Original 371-cell 7-row Heatmap preserved for <365d ranges (no compact/hourly hacks, no legend)
  {
    const ui = createOverviewHarness(null, { language: 'zh-CN' });
    const tree = ui.renderOverview({ requests: [sampleReq(now - 10_000)] });
    const grid = ui.find(tree, 'agy-usage-heatmap');
    assert.equal(grid.props.className, 'pt-heat-grid');
    assert.equal(ui.findAll(grid, n => n.props?.className === 'pt-heat-cell').length, 371);
    assert.equal(ui.find(tree, 'agy-heatmap-legend'), null);
    ui.dispose();
  }

  // 2. Usage distribution is a single Token card (no cost card)
  {
    const ui = createOverviewHarness(null, { language: 'zh-CN' });
    const requests = [
      sampleReq(now - 5000, { id: 'm1', model: 'Gemini 4 Neon', inputTokens: 900, outputTokens: 100 }),
      sampleReq(now - 4000, { id: 'm2', model: 'Gemini 4 Hydrogen', inputTokens: 100, outputTokens: 0 })
    ];
    let tree = ui.renderOverview({ requests });
    const dist = ui.find(tree, 'agy-usage-distribution');
    const cards = ui.findAll(dist, n => n.type === 'section' && n.props?.className === 'pt-card');
    assert.equal(cards.length, 1);
    assert.ok(ui.collectText(cards[0]).includes('Token 分布'));
    assert.equal(ui.collectText(dist).includes('费用'), false);
    assert.ok(ui.find(cards[0], 'agy-usage-donut'));
    assert.equal(ui.find(dist, 'agy-cost-donut'), null);
    const tokenLegend = ui.find(cards[0], 'agy-distribution-legend');
    assert.ok(tokenLegend);
    assert.equal(ui.find(dist, 'agy-distribution-cost-legend'), null);
    assert.ok(ui.collectText(tokenLegend).includes('90.9%'));

    // Clicking a row in the Token distribution card cross-filters Overview by model
    const tokenRows = ui.findAll(tokenLegend, n => n.props?.role === 'button');
    assert.equal(tokenRows.length, 2);
    tokenRows[1].props.onClick();
    tree = ui.renderOverview({ requests });
    assert.ok(ui.find(tree, 'agy-overview-chip-model'));
    ui.dispose();
  }
});

test('Issue #275 Item 4: multi-account weekly source note', () => {
  const now = Date.now();

  // Multi-account weekly window source note
  {
    const accountsData = {
      activeId: 'a1',
      accounts: [
        { id: 'a1', email: 'alice@example.com', alias: 'Alice' },
        { id: 'a2', email: 'bob@example.com', alias: 'Bob' }
      ]
    };
    const multiDash = {
      activeAccountEmail: 'alice@example.com',
      accountEmails: ['alice@example.com', 'bob@example.com'],
      requests: [
        { id: 'r1', timestampMs: now - 5000, model: 'Gemini 4 Neon', inputTokens: 100, outputTokens: 50, status: 'success', accountEmail: 'alice@example.com' },
        { id: 'r2', timestampMs: now - 4000, model: 'Gemini 4 Neon', inputTokens: 100, outputTokens: 50, status: 'success', accountEmail: 'bob@example.com' }
      ]
    };

    const ui = createOverviewHarness(accountsData, { language: 'zh-CN' });
    let tree = ui.renderOverview(multiDash);
    // Defaults to active account (alice@example.com) -> note hidden
    assert.equal(ui.find(tree, 'agy-weekly-source-note'), null);

    // Switch to 'All accounts' while preset is weeklyQuota -> note SHOWN!
    ui.find(tree, 'agy-overview-account-filter-all').props.onClick();
    tree = ui.renderOverview(multiDash);
    const note = ui.find(tree, 'agy-weekly-source-note');
    assert.ok(note);
    assert.equal(ui.collectText(note).trim(), '周周期按当前主账号计算');
    assert.ok(note.props['data-pt-tip'].includes('alice@example.com'));
    assert.equal(FORBIDDEN_DOTS.test(note.props['data-pt-tip']), false);

    // Switch range to 'today' -> note hidden
    ui.find(tree, 'agy-range-today').props.onClick();
    tree = ui.renderOverview(multiDash);
    assert.equal(ui.find(tree, 'agy-weekly-source-note'), null);
    ui.dispose();
  }
});

test('ProjectUsage calls useState hooks before checking D.summarizeProjects availability', () => {
  const panelsCode = fontsCode + anchorsCode + compatCode + sidebarCode + readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const dashboardCode = readFileSync(new URL('../lib/dashboard.mjs', import.meta.url), 'utf8').replace(/^export\s+/gm, '');
  const helperCode = readFileSync(new URL('../lib/account-helpers.mjs', import.meta.url), 'utf8').replace(/^export\s+/gm, '');
  const i18nCode = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');

  const hookCounts = [];
  let activeComp = 'root';
  let hookIdx = 0;
  const states = new Map();
  const React = {
    Fragment: Symbol.for('react.fragment'),
    Component: class { constructor(props) { this.props = props; } },
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useState: init => {
      if (activeComp === 'ProjectUsage') hookCounts[hookCounts.length - 1] += 1;
      const list = states.get(activeComp) || [];
      const i = hookIdx++;
      if (!(i in list)) list[i] = typeof init === 'function' ? init() : init;
      states.set(activeComp, list);
      return [list[i], v => { list[i] = typeof v === 'function' ? v(list[i]) : v; }];
    },
    useEffect() {},
    useLayoutEffect() {},
    useMemo: fn => fn(),
    useRef: v => ({ current: v }),
    useId: () => 'id-pu',
    useSyncExternalStore: (_, get) => get()
  };

  const ctx = vm.createContext({
    React, URL, Date, Intl, Math, Number, String, Array, Map, Set, Object, JSON, Promise, Error, RegExp, Symbol,
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    __agyInitialSettings: { language: 'en' },
    location: { pathname: '/' },
    document: { nodeType: 9, hidden: false, createTreeWalker: () => ({ nextNode: () => null }), querySelectorAll: () => [], createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} }, querySelector: () => null, addEventListener() {}, removeEventListener() {} },
    setInterval: () => 1, clearInterval: () => {}, setTimeout: () => 1, clearTimeout: () => {},
    UP: 'row', TP: 'card', VP: 'section', Uy: 'button', XP: 'switch', k0: 'disclosure',
    dq: props => ({ type: 'icon', props, children: [] }), Sy: 'tooltip',
    navigator: { clipboard: { writeText: async () => {} } },
    HC: 'popover', IC: 'popover-trigger', JC: 'popover-content', kT: 'select', lT: 'select-trigger', mT: 'select-menu', nT: 'select-item'
  });

  vm.runInContext(i18nCode, ctx);
  vm.runInContext(`(() => { ${dashboardCode}\n${helperCode}\nglobalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels, summarizeDevices, distributionDevices, projectIdentity, distributionProjects }; globalThis.__agyAccounts = { resolveCurrentAccount, quotaGroupMeta, accountBucketStatus, summarizeAccountQuota, formatRelativeTime, formatResetCountdown }; })();`, ctx);
  vm.runInContext(panelsCode, ctx);

  const opts = { enabled: true, language: 'en', quickOverview: true };
  const panels = ctx.__agyPanels({
    version: '2.20.0-beta.17',
    t: v => ctx.__agyI18n.t(v, 'en'),
    defaults: opts, options: () => opts, settingsError: () => '',
    state: () => ({ contextWindow: { maxTokens: 200000 } }),
    accounts: () => null, account: () => null, accountFetchedAt: () => null,
    dashboard: () => null, proxyStatus: () => null,
    capabilities: () => ({ email: 'alice@example.com' }),
    estimates: () => [], subscribe: () => () => {}, revision: () => 0,
    request: () => Promise.resolve({ status: 'idle' }), change: () => Promise.resolve(),
    loadDashboard: () => Promise.resolve(null), loadAccounts: () => Promise.resolve(null),
    loadProxyStatus: () => Promise.resolve(null), isRemoteSsh: () => false,
    consumeRequestedTab: () => '', consumeRequestedExternalSubagent: () => ''
  });

  const now = Date.now();
  const dash = {
    activeAccountEmail: 'alice@example.com',
    requests: [{ timestampMs: now - 1000, model: 'gemini-4-neon', inputTokens: 100, cacheReadTokens: 0, outputTokens: 20, status: 'success', projectPath: '/work/alpha', projectName: 'alpha' }],
    errors: []
  };

  const renderTree = node => {
    if (node == null || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') {
      const prevComp = activeComp, prevIdx = hookIdx;
      activeComp = node.type.name || 'anon';
      hookIdx = 0;
      if (activeComp === 'ProjectUsage') hookCounts.push(0);
      try { return renderTree(node.type({ ...node.props, children: node.children })); }
      finally { activeComp = prevComp; hookIdx = prevIdx; }
    }
    return { ...node, children: Array.isArray(node.children) ? node.children.map(renderTree) : renderTree(node.children) };
  };

  renderTree(panels.Overview({ dashboard: dash }));
  ctx.__agyDashboard.summarizeProjects = ctx.summarizeProjects;
  renderTree(panels.Overview({ dashboard: dash }));

  assert.deepEqual(hookCounts, [3, 3]);
});

test('StatusCard 汇总会话、上下文、速度与两档额度，进度条均表示剩余', () => {
  const now = Date.now();
  const state = {
    conversationId: '01a25e42-ed09-7b72-8e5e-e91ade6d0df5',
    contextWindow: { usedTokens: 191000, maxTokens: 1000000, usedPercent: 19.1 },
    telemetry: { latestTps: 5.9, tps: 4.2, cacheHitPercent: 98 }
  };
  const weeklyReset = now + 3 * 86400_000;
  const account = { groups: [
    { displayName: 'Claude/GPT', buckets: [
      { bucketId: 'five-hour', window: '5h', remainingFraction: 0.01, resetTimeMs: now + (296 * 60 + 30) * 1000 },
      { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.654, resetTimeMs: weeklyReset }
    ] },
    { displayName: 'Gemini', buckets: [
      { bucketId: 'five-hour', window: '5h', remainingFraction: 0.5, resetTimeMs: now + 3 * 3600_000 },
      { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.2, resetTimeMs: weeklyReset }
    ] }
  ] };
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, { state, account, adapter: {} });
  const details = { type: 'context-details', props: {}, children: [] };
  const tree = ui.renderStatusCard({ data: state, details, detailsLabel: '上下文详情', close: { type: 'close', props: { 'data-testid': 'agy-status-close' }, children: ['关闭'] } });

  const card = ui.find(tree, 'agy-status-card');
  assert.ok(card);
  assert.ok(ui.collectText(card).startsWith('状态'));
  assert.ok(ui.find(tree, 'agy-status-close'), '关闭按钮由调用方注入');

  const session = ui.collectText(ui.find(tree, 'agy-status-session'));
  assert.ok(session.includes('会话'));
  assert.ok(session.includes('01a25e42-ed09-7b72-8e5e-e91ade6d0df5'));
  assert.ok(ui.find(tree, 'agy-status-copy'));

  const ctxRow = ui.find(tree, 'agy-status-context');
  const ctxText = ui.collectText(ctxRow);
  assert.ok(ctxText.includes('剩余 80.9%'), '上下文显示剩余而非已用');
  assert.ok(ctxText.includes('已用 191K / 1M'));
  const fillOf = row => ui.findAll(row, n => n.props?.className === 'agy-status-fill')[0]?.props.style.width;
  assert.equal(fillOf(ctxRow), '80.9%');
  assert.equal(ctxRow.props['data-tone'], undefined);

  const speed = ui.collectText(ui.find(tree, 'agy-status-speed'));
  assert.ok(speed.includes('5.9 tok/s'));
  assert.ok(speed.includes('均值 4.2'));
  assert.ok(speed.includes('缓存 98%'));
  assert.equal(fillOf(ui.find(tree, 'agy-status-speed')), undefined, '速度行没有进度条');

  const five = ui.find(tree, 'agy-status-5h');
  assert.ok(ui.collectText(five).includes('剩余 1%'), '同档取剩余最少的桶');
  assert.ok(ui.collectText(five).includes('4h 57m 后重置'));
  assert.equal(fillOf(five), '1%');
  assert.equal(five.props['data-tone'], 'critical');

  const weekly = ui.find(tree, 'agy-status-weekly');
  const d = new Date(weeklyReset);
  const pad = v => String(v).padStart(2, '0');
  assert.ok(ui.collectText(weekly).includes('剩余 20%'));
  assert.ok(ui.collectText(weekly).includes(`${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())} 重置`));
  assert.equal(weekly.props['data-tone'], 'warning');

  const detailsWrap = ui.find(tree, 'agy-status-details');
  const disclosure = ui.findAll(detailsWrap, n => n.type === 'disclosure')[0];
  assert.equal(disclosure.props.trigger, '上下文详情');
  assert.equal(disclosure.props.defaultExpanded, false, '详细内容默认收起');
  assert.ok(ui.findAll(disclosure, n => n.type === 'context-details').length === 1, '原有详细内容保留在折叠区');
  ui.dispose();
});

test('StatusCard 优先读取最新状态，并处理无额度数据与超出窗口', () => {
  const stale = { conversationId: 'c1', contextWindow: { usedTokens: 10, maxTokens: 100, usedPercent: 10 }, telemetry: { latestTps: 1 } };
  const fresh = { conversationId: 'c1', contextWindow: { usedTokens: 120, maxTokens: 100, reportedMaxTokens: 100 }, telemetry: { latestTps: 88 } };
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, { state: fresh, account: null, adapter: {} });
  const tree = ui.renderStatusCard({ data: stale, getData: () => fresh });

  assert.ok(ui.collectText(ui.find(tree, 'agy-status-speed')).includes('88 tok/s'), 'getData 返回的新状态优先于过期的 props');
  const ctx = ui.find(tree, 'agy-status-context');
  assert.ok(ui.collectText(ctx).includes('已超出窗口'));
  assert.equal(ctx.props['data-tone'], 'critical');
  for (const id of ['agy-status-5h', 'agy-status-weekly']) {
    const row = ui.find(tree, id);
    assert.ok(ui.collectText(row).includes('暂无数据'));
    assert.equal(row.props['data-tone'], undefined, '无数据不应误报警示');
  }
  assert.equal(ui.find(tree, 'agy-status-details'), null, '未传详细内容时不渲染折叠区');
  ui.dispose();
});

test('StatusCard 分两张卡：上下文卡只看上下文，会话卡看会话与额度', () => {
  const now = Date.now();
  const state = {
    conversationId: 'conv-1',
    contextWindow: { usedTokens: 500000, maxTokens: 1000000, usedPercent: 50 },
    telemetry: { latestTps: 40 }
  };
  const account = { groups: [{ displayName: 'Claude/GPT', buckets: [
    { bucketId: 'five-hour', window: '5h', remainingFraction: 0.4, resetTimeMs: now + 3600_000 },
    { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.7, resetTimeMs: now + 86400_000 }
  ] }] };
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, { state, account, adapter: {} });

  const ctx = ui.renderStatusCard({ data: state, focus: 'context' });
  assert.equal(ui.find(ctx, 'agy-status-card').props['data-focus'], 'context');
  assert.ok(ui.collectText(ui.find(ctx, 'agy-status-card')).startsWith('上下文'), '标题是上下文');
  assert.ok(ui.find(ctx, 'agy-status-context'), '上下文行保留');
  for (const id of ['agy-status-session', 'agy-status-speed', 'agy-status-5h', 'agy-status-weekly', 'agy-status-copy', 'agy-status-copy-summary']) {
    assert.equal(ui.find(ctx, id), null, `${id} 不出现在上下文卡`);
  }

  const ses = ui.renderStatusCard({ data: state, focus: 'session' });
  assert.equal(ui.find(ses, 'agy-status-card').props['data-focus'], 'session');
  assert.ok(ui.collectText(ui.find(ses, 'agy-status-card')).startsWith('会话'), '标题是会话');
  for (const id of ['agy-status-session', 'agy-status-speed', 'agy-status-5h', 'agy-status-weekly', 'agy-status-copy-summary']) {
    assert.ok(ui.find(ses, id), `${id} 出现在会话卡`);
  }
  assert.equal(ui.find(ses, 'agy-status-context'), null, '会话卡不再重复上下文行');
  ui.dispose();
});

test('StatusCard 复制会话 ID 后短暂显示已复制', async () => {
  const state = { conversationId: 'conv-xyz', contextWindow: {}, telemetry: {} };
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, { state, adapter: {} });
  let tree = ui.renderStatusCard({ data: state });
  ui.find(tree, 'agy-status-copy').props.onClick();
  await new Promise(r => setTimeout(r, 0));
  tree = ui.renderStatusCard({ data: state });
  assert.equal(ui.collectText(ui.find(tree, 'agy-status-copy')).trim(), '已复制');
  ui.dispose();
});

test('下拉组件匹配失败时 Select 回退为原生 select，选择仍能生效', () => {
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, { contextOverrides: { kT: undefined, lT: undefined, mT: undefined, nT: undefined } });
  const dash = { devices: [], requests: [{ id: 'r1', conversationId: 'c1', timestampMs: Date.now() - 1000, model: 'Gemini 4 Neon (High)', inputTokens: 10, outputTokens: 5, status: 'success' }] };
  let tree = ui.renderOverview(dash);
  let range = ui.find(tree, 'agy-range');
  assert.ok(range, '时间范围筛选仍然渲染');
  assert.equal(range.type, 'select');
  const options = ui.findAll(range, n => n.type === 'option').map(n => n.props.value);
  assert.ok(options.length >= 2);
  assert.equal(ui.findAll(tree, n => n.type === 'select-menu').length, 0, '不再引用缺失的宿主下拉组件');
  const next = options.find(v => v !== range.props.value);
  range.props.onChange({ target: { value: next } });
  tree = ui.renderOverview(dash);
  range = ui.find(tree, 'agy-range');
  assert.equal(range.props.value, next, '原生下拉的选择写回到筛选状态');
  ui.dispose();
});

test('设置页在有降级项时提示受影响的功能，没有时不显示', () => {
  const degraded = [{ key: 'Sy', feature: '提示框' }, { key: 'XP', feature: '设置页' }, { key: 'UP', feature: '设置页' }];
  const withNotice = createOverviewHarness(null, { language: 'zh-CN' }, { degraded });
  const notice = withNotice.find(withNotice.renderSettings(), 'agy-degraded-notice');
  assert.ok(notice);
  const text = withNotice.collectText(notice);
  assert.ok(text.includes('提示框、设置页'), '按功能去重后列出');
  assert.ok(text.includes('其余功能不受影响'));
  withNotice.dispose();

  const clean = createOverviewHarness(null, { language: 'zh-CN' }, {});
  assert.equal(clean.find(clean.renderSettings(), 'agy-degraded-notice'), null);
  assert.equal(clean.find(clean.renderSettings(), 'agy-client-warning'), null, '已验证版本不提示');
  clean.dispose();

  const unverified = createOverviewHarness(null, { language: 'zh-CN' }, { clientWarning: '当前客户端 2.99.0 未经验证（已验证 2.33.0–2.43.99），按兼容模式运行' });
  const warn = unverified.collectText(unverified.find(unverified.renderSettings(), 'agy-client-warning'));
  assert.ok(warn.includes('2.99.0 未经验证') && warn.includes('compat-check'));
  unverified.dispose();
});

test('快捷入口角标：上下文高占用不触发状态提醒，仅低额度触发提醒', () => {
  const now = Date.now();
  const roomyAccount = { groups: [{ displayName: 'Claude/GPT', buckets: [
    { bucketId: 'five-hour', window: '5h', remainingFraction: 0.8, resetTimeMs: now + 4 * 3600_000 },
    { bucketId: 'weekly', window: 'weekly', remainingFraction: 0.6, resetTimeMs: now + 3 * 86400_000 }
  ] }] };
  const render = (usedPercent, account = roomyAccount) => {
    const ui = createOverviewHarness(null, { language: 'zh-CN' }, {
      state: { conversationId: 'c1', modelName: 'M', contextWindow: { usedTokens: usedPercent * 10000, maxTokens: 1000000, usedPercent }, telemetry: {} },
      account, adapter: {}, conversationId: 'c1'
    });
    const tree = ui.renderQuickPopover();
    const badge = ui.find(tree, 'agy-quick-trigger-badge');
    const callout = ui.find(tree, 'agy-quick-alert-callout');
    const result = { tone: badge?.props['data-tone'] ?? null, callout: callout ? ui.collectText(callout) : '', label: ui.find(tree, 'agy-titlebar-quick-trigger').props['aria-label'] };
    ui.dispose();
    return result;
  };

  assert.deepEqual(render(50), { tone: null, callout: '', label: 'agy-tools 快捷概览' }, '占用不高时不提醒');
  assert.deepEqual(render(87.4), { tone: null, callout: '', label: 'agy-tools 快捷概览' }, '上下文 ≥80% 不触发状态提醒');
  assert.deepEqual(render(96), { tone: null, callout: '', label: 'agy-tools 快捷概览' }, '上下文 ≥95% 不触发状态提醒');

  // 低额度 / 额度告急仍正常提醒，且不包含上下文告警文案
  const lowQuota = render(85, { groups: [{ displayName: 'Claude/GPT', buckets: [
    { bucketId: 'five-hour', window: '5h', remainingFraction: 0.05, resetTimeMs: now + 3600_000 }
  ] }] });
  assert.equal(lowQuota.tone, 'critical');
  assert.ok(lowQuota.callout.includes('额度告急') && !lowQuota.callout.includes('上下文将满') && !lowQuota.callout.includes('上下文已满'));
});

test('插件版本更新提示：设置页横幅、手动检查与快捷入口提醒支持忽略与跳转', () => {
  const checked = [];
  const dismissed = [];
  const openedTabs = [];
  const updateInfo = {
    currentVersion: '3.1.3',
    latestVersion: '3.2.0',
    hasUpdate: true,
    dismissed: false,
    dismissedVersion: '',
    checkedAt: Date.now(),
    checking: false,
    error: '',
    repoUrl: 'https://github.com/jicki/agy-tools'
  };
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, {
    updateInfo,
    onCheckUpdate: force => { checked.push(force); return Promise.resolve(updateInfo); },
    onDismissUpdate: ver => { dismissed.push(ver); return Promise.resolve({ ...updateInfo, dismissed: true, dismissedVersion: ver }); },
    onOpenManagement: tab => openedTabs.push(tab)
  });

  // 设置页：显示顶部更新横幅与版本行，支持手动检查与忽略
  const settingsTree = ui.renderSettings();
  const banner = ui.find(settingsTree, 'agy-update-banner');
  assert.ok(banner, '有新版本时设置页显示顶部更新横幅');
  assert.ok(ui.collectText(banner).includes('v3.2.0'));
  const checkBtn = ui.find(settingsTree, 'agy-check-update-btn');
  assert.ok(checkBtn, '设置页提供手动检查更新按钮');
  checkBtn.props.onClick();
  assert.deepEqual(checked, [true]);
  ui.find(settingsTree, 'agy-update-dismiss').props.onClick();
  assert.deepEqual(dismissed, ['3.2.0']);

  // 标题栏快捷入口：仅新版本时用 info 档位提示，支持跳转设置页与忽略此版本
  const quickTree = ui.renderQuickPopover();
  const badge = ui.find(quickTree, 'agy-quick-trigger-badge');
  const callout = ui.find(quickTree, 'agy-quick-alert-callout');
  assert.equal(badge?.props['data-tone'], 'info');
  assert.equal(callout?.props['data-tone'], 'info');
  assert.ok(ui.collectText(callout).includes('发现新版本：v3.2.0'));
  ui.find(quickTree, 'agy-quick-alert-open-settings').props.onClick();
  assert.deepEqual(openedTabs, ['settings']);
  ui.find(quickTree, 'agy-quick-alert-ack').props.onClick();
  assert.deepEqual(dismissed, ['3.2.0', '3.2.0']);
  ui.dispose();

  // 已忽略该版本时，设置页横幅与快捷入口均不再提醒
  const mutedUi = createOverviewHarness(null, { language: 'zh-CN' }, {
    updateInfo: { ...updateInfo, dismissed: true, dismissedVersion: '3.2.0' }
  });
  assert.equal(mutedUi.find(mutedUi.renderSettings(), 'agy-update-banner'), null);
  assert.equal(mutedUi.find(mutedUi.renderQuickPopover(), 'agy-quick-alert-callout'), null);
  mutedUi.dispose();
});

test('设置页侧栏流光：预览卡显示活跃任务数，点击示例卡切换动效，配色与标签可调', () => {
  const changes = [];
  const ui = createOverviewHarness(null, { language: 'zh-CN', sidebarBeam: true, sidebarBeamStyle: 'prism', sidebarBeamPalette: 'aurora', sidebarStatusPill: true }, {
    adapter: { runningConversations: () => [{ id: 'a' }, { id: 'b' }, { id: 'c', status: 'waiting' }] },
    onChange: patch => changes.push(JSON.parse(JSON.stringify(patch)))
  });
  const tree = ui.renderSettings();
  const preview = ui.find(tree, 'agy-sb-preview');
  assert.ok(preview);
  const text = ui.collectText(preview);
  assert.ok(text.includes('进行中的会话'));
  assert.equal(ui.collectText(ui.find(tree, 'agy-sb-active-count')), '3 个活跃任务');
  assert.ok(text.includes('液态棱镜 / 极光') && text.includes('丝绸极光 / 极光') && text.includes('外光晕脉冲 / 等待确认态'));
  assert.ok(text.includes('非对称彗星 / 极光') && text.includes('交汇脉冲 / 极光') && text.includes('冰晶霜纹 / 极光') && text.includes('液态水银 / 极光') && text.includes('星萤漫游 / 极光'));
  assert.ok(text.includes('运行中') && text.includes('待确认'));
  for (const id of ['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome', 'firefly']) {
    assert.ok(ui.find(tree, `agy-sb-style-${id}`), `预览卡包含 ${id} 样式`);
  }
  for (const excluded of ['sleigh', 'cat']) {
    assert.equal(ui.find(tree, `agy-sb-style-${excluded}`), null, `侧栏预览不重复展示输入框专属 ${excluded}`);
  }

  const prism = ui.find(tree, 'agy-sb-style-prism'), silk = ui.find(tree, 'agy-sb-style-silk');
  assert.equal(prism.props['aria-pressed'], true);
  assert.equal(silk.props['aria-pressed'], false);
  prism.props.onClick();
  assert.deepEqual(changes, [], '点当前样式不重复写入');
  silk.props.onClick();
  assert.deepEqual(changes, [{ sidebarBeamStyle: 'silk' }]);

  const palette = ui.find(tree, 'agy-sb-palette-select');
  assert.equal(palette.props.value, 'aurora');
  palette.props.onChange({ target: { value: 'gemini' } });
  assert.deepEqual(changes.at(-1), { sidebarBeamPalette: 'gemini' });
  const paletteOptions = ui.findAll(palette, n => n.type === 'option').map(n => n.props.value);
  assert.deepEqual(paletteOptions, ['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald', 'crimson'], '配色可选七套');
  assert.ok(ui.find(tree, 'agy-setting-row-sidebarStatusPill'));
  ui.dispose();

  const off = createOverviewHarness(null, { language: 'zh-CN', sidebarBeam: false }, {});
  const offTree = off.renderSettings();
  assert.equal(off.find(offTree, 'agy-sb-preview'), null, '关闭流光时不显示预览与子选项');
  assert.equal(off.find(offTree, 'agy-sb-palette-select'), null);
  off.dispose();
});

test('设置页输入框流光：预览卡展示九种实时动效，点击示例卡切换，与侧栏各自独立', () => {
  const changes = [];
  const ui = createOverviewHarness(null, {
    language: 'zh-CN',
    sidebarBeam: true, sidebarBeamStyle: 'silk', sidebarBeamPalette: 'aurora',
    composerBeam: true, composerBeamStyle: 'prism', composerBeamPalette: 'gemini'
  }, { onChange: patch => changes.push(JSON.parse(JSON.stringify(patch))) });
  const tree = ui.renderSettings();

  const preview = ui.find(tree, 'agy-cb-preview');
  assert.ok(preview, '输入框动效预览卡存在');
  const text = ui.collectText(preview);
  assert.ok(text.includes('输入框流光'));
  assert.equal(ui.collectText(ui.find(tree, 'agy-cb-active-label')), '液态棱镜 / Gemini');
  for (const [id, label] of [
    ['prism', '液态棱镜'], ['silk', '丝绸极光'], ['comet', '非对称彗星'],
    ['orbit', '交汇脉冲'], ['frost', '冰晶霜纹'], ['chrome', '液态水银'], ['sleigh', '圣诞雪橇'], ['cat', '巡边小猫'], ['firefly', '星萤漫游']
  ]) {
    assert.ok(text.includes(`${label} / Gemini`), `预览卡显示 ${label}`);
    assert.ok(ui.find(tree, `agy-cb-style-${id}`), `预览卡包含 ${id} 按钮`);
  }

  const prism = ui.find(tree, 'agy-cb-style-prism'), chrome = ui.find(tree, 'agy-cb-style-chrome');
  assert.equal(prism.props['aria-pressed'], true);
  assert.equal(chrome.props['aria-pressed'], false);
  prism.props.onClick();
  assert.deepEqual(changes, [], '点当前样式不重复写入');
  chrome.props.onClick();
  assert.deepEqual(changes.at(-1), { composerBeamStyle: 'chrome' }, '只写输入框动效');

  const paletteSelect = ui.find(tree, 'agy-cb-palette-select');
  assert.ok(paletteSelect, '输入框配色选择存在');
  assert.equal(paletteSelect.props.value, 'gemini', '读取输入框自己的配色');
  paletteSelect.props.onChange({ target: { value: 'ocean' } });
  assert.deepEqual(changes.at(-1), { composerBeamPalette: 'ocean' }, '只写输入框配色');
  assert.deepEqual(ui.findAll(paletteSelect, n => n.type === 'option').map(n => n.props.value), ['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald', 'crimson']);

  // 侧栏控件不受输入框设置影响
  const sidebarPalette = ui.find(tree, 'agy-sb-palette-select');
  assert.equal(sidebarPalette.props.value, 'aurora');
  assert.equal(ui.find(tree, 'agy-sb-style-silk').props['aria-pressed'], true);
  ui.dispose();

  const off = createOverviewHarness(null, { language: 'zh-CN', composerBeam: false }, {});
  const offTree = off.renderSettings();
  assert.equal(off.find(offTree, 'agy-cb-preview'), null, '关闭输入框流光时不显示预览与子选项');
  assert.equal(off.find(offTree, 'agy-cb-palette-select'), null);
  off.dispose();
});

test('StatusCard 估算还能聊几轮：取最后一次压缩后的每轮增量中位数，样本不足不估算', () => {
  const turn = (contextTokens, extra = {}) => ({ contextTokens, ...extra });
  const render = (turns, contextWindow = { usedTokens: 400000, maxTokens: 500000, usedPercent: 80 }) => {
    const state = { conversationId: 'c1', contextWindow, telemetry: {}, turns };
    const ui = createOverviewHarness(null, { language: 'zh-CN' }, { state, adapter: {} });
    const tree = ui.renderStatusCard({ data: state });
    const node = ui.find(tree, 'agy-status-turns-left');
    const out = node ? { text: ui.collectText(node), tip: node.props['data-pt-tip'] } : null;
    ui.dispose();
    return out;
  };
  // 增量 30K、20K、200K（离群）、25K → 中位数 27.5K；剩余 100K → 3 轮
  const steady = render([turn(100000), turn(130000), turn(150000), turn(350000), turn(375000)]);
  assert.equal(steady.text, '约还能聊 3 轮');
  assert.match(steady.tip, /按最近 4 轮每轮增长的中位数 /);
  // 压缩前的历史不参与：压缩后只有 1 个增量 → 不估算
  assert.equal(render([turn(100000), turn(300000), turn(450000), turn(80000, { isCompactionTurn: true }), turn(90000), turn(120000)]), null);
  // 剩余不足一轮
  assert.equal(render([turn(400000), turn(440000), turn(480000)], { usedTokens: 495000, maxTokens: 500000, usedPercent: 99 }).text, '即将触发压缩');
  // 窗口上限未知不估算
  assert.equal(render([turn(1), turn(2), turn(3)], { usedTokens: 3, maxTokens: null, usedPercent: null }), null);
});

test('StatusCard 复制摘要：输出 Markdown，含会话、上下文、速度与额度', async () => {
  const writes = [];
  const state = { conversationId: 'conv-xyz', contextWindow: { usedTokens: 250000, maxTokens: 500000, usedPercent: 50 }, telemetry: { latestTps: 88.2, tps: 120.5, cacheHitPercent: 93.1 }, turns: [] };
  const ui = createOverviewHarness(null, { language: 'zh-CN' }, {
    state, adapter: {},
    contextOverrides: { navigator: { clipboard: { writeText: async value => { writes.push(value); } } } }
  });
  let tree = ui.renderStatusCard({ data: state });
  ui.find(tree, 'agy-status-copy-summary').props.onClick();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(writes.length, 1);
  const lines = writes[0].split('\n');
  assert.equal(lines[0], '**agy-tools 状态**');
  assert.equal(lines[1], '- 会话：`conv-xyz`');
  assert.match(lines[2], /^- 上下文：剩余 50%（已用 .+ \/ .+）$/);
  assert.equal(lines[3], '- 速度：88.2 tok/s（均值 120.5 · 缓存 93.1%）');
  assert.equal(lines[4], '- 5 小时：暂无数据');
  assert.equal(lines[5], '- 每周：暂无数据');
  tree = ui.renderStatusCard({ data: state });
  assert.equal(ui.collectText(ui.find(tree, 'agy-status-copy-summary')).trim(), '已复制');
  assert.equal(ui.collectText(ui.find(tree, 'agy-status-copy')).trim(), '复制', '两个复制按钮的反馈互不影响');
  ui.dispose();
});
