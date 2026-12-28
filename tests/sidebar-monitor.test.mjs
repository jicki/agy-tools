import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../lib/native-sidebar-monitor.js', import.meta.url), 'utf8')
  .replaceAll('export const', 'const')
  .replaceAll('export function', 'function');

function element(tag = 'span') {
  const attrs = new Map();
  const el = {
    tagName: tag,
    className: '',
    textContent: '',
    isConnected: false,
    children: [],
    parent: null,
    dataset: {},
    style: {},
    setAttribute(name, value) { attrs.set(name, String(value)); },
    getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
    removeAttribute(name) { attrs.delete(name); },
    hasAttribute(name) { return attrs.has(name); },
    append(child) { child.parent = el; child.isConnected = true; el.children.push(child); },
    appendChild(child) { el.append(child); },
    insertBefore(child, before) {
      child.parent = el;
      child.isConnected = true;
      const index = el.children.indexOf(before);
      if (index < 0) el.children.push(child);
      else el.children.splice(index, 0, child);
    },
    remove() {
      if (el.parent) {
        const index = el.parent.children.indexOf(el);
        if (index >= 0) el.parent.children.splice(index, 1);
        el.parent = null;
      }
      el.isConnected = false;
    },
    querySelector(selector) {
      const name = selector.startsWith('.') ? selector.slice(1) : '';
      return el.children.find(child => child.className === name) || null;
    },
    querySelectorAll() { return []; },
  };
  return el;
}

function row(id) {
  const el = element('div');
  el.setAttribute('data-testid', 'conversation-row-sidebar');
  el.setAttribute('data-cascade-id', id);
  return el;
}

function makeDoc(rows) {
  const documentElement = element('html');
  const head = element('head');
  return {
    documentElement,
    head,
    hidden: false,
    createElement: tag => element(tag),
    querySelectorAll: selector => (selector === '[data-testid="conversation-row-sidebar"]' ? rows : []),
    querySelector: () => null,
    hasFocus: () => true,
  };
}

function load(doc, adapter, options = {}) {
  const timers = { created: [], cleared: [] };
  const context = vm.createContext({
    document: doc,
    setInterval(fn, ms) {
      const id = timers.created.length + 1;
      timers.created.push({ id, fn, ms });
      return id;
    },
    clearInterval(id) { timers.cleared.push(id); },
    console,
  });
  vm.runInContext(`${code}\nglobalThis.createSidebarMonitor = createSidebarMonitor;`, context);
  const monitor = context.createSidebarMonitor({
    adapter,
    options: () => options.settings || { enabled: true, sidebarBeam: true },
    activeId: () => 'active',
    focused: () => true,
    matchMedia: options.matchMedia,
  });
  return { monitor, timers };
}

test('运行中的侧栏行获得标记与扫光节点，运行结束后清除', () => {
  const runningRow = row('c1');
  let items = [{ id: 'c1', status: 'running', title: 'a', activeSubagents: 0 }];
  const adapter = {
    runningConversations: () => items,
    unreadConversations: () => [],
  };
  const doc = makeDoc([runningRow]);
  const { monitor, timers } = load(doc, adapter);
  assert.equal(timers.created.length, 1);
  assert.equal(timers.created[0].ms, 1000);
  assert.equal(runningRow.getAttribute('data-agy-sb-running'), 'true');
  assert.equal(runningRow.getAttribute('data-agy-sb-tone'), null);
  assert.ok(runningRow.querySelector('.agy-sb-beam'));
  assert.equal(doc.documentElement.getAttribute('data-agy-sb-hide-spinner'), 'true');

  items = [];
  monitor.sync();
  assert.equal(runningRow.getAttribute('data-agy-sb-running'), null);
  assert.equal(runningRow.querySelector('.agy-sb-beam'), null);
  monitor.dispose();
});

test('等待确认的运行会话转琥珀色标记', () => {
  const waitingRow = row('c1');
  const adapter = {
    runningConversations: () => [{ id: 'c1', status: 'waiting', title: 'a', activeSubagents: 1 }],
    unreadConversations: () => [],
  };
  const { monitor } = load(makeDoc([waitingRow]), adapter);
  assert.equal(waitingRow.getAttribute('data-agy-sb-running'), 'true');
  assert.equal(waitingRow.getAttribute('data-agy-sb-tone'), 'waiting');
  monitor.dispose();
});

test('未读会话只显示圆点，不显示数字或扫光', () => {
  const unreadRow = row('c2');
  const adapter = {
    runningConversations: () => [],
    unreadConversations: () => [{ id: 'c2', status: 'unread' }],
  };
  const { monitor } = load(makeDoc([unreadRow]), adapter);
  assert.equal(unreadRow.getAttribute('data-agy-sb-unread'), 'true');
  assert.ok(unreadRow.querySelector('.agy-sb-dot'));
  assert.equal(unreadRow.querySelector('.agy-sb-beam'), null);
  assert.equal(unreadRow.textContent, '');
  monitor.dispose();
});

