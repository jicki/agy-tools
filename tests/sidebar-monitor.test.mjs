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