test('侧栏流光开关关闭时清空所有装饰', () => {
  const runningRow = row('c1');
  const adapter = {
    runningConversations: () => [{ id: 'c1', status: 'running' }],
    unreadConversations: () => [],
  };
  let settings = { enabled: true, sidebarBeam: true };
  const doc = makeDoc([runningRow]);
  const timers = { created: [], cleared: [] };
  const context = vm.createContext({
    document: doc,
    setInterval(fn, ms) { timers.created.push({ fn, ms }); return timers.created.length; },
    clearInterval(id) { timers.cleared.push(id); },
    console,
  });
  vm.runInContext(`${code}\nglobalThis.createSidebarMonitor = createSidebarMonitor;`, context);
  const monitor = context.createSidebarMonitor({ adapter, options: () => settings, activeId: () => 'active' });
  assert.equal(runningRow.getAttribute('data-agy-sb-running'), 'true');
  settings = { enabled: true, sidebarBeam: false };
  monitor.sync();
  assert.equal(runningRow.getAttribute('data-agy-sb-running'), null);
  assert.equal(runningRow.querySelector('.agy-sb-beam'), null);
  monitor.dispose();
});

test('reduced-motion 下只标记状态，不创建动画节点', () => {
  const runningRow = row('c1');
  const adapter = {
    runningConversations: () => [{ id: 'c1', status: 'running' }],
    unreadConversations: () => [],
  };
  const { monitor } = load(makeDoc([runningRow]), adapter, {
    matchMedia: () => ({ matches: true }),
  });
  assert.equal(runningRow.getAttribute('data-agy-sb-running'), 'true');
  assert.equal(runningRow.querySelector('.agy-sb-beam'), null);
  monitor.dispose();
});

test('dispose 清除属性、节点、样式表、定时器与根属性', () => {
  const runningRow = row('c1');
  const unreadRow = row('c2');
  const adapter = {
    runningConversations: () => [{ id: 'c1', status: 'running' }],
    unreadConversations: () => [{ id: 'c2' }],
  };
  const doc = makeDoc([runningRow, unreadRow]);
  const { monitor, timers } = load(doc, adapter);
  assert.equal(doc.head.children.length, 1);
  monitor.dispose();
  assert.equal(runningRow.getAttribute('data-agy-sb-running'), null);
  assert.equal(unreadRow.getAttribute('data-agy-sb-unread'), null);
  assert.equal(runningRow.querySelector('.agy-sb-beam'), null);
  assert.equal(unreadRow.querySelector('.agy-sb-dot'), null);
  assert.equal(doc.head.children.length, 0);
  assert.equal(doc.documentElement.getAttribute('data-agy-sb-hide-spinner'), null);
  assert.deepEqual(timers.cleared, [1]);
});

// 带标题容器的行：标签应挂在标题所在的容器末尾
function titledRow(id) {
  const el = row(id);
  const host = element('div');
  const title = element('span');
  title.className = 'truncate';
  title.parentElement = host;
  host.append(title);
  el.append(host);
  const base = el.querySelector;
  el.querySelector = selector => (selector === '.truncate' ? title : base(selector));
  return { el, host };
}

test('动效与配色写到行属性上，非法值回落默认', () => {
  const r = row('c1');
  const adapter = { runningConversations: () => [{ id: 'c1', status: 'running' }], unreadConversations: () => [] };
  const settings = { enabled: true, sidebarBeam: true, sidebarBeamStyle: 'silk', sidebarBeamPalette: 'aurora' };
  const { monitor } = load(makeDoc([r]), adapter, { settings });
  assert.equal(r.getAttribute('data-agy-sb-style'), 'silk');
  assert.equal(r.getAttribute('data-agy-sb-palette'), 'aurora');
  Object.assign(settings, { sidebarBeamStyle: 'halo', sidebarBeamPalette: 'neon' });
  monitor.sync();
  assert.equal(r.getAttribute('data-agy-sb-style'), 'prism');
  assert.equal(r.getAttribute('data-agy-sb-palette'), 'gemini');
  monitor.dispose();
  assert.equal(r.getAttribute('data-agy-sb-style'), null, 'dispose 清掉样式属性');
});

test('状态标签：运行中/待确认随状态切换，关闭开关或结束运行后移除', () => {
  const { el, host } = titledRow('c1');
  let status = 'running';
  const adapter = { runningConversations: () => status ? [{ id: 'c1', status }] : [], unreadConversations: () => [] };
  const settings = { enabled: true, sidebarBeam: true };
  const { monitor } = load(makeDoc([el]), adapter, { settings });
  const pill = () => host.children.find(c => c.className === 'agy-sb-pill') || null;
  assert.equal(pill()?.textContent, '运行中');
  assert.equal(pill().getAttribute('data-tone'), 'running');
  assert.equal(host.children.at(-1), pill(), '标签在标题之后');

  status = 'waiting';
  monitor.sync();
  assert.equal(pill().textContent, '待确认');
  assert.equal(pill().getAttribute('data-tone'), 'waiting');
  assert.equal(host.children.filter(c => c.className === 'agy-sb-pill').length, 1, '不重复插入');

  settings.sidebarStatusPill = false;
  monitor.sync();
  assert.equal(pill(), null);
  assert.equal(el.getAttribute('data-agy-sb-running'), 'true', '关闭标签不影响动效');

  settings.sidebarStatusPill = true;
  monitor.sync();
  assert.equal(pill()?.textContent, '待确认');
  status = '';
  monitor.sync();
  assert.equal(pill(), null);
  monitor.dispose();
});

test('找不到标题容器时不插标签，避免压住行尾按钮', () => {
  const r = row('c1');
  const adapter = { runningConversations: () => [{ id: 'c1', status: 'running' }], unreadConversations: () => [] };
  const { monitor } = load(makeDoc([r]), adapter);
  assert.equal(r.children.some(c => c.className === 'agy-sb-pill'), false);
  monitor.dispose();
});

test('侧栏七种纯光效、输入框九种动效与七套配色都有样式、标签与合法的三色定义', async () => {
  const mod = await import('../lib/native-sidebar-monitor.js');
  assert.deepEqual([...mod.AGY_SB_STYLES], ['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome', 'firefly']);
  assert.deepEqual([...mod.AGY_CB_STYLES], ['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome', 'sleigh', 'cat', 'firefly']);
  assert.deepEqual([...mod.AGY_SB_PALETTES], ['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald', 'crimson']);
  for (const style of mod.AGY_CB_STYLES) assert.ok(mod.AGY_SB_STYLE_LABELS[style], `${style} 有中文标签`);
  for (const palette of mod.AGY_SB_PALETTES) {
    assert.ok(mod.AGY_SB_PALETTE_LABELS[palette], `${palette} 有标签`);
    const colors = mod.AGY_SB_PALETTE_COLORS[palette];
    assert.equal(colors.length, 3);
    for (const hex of colors) assert.match(hex, /^#[0-9A-F]{6}$/i);
    assert.ok(mod.AGY_SB_STYLE.includes(`[data-agy-sb-palette="${palette}"]{--agy-sb-c1:${colors[0]}`), `${palette} 的变量已写入样式`);
  }
  for (const key of ['agy-sb-prism', 'agy-sb-silk', 'agy-sb-comet', 'agy-sb-orbit-fwd', 'agy-sb-orbit-rev', 'agy-sb-frost', 'agy-sb-chrome', 'agy-sb-firefly']) {
    assert.ok(mod.AGY_SB_STYLE.includes(`@keyframes ${key}`), `${key} 动画存在`);
  }
  for (const style of ['silk', 'comet', 'orbit', 'frost', 'chrome', 'firefly']) {
    assert.ok(mod.AGY_SB_STYLE.includes(`[data-agy-sb-style="${style}"]`), `${style} 有专属规则`);
  }
  assert.equal(mod.resolveSidebarStyle('chrome'), 'chrome');
  assert.equal(mod.resolveSidebarStyle('firefly'), 'firefly');
  assert.equal(mod.resolveSidebarStyle('sleigh'), 'prism');
  assert.equal(mod.resolveSidebarStyle('cat'), 'prism');
  assert.equal(mod.resolveComposerStyle('sleigh'), 'sleigh');
  assert.equal(mod.resolveComposerStyle('cat'), 'cat');
  assert.equal(mod.resolveComposerStyle('firefly'), 'firefly');
  assert.equal(mod.resolveSidebarPalette('emerald'), 'emerald');
  assert.equal(mod.resolveSidebarPalette('crimson'), 'crimson');
  assert.equal(mod.resolveSidebarStyle('halo'), 'prism');
  assert.equal(mod.resolveSidebarStyle('sweep'), 'prism');
  assert.equal(mod.resolveSidebarPalette('neon'), 'gemini');
});

test('悬停宿主行时状态标签让位，避免被归档 / 更多按钮压住', async () => {
  const { AGY_SB_STYLE } = await import('../lib/native-sidebar-monitor.js');
  assert.ok(
    AGY_SB_STYLE.includes('[data-testid="conversation-row-sidebar"]:hover .agy-sb-pill{visibility:hidden}'),
    '用 visibility 隐藏标签：不改变行宽，悬停时标题不会跳动'
  );
});

test('文档隐藏时定时轮询跳过扫描，恢复可见后立即同步', () => {
  const runningRow = row('c1');
  let queryCalls = 0;
  const adapter = {
    runningConversations() { queryCalls += 1; return [{ id: 'c1', status: 'running' }]; },
    unreadConversations: () => [],
  };
  const listeners = new Map();
  const doc = makeDoc([runningRow]);
  doc.addEventListener = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
  };
  doc.removeEventListener = (name, fn) => { listeners.get(name)?.delete(fn); };

  const { monitor, timers } = load(doc, adapter);
  assert.equal(queryCalls, 1, '初始化同步一次');

  doc.hidden = true;
  timers.created[0].fn();
  assert.equal(queryCalls, 1, '文档隐藏期间定时器不执行扫描');

  doc.hidden = false;
  for (const fn of listeners.get('visibilitychange') || []) fn();
  assert.equal(queryCalls, 2, '恢复可见后立即同步');

  monitor.dispose();
  assert.equal(listeners.get('visibilitychange')?.size || 0, 0, 'dispose 解绑 visibilitychange');
});
