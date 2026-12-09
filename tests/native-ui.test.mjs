import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { resolveCurrentAccount } from '../lib/account-helpers.mjs';
import { sendHostReply } from '../lib/native-host.mjs';
const getLocalePack = () => null;
const toZhTw = s => s;
const SUPPORTED_LANGUAGES = ['zh-CN'];

const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');

function page(ready = false) {
  const callbacks = new Map();
  const nodes = [];
  const node = () => ({
    dataset: {}, isConnected: false,
    append(child) { child.isConnected = true; },
    setAttribute() {}, addEventListener() {}, remove() { this.isConnected = false; }
  });
  const attrs = new Set();
  const document = {
    readyState: ready ? 'complete' : 'loading',
    head: ready ? node() : null, body: ready ? node() : null,
    documentElement: { toggleAttribute(name, force) { if (force === undefined ? !attrs.has(name) : force) attrs.add(name); else attrs.delete(name); }, removeAttribute(name) { attrs.delete(name); }, hasAttribute(name) { return attrs.has(name); } },
    createElement() { const element = node(); nodes.push(element); return element; },
    addEventListener(event, callback) { if (!callbacks.has(event)) callbacks.set(event, []); callbacks.get(event).push(callback); },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  const context = vm.createContext({
    document, location: { pathname: '/' }, AbortController,
    React: { createElement() { return {}; } }, ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } }, HC() {},
    __agyNativeAdapter: { wrap() {} }, __agyAccounts: { resolveCurrentAccount },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  return { context, document, nodes, callbacks, node };
}

test('new-document injection waits for head and body and initializes exactly once', () => {
  const p = page();
  vm.runInContext(source, p.context);
  vm.runInContext(source, p.context);
  assert.equal(p.nodes.length, 0);
  assert.equal(p.context.__agyPowertools, undefined);
  assert.equal(p.callbacks.get('DOMContentLoaded').length, 1);
  p.document.head = p.node(); p.document.body = p.node();
  p.callbacks.get('DOMContentLoaded')[0]();
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  assert.equal(p.context.__agyPowertoolsPending, undefined);
  assert.equal(p.nodes.length, 1);
  vm.runInContext(source, p.context);
  assert.equal(p.nodes.length, 1);
});

test('already-loaded injection initializes without waiting and disposes cleanly', () => {
  const p = page(true);
  vm.runInContext(source, p.context);
  assert.equal(p.callbacks.has('DOMContentLoaded'), false);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-keep-outline'), true);
  p.context.__agyPowertools.dispose();
  assert.equal(p.context.__agyPowertools, undefined);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-keep-outline'), false);
  assert.ok(p.nodes.every(n => !n.isConnected));
});

function fontPage(initial = {}) {
  const p = page(true), properties = new Map(), writes = [];
  let env, stored = { enabled: true, customFont: '', ...initial };
  p.document.documentElement.style = { setProperty: (k, v) => properties.set(k, v), removeProperty: k => properties.delete(k) };
  const create = p.document.createElement;
  p.document.createElement = tag => {
    if (tag !== 'canvas') return create(tag);
    return { getContext: () => ({
      font: '',
      measureText() {
        // 首个等宽基准恰好同宽，第二个基准仍能识别已安装字体。
        return { width: this.font.includes('"Maple Mono NF CN"') ? 100 : this.font.includes('serif') ? 80 : 100 };
      }
    }) };
  };
  vm.runInContext(readFileSync(new URL('../lib/native-fonts.js', import.meta.url),'utf8'), p.context);
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyInitialSettings = stored;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.set') { writes.push(req.settings); stored = { ...stored, ...req.settings }; }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, req.method.startsWith('settings.') ? stored : {}));
  };
  vm.runInContext(source, p.context);
  return { ...p, properties, writes, env, setStored: patch => { stored = { ...stored, ...patch }; } };
}

test('multi-pane conversations with multiple composers stay healthy without triggering reload loops', () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-1';
  const renderedRings = [];
  p.context.ReactDOM = { createRoot(mount) { renderedRings.push(mount); return { render() {}, unmount() {} }; } };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const makeComposerTrigger = () => {
    const parent = { insertBefore(child) { child.isConnected = true; } };
    return { isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? {} : null };
  };
  const twoTriggers = [makeComposerTrigger(), makeComposerTrigger()];
  let ringNodes = [{}, {}];
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return twoTriggers;
    if (sel === '[data-testid="agy-context-ring-trigger"]') return ringNodes;
    return [];
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true };
  vm.runInContext(source, p.context);
  assert.equal(renderedRings.length, 2);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  p.context.__agyPowertools.dispose();
});

test('side-question and split-pane composers fetch and render independent context and telemetry per cascadeId', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/main-conv';
  const renderedByMount = new Map();
  const mountOrder = [];
  p.context.React = { createElement: (type, props, ...children) => ({ type, props, children }) };
  p.context.ReactDOM = {
    createRoot(mount) {
      mountOrder.push(mount);
      return {
        render(el) { renderedByMount.set(mount, el); },
        unmount() {}
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const makeComposerTrigger = cid => {
    const parent = { insertBefore(child) { child.isConnected = true; } };
    const card = { cid };
    return { cid, isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? card : null };
  };
  const mainTrigger = makeComposerTrigger('main-conv');
  const btwTrigger = makeComposerTrigger('btw-conv');
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  const stateRequests = [];
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true }));
      return;
    }
    if (req.method === 'state') {
      stateRequests.push(req.conversationId);
      const reply = req.conversationId === 'btw-conv'
        ? { conversationId: 'btw-conv', contextWindow: { usedPercent: 80.4, usedTokens: 632000, maxTokens: 786432, categories: [] }, telemetry: { tps: 38, latestTps: 60.4 }, turns: [], requests: [] }
        : { conversationId: 'main-conv', contextWindow: { usedPercent: 78.2, usedTokens: 615000, maxTokens: 786432, categories: [] }, telemetry: { tps: 38, latestTps: 51.7 }, turns: [], requests: [] };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, reply));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [mainTrigger, btwTrigger];
    if (sel === '[data-testid="agy-context-ring-trigger"]') return [{}, {}];
    return [];
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));
  assert.ok(stateRequests.includes('main-conv'));
  assert.ok(stateRequests.includes('btw-conv'));
  assert.equal(mountOrder.length, 2);
  const mainData = renderedByMount.get(mountOrder[0])?.props?.data;
  const btwData = renderedByMount.get(mountOrder[1])?.props?.data;
  assert.equal(mainData?.conversationId, 'main-conv');
  assert.equal(mainData?.contextWindow?.usedPercent, 78.2);
  assert.equal(btwData?.conversationId, 'btw-conv');
  assert.equal(btwData?.contextWindow?.usedPercent, 80.4);
  assert.equal(btwData?.telemetry?.latestTps, 60.4);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  p.context.__agyPowertools.dispose();
});

test('renderRoot does not repeatedly call insertBefore when before equals existing mount', () => {
  const p = page(true);
  let insertCount = 0;
  const link = { isConnected: true, nextSibling: null };
  const parent = {
    insertBefore(node) {
      insertCount++;
      node.isConnected = true;
      link.nextSibling = node;
    }
  };
  link.parentElement = parent;
  let observerCb = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  let scheduled = null;
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p.document.querySelector = sel => sel === 'a[href="/customizations"]' ? link : null;
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);
  assert.equal(insertCount, 1);
  // Trigger a second mount cycle after link.nextSibling points to entry.mount
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.equal(insertCount, 1);
  p.context.__agyPowertools.dispose();
});

test('Powertools sidebar entry repositions after /customizations once /customizations mounts later', () => {
  const p = page(true);
  const children = [];
  const syncSiblings = () => {
    for (let i = 0; i < children.length; i++) children[i].nextSibling = children[i + 1] || null;
  };
  let insertCount = 0;
  const navContainer = {
    isConnected: true,
    insertBefore(node, before) {
      insertCount++;
      const existingIdx = children.indexOf(node);
      if (existingIdx >= 0) children.splice(existingIdx, 1);
      node.isConnected = true;
      if (before && children.includes(before)) children.splice(children.indexOf(before), 0, node);
      else children.push(node);
      syncSiblings();
    }
  };
  const newChat = { id: 'new-chat', isConnected: true, parentElement: navContainer, nextSibling: null };
  children.push(newChat);
  let custLink = null;
  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p.document.querySelector = sel => {
    if (sel === 'a[href="/customizations"]') return custLink;
    if (sel === '[data-testid="sidebar-navigation-items"]') return navContainer;
    return null;
  };
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);
  assert.equal(children.length, 2);
  assert.equal(children[1].dataset.agyPowertoolsRoot, 'management');

  // Now native React mounts Automations and Customizations after Powertools
  const automations = { id: 'auto', isConnected: true, parentElement: navContainer, nextSibling: null };
  custLink = { id: 'cust', isConnected: true, parentElement: navContainer, nextSibling: null };
  children.push(automations, custLink);
  syncSiblings();
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.deepEqual(children.map(c => c.id || c.dataset?.agyPowertoolsRoot), ['new-chat', 'auto', 'cust', 'management']);
  const countAfterMove = insertCount;

  // Next mount tick must be a no-op (no flicker loop)
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.equal(insertCount, countAfterMove);

  p.context.__agyPowertools.dispose();
  assert.equal(children.find(c => c.dataset?.agyPowertoolsRoot === 'management')?.isConnected, false);
});

test('Powertools sidebar entry and running group mount into sidebar-navigation-items when /customizations is wrapped in a plugin row (Issue #338)', () => {
  const p = page(true);
  const children = [];
  const rowChildren = [];
  const syncSiblings = list => {
    for (let i = 0; i < list.length; i++) list[i].nextSibling = list[i + 1] || null;
  };
  let insertCount = 0;
  let rowInsertCount = 0;
  const navContainer = {
    id: 'sidebar-nav',
    isConnected: true,
    insertBefore(node, before) {
      insertCount++;
      const existingIdx = children.indexOf(node);
      if (existingIdx >= 0) children.splice(existingIdx, 1);
      node.isConnected = true;
      node.parentElement = navContainer;
      if (before && children.includes(before)) children.splice(children.indexOf(before), 0, node);
      else children.push(node);
      syncSiblings(children);
    }
  };
  const pluginRow = {
    id: 'plugin-row',
    className: 'relative flex items-center',
    isConnected: true,
    parentElement: navContainer,
    nextSibling: null,
    closest(sel) { return sel === '[data-testid="sidebar-navigation-items"]' ? navContainer : null; },
    insertBefore(node, before) {
      rowInsertCount++;
      const existingIdx = rowChildren.indexOf(node);
      if (existingIdx >= 0) rowChildren.splice(existingIdx, 1);
      node.isConnected = true;
      node.parentElement = pluginRow;
      if (before && rowChildren.includes(before)) rowChildren.splice(rowChildren.indexOf(before), 0, node);
      else rowChildren.push(node);
      syncSiblings(rowChildren);
    }
  };
  const newChat = { id: 'new-chat', isConnected: true, parentElement: navContainer, nextSibling: null };
  children.push(newChat);
  syncSiblings(children);
  let navIdentified = true;
  let custLink = null;
  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p.document.querySelector = sel => {
    if (sel === 'a[href="/customizations"]') return custLink;
    if (sel === '[data-testid="sidebar-navigation-items"]' && navIdentified) return navContainer;
    return null;
  };
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);
  assert.deepEqual(
    children.map(c => c.id || c.dataset?.agyPowertoolsRoot),
    ['new-chat', 'management']
  );

  // Antigravity 2.38.0 wraps a[href="/customizations"] inside a horizontal div.group/plugin-row
  custLink = {
    id: 'cust',
    isConnected: true,
    parentElement: pluginRow,
    nextSibling: null,
    closest(sel) { return sel === '[data-testid="sidebar-navigation-items"]' && navIdentified ? navContainer : null; }
  };
  const trailingAction = { id: 'plugin-extra-btn', isConnected: true, parentElement: pluginRow, nextSibling: null };
  rowChildren.push(custLink, trailingAction);
  syncSiblings(rowChildren);
  children.push(pluginRow);
  syncSiblings(children);

  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();

  assert.equal(rowInsertCount, 0);
  assert.deepEqual(rowChildren.map(c => c.id), ['cust', 'plugin-extra-btn']);
  assert.deepEqual(
    children.map(c => c.id || c.dataset?.agyPowertoolsRoot),
    ['new-chat', 'plugin-row', 'management']
  );

  navIdentified = false;
  const stableInserts = insertCount;
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.equal(insertCount, stableInserts);
  assert.equal(rowInsertCount, 0);

  p.context.__agyPowertools.dispose();
  assert.equal(children.find(c => c.dataset?.agyPowertoolsRoot === 'management')?.isConnected, false);
});

test('native-bindings resolves 2.34.0 notification hook without type:"add" and stays optional when absent', () => {
  const bindingsSource = readFileSync(new URL('../lib/native-bindings.js', import.meta.url), 'utf8');
  const makeEnv = (toastHook, jcImpl = null) => {
    const Sy = () => null; Sy.displayName = 'CompactTooltipBaseUi';
    const ctx = vm.createContext({
      React: {},
      createFileRoute: () => opts => opts,
      HC: () => ({ defaultOpen: 1, matchTriggerWidth: 1, disableMobileSheet: 1 }),
      IC: () => ({ startDragTracking: 1, tag: 'popover-trigger-element', asChild: 1 }),
      JC: jcImpl || (() => ({ scrollContainerClassName: 1, arrowNavigable: 1, matchTriggerWidth: 1 })),
      KC: () => ({ asChild: 1, isMobile: 1, setIsOpen: 1 }),
      GC: () => ({ tooltipPlace: 1, secondaryAction: 1, tag: 'main-row-trigger' }),
      Uy: () => ({ paddingClassName: 1, computedAriaLabel: 1, asChild: 1 }),
      XP: () => ({ onCheckedChange: 1, desc: 'aria-describedby', role:"switch" }),
      UP: ({label: a}) => ({ rightElement: a, extraContent: 1, descriptionId: 1 }),
      TP: () => 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border',
      VP: () => ({ headerRight: 1, defaultCollapsed: 1, forceExpanded: 1 }),
      dq: ({name: a}) => ({ cls: 'google-symbols', kind: 'Icon', a }),
      k0: ({trigger: a}) => ({ triggerVisible: a, onCollapseComplete: 1, defaultExpanded: 1 }),
      Sy,
      kT: () => ({ ownsHighlight: 1, onHighlightExit: 1, onSearchQueryChange: 1 }),
      lT: () => ({ asChild: 1, openOnHover: 1, closeDelay: 1, attr: "data-no-drag" }),
      mT: () => ({ collisionBoundary: 1, pad: 1, alignOffset: 1, keepMounted: 1 }),
      nT: () => ({ highlighted: 1, selected: 1, action: 1, description: 1, managedHighlight: 1 }),
      HU: s => s.sourceTrajectoryStepInfo?.stepIndex,
      Kc: x => x,
      resolveFn: () => { const c = Kc(Proto.CascadeConfigSchema, { lookupCustomModelInfo: 1, customModelInfoOverride: 1, checkpointConfig: void 0 }); return c; },
      segmentFn: () => ({ getStepRendererConfig: 1, hasBeenCollapsed: 1, leadingSteps: 1 }),
      menuFn: function m(a,{onRenameClick:b}) { return { b, onRestoreClick: 1, onCreateGroup: 1 }; },
      Proto: { CascadeConfigSchema: {} },
      Wb: x => { const o = Object.create(null); o.$typeName=x.members+'oneof'; return o; },
      IJ: s => { const x = {}; x._dirtyElements=1; x._dirtyLeaves=1; x._parsed=!0; return JSON.parse(s); },
      LN: s => JSON.stringify({ version:1, singleParagraph: s, type:"root" }),
      ...(toastHook ? { kn: toastHook } : {})
    });
    // Ensure resolveFn contains exact matcher literal checkpointConfig=void 0
    vm.runInContext(`resolveFn = function(checkpointConfig=void 0){ const x=Kc(Proto.CascadeConfigSchema, checkpointConfig); return { lookupCustomModelInfo: x, customModelInfoOverride: 1 }; };`, ctx);
    vm.runInContext(bindingsSource, ctx);
    return ctx.__agyResolveNativeBindings([]);
  };

  // 2.34.0 style (action creator Mqa instead of inline type:"add")
  const toast234 = function () { return ({ autoDismissMs: m, plainTextFallback: p, primaryActionLabel: l }) => b.showNotification({ primaryActionLabel: l, autoDismissMs: m, plainTextFallback: p }); };
  const resolved234 = makeEnv(toast234);
  assert.equal(resolved234.names.um, 'kn');
  assert.equal(resolved234.bindings.um, toast234);

  // Absent toast hook degrades gracefully without throwing
  const resolvedNoToast = makeEnv(null);
  assert.equal(resolvedNoToast.bindings.um, undefined);

  // 2.35.0 style JC (scrollContainerClassName removed, keeps arrowNavigable + matchTriggerWidth + collisionAvoidance / contentRef.current=)
  const jc235 = function LQ({ arrowNavigable: l, matchTriggerWidth: k, collisionAvoidance: n }) { const y = { contentRef: {} }; y.contentRef.current = l || k || n; return y; };
  const resolved235 = makeEnv(toast234, jc235);
  assert.equal(resolved235.names.JC, 'JC');
  assert.equal(resolved235.bindings.JC, jc235);

  // Optional native c4 markdown renderer binding (resolves when present, stays undefined cleanly when absent)
  assert.equal(resolved235.bindings.markdown, undefined);
  const makeEnvWithMd = mdComp => {
    const Sy = () => null; Sy.displayName = 'CompactTooltipBaseUi';
    const ctx = vm.createContext({
      React: {},
      createFileRoute: () => opts => opts,
      HC: () => ({ defaultOpen: 1, matchTriggerWidth: 1, disableMobileSheet: 1 }),
      IC: () => ({ startDragTracking: 1, tag: 'popover-trigger-element', asChild: 1 }),
      JC: jc235,
      KC: () => ({ asChild: 1, isMobile: 1, setIsOpen: 1 }),
      GC: () => ({ tooltipPlace: 1, secondaryAction: 1, tag: 'main-row-trigger' }),
      Uy: () => ({ paddingClassName: 1, computedAriaLabel: 1, asChild: 1 }),
      XP: () => ({ onCheckedChange: 1, desc: 'aria-describedby', role:"switch" }),
      UP: ({label: a}) => ({ rightElement: a, extraContent: 1, descriptionId: 1 }),
      TP: () => 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border',
      VP: () => ({ headerRight: 1, defaultCollapsed: 1, forceExpanded: 1 }),
      dq: ({name: a}) => ({ cls: 'google-symbols', kind: 'Icon', a }),
      k0: ({trigger: a}) => ({ triggerVisible: a, onCollapseComplete: 1, defaultExpanded: 1 }),
      Sy,
      kT: () => ({ ownsHighlight: 1, onHighlightExit: 1, onSearchQueryChange: 1 }),
      lT: () => ({ asChild: 1, openOnHover: 1, closeDelay: 1, attr: "data-no-drag" }),
      mT: () => ({ collisionBoundary: 1, pad: 1, alignOffset: 1, keepMounted: 1 }),
      nT: () => ({ highlighted: 1, selected: 1, action: 1, description: 1, managedHighlight: 1 }),
      HU: s => s.sourceTrajectoryStepInfo?.stepIndex,
      Kc: x => x,
      segmentFn: () => ({ getStepRendererConfig: 1, hasBeenCollapsed: 1, leadingSteps: 1 }),
      menuFn: function m(a,{onRenameClick:b}) { return { b, onRestoreClick: 1, onCreateGroup: 1 }; },
      Proto: { CascadeConfigSchema: {} },
      Wb: x => { const o = Object.create(null); o.$typeName=x.members+'oneof'; return o; },
      IJ: s => { const x = {}; x._dirtyElements=1; x._dirtyLeaves=1; x._parsed=!0; return JSON.parse(s); },
      LN: s => JSON.stringify({ version:1, singleParagraph: s, type:"root" }),
      c4: mdComp
    });
    vm.runInContext(`resolveFn = function(checkpointConfig=void 0){ const x=Kc(Proto.CascadeConfigSchema, checkpointConfig); return { lookupCustomModelInfo: x, customModelInfoOverride: 1 }; };`, ctx);
    vm.runInContext(bindingsSource, ctx);
    return ctx.__agyResolveNativeBindings([]);
  };
  const nativeMd = function c4({ markdown, disableBrowserPreview: d = false, latexFeature = true }) { return { plannerResponse: markdown, d, latexFeature }; };
  const resolvedMd = makeEnvWithMd(nativeMd);
  assert.equal(resolvedMd.names.markdown, 'c4');
  assert.equal(resolvedMd.bindings.markdown, nativeMd);
});

test('overview mounts both progress and overviewQuota in stable order without insertBefore ping-pong', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ov';
  const children = [];
  let insertCount = 0;
  const syncSiblings = () => {
    for (let i = 0; i < children.length; i++) children[i].nextSibling = children[i + 1] || null;
  };
  const overview = {
    isConnected: true,
    insertBefore(node, before) {
      insertCount++;
      const idx = children.indexOf(node);
      if (idx >= 0) children.splice(idx, 1);
      node.isConnected = true;
      if (before && children.includes(before)) children.splice(children.indexOf(before), 0, node);
      else children.push(node);
      syncSiblings();
    }
  };
  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, Progress: () => null, OverviewQuota: () => null, dispose() {} });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { enabled: true, progress: true, overviewQuota: true }));
      return;
    }
    if (req.method === 'state') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-ov', turns: [], requests: [], progress: { status: 'complete', tasks: [] } }));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelector = sel => sel === '[data-testid="overview-panel"]' ? overview : null;
  p.context.__agyInitialSettings = { enabled: true, progress: true, overviewQuota: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(children.map(c => c.dataset.agyPowertoolsRoot).join(','), 'progress,overview-quota');
  const stableCount = insertCount;
  // Re-trigger mount cycles multiple times -> zero extra insertBefore mutations
  for (let i = 0; i < 4; i++) {
    observerCb?.([{ target: { closest: () => null } }]);
    scheduled?.();
  }
  assert.equal(insertCount, stableCount);
  p.context.__agyPowertools.dispose();
});

async function quotaRefreshHarness(t, settings = {}) {
  const p = page(true);
  p.context.location.pathname = '/c/conv-turn';
  const intervalCbs = [];
  p.context.setInterval = (cb, ms) => { intervalCbs.push({ cb, ms }); return intervalCbs.length; };
  let env;
  let execState = { conversationId: 'conv-turn', status: 2 };
  let remainingFraction = 0.5;
  let quickPanelOpen = false;
  let pendingSwitch = false;
  let manualSwitch = false;
  const quotaCalls = [];
  const accountCalls = [];
  let fakeNow = 1_795_600_000_000;
  const options = { enabled: true, ...settings };
  const accounts = { activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'alice@example.com' }] };
  p.context.Date = class extends Date {
    static now() { return fakeNow; }
  };
  const querySelector = p.document.querySelector.bind(p.document);
  p.document.querySelector = selector => selector === '[data-testid="agy-titlebar-quick-trigger"][aria-expanded="true"]'
    ? (quickPanelOpen ? {} : null)
    : querySelector(selector);
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = value => { env = value; return { Page: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.executionState = () => execState;
  p.context.__agyNativeAdapter.capabilities = () => ({ email: 'alice@example.com', name: 'Alice' });
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: opts => {
      quotaCalls.push({ ...opts });
      return Promise.resolve({ response: { groups: [{ displayName: 'Gemini Models', buckets: [{ remainingFraction }] }] } });
    }
  });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, options);
      else if (req.method === 'settings.set') p.context.__agyPowertoolsReceive(req.id, Object.assign(options, req.settings));
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-turn', turns: [], requests: [] });
      else if (req.method === 'accounts.list' || req.method === 'accounts.refreshLocalQuotas') p.context.__agyPowertoolsReceive(req.id, { ...accounts, switchPending: pendingSwitch });
      else if (req.method === 'accounts.syncActive') {
        accountCalls.push(req.snapshot);
        const manualSwitchConfirmed = pendingSwitch && manualSwitch;
        pendingSwitch = false;
        p.context.__agyPowertoolsReceive(req.id, { ...accounts, canRecordQuota: true, confirmedQuotaEmail: 'alice@example.com', manualSwitchConfirmed });
      }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = options;
  vm.runInContext(source, p.context);
  t.after(() => p.context.__agyPowertools.dispose());
  const flush = () => new Promise(resolve => setImmediate(resolve));
  await flush();
  return {
    env, quotaCalls, accountCalls, flush,
    advance: ms => { fakeNow += ms; },
    tick: async (ms = 0, running = execState.status === 2) => {
      fakeNow += ms;
      execState = { conversationId: 'conv-turn', status: running ? 2 : 1, notFullyIdle: false };
      intervalCbs.find(interval => interval.ms === 2000).cb();
      await flush();
    },
    openManagement: open => { p.context.location.pathname = open ? '/powertools' : '/c/conv-turn'; },
    openQuickPanel: open => { quickPanelOpen = open; },
    setQuota: fraction => { remainingFraction = fraction; },
    startSwitch: async manual => { pendingSwitch = true; manualSwitch = manual; await env.loadAccounts(); }
  };
}

test('periodic and turn-finish quota sync read the cache with a 15-second turn-finish gap', async t => {
  const quota = await quotaRefreshHarness(t, { composerQuota: true });
  assert.deepEqual(quota.quotaCalls, [{}]);
  await quota.tick(14_999, false);
  assert.deepEqual(quota.quotaCalls, [{}]);
  await quota.tick(0, true);
  await quota.tick(1, false);
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  await quota.tick(180_000);
  assert.deepEqual(quota.quotaCalls, [{}, {}, {}]);
});

test('idle quota polling starts and stops with management and QuickPopover visibility', async t => {
  const quota = await quotaRefreshHarness(t, { overviewQuota: false, quickOverview: true });
  await quota.tick(180_000, false);
  assert.deepEqual(quota.quotaCalls, []);
  quota.openManagement(true);
  await quota.tick();
  assert.deepEqual(quota.quotaCalls, [{}]);
  quota.openManagement(false);
  await quota.tick(60_000);
  assert.deepEqual(quota.quotaCalls, [{}]);
  quota.openQuickPanel(true);
  await quota.tick();
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  quota.openQuickPanel(false);
  await quota.tick(60_000);
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
});

test('dashboard loads read the cache and manual quota refreshes share a 30-second cooldown', async t => {
  const quota = await quotaRefreshHarness(t);
  await quota.env.loadDashboard(false);
  await quota.flush();
  quota.advance(180_000);
  await quota.env.loadDashboard(false);
  await quota.flush();
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  await quota.env.loadDashboard(true);
  await quota.flush();
  quota.advance(29_999);
  await quota.env.loadDashboard(true);
  await quota.flush();
  quota.advance(1);
  await quota.env.loadDashboard(true);
  await quota.flush();
  assert.deepEqual(quota.quotaCalls, [{}, {}, { forceRefresh: true }, {}, { forceRefresh: true }]);
});

test('quickOverview mounts left of titlebar-more-actions, falls back to overview/aux toggles, and unmounts when disabled', async () => {
  const makeTitlebarEnv = (selectors) => {
    const p = page(true);
    const mounts = [];
    let unmounted = 0;
    const parent = {
      children: [],
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.isConnected = true;
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        for (let i = 0; i < this.children.length; i++) this.children[i].nextSibling = this.children[i + 1] || null;
        mounts.push({ node, before });
      }
    };
    const anchors = {};
    for (const key of ['more', 'overview', 'aux']) {
      anchors[key] = { id: key, isConnected: true, parentElement: parent, nextSibling: null };
      if (selectors[key]) parent.children.push(anchors[key]);
    }
    for (let i = 0; i < parent.children.length; i++) parent.children[i].nextSibling = parent.children[i + 1] || null;
    p.context.ReactDOM = { createRoot() { return { render() {}, unmount() { unmounted++; } }; } };
    p.context.__agyNativeAdapter.installPage = () => true;
    let capturedEnv = null;
    p.context.__agyPanels = env => {
      capturedEnv = env;
      return { Page: () => null, Sidebar: () => null, QuickPopover: () => null, dispose() {} };
    };
    p.document.querySelector = sel => {
      if (sel === '[data-testid="titlebar-more-actions"]' && selectors.more) return anchors.more;
      if (sel === '[data-testid="toggle-overview-panel"]' && selectors.overview) return anchors.overview;
      if (sel === '[data-testid="toggle-aux-sidebar"]' && selectors.aux) return anchors.aux;
      return null;
    };
    return { p, mounts, anchors, parent, getUnmounted: () => unmounted, getEnv: () => capturedEnv };
  };

  const primary = makeTitlebarEnv({ more: true, overview: true, aux: true });
  let currentSettings = { enabled: true, quickOverview: true };
  primary.p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.set') {
        currentSettings = { ...currentSettings, ...req.settings };
        primary.p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else if (req.method === 'settings.get') {
        primary.p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else {
        primary.p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  primary.p.context.__agyInitialSettings = { enabled: true, quickOverview: true };
  vm.runInContext(source, primary.p.context);
  assert.equal(primary.mounts.length, 1);
  assert.equal(primary.mounts[0].node.dataset.agyPowertoolsRoot, 'titlebar-quick');
  assert.equal(primary.mounts[0].before, primary.anchors.more);

  await primary.getEnv().change({ quickOverview: false });
  assert.equal(primary.getUnmounted(), 1);
  primary.p.context.__agyPowertools.dispose();

  const fallback = makeTitlebarEnv({ more: false, overview: false, aux: true });
  fallback.p.context.__agyInitialSettings = { enabled: true, quickOverview: true };
  vm.runInContext(source, fallback.p.context);
  assert.equal(fallback.mounts.length, 1);
  assert.equal(fallback.mounts[0].before, fallback.anchors.aux);
  fallback.p.context.__agyPowertools.dispose();
});

test('long-conversation mount skips redundant document style writes, skips unchanged root renders, and defers during IME/touch', async () => {
  const p = page(true);
  let styleWrites = 0;
  const styleProps = new Map();
  p.document.documentElement.toggleAttribute = (name, on) => { styleWrites++; styleProps.set(name, on); };
  let renderCount = 0;
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const modelParent = { children: [], isConnected: true, insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const modelTrigger = { isConnected: true, parentElement: modelParent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? {} : null };
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [modelTrigger] : [];
  p.context.location.pathname = '/c/conv-perf-1';
  p.context.ReactDOM = { createRoot() { return { render() { renderCount++; }, unmount() {} }; } };
  let observerCb = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  const timers = [];
  p.context.setTimeout = (fn, delay) => { const entry = { fn, delay, cleared: false }; timers.push(entry); return entry; };
  p.context.clearTimeout = entry => { if (entry) entry.cleared = true; };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, p.context.__agyInitialSettings);
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-perf-1', turns: [{ turnNumber: 1, status: 'complete' }], contextWindow: {} });
      else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const writesAfterBoot = styleWrites;
  const rendersAfterBoot = renderCount;
  assert.ok(writesAfterBoot > 0);
  assert.ok(rendersAfterBoot >= 1);

  // Mutations inside [contenteditable], [data-markdown-root], or [data-agy-ext-root] (plus direct [data-agy-ext-root] childList nodes) should be ignored completely
  const timersBefore = timers.length;
  observerCb([{ target: { closest: sel => sel.includes('[contenteditable]') ? {} : null } }]);
  observerCb([{ target: { closest: sel => sel.includes('[data-markdown-root]') ? {} : null } }]);
  observerCb([{ target: { closest: sel => sel.includes('[data-agy-ext-root]') ? {} : null } }]);
  observerCb([{ type: 'childList', target: { closest: () => null }, addedNodes: [{ nodeType: 1, matches: sel => sel.includes('[data-agy-ext-root]') }], removedNodes: [] }]);
  observerCb([{ type: 'childList', target: { closest: () => null }, addedNodes: [], removedNodes: [{ nodeType: 1, matches: sel => sel.includes('[data-agy-ext-root]') }] }]);
  assert.equal(timers.length, timersBefore);

  // During active IME composition, non-ignored mutations defer mount until compositionend
  const compStart = p.callbacks.get('compositionstart')?.[0];
  const compEnd = p.callbacks.get('compositionend')?.[0];
  assert.ok(compStart && compEnd);
  compStart();
  observerCb([{ target: { closest: () => null } }]);
  assert.equal(timers.length, timersBefore);
  compEnd();
  assert.ok(timers.length > timersBefore);
  // Running the deferred mount should do ZERO redundant style writes and ZERO redundant composer ring renders
  const lastTimer = timers.at(-1);
  lastTimer.fn();
  assert.equal(styleWrites, writesAfterBoot);
  assert.equal(renderCount, rendersAfterBoot);
  p.context.__agyPowertools.dispose();
});

test('loadDashboard returns local dashboard immediately without blocking on slow remote quota RPC', async () => {
  const p = page(true);
  let capturedEnv = null;
  let resolveQuota = null;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: () => new Promise(resolve => { resolveQuota = resolve; })
  });
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, dispose() {} };
  };
  p.context.__agyInitialSettings = { enabled: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'dashboard') {
        p.context.__agyPowertoolsReceive(req.id, { requests: [{ id: 'local-fast-1' }], errors: [] });
      } else {
        p.context.__agyPowertoolsReceive(req.id, req.method === 'settings.get' ? { enabled: true } : {});
      }
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  const data = await capturedEnv.loadDashboard(true);
  assert.equal(data.requests[0].id, 'local-fast-1');
  assert.equal(p.context.__agyPowertools.dashboard.requests[0].id, 'local-fast-1');
  resolveQuota?.({ response: { groups: [] } });
  p.context.__agyPowertools.dispose();
});

test('theme-adaptive delegated tooltip lazily mounts, adapts to light/dark CSS, clamps viewport, and cleans up on dispose', () => {
  const listeners = new Map();
  const timers = [];
  const created = [];
  const makeEl = tag => {
    const attrs = new Map();
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      dataset: {},
      style: {},
      children: [],
      isConnected: false,
      offsetWidth: 260,
      offsetHeight: 64,
      append(...items) { for (const c of items) { c.isConnected = true; this.children.push(c); } },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      getBoundingClientRect() { return { left: 0, top: 0, width: this.offsetWidth, height: this.offsetHeight }; },
      remove() { this.isConnected = false; }
    };
    return el;
  };
  const body = makeEl('body'); body.isConnected = true;
  const head = makeEl('head'); head.isConnected = true;
  const docAttrs = new Set();
  const doc = {
    readyState: 'complete',
    head,
    body,
    documentElement: {
      clientWidth: 1000,
      clientHeight: 700,
      toggleAttribute(name, force) { if (force === undefined ? !docAttrs.has(name) : force) docAttrs.add(name); else docAttrs.delete(name); },
      removeAttribute(name) { docAttrs.delete(name); },
      hasAttribute(name) { return docAttrs.has(name); }
    },
    createElement(tag) { const el = makeEl(tag); created.push(el); return el; },
    addEventListener(type, fn, opts) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
      opts?.signal?.addEventListener?.('abort', () => {
        const list = listeners.get(type) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      }, { once: true });
    },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  const fire = (type, evt) => { for (const fn of [...(listeners.get(type) || [])]) fn(evt); };
  let nextTid = 1;
  const ctx = vm.createContext({
    document: doc,
    location: { pathname: '/' },
    innerWidth: 1000,
    innerHeight: 700,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } },
    HC() {},
    __agyNativeAdapter: { wrap() {} }, __agyAccounts: { resolveCurrentAccount },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: (fn, ms) => { const entry = { id: nextTid++, fn, ms, cleared: false }; timers.push(entry); return entry.id; },
    clearTimeout: id => { const found = timers.find(t => t.id === id); if (found) found.cleared = true; }
  });
  vm.runInContext(source, ctx);

  // Lazy creation: only densityStyle exists at boot, with both light and .dark rules
  assert.equal(created.length, 1);
  assert.match(created[0].textContent, /\.pt-tip-pop\{[^}]*background:var\(--card\)[^}]*color:var\(--foreground\)/);
  assert.match(created[0].textContent, /\.dark \.pt-tip-pop\{/);
  assert.match(created[0].textContent, /\.pt-tip-pop\[data-mono=true\]\{/);

  const makeHost = (attrsMap, rect) => {
    const attrs = new Map(Object.entries(attrsMap));
    const host = {
      isConnected: true,
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      closest: sel => (sel === '[data-pt-tip]' ? host : null),
      getBoundingClientRect: () => rect
    };
    return host;
  };
  const trailNode = makeHost(
    { 'data-pt-tip': 'npm test && node scripts/build-release.mjs', 'data-pt-tip-mono': 'true', 'data-pt-tip-place': 'left' },
    { left: 760, right: 980, top: 320, bottom: 344, width: 220, height: 24 }
  );
  const cellNode = makeHost(
    { 'data-pt-tip': '2026-11-25: 1.2M', 'aria-describedby': 'existing-desc' },
    { left: 20, right: 32, top: 12, bottom: 24, width: 12, height: 12 }
  );

  // Cold hover waits for 180ms intent delay before creating/opening the portal
  fire('pointerover', { target: trailNode });
  assert.equal(created.length, 1);
  const tipTimer = timers.find(t => !t.cleared && t.ms === 180);
  assert.ok(tipTimer);
  tipTimer.fn();

  const pop = body.children.find(c => c.className === 'pt-tip-pop');
  assert.ok(pop);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.dataset.mono, 'true');
  assert.equal(pop.getAttribute('role'), 'tooltip');
  assert.equal(pop.children[0].textContent, 'npm test && node scripts/build-release.mjs');
  assert.equal(trailNode.getAttribute('aria-describedby'), 'agy-pt-tip-pop');
  // Left placement from x=760 with width=260 and gap=8 -> x=492, cleanly within [10, 730]
  assert.equal(pop.style.left, '492px');

  // Moving directly to another tooltip host transitions immediately without waiting, clears mono, clamps top->bottom, preserves existing aria-describedby
  fire('pointerout', { target: trailNode, relatedTarget: cellNode });
  assert.equal(trailNode.getAttribute('aria-describedby'), null);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.dataset.mono, undefined);
  assert.equal(pop.children[0].textContent, '2026-11-25: 1.2M');
  assert.equal(cellNode.getAttribute('aria-describedby'), 'existing-desc');
  assert.equal(pop.style.top, '32px');
  assert.equal(pop.style.left, '10px');

  // Escape and pointerdown hide immediately; dispose removes portal
  fire('keydown', { key: 'Escape' });
  assert.equal(pop.dataset.open, 'false');
  fire('focusin', { target: trailNode });
  assert.equal(pop.dataset.open, 'true');
  fire('pointerdown', { target: trailNode });
  assert.equal(pop.dataset.open, 'false');

  ctx.__agyPowertools.dispose();
  assert.equal(pop.isConnected, false);
});

test('native-panels and native-ui replace raw HTML/SVG title tooltips with theme-adaptive data-pt-tip attributes', () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const uiSrc = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  assert.equal(panelsSrc.includes("h('title'"), false);
  assert.match(panelsSrc, /pt-trail-node'[^\n]*'data-pt-tip':call\.detail\|\|call\.label,'data-pt-tip-mono':call\.detail\?'true':undefined,'data-pt-tip-place':'left'/);
  assert.match(panelsSrc, /pt-donut-segment[^\n]*'data-pt-tip':segTip,'aria-label':segTip/);
  assert.match(uiSrc, /'data-testid': 'agy-subagent-badge',\s*'data-subagent-id': subId,\s*'data-pt-tip':/);
});



test('response toolbar Copy button overrides clipboard with only the final response while preserving native check animation (Issue #50)', async () => {
  const listeners = new Map();
  const copiedValues = [];
  const makeEl = () => ({ dataset: {}, style: {}, className: '', isConnected: true, children: [], append() {}, appendChild() {}, remove() {}, setAttribute() {}, getAttribute: () => null, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
  const doc = {
    readyState: 'complete',
    head: makeEl(),
    body: makeEl(),
    documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
    createElement: () => makeEl(),
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const clipProto = { writeText: async text => { copiedValues.push(text); } };
  const clipboard = Object.create(clipProto);
  const ctx = vm.createContext({
    document: doc,
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { clipboard },
    location: { pathname: '/c/conv-copy' },
    AbortController,
    React: { createElement: () => null },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyNativeAdapter: {
      wrap: el => el,
      finalResponseText: () => ({ finalText: 'Final clean answer only.', hasIntermediate: true }),
      executionState: () => null,
      capabilities: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyInitialSettings: { enabled: true, stageUpdates: true },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(source, ctx);

  const copyBtn = { closest: sel => (sel.includes('cascade-system-message-toolbar') ? copyBtn : null) };
  for (const fn of listeners.get('click') || []) fn({ target: copyBtn });
  // Simulate native onClick writing full turn (intermediate updates + tool logs + final answer)
  await clipboard.writeText('Intermediate update...\nRan npm test\nFinal clean answer only.');
  assert.deepEqual(copiedValues, ['Final clean answer only.']);

  // Normal unrelated clipboard copies are untouched
  await clipboard.writeText('Normal copy text');
  assert.deepEqual(copiedValues, ['Final clean answer only.', 'Normal copy text']);

  ctx.__agyPowertools.dispose();
  assert.equal(Object.prototype.hasOwnProperty.call(clipboard, 'writeText'), false);
});


test('long-conversation polling skips ring re-renders, completed response fiber walks, and unchanged refresh mounts (Issue #51)', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-long-51';
  const intervals = [];
  let fakeNow = 1_795_700_000_000;
  p.context.Date = class extends Date { static now() { return fakeNow; } };
  p.context.setInterval = (fn, ms) => { const entry = { fn, ms }; intervals.push(entry); return intervals.length; };
  p.context.clearInterval = () => {};

  const footers = [];
  let thinkingTokens = 1, turnStatus = 'complete';
  let ringRenders = 0;
  let fiberWalks = 0;
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const flexParent = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Carbon',
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => sel === '.surface-composer-card' ? card : null
  };
  const actionRow = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const copyBtn = { parentElement: actionRow, closest: () => null };
  const scopeEl = { querySelector: sel => sel === '[aria-label="Bad response"]' ? copyBtn : null, querySelectorAll: () => [] };
  const responseEl = {
    isConnected: true,
    firstChild: null,
    children: [],
    insertBefore(n) { n.isConnected = true; this.children.unshift(n); },
    closest: sel => sel === '[data-turn-content]' ? scopeEl : null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [model];
    if (sel === '[data-testid="agent-response"]') return [responseEl];
    return [];
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.HU = m => m?.index;
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'turn-meta') footers.push(tree.type(tree.props).props['data-pt-tip']);
          if (mount.dataset?.agyPowertoolsRoot === 'ring') ringRenders++; },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-long-51';
  p.context.__agyNativeAdapter.fiber = () => {
    fiberWalks++;
    return { memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { index: 0 } }] } }, return: null };
  };

  let stateVersion = 1;
  let stateRequests = 0;
  const makeStateReply = () => ({
    conversationId: 'conv-long-51',
    modelName: 'Gemini 4 Carbon',
    costUsd: 0.12,
    contextWindow: { usedTokens: 42000 * stateVersion, maxTokens: 1000000, usedPercent: 4.2 * stateVersion, inputTokens: 1000, cacheReadTokens: 41000, categories: [] },
    telemetry: { turnCount: 1, stepCount: 5, totalTokens: 45000 * stateVersion, requestCount: 2, errorCount: 0, toolCount: 1, tps: 88, latestTps: 88, cacheHitPercent: 97.6 },
    progress: { status: 'complete', phase: 'done', phaseDetail: '', toolCount: 1, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, stepIndexStart: 0, stepIndexEnd: 4, status: turnStatus, thinkingTokens, shortModel: 'Fixture', completedAtIso: '2026-11-25T00:00:00Z', durationMs: 4200, toolCalls: [] }],
    requests: [{ id: 'req-1', timestampMs: 1_795_699_995_000 }],
    errors: [],
    settings: { enabled: true, contextRing: true, speedStats: true, responseBranch: true }
  });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, responseBranch: true });
      else if (req.method === 'state') { stateRequests++; p.context.__agyPowertoolsReceive(req.id, makeStateReply()); }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, responseBranch: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  const initialRingRenders = ringRenders;
  const initialFiberWalks = fiberWalks;
  const initialStateReqs = stateRequests;
  assert.ok(initialRingRenders >= 1);
  assert.equal(initialFiberWalks, 1);

  const mainPoll = intervals.find(i => i.ms === 2000);
  assert.ok(mainPoll);

  // Idle poll within 6s skips state IPC completely
  fakeNow += 2000;
  mainPoll.fn();
  await new Promise(r => setTimeout(r, 15));
  assert.equal(stateRequests, initialStateReqs);

  // Idle poll after 6s fetches a brand-new JSON object with identical values -> 0 new ring renders and 0 new fiber walks
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(stateRequests, initialStateReqs + 1);
  assert.equal(ringRenders, initialRingRenders);
  assert.equal(fiberWalks, initialFiberWalks);

  // When token usage actually changes, ring re-renders once while completed historical turn still skips fiber walk!
  stateVersion = 2;
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(ringRenders, initialRingRenders + 1);
  assert.equal(fiberWalks, initialFiberWalks);

  const poll = async () => {
    fakeNow += 7000;
    mainPoll.fn();
    await new Promise(r => setTimeout(r, 20));
  };
  const footerMount = () => actionRow.children.filter(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'turn-meta');
  thinkingTokens = 17;
  await poll();
  assert.match(footers.at(-1), /17/);
  turnStatus = 'running';
  await poll();
  assert.equal(footerMount().length, 0);
  turnStatus = 'complete';
  await poll();
  assert.equal(footerMount().length, 1);
  p.context.__agyPowertools.dispose();
});

test('pure /compact metadata stays right-aligned under the matching user step through response redraws and cleanup', async t => {
  const p = page(true);
  p.context.location.pathname = '/c/compact';
  const nativeUiChild = () => ({
    isConnected: true, closest: () => null, querySelector: () => null, querySelectorAll: () => [],
    get nextSibling() { return this.parentElement?.children[this.parentElement.children.indexOf(this) + 1] ?? null; }
  });
  const list = () => ({
    ...nativeUiChild(), children: [],
    insertBefore(child, before) {
      if (child === before) return;
      child.remove?.();
      const index = before ? this.children.indexOf(before) : this.children.length;
      assert.ok(index >= 0);
      this.children.splice(index, 0, child);
      child.parentElement = this;
      child.isConnected = true;
    }
  });
  const create = p.document.createElement;
  p.document.createElement = tag => {
    const node = create(tag);
    node.remove = function () {
      if (this.parentElement) this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1);
      this.parentElement = null;
      this.isConnected = false;
    };
    return node;
  };
  const row = list();
  const nativeButton = nativeUiChild();
  row.insertBefore(nativeButton, null);
  const makeUser = (index, cascadeId = 'compact') => Object.assign(nativeUiChild(), { index, cascadeId });
  const nativeTurn = (index, actionRow = null) => {
    const container = list(), user = makeUser(index), response = nativeUiChild();
    response.index = index;
    response.querySelector = sel => sel === '[aria-label="Bad response"]' && actionRow ? nativeButton : null;
    container.insertBefore(user, null);
    container.insertBefore(response, null);
    return { container, user, response };
  };
  const compact = nativeTurn(5, row);
  const next = nativeTurn(9);
  const otherChat = nativeTurn(5);
  otherChat.user.cascadeId = 'other';
  let users = [otherChat.user, compact.user], responses = [compact.response];
  p.document.querySelectorAll = sel => sel === '[data-testid="user-input-step"]' ? users : sel === '[data-testid="agent-response"]' ? responses : [];
  p.context.HU = m => m?.index;
  const adapter = p.context.__agyNativeAdapter;
  adapter.fiber = node => ({ memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { index: node.index } }] } } });
  adapter.userMessage = node => ({ cascadeId: node.cascadeId, metadata: { index: node.index } });
  adapter.wrap = el => el;
  adapter.installPage = () => true;
  p.context.React.createElement = (type, props, ...children) => ({ type, props: props || {}, children });
  p.context.ReactDOM.createRoot = node => ({
    render(tree) { if (node.dataset.agyPowertoolsRoot.endsWith('turn-meta')) node.tree = tree.type(tree.props); },
    unmount() { delete node.tree; }
  });
  let redraw, env;
  p.context.MutationObserver = class { constructor(callback) { redraw = callback; } observe() {} disconnect() {} };
  p.context.setTimeout = setTimeout;
  p.context.clearTimeout = clearTimeout;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  let settings = { enabled: true, contextRing: false, responseBranch: false };
  const compactTurn = {
    turnNumber: 1, stepIndexStart: 5, stepIndexEnd: 8, status: 'complete', isCompactionTurn: true, compactionCount: 2,
    shortModel: 'Hydrogen', modelName: 'Gemini 4 Hydrogen (High)', newInputTokens: 2000, cacheReadTokens: 8000,
    totalInputTokens: 10000, outputTokens: 300, thinkingTokens: 10, cacheHitPercent: 80, durationMs: 2500
  };
  let turns = [{ turnNumber: 1, stepIndexStart: 5, stepIndexEnd: 8, status: 'complete', modelName: 'Gemini 4 Neon', shortModel: 'Neon' }];
  p.context.__agyInitialSettings = settings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.set') settings = { ...settings, ...req.settings };
    const reply = req.method.startsWith('settings.') ? settings : req.method === 'state' ? {
      conversationId: req.conversationId, turns: req.conversationId === 'compact' ? turns : [], settings
    } : {};
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, reply));
  };
  vm.runInContext(source, p.context);
  t.after(() => p.context.__agyPowertools?.dispose());
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const mutate = async () => {
    redraw([{ target: compact.container }]);
    await new Promise(resolve => setTimeout(resolve, 110));
  };
  const mounts = () => p.nodes.filter(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'compact-turn-meta');
  await tick();
  const [oldFooter] = p.nodes.filter(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'turn-meta');
  assert.match(oldFooter.tree.props['data-pt-tip'], /Neon/);
  assert.deepEqual(row.children, [nativeButton, oldFooter]);
  assert.deepEqual(mounts(), []);

  const responseIndex = compact.response.index;
  delete compact.response.index;
  turns = [compactTurn];
  await env.refreshState();
  const [initial] = mounts();
  assert.equal(oldFooter.isConnected, false);
  assert.equal(oldFooter.tree, undefined);
  assert.deepEqual(compact.container.children, [compact.user, initial, compact.response]);
  assert.deepEqual(row.children, [nativeButton]);
  assert.deepEqual(mounts(), [initial]);
  compact.response.index = responseIndex;
  await mutate();
  assert.deepEqual(mounts(), [initial]);
  assert.equal(p.nodes.some(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'turn-meta'), false);
  const css = p.nodes.find(n => n.dataset.agyDensityStyle === '').textContent;
  assert.match(css, /\[data-agy-powertools-root="compact-turn-meta"\]\{[^}]*justify-content:flex-end[^}]*text-align:right/);
  assert.match(initial.tree.props.className, /justify-end/);
  const text = tree => typeof tree === 'string' ? tree : (tree?.children || []).map(text).filter(Boolean).join(' ');
  assert.match(text(initial.tree), /压缩 Hydrogen 缓存 80% 输入 10\.0k \/ 输出 300$/);
  assert.doesNotMatch(text(initial.tree), /\u00b7/);
  const tooltip = initial.tree.props['data-pt-tip'];
  assert.match(tooltip, /上下文压缩\n模型: Gemini 4 Hydrogen \(High\)/);
  assert.match(tooltip, /总输入: 10\.0k \(新增 2\.0k \/ 缓存 8\.0k\)/);
  assert.match(tooltip, /压缩总耗时：3秒/);

  // Sending a follow-up replaces the response with an empty container; ordinals in the DOM change.
  const empty = { ...nativeUiChild(), index: 5 };
  compact.container.children.pop();
  compact.container.insertBefore(empty, null);
  users = [next.user, compact.user];
  responses = [next.response, empty];
  turns = [...turns, { turnNumber: 2, stepIndexStart: 9, stepIndexEnd: 10, status: 'complete' }];
  await env.refreshState();
  assert.equal(env.state().turns.length, 2);
  await mutate();
  assert.deepEqual(mounts(), [initial]);
  assert.deepEqual(compact.container.children, [compact.user, initial, empty]);
  assert.deepEqual(next.container.children, [next.user, next.response]);

  // A remounted user step replaces the old anchor even if its former parent is still connected.
  const rebuilt = nativeTurn(5);
  users = [rebuilt.user, next.user];
  responses = [next.response, rebuilt.response];
  await mutate();
  const [replacement] = mounts();
  assert.notEqual(replacement, initial);
  assert.equal(initial.isConnected, false);
  assert.deepEqual(rebuilt.container.children, [rebuilt.user, replacement, rebuilt.response]);
  assert.equal(replacement.tree.props['data-pt-tip'], tooltip);

  await env.change({ enabled: false });
  assert.deepEqual(mounts(), []);
  await env.change({ enabled: true });
  assert.equal(mounts().length, 1);
  p.context.location.pathname = '/c/other';
  await mutate();
  assert.deepEqual(mounts(), []);
  assert.deepEqual(rebuilt.container.children, [rebuilt.user, rebuilt.response]);
  p.context.location.pathname = '/c/compact';
  await mutate();
  assert.equal(mounts().length, 1);
  p.context.__agyPowertools.dispose();
  assert.deepEqual(mounts(), []);
});


test('management Page scrolls within its tab viewport, keeps its header fixed, and resets scroll on tab switch', () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const styles = [];
  const states = [];
  const refs = [];
  const effects = [];
  let stateIdx = 0;
  let refIdx = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'id-1',
    useState: init => {
      const i = stateIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
    },
    useRef: init => {
      const i = refIdx++;
      if (!(i in refs)) refs[i] = { current: init };
      return refs[i];
    },
    useEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const wrapTag = name => ({ children, ...p }) => React.createElement(name, p, ...(Array.isArray(children) ? children : [children]));
  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    document: {
      createElement: tag => ({ tagName: tag, dataset: {}, textContent: '', remove() {} }),
      head: { append: node => styles.push(node) }
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1, activePools: [], status: 'unstarted' }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    kT: wrapTag('kT'),
    lT: wrapTag('lT'),
    mT: wrapTag('mT'),
    nT: wrapTag('nT'),
    HC: wrapTag('HC'),
    IC: wrapTag('IC'),
    JC: wrapTag('JC'),
    VP: wrapTag('VP'),
    TP: wrapTag('TP'),
    UP: wrapTag('UP'),
    XP: wrapTag('XP')
  });
  vm.runInContext(panelsCode, ctx);
  let mockDashboard = null;
  const panels = ctx.__agyPanels({
    t: v => v,
    options: () => ({ enabled: true, quickOverview: true, language: 'zh-CN', multiAccount: false }),
    dashboard: () => mockDashboard,
    loadDashboard: () => Promise.resolve(null),
    subscribe: () => () => {},
    revision: () => 0,
    consumeRequestedTab: () => '',
    state: () => null,
    capabilities: () => ({ models: [] })
  });

  assert.equal(styles.length, 1);
  const css = styles[0].textContent;
  assert.match(css, /\.pt-header-wrap\{[^}]*position:relative;z-index:20;/);
  assert.match(css, /\.pt-header-wrap\[data-scrolled\]\{border-bottom-color:var\(--border\)\}/);
  assert.match(css, /\.pt-page\[data-sticky-filter=true\] \.pt-header-wrap\[data-scrolled\]\{border-bottom-color:transparent\}/);
  assert.match(css, /\.pt-page \.pt-filter-bar\{position:sticky;top:0;z-index:19;background:var\(--background\);padding:16px 4px 12px;margin:0 -4px;/);
  assert.match(css, /\.pt-page\[data-sticky-filter=true\]\[data-scrolled\] \.pt-filter-bar\{border-bottom-color:var\(--border\)\}/);
  assert.doesNotMatch(css, /\[data-scrolled=true\]/);
  assert.match(css, /\.pt-page\{[^}]*grid-template-rows:auto minmax\(0,1fr\);overflow:clip;/);
  assert.match(css, /\.pt-page\[data-sticky-filter=true\] \.pt-content\{padding-top:0;scroll-padding-top:64px\}/);
  assert.doesNotMatch(css, /\.pt-qp[^{]*\.pt-filter-bar/);

  stateIdx = 0;
  refIdx = 0;
  effects.length = 0;
  const tree = panels.Page();
  assert.equal(tree.props['data-testid'], 'agy-management-page');
  assert.equal(tree.props.className, 'pt-page');
  assert.equal(tree.props['data-sticky-filter'], 'true');
  const [headerWrap, content] = tree.children;
  assert.equal(headerWrap.props['data-testid'], 'agy-management-header');
  assert.equal(headerWrap.props.className, 'pt-header-wrap');
  assert.equal(content.props.className, 'pt-content');

  const pageListeners = new Map();
  const pageAttrs = new Map();
  const pageEl = {
    toggleAttribute: (name, force) => {
      if (force === undefined ? !pageAttrs.has(name) : force) pageAttrs.set(name, '');
      else pageAttrs.delete(name);
    },
    hasAttribute: name => pageAttrs.has(name),
    getAttribute: name => pageAttrs.has(name) ? pageAttrs.get(name) : null
  };
  const contentEl = {
    scrollTop: 0,
    removeAttribute() {},
    addEventListener: (type, fn) => {
      if (!pageListeners.has(type)) pageListeners.set(type, []);
      pageListeners.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
      const list = pageListeners.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
  };
  const wrapAttrs = new Map();
  const headerWrapEl = {
    toggleAttribute: (name, force) => {
      if (force === undefined ? !wrapAttrs.has(name) : force) wrapAttrs.set(name, '');
      else wrapAttrs.delete(name);
    },
    hasAttribute: name => wrapAttrs.has(name),
    getAttribute: name => wrapAttrs.has(name) ? wrapAttrs.get(name) : null
  };
  tree.props.ref.current = pageEl;
  headerWrap.props.ref.current = headerWrapEl;
  content.props.ref.current = contentEl;

  const cleanups = effects.map(e => e.fn()).filter(fn => typeof fn === 'function');
  assert.equal(pageListeners.get('scroll')?.length, 1);
  assert.equal(pageEl.hasAttribute('data-scrolled'), false);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), false);

  contentEl.scrollTop = 48;
  for (const fn of pageListeners.get('scroll')) fn();
  assert.equal(pageEl.hasAttribute('data-scrolled'), true);
  assert.equal(pageEl.getAttribute('data-scrolled'), '');
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), true);
  assert.equal(headerWrapEl.getAttribute('data-scrolled'), '');

  contentEl.scrollTop = 2;
  for (const fn of pageListeners.get('scroll')) fn();
  assert.equal(pageEl.hasAttribute('data-scrolled'), false);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), false);

  // Switching tabs resets scrollTop and clears data-scrolled on both page and headerWrap
  contentEl.scrollTop = 120;
  for (const fn of pageListeners.get('scroll')) fn();
  assert.equal(pageEl.hasAttribute('data-scrolled'), true);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), true);
  const headerNode = headerWrap.children[0];
  const toolbarNode = headerNode.children[1];
  const tabsComp = toolbarNode.children[0];
  const tabsTree = tabsComp.type(tabsComp.props);
  const requestsBtn = tabsTree.children.find(c => c.props?.['data-testid'] === 'agy-tab-requests');
  assert.ok(requestsBtn);
  requestsBtn.props.onClick();
  assert.equal(states[0], 'requests');
  assert.equal(contentEl.scrollTop, 0);
  assert.equal(pageEl.hasAttribute('data-scrolled'), false);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), false);

  // Switching to settings clears data-sticky-filter; overview/requests/errors keep it and render .pt-filter-bar
  mockDashboard = { requests: [], errors: [], activeAccountEmail: '' };
  const findByTestId = (node, tid) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === tid) return node;
    for (const child of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findByTestId(child, tid);
      if (hit) return hit;
    }
    return null;
  };
  const renderTab = tabName => {
    states[0] = tabName;
    stateIdx = 0;
    refIdx = 0;
    return panels.Page();
  };
  const reqPage = renderTab('requests');
  assert.equal(reqPage.props['data-sticky-filter'], 'true');
  const reqComp = reqPage.children[1].children[1].children[0];
  stateIdx = 10;
  const reqTree = reqComp.type(reqComp.props);
  assert.match(findByTestId(reqTree, 'agy-requests-filter-bar')?.props?.className || '', /\bpt-filter-bar\b/);

  const errPage = renderTab('errors');
  assert.equal(errPage.props['data-sticky-filter'], 'true');
  const errComp = errPage.children[1].children[1].children[0];
  stateIdx = 20;
  const errTree = errComp.type(errComp.props);
  assert.match(findByTestId(errTree, 'agy-errors-filter-bar')?.props?.className || '', /\bpt-filter-bar\b/);

  const ovPage = renderTab('overview');
  assert.equal(ovPage.props['data-sticky-filter'], 'true');
  const ovComp = ovPage.children[1].children[1].children[0];
  stateIdx = 30;
  const ovTree = ovComp.type(ovComp.props);
  assert.match(findByTestId(ovTree, 'agy-overview-filter-bar')?.props?.className || '', /\bpt-filter-bar\b/);

  const settingsPage = renderTab('settings');
  assert.equal(settingsPage.props['data-sticky-filter'], undefined);

  // QuickPopover uses .pt-qp / .pt-qp-scroll rather than .pt-page, keeping sticky filter bars scoped to .pt-page only
  stateIdx = 50;
  refIdx = 50;
  let qpTree = panels.QuickPopover();
  qpTree.children[0].props.onOpenChange(true);
  stateIdx = 50;
  refIdx = 50;
  qpTree = panels.QuickPopover();
  const qpCard = qpTree.children[0].children[1].children[0];
  assert.equal(qpCard.props.className, 'pt-qp');
  assert.equal(qpCard.props['data-sticky-filter'], undefined);
  assert.equal(qpCard.children[1].props['data-testid'], 'agy-quick-body');
  assert.equal(qpCard.children[1].props.className, 'pt-qp-scroll');
  assert.equal(findByTestId(qpTree, 'agy-management-page'), null);

  for (const cleanup of cleanups) cleanup();
  assert.equal(pageListeners.get('scroll')?.length, 0);
  panels.dispose();
});

test('state polling passes knownRev and short-circuits unchanged replies and conversation switch avoids .pt-outline flash (Issues #62, #74)', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-a';
  const intervals = [];
  const timeouts = [];
  let fakeNow = 1_795_900_000_000;
  p.context.Date = class extends Date { static now() { return fakeNow; } };
  p.context.setInterval = (fn, ms) => { const entry = { fn, ms, cleared: false }; intervals.push(entry); return intervals.length; };
  p.context.clearInterval = id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; };
  p.context.setTimeout = (fn, ms) => { const entry = { fn, ms, cleared: false }; timeouts.push(entry); return timeouts.length; };
  p.context.clearTimeout = id => { if (timeouts[id - 1]) timeouts[id - 1].cleared = true; };

  let outlineRenders = 0;
  let hasNativeNav = false;
  const overviewEl = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const viewEl = {
    isConnected: true,
    children: [],
    insertBefore(n) { n.isConnected = true; this.children.push(n); },
    querySelector: sel => (sel === '[data-testid="conversation-navigator"]' && hasNativeNav ? { isConnected: true } : null)
  };
  p.document.querySelector = sel => {
    if (sel === '[data-testid="overview-panel"]') return overviewEl;
    if (sel === '[data-testid="conversation-view"]') return viewEl;
    return null;
  };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render() { if (mount.dataset?.agyPowertoolsRoot === 'outline') outlineRenders++; },
        unmount() {}
      };
    }
  };
  let capturedEnv = null;
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, Outline: () => null, Progress: () => null, dispose() {} };
  };
  p.context.__agyNativeAdapter.installPage = () => true;

  let execState = { conversationId: 'conv-a', status: 1 };
  p.context.__agyNativeAdapter.executionState = () => execState;

  const stateReqs = [];
  let revA = 11;
  let serverSettings = { enabled: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, serverSettings);
      else if (req.method === 'state') {
        stateReqs.push(req);
        if (req.conversationId === 'conv-a' && req.knownRev === revA) {
          p.context.__agyPowertoolsReceive(req.id, { unchanged: true, conversationId: 'conv-a', stateRev: revA });
        } else {
          p.context.__agyPowertoolsReceive(req.id, {
            conversationId: req.conversationId,
            stateRev: req.conversationId === 'conv-a' ? revA : 22,
            settings: serverSettings,
            turns: [{ turnNumber: 1, status: 'complete' }, { turnNumber: 2, status: 'complete' }],
            contextWindow: {},
            telemetry: {},
            requests: []
          });
        }
      } else {
        p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Issue #62: second poll sends knownRev: 11 and cleanly handles { unchanged: true }
  const mainPoll = intervals.find(i => i.ms === 2000 && !i.cleared);
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(stateReqs.at(-1).knownRev, 11);

  // 1b. Settings-only revision bump (same stateValueSig!) MUST still advance state.stateRev so next poll sends knownRev: 12
  revA = 12;
  serverSettings = { ...serverSettings, compact: false };
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(stateReqs.at(-1).knownRev, 12, 'settings-only state reply must still advance state.stateRev');

  // 3. Issue #74: switching from conv-a -> conv-b suppresses fallback .pt-outline during the 220ms grace window;
  // when native conversation-navigator mounts within that window, fallback outline is never mounted!
  const rendersBeforeSwitch = outlineRenders;
  execState = { conversationId: 'conv-b', status: 1 };
  p.context.location.pathname = '/c/conv-b';
  fakeNow += 1000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(outlineRenders, rendersBeforeSwitch, 'must not flash fallback .pt-outline immediately on conversation switch');
  hasNativeNav = true;
  fakeNow += 300;
  const graceTimer = timeouts.find(t => t.ms === 230 && !t.cleared);
  if (graceTimer) graceTimer.fn();
  const mountDebounce = timeouts.at(-1);
  if (mountDebounce && !mountDebounce.cleared) mountDebounce.fn();
  assert.equal(outlineRenders, rendersBeforeSwitch, 'native conversation-navigator appeared so fallback outline must stay unmounted');

  p.context.__agyPowertools.dispose();
});

test('composer popover buttons retain accessible names without hover tips', () => {
  for (const id of ['agy-context-ring-trigger', 'agy-subagent-context-ring-trigger', 'agy-speed-stats-trigger']) {
    const index = source.indexOf(`'data-testid': '${id}'`);
    assert.notEqual(index, -1);
    const props = source.slice(source.lastIndexOf('h(Uy, {', index), source.indexOf('}, h(', index));
    assert.match(props, /'aria-label': t\('[^']+'\)/);
    assert.doesNotMatch(props, /data-pt-tip/);
  }
});

test('Issue #89: composer ring skips re-renders on popover-only changes while open popovers stay live', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ime-89';
  const intervals = [];
  let fakeNow = 1_795_950_000_000;
  p.context.Date = class extends Date { static now() { return fakeNow; } };
  p.context.setInterval = (fn, ms) => { const entry = { fn, ms }; intervals.push(entry); return intervals.length; };
  p.context.clearInterval = () => {};

  let ringRenders = 0;
  let lastRingEl = null;
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const flexParent = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Carbon',
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => sel === '.surface-composer-card' ? card : null
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useEffect() {},
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = () => null;
  p.context.IC = 'IC';
  p.context.JC = 'JC';
  p.context.Uy = 'Uy';
  p.context.k0 = 'k0';
  p.context.__agyDashboard = { cacheObservation: () => null };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'ring') {
            ringRenders++;
            lastRingEl = tree;
          }
        },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-ime-89';
  p.context.__agyNativeAdapter.executionState = () => ({ conversationId: 'conv-ime-89', status: 2 });

  const serverState = {
    conversationId: 'conv-ime-89',
    modelName: 'Gemini 4 Carbon',
    costUsd: 0.05,
    contextWindow: {
      usedTokens: 50000,
      maxTokens: 1000000,
      usedPercent: 5,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      compactedPending: false,
      compactions: 0,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 50000, percent: 5 }],
      models: []
    },
    telemetry: {
      turnCount: 1,
      stepCount: 3,
      totalTokens: 50000,
      requestCount: 2,
      errorCount: 0,
      toolCount: 1,
      tps: 55,
      peakTps: 60,
      latestTps: 55,
      cacheHitPercent: 98,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      outputTokens: 200,
      thinkingTokens: 0,
      modelTimeMs: 1000,
      toolTimeMs: 500,
      avgTtftMs: 200
    },
    progress: { status: 'running', phase: 'tools', toolCount: 1, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'running' }],
    requests: [{ id: 'req-1', timestampMs: fakeNow - 2000 }],
    errors: []
  };

  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(serverState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  assert.ok(ringRenders >= 1);
  const initialRingTree = lastRingEl.type(lastRingEl.props);
  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object') {
      if (typeof node.type === 'function') return collectText(node.type(node.props));
      return collectText(node.children);
    }
    return '';
  };
  const findNode = (node, pred) => {
    if (!node || typeof node !== 'object') return null;
    if (pred(node)) return node;
    for (const c of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findNode(c, pred);
      if (hit) return hit;
    }
    return null;
  };
  const ctxPopup = findNode(initialRingTree, n => n.props?.['data-testid'] === 'agy-context-popup');
  const statsPopup = findNode(initialRingTree, n => n.props?.['data-testid'] === 'agy-stats-popup');
  const ctxDetailsEl = ctxPopup.children[0];
  const statsDetailsEl = statsPopup.children[0];
  assert.equal(typeof ctxDetailsEl.type, 'function');
  assert.equal(typeof statsDetailsEl.type, 'function');

  const mainPoll = intervals.find(i => i.ms === 2000);
  const poll = async () => {
    fakeNow += 2000;
    mainPoll.fn();
    await new Promise(r => setTimeout(r, 20));
  };

  // Mutate popover-only fields (stepCount, toolCount, cacheReadTokens, peakTps, compactions)
  // while keeping closed composer trigger values (usedPercent, compactedPending, latestTps) unchanged.
  const rendersBeforePopoverChanges = ringRenders;
  serverState.contextWindow.cacheReadTokens = 48500;
  serverState.contextWindow.inputTokens = 1500;
  serverState.contextWindow.compactions = 1;
  serverState.telemetry.stepCount = 14;
  serverState.telemetry.toolCount = 9;
  serverState.telemetry.peakTps = 112;
  serverState.telemetry.totalTokens = 92000;
  await poll();

  assert.equal(ringRenders, rendersBeforePopoverChanges, 'popover-only telemetry changes must not re-render composer ring root');

  // Re-rendering already-mounted popovers with their original stale data prop must read fresh live state via stateForConversation()
  const freshCtxText = collectText(ctxDetailsEl.type(ctxDetailsEl.props));
  assert.match(freshCtxText, /已压缩 1 次/);
  assert.match(freshCtxText, /48\.5k/);
  assert.match(freshCtxText, /1\.5k/);

  const freshStatsText = collectText(statsDetailsEl.type(statsDetailsEl.props));
  assert.match(freshStatsText, /1 \/ 14/);
  assert.match(freshStatsText, /92\.0k/);
  assert.match(freshStatsText, /112 tok\/s/);

  // Subagent ContextDetails must keep using its own passed stats rather than main conversation state
  const subCtxText = collectText(ctxDetailsEl.type({
    isSubagent: true,
    data: {
      conversationId: 'conv-ime-89',
      contextWindow: { usedTokens: 12000, maxTokens: 200000, usedPercent: 6, compactions: 3, categories: [] },
      telemetry: {}
    }
  }));
  assert.match(subCtxText, /已压缩 3 次/);
  assert.match(subCtxText, /已使用 6%/);

  // Mutating closed-button visible fields MUST re-render the composer ring root
  serverState.contextWindow.usedPercent = 6.5;
  await poll();
  assert.equal(ringRenders, rendersBeforePopoverChanges + 1);

  serverState.contextWindow.compactedPending = true;
  await poll();
  assert.equal(ringRenders, rendersBeforePopoverChanges + 2);

  serverState.telemetry.latestTps = 72;
  await poll();
  assert.equal(ringRenders, rendersBeforePopoverChanges + 3);

  p.context.__agyPowertools.dispose();
});

test('composerRingSig gates contextWindow and speedStats fields on their respective toggles', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-sig';
  let renderCount = 0;
  p.context.React = { createElement: (type, props, ...children) => ({ type, props, children }) };
  p.context.ReactDOM = {
    createRoot() {
      return {
        render() { renderCount++; },
        unmount() {}
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const parent = { insertBefore(child) { child.isConnected = true; } };
  const card = { cid: 'conv-sig' };
  const trigger = { cid: 'conv-sig', isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? card : null };
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [trigger] : [];
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  let env;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;

  let curSettings = { enabled: true, contextRing: false, speedStats: true, language: 'en' };
  let curState = { conversationId: 'conv-sig', stateRev: 1, settings: curSettings, contextWindow: { usedPercent: 10, usedTokens: 1000, maxTokens: 10000 }, telemetry: { latestTps: 42 }, turns: [], requests: [] };
  p.context.__agyInitialSettings = { ...curSettings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...curSettings });
      else if (req.method === 'settings.set') { curSettings = { ...curSettings, ...req.settings }; p.context.__agyPowertoolsReceive(req.id, { ...curSettings }); }
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { ...curState, settings: { ...curSettings } });
      else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  const baseline = renderCount;

  // Context window changes while contextRing is disabled must not trigger ring re-render
  curState = { ...curState, stateRev: 2, contextWindow: { usedPercent: 75, usedTokens: 7500, maxTokens: 10000 } };
  await env.refreshState();
  assert.equal(renderCount, baseline);

  // Switch toggles: contextRing=true, speedStats=false
  await env.change({ contextRing: true, speedStats: false });
  const afterToggle = renderCount;
  assert.ok(afterToggle > baseline);

  // Telemetry speed changes while speedStats is disabled must not trigger ring re-render
  curState = { ...curState, stateRev: 3, telemetry: { latestTps: 99.5 } };
  await env.refreshState();
  assert.equal(renderCount, afterToggle);

  p.context.__agyPowertools.dispose();
});

test('overview native title tooltips preserve original English key, restore and pause when disabled, and prune detached hosts', async () => {
  const i18nSrc = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');

  const docListeners = new Map();
  const matchesAtom = (el, atom) => {
    if (!el || el.nodeType !== 1) return false;
    const mEq = atom.match(/^\[([^=\]]+)="([^"]*)"\]$/);
    if (mEq) return el.getAttribute(mEq[1]) === mEq[2];
    const mAttr = atom.match(/^\[([^\]]+)\]$/);
    if (mAttr) return el.hasAttribute(mAttr[1]);
    return false;
  };
  const matchesDescendant = (el, sel) => {
    for (const part of sel.split(',')) {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      if (!matchesAtom(el, tokens[tokens.length - 1])) continue;
      let ok = true;
      let cur = el.parentElement;
      for (let i = tokens.length - 2; i >= 0; i--) {
        while (cur && !matchesAtom(cur, tokens[i])) cur = cur.parentElement;
        if (!cur) { ok = false; break; }
        cur = cur.parentElement;
      }
      if (ok) return el;
    }
    return null;
  };
  const makeEl = tag => ({
    nodeType: 1,
    tagName: String(tag || 'div').toUpperCase(),
    attrs: {},
    dataset: {},
    style: {},
    className: '',
    children: [],
    parentElement: null,
    isConnected: true,
    textContent: '',
    getBoundingClientRect: () => ({ top: 200, bottom: 224, left: 600, right: 820, width: 220, height: 24 }),
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    removeAttribute(k) { delete this.attrs[k]; },
    append(...items) {
      for (const it of items) {
        if (it && typeof it === 'object') { it.parentElement = this; it.isConnected = true; this.children.push(it); }
      }
    },
    appendChild(it) { this.append(it); return it; },
    remove() {
      if (this.parentElement) {
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
      }
      this.isConnected = false;
      this.parentElement = null;
    },
    closest(sel) {
      for (let cur = this; cur; cur = cur.parentElement) {
        const hit = matchesDescendant(cur, sel);
        if (hit) return hit;
      }
      return null;
    },
    querySelector: () => null,
    querySelectorAll: () => []
  });

  const head = makeEl('head');
  const body = makeEl('body');
  const ovPanel = makeEl('div');
  ovPanel.setAttribute('data-testid', 'overview-panel');
  // Bug 1 fixture: element pre-translated by native-i18n.js before hover
  const preTranslatedRow = makeEl('div');
  preTranslatedRow.setAttribute('data-agy-original-title', 'Modified Files');
  preTranslatedRow.setAttribute('title', '已修改文件');
  const zhRow = makeEl('div');
  zhRow.setAttribute('title', '这是中文产物摘要');
  // Bug 3 fixture: element detached after promotion
  const detachableRow = makeEl('div');
  detachableRow.setAttribute('title', 'Background Tasks');
  const freshRow = makeEl('div');
  freshRow.setAttribute('title', 'Overview');
  // Bug 2 fixture: untouched element hovered while Powertools is disabled
  const disabledRow = makeEl('div');
  disabledRow.setAttribute('title', 'Side Questions');
  // P2 #5 fixture: Overview rows named Folders / Preview must NOT be mistranslated on hover via tAttr
  const foldersRow = makeEl('div');
  foldersRow.setAttribute('title', 'Folders');
  const previewRow = makeEl('div');
  previewRow.setAttribute('title', 'Preview');
  ovPanel.append(preTranslatedRow, zhRow, detachableRow, freshRow, disabledRow, foldersRow, previewRow);
  body.append(ovPanel);

  const document = {
    nodeType: 9,
    head,
    body,
    documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} }, clientWidth: 1280, clientHeight: 800 },
    readyState: 'complete',
    createElement: tag => makeEl(tag),
    createTreeWalker: () => ({ nextNode: () => null }),
    addEventListener(type, fn) { if (!docListeners.has(type)) docListeners.set(type, []); docListeners.get(type).push(fn); },
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => []
  };

  let stored = { enabled: true, language: 'zh-CN' };
  let env = null;
  const ctx = vm.createContext({
    document,
    window: { addEventListener() {}, removeEventListener() {} },
    innerWidth: 1280,
    innerHeight: 800,
    location: { pathname: '/c/conv-tip' },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    AbortController,
    getComputedStyle: () => ({ display: 'block' }),
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyToZhTw: toZhTw,
    __agyPanels: value => { env = value; return { dispose() {} }; },
    __agyInitialSettings: { ...stored },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => null,
      runningConversationIds: () => [],
      capabilities: () => ({}),
      service: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => {
        if (req.method === 'settings.get') {
          ctx.__agyPowertoolsReceive(req.id, { ...stored });
        } else if (req.method === 'settings.set') {
          stored = { ...stored, ...req.settings };
          ctx.__agyPowertoolsReceive(req.id, { ...stored });
        } else {
          ctx.__agyPowertoolsReceive(req.id, {});
        }
      });
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout,
    clearTimeout,
    queueMicrotask
  });

  vm.runInContext(i18nSrc, ctx);
  vm.runInContext(source, ctx);
  await new Promise(r => setTimeout(r, 20));
  assert.ok(env);

  const fire = (type, evt) => { for (const fn of docListeners.get(type) || []) fn(evt); };

  // Bug 1 check: pre-translated Overview row promotes using data-agy-original-title ("Modified Files"), not Chinese title
  fire('pointerover', { target: preTranslatedRow });
  assert.equal(preTranslatedRow.hasAttribute('title'), false);
  assert.equal(preTranslatedRow.hasAttribute('data-agy-original-title'), false);
  assert.equal(preTranslatedRow.getAttribute('data-agy-native-title'), 'Modified Files');
  assert.equal(preTranslatedRow.getAttribute('data-pt-tip-place'), 'left');
  fire('focusin', { target: preTranslatedRow });

  const pop = body.children.find(c => c.id === 'agy-pt-tip-pop');
  assert.ok(pop);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, '已修改文件');

  // Untranslated Chinese row stays intact
  fire('focusin', { target: zhRow });
  assert.equal(zhRow.hasAttribute('title'), false);
  assert.equal(pop.children[0].textContent, '这是中文产物摘要');

  // Bug 3 check: detached promoted host is pruned on subsequent promotion/cleanup and no longer retained
  fire('pointerover', { target: detachableRow });
  assert.equal(detachableRow.getAttribute('data-agy-native-title'), 'Background Tasks');
  detachableRow.remove();
  assert.equal(detachableRow.isConnected, false);
  fire('pointerover', { target: freshRow });
  assert.equal(freshRow.getAttribute('data-agy-native-title'), 'Overview');
  // Re-marking isConnected=true after pruning proves detachableRow was already deleted from promotedNativeTitles
  detachableRow.isConnected = true;

  // Bug 2 check: disabling Powertools restores all connected promoted titles immediately and stops promoting new hovers
  await env.change({ enabled: false });
  assert.equal(preTranslatedRow.getAttribute('title'), 'Modified Files');
  assert.equal(preTranslatedRow.hasAttribute('data-pt-tip'), false);
  assert.equal(preTranslatedRow.hasAttribute('data-agy-native-title'), false);
  assert.equal(zhRow.getAttribute('title'), '这是中文产物摘要');
  assert.equal(freshRow.getAttribute('title'), 'Overview');
  assert.equal(detachableRow.hasAttribute('title'), false);
  assert.equal(pop.dataset.open, 'false');

  fire('pointerover', { target: disabledRow });
  fire('focusin', { target: disabledRow });
  assert.equal(disabledRow.getAttribute('title'), 'Side Questions');
  assert.equal(disabledRow.hasAttribute('data-pt-tip'), false);
  assert.equal(disabledRow.hasAttribute('data-agy-native-title'), false);
  assert.equal(pop.dataset.open, 'false');

  // Re-enabling resumes promotion cleanly and dispose restores remaining promoted rows
  ctx.__agyLocalePack = null;
  await env.change({ enabled: true, language: 'zh-CN' });
  fire('focusin', { target: disabledRow });
  assert.equal(disabledRow.hasAttribute('title'), false);
  assert.equal(disabledRow.getAttribute('data-agy-native-title'), 'Side Questions');
  assert.equal(pop.children[0].textContent, '侧边对话');

  // P2 #5 check: Overview rows named Folders / Preview stay untranslated in promoted tooltips
  fire('focusin', { target: foldersRow });
  assert.equal(pop.children[0].textContent, 'Folders');
  fire('focusin', { target: previewRow });
  assert.equal(pop.children[0].textContent, 'Preview');

  // Issue #470: toggling localizeHostUi refreshes an already-open promoted native tooltip immediately without blur/refocus
  fire('focusin', { target: preTranslatedRow });
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, '已修改文件');
  await env.change({ localizeHostUi: false });
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, 'Modified Files');
  await env.change({ localizeHostUi: true });
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, '已修改文件');

  ctx.__agyPowertools.dispose();
  assert.equal(disabledRow.getAttribute('title'), 'Side Questions');
  assert.equal(disabledRow.hasAttribute('data-pt-tip'), false);
  assert.equal(foldersRow.getAttribute('title'), 'Folders');
  assert.equal(previewRow.getAttribute('title'), 'Preview');
  assert.equal(pop.isConnected, false);
});


test('installThemeTooltips ignores non-focus-visible programmatic focusin/focusout while allowing keyboard focus-visible', () => {
  const listeners = new Map();
  const makeEl = tag => ({
    tagName: String(tag || 'div').toUpperCase(),
    dataset: {},
    style: {},
    className: '',
    textContent: '',
    isConnected: true,
    attrs: new Map(),
    children: [],
    append(...items) { this.children.push(...items); },
    remove() { this.isConnected = false; },
    setAttribute(k, v) { this.attrs.set(k, String(v)); },
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
    removeAttribute(k) { this.attrs.delete(k); },
    getBoundingClientRect: () => ({ width: 200, height: 28, left: 0, top: 0, right: 200, bottom: 28 })
  });
  const head = makeEl('head');
  const body = makeEl('body');
  const doc = {
    readyState: 'complete',
    head,
    body,
    documentElement: { toggleAttribute() {}, removeAttribute() {}, style: { setProperty() {}, removeProperty() {} }, clientWidth: 1000, clientHeight: 700 },
    createElement: tag => makeEl(tag),
    addEventListener(type, fn, opts) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
      opts?.signal?.addEventListener?.('abort', () => {
        const list = listeners.get(type) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      }, { once: true });
    },
    querySelectorAll: () => [],
    querySelector: () => null
  };
  const fire = (type, evt) => { for (const fn of [...(listeners.get(type) || [])]) fn(evt); };
  const ctx = vm.createContext({
    document: doc,
    location: { pathname: '/' },
    innerWidth: 1000,
    innerHeight: 700,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } },
    HC() {},
    __agyNativeAdapter: { wrap() {} }, __agyAccounts: { resolveCurrentAccount },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: () => 1,
    clearTimeout() {}
  });
  vm.runInContext(source, ctx);

  const makeFocusableHost = (tip, isFocusVisible) => {
    let focusVisible = isFocusVisible;
    const attrs = new Map([['data-pt-tip', tip]]);
    const host = {
      isConnected: true,
      setFocusVisible(v) { focusVisible = v; },
      matches: sel => (sel === ':focus-visible' ? focusVisible : false),
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      closest: sel => (sel === '[data-pt-tip]' ? host : null),
      getBoundingClientRect: () => ({ left: 200, right: 360, top: 120, bottom: 148, width: 160, height: 28 })
    };
    return host;
  };

  const firstRow = makeFocusableHost('First subagent tooltip', false);
  const secondRow = makeFocusableHost('Second subagent tooltip', false);

  // Programmatic/pointer focus (not :focus-visible) must NOT auto-open tooltip on popover open
  fire('focusin', { target: firstRow });
  assert.equal(body.children.find(c => c.className === 'pt-tip-pop'), undefined);

  // Keyboard Tab focus (:focus-visible === true) MUST open tooltip immediately
  firstRow.setFocusVisible(true);
  fire('focusin', { target: firstRow });
  const pop = body.children.find(c => c.className === 'pt-tip-pop');
  assert.ok(pop);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, 'First subagent tooltip');

  // Moving focus programmatically to another non-focus-visible element must hide instead of popping up next tooltip
  fire('focusout', { target: firstRow, relatedTarget: secondRow });
  assert.equal(pop.dataset.open, 'false');

  // Moving keyboard focus to secondRow opens secondRow's tooltip
  secondRow.setFocusVisible(true);
  fire('focusin', { target: secondRow });
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, 'Second subagent tooltip');

  ctx.__agyPowertools.dispose();
});

test('SessionStatsDetails removes Cache observation while keeping Cache hit', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ui-polish';
  let lastRingEl = null;
  const flexParent = { children: [], style: {}, append() {}, insertBefore() {} };
  const card = { dataset: {}, querySelector: () => null };
  const model = {
    isConnected: true,
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useEffect() {},
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = () => null;
  p.context.IC = 'IC';
  p.context.JC = 'JC';
  p.context.Uy = 'Uy';
  p.context.k0 = 'k0';
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = tree;
        },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-ui-polish';
  p.context.__agyNativeAdapter.executionState = () => ({ conversationId: 'conv-ui-polish', status: 2 });
  p.context.__agyNativeAdapter.subagents = () => ([
    { id: 'sub-1', parentId: 'conv-ui-polish', depth: 1, title: 'Codebase Researcher', status: 'done', stepCount: 4, lastModifiedAtMs: Date.now() }
  ]);

  const nowMs = Date.now();
  const mainState = {
    conversationId: 'conv-ui-polish',
    modelName: 'Gemini 4 Carbon',
    costUsd: 0.12,
    contextWindow: {
      usedTokens: 50000,
      maxTokens: 1000000,
      usedPercent: 5,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      compactedPending: false,
      compactions: 0,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 50000, percent: 5 }],
      models: []
    },
    telemetry: {
      turnCount: 2,
      stepCount: 5,
      totalTokens: 50000,
      requestCount: 3,
      errorCount: 0,
      toolCount: 2,
      tps: 62,
      peakTps: 84,
      latestTps: 60,
      cacheHitPercent: 98,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      outputTokens: 300,
      thinkingTokens: 0,
      modelTimeMs: 1200,
      toolTimeMs: 400,
      avgTtftMs: 180
    },
    progress: { status: 'complete', toolCount: 2, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests: [{ id: 'req-1', model: 'Claude Sonnet 4.6', timestampMs: nowMs - 15000, inputTokens: 1000, cacheReadTokens: 49000 }],
    errors: []
  };
  const subState = {
    conversationId: 'sub-1',
    modelName: 'Gemini 3.1 Pro (High)',
    shortModel: 'G3.1 Pro',
    costUsd: 0.03,
    contextWindow: { usedTokens: 24000, maxTokens: 200000, usedPercent: 12, compactions: 0, categories: [] },
    telemetry: { totalTokens: 28000, inputTokens: 2000, cacheReadTokens: 26000, cacheHitPercent: 92.9, tps: 71, requestCount: 2, toolCount: 3 }
  };

  let stored = { enabled: true, contextRing: true, speedStats: true, subagentTelemetry: true, language: 'zh-CN' };
  let env = null;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(mainState)));
      } else if (req.method === 'subagents.stats') {
        p.context.__agyPowertoolsReceive(req.id, { items: { 'sub-1': subState } });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { ...stored };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  assert.ok(lastRingEl);
  const ringTree = lastRingEl.type(lastRingEl.props);
  const ctxPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-popup')[0];
  const statsPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  assert.ok(ctxPopup && statsPopup);

  // 3: SessionStatsDetails removes Cache observation row in zh-CN and en while preserving Cache hit and other stats
  const statsTreeZh = expand(statsPopup.children[0]);
  assert.equal(findAll(statsTreeZh, n => n.props?.['data-testid'] === 'agy-cache-observation').length, 0);
  const statsTextZh = collectText(statsTreeZh);
  assert.equal(statsTextZh.includes('缓存观察'), false);
  assert.equal(statsTextZh.includes('Cache window'), false);
  assert.ok(statsTextZh.includes('缓存命中'));
  assert.ok(statsTextZh.includes('98%'));
  assert.ok(statsTextZh.includes('62 tok/s'));
  assert.equal(statsTextZh.includes('\u00b7'), false);

  await env.change({ language: 'en' });
  const statsTreeEn = expand(statsPopup.children[0]);
  assert.equal(findAll(statsTreeEn, n => n.props?.['data-testid'] === 'agy-cache-observation').length, 0);
  const statsTextEn = collectText(statsTreeEn);
  assert.equal(statsTextEn.includes('Cache window'), false);
  assert.equal(statsTextEn.includes('Cache watch'), false);
  assert.ok(statsTextEn.includes('98%'));

  p.context.__agyPowertools.dispose();
});

test('PR #102 & macOS direct-launch RPCs: native-host guards quota attribution and wires launcher.mac* handlers', async () => {
  const { mkdtempSync, writeFileSync, rmSync, readFileSync: readFs } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, resolve } = await import('node:path');
  const { startNativeIntegration } = await import('../lib/native-host.mjs');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-w2-'));
  const portFile = join(dataDir, 'port');
  const origin = 'https://127.0.0.1:5123';
  const fetchBefore = globalThis.fetch;
  let stop, receiveEvent, lastReply;
  const macCalls = [];
  let confirmed = '';
    try {
    writeFileSync(portFile, '12345\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ enabled: true, multiAccount: true }));
    globalThis.fetch = async () => ({ json: async () => [{ id: 'w1', type: 'page', title: 'Antigravity', url: origin + '/c/a', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/a' }] });
    stop = startNativeIntegration({
      portFile,
      dataDir,
      platform: 'darwin',
      home: '/Users/demo',
      macLauncher: {
        inspect: opts => { macCalls.push({ fn: 'inspect', opts }); return { supported: true, exists: false, cliCommand: 'node launch' }; },
        create: opts => { macCalls.push({ fn: 'create', opts }); return { ok: true, exists: true, appPath: '/Users/demo/Applications/Antigravity (Powertools).app' }; },
        remove: opts => { macCalls.push({ fn: 'remove', opts }); return { ok: true, removed: true, exists: false }; },
        reveal: opts => { macCalls.push({ fn: 'reveal', opts }); return { ok: true, revealed: true }; }
      },
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
          if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
            vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, data) => { lastReply = JSON.parse(JSON.stringify(data)); } });
          }
          return { result: { value: false } };
        }
      })
    });
    await stop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 7, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const rpc = async (method, payload = {}) => {
      lastReply = null;
      await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 7, payload: JSON.stringify({ id: 1, method, ...payload }) } });
      return lastReply;
    };

    // Single local account: quota.observe records the window's signed-in account
    const obsAllowed = await rpc('quota.observe', { groups: [], accountKey: 'a@example.com' });
    assert.equal(obsAllowed.skipped, undefined);

    // macOS direct-launch RPC handlers forward home, dataDir, pluginDir, platform, nodePath
    assert.equal((await rpc('launcher.macStatus')).exists, false);
    assert.equal((await rpc('launcher.macCreate')).exists, true);
    assert.equal((await rpc('launcher.macReveal')).revealed, true);
    assert.equal((await rpc('launcher.macRemove')).removed, true);
    assert.deepEqual(macCalls.map(c => c.fn), ['inspect', 'create', 'reveal', 'remove']);
    assert.equal(macCalls[0].opts.pluginDir, resolve('.'));
    assert.equal(macCalls[1].opts.nodePath, process.execPath);
    assert.equal(macCalls[1].opts.platform, 'darwin');
    assert.equal(macCalls[1].opts.home, '/Users/demo');
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('duration carries >= 1h and tokens carry >= 1e9 to B across SessionStatsDetails, ContextDetails, and ResponseTurnMeta', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-fmt';
  p.context.__agyToZhTw = toZhTw;
  let capturedEnv = null;
  const renderedByKind = new Map();
  p.context.React = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useEffect() {},
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { renderedByKind.set(mount.dataset.agyPowertoolsRoot, el); },
        unmount() {}
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.HC = ({ children }) => ({ type: 'popover', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'trigger', props: {}, children });
  p.context.JC = props => ({ type: 'dialog', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'button', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'disclosure', props, children: [props.trigger, ...(props.children || [])] });
  p.context.Sy = props => ({ type: 'tooltip', props, children: props.children || [] });
  p.context.dq = props => ({ type: 'icon', props, children: [] });
  p.context.HU = m => m?.stepIndex;
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-fmt';
  p.context.__agyPanels = env => { capturedEnv = env; return { Page: () => null, Sidebar: () => null, dispose() {} }; };

  const parent = { insertBefore(child) { child.isConnected = true; } };
  const trigger = { isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? {} : null };
  const feedbackBtn = { parentElement: { insertBefore(child) { child.isConnected = true; } } };
  const responseEl = {
    isConnected: true,
    firstChild: null,
    children: [],
    insertBefore(child) { child.isConnected = true; },
    closest: sel => sel === '[data-turn-content]' ? {
      querySelector: s => s === '[aria-label="Bad response"]' ? feedbackBtn : null,
      querySelectorAll: () => []
    } : null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  p.context.__agyNativeAdapter.fiber = el => el === responseEl ? { memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { stepIndex: 1 } }] } }, return: null } : null;
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [trigger];
    if (sel === '[data-testid="agent-response"]') return [responseEl];
    return [];
  };

  let stored = { enabled: true, contextRing: true, speedStats: true };
  const sampleState = {
    conversationId: 'conv-fmt',
    modelName: 'Gemini 4 Carbon',
    contextWindow: {
      usedPercent: 24,
      usedTokens: 237700,
      maxTokens: 1000000,
      inputTokens: 8540,
      cacheReadTokens: 229160,
      categories: [
        { key: 'msgs', label: 'Chat Messages', tokens: 237700, percent: 23.8 },
        { key: 'free', label: '剩余空间', tokens: 762300, percent: 76.2 }
      ]
    },
    telemetry: {
      turnCount: 3,
      stepCount: 20,
      totalTokens: 1183000000,
      inputTokens: 14210000,
      cacheReadTokens: 237700,
      outputTokens: 8540,
      thinkingTokens: 381,
      requestCount: 12,
      errorCount: 0,
      toolCount: 6,
      tps: 54,
      peakTps: 88,
      latestTps: 60,
      cacheHitPercent: 92,
      modelTimeMs: 78798000,
      toolTimeMs: 125000,
      avgTtftMs: 42000
    },
    turns: [{
      turnNumber: 1,
      status: 'done',
      stepIndexStart: 1,
      stepIndexEnd: 5,
      durationMs: 78798000,
      completedAtIso: '2026-11-27T10:00:00Z',
      toolCalls: [],
      toolGroups: [],
      modelName: 'Gemini 4 Carbon',
      shortModel: 'Carbon',
      newInputTokens: 8540,
      cacheReadTokens: 229160,
      totalInputTokens: 237700,
      outputTokens: 15000,
      thinkingTokens: 0,
      cacheHitPercent: 96,
      requestCount: 2,
      tps: 58
    }],
    requests: [],
    errors: []
  };

  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...stored });
      else if (req.method === 'settings.set') { stored = { ...stored, ...req.settings }; p.context.__agyPowertoolsReceive(req.id, { ...stored }); }
      else if (req.method === 'state') {
        const reply = JSON.parse(JSON.stringify(sampleState));
        p.context.__agyPowertoolsReceive(req.id, reply);
      }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = { ...stored };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object') {
      if (typeof node.type === 'function') return collectText(node.type({ ...(node.props || {}), children: node.children }));
      return collectText(node.children);
    }
    return '';
  };

  // Hours carry, >=1e9 carries to B (compact token unit is fixed)
  const ringText = collectText(renderedByKind.get('ring'));
  const metaText = collectText(renderedByKind.get('turn-meta'));
  assert.match(ringText, /1\.18B/);
  assert.match(ringText, /14\.2M/);
  assert.match(ringText, /237\.7k/);
  assert.match(ringText, /21小时53分18秒/);
  assert.match(ringText, /2分5秒/);
  assert.match(ringText, /42秒/);
  assert.match(metaText, /237\.7k/);
  assert.match(metaText, /15\.0k/);
  assert.doesNotMatch(`${ringText} ${metaText}`, /[\u00b7\u2022\u2027\u30fb]/);

  p.context.__agyPowertools.dispose();
});

test('QuickPopover tracks available width and preserves its content and width during dismissal', () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const styles = [];
  const states = [];
  const effects = [];
  const resizeObservers = [];
  const winListeners = new Map();
  let stateIdx = 0;
  let quickEnabled = true;

  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'qp-tip-1',
    useState: init => {
      const i = stateIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
    },
    useEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useLayoutEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };

  let innerWidth = 1024;
  let anchorRect = { left: 955, right: 983, top: 38, bottom: 66, width: 28, height: 28 };
  let anchorConnected = true;
  const anchorEl = {
    get isConnected() { return anchorConnected; },
    getBoundingClientRect: () => anchorRect,
    closest: () => null,
    parentElement: null
  };

  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    ResizeObserver: class MockResizeObserver {
      constructor(cb) {
        this.cb = cb;
        this.observed = [];
        this.disconnected = false;
        resizeObservers.push(this);
      }
      observe(el) { this.observed.push(el); }
      disconnect() { this.disconnected = true; }
      trigger() { this.cb([], this); }
    },
    get innerWidth() { return innerWidth; },
    window: {
      addEventListener: (type, fn) => {
        if (!winListeners.has(type)) winListeners.set(type, new Set());
        winListeners.get(type).add(fn);
      },
      removeEventListener: (type, fn) => {
        winListeners.get(type)?.delete(fn);
      }
    },
    document: {
      createElement: tag => ({ tagName: tag, dataset: {}, textContent: '', remove() {} }),
      head: { append: node => styles.push(node) },
      body: { nodeName: 'BODY' },
      documentElement: {}
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1, activePools: [], status: 'unstarted' }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    HC: ({ children, ...p }) => React.createElement('popover', p, ...(Array.isArray(children) ? children : [children])),
    IC: ({ children, ...p }) => React.createElement('popover-trigger', p, ...(Array.isArray(children) ? children : [children])),
    JC: ({ children, ...p }) => React.createElement('popover-content', p, ...(Array.isArray(children) ? children : [children])),
    VP: 'section',
    TP: 'card',
    UP: 'row',
    XP: 'switch'
  });

  vm.runInContext(panelsCode, ctx);
  const panels = ctx.__agyPanels({
    t: v => v,
    options: () => ({ enabled: true, quickOverview: quickEnabled, language: 'zh-CN' }),
    dashboard: () => null,
    loadDashboard: () => Promise.resolve(null),
    loadProxyStatus: () => Promise.resolve(null),
    subscribe: () => () => {},
    revision: () => 0,
    capabilities: () => ({ models: [] })
  });

  const css = styles[0].textContent;
  assert.doesNotMatch(css, /\.pt-qp-pop\{[^}]*64vw/);
  assert.match(css, /\.pt-qp-pop\{[^}]*width:min\(940px,var\(--pt-qp-max-w,calc\(100vw - 24px\)\)\)!important;max-width:calc\(100vw - 24px\)!important;/);

  const render = () => {
    stateIdx = 0;
    effects.length = 0;
    const tree = panels.QuickPopover();
    if (tree?.props?.ref) tree.props.ref(anchorEl);
    return tree;
  };
  const renderAndRunEffects = () => {
    const tree = render();
    const cleanups = effects.map(e => e.fn()).filter(fn => typeof fn === 'function');
    return { tree, cleanups };
  };
  const popupOf = tree => tree.children[0].children[1];
  const popupWidth = () => popupOf(render()).props.style['--pt-qp-max-w'];

  // Closed by default: no width variable or resize listener active
  let pass = renderAndRunEffects();
  assert.equal(popupWidth(), undefined);
  assert.equal(winListeners.get('resize')?.size || 0, 0);

  // Opening at 1024px window keeps 971px available width so min(940px, 971px) stays at full 940px
  pass.tree.children[0].props.onOpenChange(true);
  assert.equal(popupWidth(), '971px');
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(popupWidth(), '971px');
  assert.equal(winListeners.get('resize')?.size, 1);

  // Re-observing the same geometry preserves the existing width
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '971px');

  // Shrinking to 960px (half-screen) caps to 907px (rect.right - 12px left margin) rather than 64vw (614px)
  innerWidth = 960;
  anchorRect = { left: 891, right: 919, top: 38, bottom: 66, width: 28, height: 28 };
  for (const fn of winListeners.get('resize')) fn();
  assert.equal(popupWidth(), '907px');

  // Expanding back to wide 1728px updates available width to 1674px (so min(940px, 1674px) returns to 940px)
  innerWidth = 1728;
  anchorRect = { left: 1658, right: 1686, top: 38, bottom: 66, width: 28, height: 28 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '1674px');

  // Left-half anchor edge case prefers larger right-side space instead of collapsing against left margin
  innerWidth = 1000;
  anchorRect = { left: 20, right: 48, top: 38, bottom: 66, width: 28, height: 28 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '968px');

  // Disconnected or zero-size anchor skips overwriting
  anchorRect = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '968px');
  anchorConnected = false;
  anchorRect = { left: 955, right: 983, top: 38, bottom: 66, width: 28, height: 28 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '968px');

  // The native primitive keeps the card visible until its exit animation ends
  anchorConnected = true;
  pass.tree.children[0].props.onOpenChange(false);
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(pass.tree.children[0].props.open, false);
  assert.equal(popupWidth(), '968px');
  assert.equal(popupOf(pass.tree).children[0].props.className, 'pt-qp');
  assert.equal(winListeners.get('resize')?.size || 0, 0);
  assert.equal(resizeObservers.every(ro => ro.disconnected), true);

  // Reopening measures the current anchor before presenting the card
  pass.tree.children[0].props.onOpenChange(true);
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(popupWidth(), '971px');
  quickEnabled = false;
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(pass.tree, null);
  assert.equal(winListeners.get('resize')?.size || 0, 0);
  panels.dispose();
});

test('Issue #114: pinOverview keeps Overview docked in narrow windows, mounts inline header Pin button, and cleans up cleanly', async () => {
  const p = page(true);
  let fakeNow = 10_000;
  const origDateNow = Date.now;
  const scheduledTimers = [];
  let timerSeq = 1;
  const winResizeListeners = new Set();
  const rootMounts = new Map();
  const renderedByKind = new Map();
  let env = null;
  let stored = { enabled: true, pinOverview: false, keepTurnOutline: true, keepOverviewOpen: true, language: 'zh-CN' };

  const headerFlex = {
    isConnected: true,
    children: [],
    insertCount: 0,
    syncSiblings() {
      for (let i = 0; i < this.children.length; i++) {
        this.children[i].parentElement = this;
        this.children[i].nextSibling = this.children[i + 1] || null;
      }
    },
    insertBefore(child, before) {
      this.insertCount++;
      const existing = this.children.indexOf(child);
      if (existing >= 0) this.children.splice(existing, 1);
      child.isConnected = true;
      const origRemove = child.remove;
      child.remove = () => {
        const idx = this.children.indexOf(child);
        if (idx >= 0) this.children.splice(idx, 1);
        this.syncSiblings();
        origRemove?.call(child);
      };
      const idx = before ? this.children.indexOf(before) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      this.syncSiblings();
    }
  };
  const customizeTrigger = {
    isConnected: true,
    parentElement: headerFlex,
    dataset: {},
    getAttribute: k => k === 'data-testid' ? 'overview-panel-customize-trigger' : null
  };
  headerFlex.children.push(customizeTrigger);
  headerFlex.syncSiblings();

  let overviewPresent = true;
  const overviewPanel = {
    isConnected: true,
    querySelector: sel => sel === '[data-testid="overview-panel-customize-trigger"]' ? customizeTrigger : null
  };

  let ovCalls = [];
  let overlayCalls = [];
  let toggleCalls = 0;
  let ovState = {
    cascadeId: 'conv-pin-1',
    presentation: 'panel',
    breakpoint: 'small',
    hasContent: true,
    hydrated: true,
    isOpen: true,
    overlayOpen: false,
    isPanelVisible: false,
    setBreakpoint(bp, id) {
      ovCalls.push({ bp, id });
      ovState.breakpoint = bp;
      ovState.isPanelVisible = bp !== 'small' && ovState.isOpen;
    },
    setOverlayOpen(v) {
      overlayCalls.push(v);
      ovState.overlayOpen = v;
    },
    setDropdownOpen() {},
    togglePanel() {
      toggleCalls++;
      ovState.isOpen = !ovState.isOpen;
      ovState.isPanelVisible = ovState.isOpen && ovState.breakpoint !== 'small';
    }
  };

  p.context.Date = class MockDate extends Date {
    static now() { return fakeNow; }
  };
  p.context.setTimeout = (cb, delay) => {
    const id = timerSeq++;
    scheduledTimers.push({ id, cb, delay, cleared: false });
    return id;
  };
  p.context.clearTimeout = id => {
    const item = scheduledTimers.find(t => t.id === id);
    if (item) item.cleared = true;
  };
  p.context.window = {
    addEventListener(type, fn, opts) {
      if (type !== 'resize') return;
      winResizeListeners.add(fn);
      opts?.signal?.addEventListener?.('abort', () => winResizeListeners.delete(fn), { once: true });
    },
    removeEventListener(type, fn) {
      if (type === 'resize') winResizeListeners.delete(fn);
    }
  };
  p.context.location = { pathname: '/c/conv-pin-1' };
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.ReactDOM = {
    createRoot(mount) {
      const kind = mount.dataset?.agyPowertoolsRoot || '';
      rootMounts.set(kind, mount);
      return {
        render(el) { renderedByKind.set(kind, el); },
        unmount() { rootMounts.delete(kind); renderedByKind.delete(kind); }
      };
    }
  };
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter = {
    wrap: el => el,
    installPage: () => true,
    overview: () => ovState,
    dispose() {}
  };
  p.context.__agyInitialSettings = { ...stored };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.set') {
      stored = { ...stored, ...req.settings };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ...stored }));
      return;
    }
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ...stored }));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelector = sel => (sel === '[data-testid="overview-panel"]' && overviewPresent) ? overviewPanel : null;

  const renderTree = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') return renderTree(node.type({ ...node.props, children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderTree) };
  };
  const findById = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const x of node) { const r = findById(x, id); if (r) return r; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    return findById(node.children, id);
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };

  try {
    vm.runInContext(source, p.context);
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    // 1. Narrow-viewport CSS and keepTurnOutline CSS are installed in densityStyle
    const densityCss = p.nodes.find(el => el.dataset?.agyDensityStyle === '')?.textContent || '';
    assert.match(densityCss, /@media \(max-width: 1120px\)\{[\s\S]*html\[data-agy-pin-overview\] \[data-testid="overview-panel-host"\][^\{]*\{--overview-panel-reserve:clamp\(220px,28vw,320px\)!important\}/);
    assert.match(densityCss, /@media \(max-width: 1120px\)\{[\s\S]*html\[data-agy-pin-overview\] \[data-testid="overview-panel-host-sibling"\]\{width:clamp\(220px,28vw,320px\)!important;max-width:clamp\(220px,28vw,320px\)!important\}/);
    assert.match(densityCss, /html\[data-agy-keep-outline\]\[data-agy-pin-overview\] \[data-testid="overview-panel-host"\][^\{]*\{--conversation-nav-reserve:3\.5rem\}/);

    // 2. Default state: pinOverview=false -> attribute off, breakpoint stays 'small', inline pin button mounted directly before customize trigger
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    assert.equal(ovCalls.length, 0);
    assert.equal(ovState.breakpoint, 'small');
    assert.deepEqual(
      headerFlex.children.map(c => c.dataset?.agyPowertoolsRoot || 'customize-trigger'),
      ['overview-pin', 'customize-trigger']
    );
    const insertsAfterInit = headerFlex.insertCount;
    assert.equal(insertsAfterInit, 1);

    // Inspect unpinned button: inline outline SVG push-pin icon, native monochrome muted style, aria-pressed=false, left tooltip
    let pinTree = renderTree(renderedByKind.get('overview-pin'));
    let pinBtn = findById(pinTree, 'agy-overview-pin-btn');
    assert.ok(pinBtn);
    assert.equal(pinBtn.props['aria-pressed'], false);
    assert.equal(pinBtn.props['data-pt-tip'], '固定概览面板（窄窗口不自动隐藏）');
    assert.equal(pinBtn.props['aria-label'], '固定概览面板（窄窗口不自动隐藏）');
    assert.equal(pinBtn.props['data-pt-tip-place'], 'left');
    assert.equal(pinBtn.props.style?.color, 'var(--muted-foreground)');
    assert.equal(pinBtn.props.style?.background, 'transparent');
    assert.equal(pinBtn.props.style?.opacity, 0.55);
    const svgs = findAll(pinBtn, n => n.type === 'svg');
    assert.equal(svgs.length, 1);
    assert.equal(svgs[0].props.fill, 'none');
    assert.equal(svgs[0].props.strokeWidth, 1.5);
    assert.ok(findAll(svgs[0], n => n.type === 'path').length >= 2);
    assert.doesNotMatch(densityCss, /\.agy-overview-pin-btn[^\n]*var\(--primary\)/);

    // 3. Clicking the Pin button toggles pinOverview=true, sets data-agy-pin-overview, promotes breakpoint -> 'medium', closes overlay if open
    ovState.overlayOpen = true;
    pinBtn.props.onClick({ stopPropagation() {} });
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    assert.equal(stored.pinOverview, true);
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), true);
    assert.deepEqual(ovCalls, [{ bp: 'medium', id: 'conv-pin-1' }]);
    assert.deepEqual(overlayCalls, [false]);
    assert.equal(ovState.breakpoint, 'medium');
    assert.equal(ovState.overlayOpen, false);

    // Zero insertBefore ping-pong after toggle + repeated mounts; pinned uses solid monochrome ink without blue box
    assert.equal(headerFlex.insertCount, insertsAfterInit);
    pinTree = renderTree(renderedByKind.get('overview-pin'));
    pinBtn = findById(pinTree, 'agy-overview-pin-btn');
    assert.equal(pinBtn.props['aria-pressed'], true);
    assert.equal(pinBtn.props['data-pt-tip'], '取消固定概览面板');
    assert.equal(pinBtn.props['aria-label'], '取消固定概览面板');
    assert.equal(pinBtn.props.style?.color, 'var(--foreground)');
    assert.equal(pinBtn.props.style?.background, 'transparent');
    assert.equal(pinBtn.props.style?.opacity, 0.85);
    const pinnedSvg = findAll(pinBtn, n => n.type === 'svg')[0];
    assert.equal(pinnedSvg.props.fill, 'currentColor');
    assert.equal(pinnedSvg.props.strokeWidth, 1.2);

    // 4. Resize listener promotes narrow breakpoint back to 'medium' and obeys tight-loop throttle (<60ms)
    assert.equal(winResizeListeners.size, 1);
    ovState.breakpoint = 'small';
    // Within 60ms for same (cascadeId, breakpoint) -> throttled
    fakeNow += 20;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 1);
    // Advance > 80ms -> leading resize promotes immediately
    fakeNow += 100;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 2);
    assert.deepEqual(ovCalls.at(-1), { bp: 'medium', id: 'conv-pin-1' });
    // Trailing timer catches delayed ResizeObserver flip to 'small'
    ovState.breakpoint = 'small';
    fakeNow += 150;
    for (const t of [...scheduledTimers]) {
      if (!t.cleared && t.delay === 140) { t.cleared = true; t.cb(); }
    }
    assert.equal(ovCalls.length, 3);
    assert.equal(ovState.breakpoint, 'medium');

    // 5. Promotes even when Antigravity 2.35.2 transiently reports isOpen=false/hasContent=false at 'small',
    //    but respects hostMounted === false, presentation === 'dropdown', and explicit user close
    fakeNow += 200;
    ovState.isOpen = false;
    ovState.hasContent = false;
    ovState.breakpoint = 'small';
    ovState.isPanelVisible = false;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 4);
    assert.equal(ovState.breakpoint, 'medium');

    fakeNow += 200;
    ovState.breakpoint = 'small';
    ovState.hostMounted = false;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 4);
    assert.equal(toggleCalls, 0);

    fakeNow += 200;
    ovState.hostMounted = true;
    ovState.isOpen = true;
    ovState.hasContent = true;
    ovState.presentation = 'dropdown';
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 4);

    // 6. 中文提示 & 切换固定状态不产生乒乓插入
    ovState.presentation = 'panel';
    await env.change({ language: 'zh-CN' });
    assert.equal(headerFlex.insertCount, insertsAfterInit);
    pinBtn = findById(renderTree(renderedByKind.get('overview-pin')), 'agy-overview-pin-btn');
    assert.equal(pinBtn.props['data-pt-tip'], '取消固定概览面板');
    await env.change({ pinOverview: false });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    pinBtn = findById(renderTree(renderedByKind.get('overview-pin')), 'agy-overview-pin-btn');
    assert.equal(pinBtn.props['data-pt-tip'], '固定概览面板（窄窗口不自动隐藏）');

    // 7. Re-pin, then disable master switch -> removes data-agy-pin-overview & unmounts pin button cleanly
    await env.change({ pinOverview: true });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), true);
    assert.equal(rootMounts.has('overview-pin'), true);

    await env.change({ enabled: false });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    assert.equal(rootMounts.has('overview-pin'), false);
    assert.deepEqual(
      headerFlex.children.map(c => c.dataset?.agyPowertoolsRoot || 'customize-trigger'),
      ['customize-trigger']
    );

    // Re-enable -> restores attribute and button; dispose -> removes both and detaches resize listener
    await env.change({ enabled: true });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), true);
    assert.equal(rootMounts.has('overview-pin'), true);

    p.context.__agyPowertools.dispose();
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    assert.equal(rootMounts.has('overview-pin'), false);
    assert.equal(winResizeListeners.size, 0);
  } finally {
    Date.now = origDateNow;
    p.context.__agyPowertools?.dispose?.();
  }
});

test('Issue #114: Settings panel renders two groups and places pinOverview below keepOverviewOpen under Stats', () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const hookStore = new Map();
  let curHooks = [];
  let stateIdx = 0;
  const changes = [];
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'id-1',
    useState: init => {
      const i = stateIdx++;
      if (!(i in curHooks)) curHooks[i] = typeof init === 'function' ? init() : init;
      const bag = curHooks;
      return [bag[i], val => { bag[i] = typeof val === 'function' ? val(bag[i]) : val; }];
    },
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: v => ({ current: v }),
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    document: {
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      head: { append() {} },
      body: {},
      documentElement: { style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' } }
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1 }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    HC: 'popover',
    IC: 'popover-trigger',
    JC: 'popover-content',
    VP: 'section',
    TP: 'card',
    UP: 'row',
    XP: 'switch'
  });
  vm.runInContext(panelsCode, ctx);
  let opts = { enabled: true, keepOverviewOpen: true, pinOverview: false };
  const panels = ctx.__agyPanels({
    t: s => s,
    options: () => opts,
    revision: () => 1,
    subscribe: () => () => {},
    capabilities: () => ({}),
    settingsError: () => '',
    customFontError: () => '',
    customFontNotice: () => '',
    fontInfo: () => ({}),
    proxyStatus: () => null,
    updateNotice: () => null,
    macDirectLauncher: () => null,
    change: patch => { changes.push(patch); opts = { ...opts, ...patch }; }
  });

  const renderTree = (node, path = 'root') => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((child, idx) => renderTree(child, `${path}.${idx}`));
    if (typeof node.type === 'function') {
      const key = `${path}:${node.type.name || 'fn'}`;
      if (!hookStore.has(key)) hookStore.set(key, []);
      const prevHooks = curHooks, prevIdx = stateIdx;
      curHooks = hookStore.get(key);
      stateIdx = 0;
      let out;
      try { out = node.type({ ...node.props, children: node.children }); }
      finally { curHooks = prevHooks; stateIdx = prevIdx; }
      return renderTree(out, key);
    }
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map((child, idx) => renderTree(child, `${path}/${idx}`)) };
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };
  const findById = (node, id) => findAll(node, n => n.props?.['data-testid'] === id)[0] || null;

  // Render Settings -> two groups only (Appearance, Stats); pinOverview sits right after keepOverviewOpen
  const tree = renderTree(React.createElement(panels.Settings));
  const sections = findAll(tree, n => n.type === 'section');
  assert.deepEqual(sections.map(sec => sec.props.title), ['外观', '统计']);
  const rows = findAll(tree, n => n.type === 'row' && typeof n.props?.['data-testid'] === 'string');
  const rowIds = rows.map(r => r.props['data-testid']);
  assert.deepEqual(rowIds, [
    'agy-setting-row-enabled', 'agy-setting-row-localizeHostUi', 'agy-setting-row-compact',
    'agy-setting-row-contextRing', 'agy-setting-row-speedStats', 'agy-setting-row-quickOverview', 'agy-setting-row-overviewQuota',
    'agy-setting-row-progress', 'agy-setting-row-keepOverviewOpen', 'agy-setting-row-pinOverview', 'agy-setting-row-responseBranch'
  ]);
  const pinRow = rows[rowIds.indexOf('agy-setting-row-pinOverview')];
  assert.equal(pinRow.props.label, '窄窗口固定概览面板');
  assert.equal(pinRow.props.description, '默认关闭。开启后在窗口缩窄时保持右侧概览侧停不自动隐藏，也可点概览右上角图钉快速切换。');
  pinRow.props.rightElement.props.onCheckedChange(true);
  assert.deepEqual(JSON.parse(JSON.stringify(changes)), [{ pinOverview: true }]);

  // Category tabs, cross-group search, import/export and per-group reset are gone
  for (const id of ['agy-settings-categories', 'agy-settings-search', 'agy-export-settings-btn', 'agy-import-settings-btn', 'agy-section-reset-features-telemetry']) {
    assert.equal(findById(tree, id), null, id);
  }
  panels.dispose();
});



test('PR #149 cherry-picks: ContextDetails hover-linked segments + 2-color step cache split bar and SessionStatsDetails scoped SVG throughput sparkline', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-pr149';
  let lastRingEl = null;
  const flexParent = { children: [], style: {}, append() {}, insertBefore() {} };
  const card = { dataset: {}, querySelector: () => null };
  const model = {
    isConnected: true,
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });

  const stateStores = new Map();
  let activeSlot = 'root';
  let hookIdx = 0;
  let idSeq = 0;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => {
      if (!stateStores.has(activeSlot)) stateStores.set(activeSlot, []);
      const arr = stateStores.get(activeSlot);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], v => { arr[i] = typeof v === 'function' ? v(arr[i]) : v; }];
    },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = tree;
        },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-pr149';

  const baseTs = Date.UTC(2026, 10, 28, 12, 0, 0);
  const requests = Array.from({ length: 18 }, (_, i) => ({
    id: `req-${i + 1}`,
    model: i % 2 === 0 ? 'Gemini 3.1 Pro' : 'Claude Sonnet 4.6',
    timestampMs: baseTs + i * 30_000,
    tps: i === 2 ? 0 : 40 + i * 3,
    inputTokens: i === 17 ? 4000 : 1000,
    cacheReadTokens: i === 17 ? 6000 : 9000,
    outputTokens: 300
  }));
  const sampleState = {
    conversationId: 'conv-pr149',
    modelName: 'Gemini 3.1 Pro',
    costUsd: 0.25,
    contextWindow: {
      usedTokens: 120000,
      maxTokens: 1000000,
      usedPercent: 12,
      inputTokens: 4000,
      cacheReadTokens: 16000,
      compactedPending: false,
      compactions: 0,
      categories: [
        { key: 'chat', label: 'Chat Messages', tokens: 80000, percent: 8 },
        { key: 'tools', label: 'Tools', tokens: 40000, percent: 4 },
        { key: 'free', label: '剩余空间', tokens: 880000, percent: 88 }
      ],
      models: []
    },
    telemetry: {
      turnCount: 4,
      stepCount: 18,
      totalTokens: 250000,
      requestCount: 18,
      errorCount: 0,
      toolCount: 7,
      tps: 68.5,
      peakTps: 91,
      latestTps: 91,
      cacheHitPercent: 90,
      inputTokens: 18000,
      cacheReadTokens: 162000,
      outputTokens: 5400,
      thinkingTokens: 1200,
      modelTimeMs: 4200,
      toolTimeMs: 1100,
      avgTtftMs: 260
    },
    progress: { status: 'complete', toolCount: 7, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests,
    errors: []
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const renderSlot = (slot, el) => {
    activeSlot = slot;
    hookIdx = 0;
    return expand(el);
  };

  assert.ok(lastRingEl);
  activeSlot = 'ring';
  hookIdx = 0;
  const ringTree = lastRingEl.type(lastRingEl.props);
  const ctxPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-popup')[0];
  const statsPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  assert.ok(ctxPopup && statsPopup);
  const ctxDetailsEl = ctxPopup.children[0];
  const statsDetailsEl = statsPopup.children[0];
  assert.equal(typeof ctxDetailsEl.type, 'function');
  assert.equal(typeof statsDetailsEl.type, 'function');

  // 1. ContextDetails: hover-linked segments & rows + 2-color theme-var step cache split bar
  let ctxTree = renderSlot('ctx', ctxDetailsEl);
  const chatSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-chat')[0];
  const toolsSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0];
  assert.ok(chatSeg && toolsSeg);
  assert.equal(chatSeg.props['data-active'], undefined);

  // Hover bar segment -> highlights matching segment & row, dims others
  chatSeg.props.onMouseEnter();
  ctxTree = renderSlot('ctx', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-chat')[0].props['data-active'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0].props['data-dimmed'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-chat')[0].props['data-active'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props['data-dimmed'], 'true');

  // Hover legend row -> bidirectionally highlights its bar segment
  findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props.onMouseEnter();
  ctxTree = renderSlot('ctx', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0].props['data-active'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-chat')[0].props['data-dimmed'], 'true');
  findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props.onMouseLeave();
  ctxTree = renderSlot('ctx', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0].props['data-active'], undefined);

  // 2-color horizontal step input cache split bar (80% cached vs 20% new) using theme CSS vars
  const cacheBar = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-step-cache-bar')[0];
  const cachedSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-step-cache-bar-cached')[0];
  const newSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-step-cache-bar-new')[0];
  assert.ok(cacheBar && cachedSeg && newSeg);
  assert.equal(cachedSeg.props.style.width, '80.00%');
  assert.equal(newSeg.props.style.width, '20.00%');
  assert.match(cachedSeg.props.style.background, /^var\(--/);
  assert.match(newSeg.props.style.background, /^var\(--/);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(ctxTree)), false);

  // 2. SessionStatsDetails: scoped SVG dual-line sparkline (speed + cache hit rate, capped at 14), theme vars only, interactive hover, full tok/s kept
  let statsTree = renderSlot('stats', statsDetailsEl);
  const sparkCard = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-throughput-sparkline')[0];
  const sparkSvg = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0];
  const avgLine = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-avg-line')[0];
  const cacheLine = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-line')[0];
  const sparkLegend = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-legend')[0];
  assert.ok(sparkCard && sparkSvg && avgLine && cacheLine && sparkLegend);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-axis').length, 0);
  assert.equal(cacheLine.props.stroke, 'var(--success)');
  assert.ok(collectText(sparkLegend).includes('速度 (tok/s)') && collectText(sparkLegend).includes('缓存命中率 (%)'));

  const grad = findAll(sparkSvg, n => n.type === 'linearGradient')[0];
  const areaPath = findAll(sparkSvg, n => n.type === 'path' && String(n.props?.fill || '').startsWith('url(#'))[0];
  assert.ok(grad && areaPath);
  assert.match(grad.props.id, /^agy-spark-grad-r\d+$/);
  assert.equal(areaPath.props.fill, `url(#${grad.props.id})`);

  // Zero hardcoded raw hex colors inside sparkline
  const sparkJson = JSON.stringify(sparkCard);
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(sparkJson), false, `Sparkline must use theme CSS variables only, found hex in: ${sparkJson}`);

  // Default header shows last 14 count and full tok/s average
  const statsTextBefore = collectText(statsTree);
  assert.ok(statsTextBefore.includes('近 14 次'));
  assert.ok(statsTextBefore.includes('68.5 tok/s'));
  assert.ok(statsTextBefore.includes('91 tok/s'));
  assert.ok(statsTextBefore.includes('4 / 18'));
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(statsTextBefore), false);

  // Pointer hover near left edge picks first point of the last-14 slice (request #5, tps = 40 + 4*3 = 52, cacheHit = 90%)
  sparkSvg.props.onMouseMove({
    clientX: 10,
    currentTarget: { getBoundingClientRect: () => ({ left: 10, width: 244 }) }
  });
  statsTree = renderSlot('stats', statsDetailsEl);
  const reqLabel = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-req')[0];
  const readout = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-readout')[0];
  const cacheReadout = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-readout')[0];
  const meta = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-meta')[0];
  const cacheDotLeft = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-dot')[0];
  assert.ok(reqLabel && readout && cacheReadout && meta && cacheDotLeft);
  assert.ok(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-crosshair')[0]);
  assert.ok(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-dot')[0]);
  assert.equal(collectText(reqLabel), '#5');
  assert.equal(collectText(readout), '52 tok/s');
  assert.equal(collectText(cacheReadout), '90%');
  assert.ok(collectText(meta).includes('Gemini 3.1 Pro'));
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(statsTree)), false);

  // Pointer hover near right edge picks last point (#18, tps = 91, cacheHit = 60% -> lower cy than 90%)
  findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0].props.onMouseMove({
    clientX: 254,
    currentTarget: { getBoundingClientRect: () => ({ left: 10, width: 244 }) }
  });
  statsTree = renderSlot('stats', statsDetailsEl);
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-req')[0]), '#18');
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-readout')[0]), '91 tok/s');
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-readout')[0]), '60%');
  const cacheDotRight = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-dot')[0];
  assert.ok(Number(cacheDotRight.props.cy) > Number(cacheDotLeft.props.cy));

  // Mouse leave clears crosshair & hover readout
  findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0].props.onMouseLeave();
  statsTree = renderSlot('stats', statsDetailsEl);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-crosshair').length, 0);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-dot').length, 0);

  // Graceful single-series fallback when requests lack cache hit metrics
  const noCacheState = {
    ...sampleState,
    conversationId: 'conv-nocache',
    requests: requests.map(r => ({ id: r.id, model: r.model, timestampMs: r.timestampMs, tps: r.tps, outputTokens: r.outputTokens }))
  };
  statsTree = renderSlot('stats', { ...statsDetailsEl, props: { data: noCacheState } });
  assert.ok(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-throughput-sparkline')[0]);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-line').length, 0);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-axis').length, 0);

  p.context.__agyPowertools.dispose();
});

test('Issue #169: installThemeTooltips hides via visibility, dedupes stale popups, cancels unhovered timers, uses on-demand pointermove, and dismisses on cancel/leave/hidden', () => {
  const docListeners = new Map();
  const rootListeners = new Map();
  const created = [];
  const timers = [];
  let nextTid = 1;
  const makeEl = tag => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      dataset: {},
      style: {},
      className: '',
      textContent: '',
      isConnected: true,
      attrs: new Map(),
      children: [],
      append(...items) { this.children.push(...items); },
      remove() {
        this.isConnected = false;
        const idx = body.children.indexOf(this);
        if (idx >= 0) body.children.splice(idx, 1);
      },
      setAttribute(k, v) { this.attrs.set(k, String(v)); },
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
      removeAttribute(k) { this.attrs.delete(k); },
      hasAttribute(k) { return this.attrs.has(k); },
      getBoundingClientRect: () => ({ width: 200, height: 28, left: 0, top: 0, right: 200, bottom: 28 })
    };
    created.push(el);
    return el;
  };
  const head = { children: [], append(...items) { this.children.push(...items); } };
  const body = { children: [], append(...items) { this.children.push(...items); } };
  const addTo = (map, type, fn, opts) => {
    if (!map.has(type)) map.set(type, []);
    map.get(type).push(fn);
    opts?.signal?.addEventListener?.('abort', () => {
      const list = map.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }, { once: true });
  };
  const removeFrom = (map, type, fn) => {
    const list = map.get(type) || [];
    const idx = list.indexOf(fn);
    if (idx >= 0) list.splice(idx, 1);
  };
  const docEl = {
    toggleAttribute() {},
    removeAttribute() {},
    style: { setProperty() {}, removeProperty() {} },
    clientWidth: 1000,
    clientHeight: 700,
    addEventListener: (type, fn, opts) => addTo(rootListeners, type, fn, opts),
    removeEventListener: (type, fn) => removeFrom(rootListeners, type, fn)
  };
  const doc = {
    readyState: 'complete',
    hidden: false,
    head,
    body,
    documentElement: docEl,
    createElement: tag => makeEl(tag),
    addEventListener: (type, fn, opts) => addTo(docListeners, type, fn, opts),
    removeEventListener: (type, fn) => removeFrom(docListeners, type, fn),
    querySelectorAll: sel => (sel === '#agy-pt-tip-pop' ? body.children.filter(c => c.id === 'agy-pt-tip-pop') : []),
    querySelector: () => null
  };
  // Seed a stale duplicate #agy-pt-tip-pop left in body before boot
  const stalePop = makeEl('div');
  stalePop.id = 'agy-pt-tip-pop';
  stalePop.dataset.open = 'true';
  body.children.push(stalePop);

  const fireDoc = (type, evt) => { for (const fn of [...(docListeners.get(type) || [])]) fn(evt); };
  const fireRoot = (type, evt) => { for (const fn of [...(rootListeners.get(type) || [])]) fn(evt); };

  const ctx = vm.createContext({
    document: doc,
    location: { pathname: '/' },
    innerWidth: 1000,
    innerHeight: 700,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } },
    HC() {},
    __agyNativeAdapter: { wrap() {} }, __agyAccounts: { resolveCurrentAccount },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: (fn, ms) => { const entry = { id: nextTid++, fn, ms, cleared: false }; timers.push(entry); return entry.id; },
    clearTimeout: id => { const found = timers.find(t => t.id === id); if (found) found.cleared = true; }
  });
  vm.runInContext(source, ctx);

  // 1. CSS rules enforce visibility:hidden by default and visibility:visible when data-open=true
  const styleEl = head.children[0];
  assert.match(styleEl.textContent, /\.pt-tip-pop\{[^}]*visibility:hidden;[^}]*opacity:0;/);
  assert.match(styleEl.textContent, /\.pt-tip-pop\[data-open=true\]\{visibility:visible;opacity:1;/);
  // Zero idle pointermove listener before any tooltip is active
  assert.equal((docListeners.get('pointermove') || []).length, 0);

  const makeTipHost = (tip, rect, { hovered = true, focusVisible = false } = {}) => {
    const attrs = new Map([['data-pt-tip', tip]]);
    let isHovered = hovered;
    let isFocusVis = focusVisible;
    const host = {
      isConnected: true,
      setHovered(v) { isHovered = v; },
      setFocusVisible(v) { isFocusVis = v; },
      matches: sel => (sel === ':hover' ? isHovered : sel === ':focus-visible' ? isFocusVis : false),
      contains: node => node === host,
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      hasAttribute: k => attrs.has(k),
      closest: sel => (sel === '[data-pt-tip]' ? host : null),
      getBoundingClientRect: () => rect
    };
    return host;
  };

  const footerBtn = makeTipHost('Copy response', { left: 100, right: 140, top: 300, bottom: 328, width: 40, height: 28 }, { hovered: true });
  const unrelatedEl = { closest: () => null };

  // 2. Stale 180ms timer does NOT pop open zombie tooltip if mouse left (:hover === false)
  fireDoc('pointerover', { target: footerBtn });
  assert.equal((docListeners.get('pointermove') || []).length, 1, 'On-demand pointermove attached while activeTarget is set');
  footerBtn.setHovered(false);
  const timer1 = timers.filter(t => !t.cleared && t.ms === 180).at(-1);
  assert.ok(timer1);
  timer1.fn();
  assert.equal(body.children.filter(c => c.id === 'agy-pt-tip-pop' && c !== stalePop).length, 0, 'Zombie tooltip must not open');
  assert.equal((docListeners.get('pointermove') || []).length, 0, 'pointermove detached after stale timer hides');

  // 3. Valid hover opens tooltip, removes stale duplicate #agy-pt-tip-pop, and keeps tooltip open while pointer is inside rect (+2px tol)
  footerBtn.setHovered(true);
  fireDoc('pointerover', { target: footerBtn });
  const timer2 = timers.filter(t => !t.cleared && t.ms === 180).at(-1);
  assert.ok(timer2);
  timer2.fn();
  assert.equal(stalePop.isConnected, false, 'Stale duplicate #agy-pt-tip-pop must be removed');
  const pops = body.children.filter(c => c.id === 'agy-pt-tip-pop');
  assert.equal(pops.length, 1);
  const pop = pops[0];
  assert.equal(pop.dataset.open, 'true');
  assert.equal((docListeners.get('pointermove') || []).length, 1);

  // Pointermove inside target (+2px tolerance) keeps tooltip open
  fireDoc('pointermove', { target: unrelatedEl, clientX: 142, clientY: 330 });
  assert.equal(pop.dataset.open, 'true');
  // Pointermove outside target (>2px outside) immediately hides and detaches pointermove (zero idle cost)
  fireDoc('pointermove', { target: unrelatedEl, clientX: 150, clientY: 360 });
  assert.equal(pop.dataset.open, 'false');
  assert.equal((docListeners.get('pointermove') || []).length, 0);

  // 4. Disconnected activeTarget hides immediately on pointermove
  fireDoc('pointerover', { target: footerBtn }); // warm transition opens immediately
  assert.equal(pop.dataset.open, 'true');
  footerBtn.isConnected = false;
  fireDoc('pointermove', { target: footerBtn, clientX: 110, clientY: 310 });
  assert.equal(pop.dataset.open, 'false');
  assert.equal((docListeners.get('pointermove') || []).length, 0);
  footerBtn.isConnected = true;

  // 5. pointercancel, documentElement pointerleave/mouseleave, and document visibilitychange (hidden) all dismiss cleanly
  footerBtn.setFocusVisible(true);
  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  fireDoc('pointercancel', {});
  assert.equal(pop.dataset.open, 'false');

  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  fireRoot('pointerleave', {});
  assert.equal(pop.dataset.open, 'false');

  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  fireRoot('mouseleave', {});
  assert.equal(pop.dataset.open, 'false');

  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  doc.hidden = false;
  fireDoc('visibilitychange', {});
  assert.equal(pop.dataset.open, 'true', 'visibilitychange with hidden=false keeps tooltip open');
  doc.hidden = true;
  fireDoc('visibilitychange', {});
  assert.equal(pop.dataset.open, 'false', 'visibilitychange with hidden=true hides tooltip');
  assert.equal((docListeners.get('pointermove') || []).length, 0);

  ctx.__agyPowertools.dispose();
});

test('Requests table formats timestamps as 19-char YYYY-MM-DD HH:mm:ss across locales and clips .pt-date overflow', () => {
  const styles = [];
  let opts = { enabled: true, language: 'ko' };
  const ts1 = new Date(2026, 10, 30, 12, 54, 36).getTime();
  const ts2 = new Date(2026, 0, 5, 0, 5, 9).getTime();
  const dashboardData = {
    requests: [
      { id: 'req-ko-1', conversationId: 'conv-1', model: 'Gemini 4 Hydrogen (High)', timestampMs: ts1, inputTokens: 100, cacheReadTokens: 200, outputTokens: 50, cacheHitPercent: 66.7, status: 'success', tps: 80, ttftMs: 500, costUsd: 0.01 },
      { id: 'req-ko-2', conversationId: 'conv-1', model: 'Gemini 4 Hydrogen (High)', timestampMs: ts2, inputTokens: 100, cacheReadTokens: 0, outputTokens: 20, cacheHitPercent: 0, status: 'success', tps: 50, ttftMs: 400, costUsd: 0.005 }
    ],
    errors: []
  };
  const passThrough = ({ children }) => children;
  const ctx = vm.createContext({
    document: { head: { append(el) { styles.push(el); } }, createElement: () => ({ dataset: {}, textContent: '', remove() {} }) },
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useState: init => [typeof init === 'function' ? init() : init, () => {}],
      useEffect: () => {}
    },
    __agyDashboard: {},
    kT: passThrough, lT: passThrough, mT: passThrough,
    nT: props => ({ type: 'menu-item', props, children: props.children || [] }),
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    dq: props => ({ type: 'icon', props, children: [] })
  });
  vm.runInContext(readFileSync('lib/native-panels.js', 'utf8'), ctx);

  const expand = node => !node || typeof node !== 'object' ? node : Array.isArray(node) ? node.map(expand) : typeof node.type === 'function' ? expand(node.type({ ...(node.props || {}), children: node.children })) : { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  const findByTestId = (node, id) => !node || typeof node !== 'object' ? null : Array.isArray(node) ? node.reduce((hit, n) => hit || findByTestId(n, id), null) : node.props?.['data-testid'] === id ? node : findByTestId(node.children, id);
  const collectText = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(collectText).join(' ') : collectText(node.children);

  const panels = ctx.__agyPanels({ t: s => s, options: () => opts, state: () => ({}), capabilities: () => ({}) });

  // 1. Date cells in the fixed-layout Requests table clip overflow so timestamps cannot overlap the Model column
  assert.match(styles.map(s => s.textContent).join('\n'), /\.pt-requests \.pt-date\{[^}]*overflow:hidden[^}]*text-overflow:ellipsis/);

  // 2. Timestamps use a fixed 19-char ISO 8601-based local format (YYYY-MM-DD HH:mm:ss) across locales, including zero-padded midnight
  const renderTable = (errors = false) => findByTestId(expand({ type: panels.EventTable, props: { dashboard: dashboardData, errors }, children: [] }), errors ? 'agy-errors-table' : 'agy-requests-table');
  for (const errors of [false, true]) {
    assert.equal(renderTable(errors).children.find(child => child?.type === 'colgroup').children[0].props.style.width, 164);
  }
  for (const language of ['ko', 'en']) {
    opts = { enabled: true, language };
    const text = collectText(renderTable());
    assert.ok(text.includes('2026-11-30 12:54:36'));
    assert.ok(text.includes('2026-01-05 00:05:09'));
    assert.doesNotMatch(text, /\d+시 \d+분 \d+초/);
  }
  panels.dispose();
});

test('QuickPopover and Page Settings panels prevent flex-shrink clipping on direct children', () => {
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');
  // Unconditional .pt-settings-panel>* flex:none ensures TP cards inside QuickPopover (.pt-qp) never shrink-clip bottom rows
  assert.match(panelsSrc, /(?:^|\n)\s*\.pt-settings-panel>\*\{box-sizing:border-box;flex:none;width:100%\}/);
  assert.match(panelsSrc, /\.pt-page \.pt-settings-panel>\*\{max-width:var\(--pt-page-width\);margin-inline:auto\}/);
  // Non-settings QuickPopover scroll children also never flex-shrink, while .pt-settings stays flex:1;min-height:0
  assert.match(panelsSrc, /\.pt-qp-scroll>\*:not\(\.pt-settings\)\{flex:none\}/);
  assert.match(panelsSrc, /\.pt-settings,\.pt-settings-panel\{flex:1;min-width:0;min-height:0\}/);
});

test('same-version bundleHash mismatch disposes and re-initializes native-ui and native-client, while identical bundleHash stays idempotent', () => {
  const clientSource = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const p = page(true);
  p.context.B = { createElement: () => ({}) };
  p.context.globalThis = p.context;

  // 1. Mount initial native-client + native-ui with bundleHash A
  p.context.__agyBundleHash = 'aaaaaaaaaaaaaaaa';
  vm.runInContext(clientSource, p.context);
  const adapterA = p.context.__agyNativeAdapter;
  assert.equal(adapterA.bundleHash, 'aaaaaaaaaaaaaaaa');
  assert.equal(adapterA.active, true);

  vm.runInContext(source, p.context);
  const uiA = p.context.__agyPowertools;
  assert.equal(uiA.bundleHash, 'aaaaaaaaaaaaaaaa');
  assert.equal(uiA.status.healthy, true);
  const nodesAfterA = p.nodes.length;

  // 2. Re-injecting with the SAME version and SAME bundleHash is a no-op (idempotent)
  vm.runInContext(clientSource, p.context);
  assert.equal(p.context.__agyNativeAdapter, adapterA);
  assert.equal(adapterA.active, true);
  vm.runInContext(source, p.context);
  assert.equal(p.context.__agyPowertools, uiA);
  assert.equal(p.nodes.length, nodesAfterA);

  // 3. Re-injecting with the SAME version and a DIFFERENT bundleHash disposes old instances and re-mounts cleanly
  p.context.__agyBundleHash = 'bbbbbbbbbbbbbbbb';
  vm.runInContext(clientSource, p.context);
  const adapterB = p.context.__agyNativeAdapter;
  assert.notEqual(adapterB, adapterA);
  assert.equal(adapterA.active, false);
  assert.equal(adapterB.active, true);
  assert.equal(adapterB.bundleHash, 'bbbbbbbbbbbbbbbb');

  let uiADisposed = false;
  const origDisposeA = uiA.dispose;
  uiA.dispose = () => { uiADisposed = true; origDisposeA(); };
  vm.runInContext(source, p.context);
  const uiB = p.context.__agyPowertools;
  assert.equal(uiADisposed, true);
  assert.notEqual(uiB, uiA);
  assert.equal(uiB.bundleHash, 'bbbbbbbbbbbbbbbb');
  assert.equal(uiB.status.healthy, true);
  assert.ok(p.nodes.length > nodesAfterA);

  uiB.dispose();
  assert.equal(p.context.__agyPowertools, undefined);
  assert.equal(adapterB.active, false);
});

test('Overview model statistics table displays Avg TTFT column after Cache hit with buffered-tail filtering, zh-CN headers, and dash for missing samples', () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const dashboardSrc = readFileSync(new URL('../lib/dashboard.mjs', import.meta.url), 'utf8').replace(/\bexport\s+/g, '');
  const i18nSrc = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');
  const now = Date.now();
  const dashboardData = {
    activeAccountEmail: '',
    accountEmails: [],
    devices: [],
    requests: [
      {
        id: 'r1',
        conversationId: 'c1',
        model: 'Gemini 4 Hydrogen (High)',
        timestampMs: now - 1000,
        inputTokens: 1000,
        cacheReadTokens: 2000,
        outputTokens: 500,
        status: 'success',
        tps: 200,
        ttftMs: 1240,
        streamingMs: 2500,
        durationMs: 3740,
        costUsd: 0.12
      },
      {
        id: 'r2',
        conversationId: 'c1',
        model: 'Gemini 4 Hydrogen (Medium)',
        timestampMs: now - 2000,
        inputTokens: 500,
        cacheReadTokens: 500,
        outputTokens: 300,
        status: 'success',
        tps: 180,
        ttftMs: 2260,
        streamingMs: 1667,
        durationMs: 3927,
        costUsd: 0.08
      },
      {
        id: 'r2b',
        conversationId: 'c1',
        model: 'Gemini 4 Hydrogen (High)',
        timestampMs: now - 2200,
        inputTokens: 400,
        cacheReadTokens: 0,
        outputTokens: 1000,
        status: 'success',
        tps: 40,
        ttftMs: 25000,
        streamingMs: 100,
        durationMs: 25100,
        tpsMode: 'whole',
        costUsd: 0.06
      },
      {
        id: 'r3',
        conversationId: 'c2',
        model: 'Gemini 4 Carbon (High)',
        timestampMs: now - 2500,
        inputTokens: 600,
        cacheReadTokens: 0,
        outputTokens: 900,
        status: 'success',
        tps: 63,
        ttftMs: 14200,
        streamingMs: 100,
        durationMs: 14300,
        tpsMode: 'whole',
        costUsd: 0.07
      },
      {
        id: 'r4',
        conversationId: 'c3',
        model: 'Gemini 4 Neon (High)',
        timestampMs: now - 3000,
        inputTokens: 400,
        cacheReadTokens: 0,
        outputTokens: 100,
        status: 'success',
        tps: 100,
        ttftMs: null,
        streamingMs: 1000,
        durationMs: 1000,
        costUsd: 0.05
      },
      {
        id: 'r5',
        conversationId: 'c3',
        model: 'Gemini 4 Neon (Medium)',
        timestampMs: now - 3200,
        inputTokens: 100,
        cacheReadTokens: 0,
        outputTokens: 50,
        status: 'success',
        tps: 50,
        ttftMs: 0,
        streamingMs: 1000,
        durationMs: 1000,
        costUsd: 0.01
      }
    ],
    errors: []
  };

  let slotIdx = 0;
  const states = new Map();
  const ctx = vm.createContext({
    document: {
      head: { append() {} },
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      createTreeWalker: () => ({ nextNode: () => null }),
      querySelectorAll: () => []
    },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    URL,
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { platform: 'Linux', userAgent: '' },
    location: { pathname: '/powertools' },
    setTimeout: () => 1,
    clearTimeout() {},
    __agyToZhTw: toZhTw,
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useState: init => {
        const key = `slot:${slotIdx++}`;
        if (!states.has(key)) states.set(key, typeof init === 'function' ? init() : init);
        return [states.get(key), next => { states.set(key, typeof next === 'function' ? next(states.get(key)) : next); }];
      },
      useEffect: () => {},
      useRef: v => ({ current: v }),
      useMemo: fn => fn(),
      useCallback: fn => fn,
      useSyncExternalStore: (_, g) => g()
    },
    HC: ({ children }) => children,
    IC: ({ children }) => children,
    JC: ({ children }) => children,
    KC: ({ children }) => children,
    GC: ({ children }) => children,
    kT: ({ children }) => children,
    lT: ({ children }) => children,
    mT: ({ children }) => children,
    nT: props => ({ type: 'menu-item', props, children: props.children || [] }),
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    XP: props => ({ type: 'switch', props, children: [] }),
    UP: props => ({ type: 'row', props, children: [props.label] }),
    TP: ({ children }) => ({ type: 'card', props: {}, children }),
    VP: ({ children }) => ({ type: 'section', props: {}, children }),
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: ({ children }) => children,
    Wz: ({ children }) => children
  });
  vm.runInContext(`(() => { ${dashboardSrc}; globalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels, summarizeDevices, distributionDevices, annotateCacheAnomalies, isBufferedTailFlush, resolveRequestSpeed, robustPeakTps }; })();`, ctx);
  vm.runInContext(i18nSrc, ctx);
  vm.runInContext(panelsSrc, ctx);

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const collectByTag = (node, tag, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { node.forEach(n => collectByTag(n, tag, acc)); return acc; }
    if (node.type === tag) acc.push(node);
    if (node.children) collectByTag(node.children, tag, acc);
    return acc;
  };
  const findById = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const n of node) { const hit = findById(n, id); if (hit) return hit; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    return node.children ? findById(node.children, id) : null;
  };
  const collectAllById = (node, id, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { node.forEach(n => collectAllById(n, id, acc)); return acc; }
    if (node.props?.['data-testid'] === id) acc.push(node);
    if (node.children) collectAllById(node.children, id, acc);
    return acc;
  };
  const textOf = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    return node.children ? textOf(node.children) : '';
  };

  let lang = 'zh-CN';
  const panels = ctx.__agyPanels({
    adapter: { router: () => ({ navigate() {} }) },
    t: s => ctx.__agyI18n.t(s, lang),
    version: '2.19.5',
    platform: 'linux',
    defaults: { enabled: true, language: 'zh-CN' },
    project: { name: 'Agy Powertools', githubUrl: '', subscriptionUrl: '' },
    options: () => ({ enabled: true, language: lang }),
    dashboard: () => dashboardData,
    state: () => null,
    capabilities: () => ({ models: [] }),
    subscribe: () => () => {},
    revision: () => 0
  });

  slotIdx = 0;
  // The overview range is fixed to weeklyQuota by default; pick "today" from the range chips.
  findById(expand({ type: panels.Overview, props: { dashboard: dashboardData }, children: [] }), 'agy-range-today').props.onClick();
  slotIdx = 0;
  const enTree = expand({ type: panels.Overview, props: { dashboard: dashboardData }, children: [] });
  const enTable = findById(enTree, 'agy-model-statistics');
  assert.ok(enTable);
  const enHeaders = collectByTag(enTable, 'th').map(th => textOf(th).trim());
  assert.equal(enHeaders.includes('费用'), false);
  const costIdx = enHeaders.indexOf('缓存命中');
  assert.ok(costIdx >= 0);
  assert.equal(enHeaders[costIdx + 1], '平均首字');
  assert.equal(enHeaders[costIdx + 2], '平均速度');
  const rows = collectByTag(collectByTag(enTable, 'tbody')[0], 'tr');
  assert.equal(rows.length, 3);
  const rowCells = rows.map(tr => collectByTag(tr, 'td').map(td => textOf(td).trim()));
  assert.equal(rowCells[0][costIdx + 1], '1.8s');
  assert.equal(rowCells[1][costIdx + 1], '14.2s');
  assert.equal(rowCells[2][costIdx + 1], '-');
  assert.deepEqual(
    collectAllById(enTable, 'agy-model-avg-ttft').map(td => textOf(td).trim()),
    ['1.8s', '14.2s', '-']
  );

  panels.dispose();
});


test('SessionStatsDetails excludes aux compaction requests from sparkline, aligns window avg, and formats sub-second TTFT', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-spark-pr1';
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const modelBtn = {
    isConnected: true,
    parentElement: card,
    nextSibling: null,
    textContent: 'Gemini 4 Neon (High)',
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [modelBtn] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });

  let lastRingEl = null;
  let idSeq = 0;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = el; },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-spark-pr1';
  const baseTs = 1796000000000;
  // Earlier session avg was slow (30 tok/s), recent decode requests are 80 & 100 tok/s, plus an aux compaction at 8 tok/s
  const requests = [
    { id: 'r1', tps: 80, outputTokens: 800, tpsDurationMs: 10000, model: 'Gemini 4 Neon', timestampMs: baseTs + 1000 },
    { id: 'cp1', kind: 'compaction', role: 'compaction', tps: 8, outputTokens: 80, tpsDurationMs: 10000, model: 'Gemini 4 Neon', timestampMs: baseTs + 2000 },
    { id: 'r2', tps: 100, outputTokens: 1000, tpsDurationMs: 10000, model: 'Gemini 4 Neon', timestampMs: baseTs + 3000 }
  ];
  const sampleState = {
    conversationId: 'conv-spark-pr1',
    modelName: 'Gemini 4 Neon (High)',
    costUsd: 0.12,
    contextWindow: { usedTokens: 50000, maxTokens: 1000000, usedPercent: 5, categories: [] },
    telemetry: {
      turnCount: 2, stepCount: 6, totalTokens: 60000, requestCount: 3, errorCount: 0, toolCount: 1,
      tps: 30, peakTps: 100, latestTps: 100, cacheHitPercent: 80,
      inputTokens: 10000, cacheReadTokens: 40000, outputTokens: 1880, thinkingTokens: 200,
      modelTimeMs: 25000, toolTimeMs: 1000, avgTtftMs: 260
    },
    progress: { status: 'complete', toolCount: 1, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests,
    errors: []
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  const ringTree = lastRingEl.type(lastRingEl.props);
  const statsPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  const statsTree = expand(statsPopup.children[0]);
  const text = collectText(statsTree);

  // Compaction request excluded -> only 2 decode requests plotted, weighted window avg = (800+1000)/(20s) = 90 tok/s (not session avg 30)
  assert.ok(text.includes('近 2 次 均值 90 tok/s'), `Expected window avg 90 tok/s for 2 decode requests, got: ${text}`);
  // Sub-second TTFT displays milliseconds instead of rounding to 0秒
  assert.ok(text.includes('260ms'), `Expected 260ms TTFT readout, got: ${text}`);
  assert.equal(text.includes('0秒'), false, `Sub-second TTFT must not round to 0秒: ${text}`);

  p.context.__agyPowertools.dispose();
});

test('ContextDetails handles post-compact cache suppression, unknown/overflow capacity bars, swatch index alignment, and partial payloads', async () => {
  const mountWithState = async sampleState => {
    const p = page(true);
    p.context.location.pathname = `/c/${sampleState.conversationId}`;
    const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
    const modelBtn = {
      isConnected: true,
      parentElement: card,
      nextSibling: null,
      textContent: 'Gemini 4 Neon (High)',
      closest: sel => (sel === '.surface-composer-card' ? card : null)
    };
    p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [modelBtn] : []);
    p.context.getComputedStyle = () => ({ display: 'flex' });

    let lastRingEl = null;
    let idSeq = 0;
    p.context.React = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      Fragment: 'fragment',
      useEffect() {},
      useId: () => `:r${++idSeq}:`,
      useRef: init => ({ current: init }),
      useState: init => [typeof init === 'function' ? init() : init, () => {}],
      useSyncExternalStore: (_, getSnap) => getSnap()
    };
    p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
    p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
    p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
    p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
    p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
    p.context.ReactDOM = {
      createRoot(mount) {
        return {
          render(el) { if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = el; },
          unmount() {}
        };
      }
    };
    p.context.__agyNativeAdapter.wrap = el => el;
    p.context.__agyNativeAdapter.installPage = () => true;
    p.context.__agyNativeAdapter.composerCascadeId = () => sampleState.conversationId;
    p.context.__agyPowertoolsHost = raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => {
        if (req.method === 'settings.get') {
          p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
        } else if (req.method === 'state') {
          p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
        } else {
          p.context.__agyPowertoolsReceive(req.id, { ok: true });
        }
      });
    };
    p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
    vm.runInContext(source, p.context);
    await new Promise(r => setTimeout(r, 30));

    const expand = node => {
      if (!node || typeof node !== 'object') return node;
      if (Array.isArray(node)) return node.map(expand);
      if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
      return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
    };
    const findAll = (node, pred, acc = []) => {
      if (!node || typeof node !== 'object') return acc;
      if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
      if (pred(node)) acc.push(node);
      findAll(node.children, pred, acc);
      return acc;
    };
    const ringTree = expand(lastRingEl);
    return { p, ringTree, findAll };
  };

  // 1. compactedPending hides stale pre-compact step cache breakdown
  const compacted = await mountWithState({
    conversationId: 'conv-ctx-pr2-compact',
    contextWindow: {
      usedTokens: 18000, maxTokens: 200000, usedPercent: 9,
      compactedPending: true, preCompactPercent: 88, compactions: 1,
      inputTokens: 12000, cacheReadTokens: 165000,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 18000, percent: 9 }]
    },
    telemetry: { turnCount: 5, stepCount: 12, totalTokens: 200000, requestCount: 5, errorCount: 0, toolCount: 2 },
    requests: [], turns: [], errors: []
  });
  assert.equal(compacted.findAll(compacted.ringTree, n => n.props?.['data-testid'] === 'agy-compact-pending-badge').length, 1);
  assert.equal(compacted.findAll(compacted.ringTree, n => n.props?.['data-testid'] === 'agy-step-cache-breakdown').length, 0);
  compacted.p.context.__agyPowertools.dispose();

  // 2. Over-capacity (maxTokens: null, usedTokens > reportedMaxTokens): full error ring + relative category bars + aligned fallback colors
  const overflow = await mountWithState({
    conversationId: 'conv-ctx-pr2-overflow',
    contextWindow: {
      usedTokens: 300000, maxTokens: null, reportedMaxTokens: 256000, usedPercent: null,
      compactedPending: false, compactions: 0,
      categories: [
        { key: 'zero-cat', label: 'CustomZero', tokens: 0, percent: null },
        { key: 'alpha', label: 'CustomAlpha', tokens: 225000, percent: null },
        { key: 'beta', label: 'CustomBeta', tokens: 75000, percent: null }
      ]
    },
    telemetry: { turnCount: 2, stepCount: 4, totalTokens: 300000, requestCount: 2, errorCount: 0, toolCount: 0 },
    requests: [], turns: [], errors: []
  });
  const trigger = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-context-ring-trigger')[0];
  assert.equal(trigger.props.style.color, 'var(--error)');
  const ringCircles = overflow.findAll(trigger, n => n.type === 'circle');
  assert.equal(ringCircles[1].props.strokeDashoffset, 0, 'Over-capacity ring must render full (offset 0) instead of empty');
  const alphaSeg = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-alpha')[0];
  const betaSeg = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-beta')[0];
  const alphaRow = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-ctx-row-alpha')[0];
  assert.ok(alphaSeg && betaSeg && alphaRow);
  assert.equal(alphaSeg.props.style.width, '75%');
  assert.equal(betaSeg.props.style.width, '25%');
  assert.equal(alphaSeg.props.style.background, alphaRow.children[0].props.style.background, 'Bar segment and legend swatch must share color index');
  overflow.p.context.__agyPowertools.dispose();

  // 3. Partial payload without contextWindow/telemetry must not throw
  const partial = await mountWithState({
    conversationId: 'conv-ctx-pr2-partial',
    requests: [], turns: [], errors: []
  });
  assert.equal(partial.findAll(partial.ringTree, n => n.props?.['data-testid'] === 'agy-context-breakdown').length, 1);
  assert.equal(partial.findAll(partial.ringTree, n => n.props?.['data-testid'] === 'agy-session-stats').length, 1);
  partial.p.context.__agyPowertools.dispose();
});

test('Composer telemetry polish: <0.1% label, logarithmic SpeedIcon dial, thinking token share/tip, and letterboxed SVG hover', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-polish-pr3';
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const modelBtn = {
    isConnected: true,
    parentElement: card,
    nextSibling: null,
    textContent: 'Gemini 4 Neon (High)',
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  const subLeftRow = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const subCard = {
    isConnected: true,
    querySelector: sel => (sel.includes('agy-composer-footer') ? subLeftRow : null)
  };
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [modelBtn];
    if (sel === '.surface-composer-card') return [subCard];
    return [];
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });

  const rendered = new Map();
  const stateStores = new Map();
  let activeSlot = 'root';
  let hookIdx = 0;
  let idSeq = 0;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => {
      if (!stateStores.has(activeSlot)) stateStores.set(activeSlot, []);
      const arr = stateStores.get(activeSlot);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], v => { arr[i] = typeof v === 'function' ? v(arr[i]) : v; }];
    },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { rendered.set(mount.dataset?.agyPowertoolsRoot, el); },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = el => (el === subCard ? 'sub-pr3' : 'conv-polish-pr3');
  p.context.__agyNativeAdapter.subagents = () => [{ id: 'sub-pr3', parentId: 'conv-polish-pr3', title: 'Helper', status: 'running', stepCount: 2 }];

  const baseTs = 1796000000000;
  const sampleState = {
    conversationId: 'conv-polish-pr3',
    modelName: 'Gemini 4 Neon (High)',
    costUsd: 0.05,
    contextWindow: {
      usedTokens: 420, maxTokens: 1000000, usedPercent: 0,
      compactedPending: false, compactions: 0,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 420, percent: 0 }],
      hasOrchestrator: true,
      models: [
        { key: 'planner:neon', role: 'planner', shortName: 'Neon', fullName: 'Gemini 4 Neon', usedTokens: 420, maxTokens: 1000000, usedPercent: 0.1, compactions: 0, isCurrent: true },
        { key: 'execution:hydrogen', role: 'execution', shortName: 'Hydrogen', fullName: 'Gemini 4 Hydrogen', usedTokens: 200, maxTokens: 1000000, usedPercent: 0.1, compactions: 0, isCurrent: false }
      ]
    },
    telemetry: {
      turnCount: 1, stepCount: 3, totalTokens: 5420, requestCount: 2, errorCount: 0, toolCount: 0,
      tps: 110, peakTps: 200, latestTps: 180, cacheHitPercent: 50,
      inputTokens: 2000, cacheReadTokens: 2000, outputTokens: 1000, thinkingTokens: 300,
      modelTimeMs: 3000, toolTimeMs: null, avgTtftMs: 500
    },
    progress: { status: 'complete', toolCount: 0, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests: [
      { id: 'r1', tps: 100, model: 'Gemini 4 Neon', timestampMs: baseTs + 1000 },
      { id: 'r2', tps: 180, model: 'Gemini 4 Neon', timestampMs: baseTs + 2000 }
    ],
    errors: []
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, subagentTelemetry: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else if (req.method === 'subagents.stats') {
        p.context.__agyPowertoolsReceive(req.id, {
          items: {
            'sub-pr3': {
              conversationId: 'sub-pr3',
              modelName: 'Gemini 4 Hydrogen',
              shortModel: 'Hydrogen',
              contextWindow: { usedTokens: 12000, maxTokens: 200000, usedPercent: 6, compactedPending: true, categories: [] },
              telemetry: { totalTokens: 12000, tps: 95, latestTps: 140, requestCount: 2, errorCount: 0, toolCount: 0 }
            }
          }
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, subagentTelemetry: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const renderSlot = (slot, el) => { activeSlot = slot; hookIdx = 0; return expand(el); };

  const ringTree = renderSlot('ring', rendered.get('ring'));
  // 1. Non-zero tokens with 0% rounded percentage displays <0.1%
  const ctxTrigger = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-ring-trigger')[0];
  assert.ok(collectText(ctxTrigger).includes('<0.1%'));

  // 2. SpeedIcon needle differentiates high-TPS models (180 tok/s does not saturate at 105 deg)
  const spdTrigger = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-speed-stats-trigger')[0];
  const needle = findAll(spdTrigger, n => n.type === 'line')[0];
  const degMatch = String(needle.props.style.transform || '').match(/rotate\((-?\d+)deg\)/);
  assert.ok(degMatch, 'Expected needle rotation');
  const deg180 = Number(degMatch[1]);
  assert.ok(deg180 > 60 && deg180 < 105, `Expected 180 tok/s needle between 60 and 105 deg, got ${deg180}`);

  // 3. Thinking token row is indented, shows share %, and explains inclusion in Output without middle dots
  const thinkingRow = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-thinking-row')[0];
  assert.ok(thinkingRow);
  assert.match(thinkingRow.props.className, /\bpl-4\b/);
  assert.ok(String(thinkingRow.props['data-pt-tip'] || '').includes('输出'));
  assert.ok(collectText(thinkingRow).includes('30%'));
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(ringTree)), false);

  // 4. Letterboxed SVG hover maps cursor inside centered viewBox accurately
  const rawRing = rendered.get('ring').type(rendered.get('ring').props);
  const statsPopup = findAll(rawRing, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  const statsEl = statsPopup.children[0];
  let statsTree = renderSlot('stats-hover', statsEl);
  const sparkSvg = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0];
  // Rendered box is 344x52 (244x52 viewBox centered with 50px left/right letterbox). clientX=55 -> relX=5 -> point #1
  sparkSvg.props.onMouseMove({ clientX: 55, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 344, height: 52 }) } });
  statsTree = renderSlot('stats-hover', statsEl);
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-readout')[0]), '#1 100 tok/s');

  p.context.__agyPowertools.dispose();
});

test('Issue #264 composer popovers: context children accordion, TTFT quantiles, sparkline details, retries, and multi-model breakdown', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-264';
  const flexParent = { children: [], style: {}, append() {}, insertBefore() {} };
  const card = { dataset: {}, querySelector: () => null };
  const model = {
    isConnected: true,
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });

  const stateStores = new Map();
  let activeSlot = 'root';
  let hookIdx = 0;
  let idSeq = 0;
  let lastRingEl = null;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => {
      if (!stateStores.has(activeSlot)) stateStores.set(activeSlot, []);
      const arr = stateStores.get(activeSlot);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], v => { arr[i] = typeof v === 'function' ? v(arr[i]) : v; }];
    },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) { if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = tree; },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-264';

  const baseTs = Date.UTC(2026, 10, 28, 12, 0, 0);
  const richState = {
    conversationId: 'conv-264',
    modelName: 'Gemini 4 Neon (High)',
    modelBreakdown: [
      { id: 'gemini-4-neon', modelName: 'Gemini 4 Neon (High)', shortName: 'Neon', requestCount: 3, totalTokens: 180000, avgTps: 112.4 },
      { id: 'gemini-4-hydrogen', modelName: 'Gemini 4 Hydrogen (High)', shortName: 'Hydrogen', requestCount: 2, totalTokens: 64000, avgTps: 168.0 }
    ],
    contextWindow: {
      usedTokens: 120000,
      maxTokens: 256000,
      usedPercent: 46.9,
      inputTokens: 8000,
      cacheReadTokens: 112000,
      compactedPending: false,
      compactions: 0,
      categories: [
        { key: 'chat', label: 'Chat Messages', tokens: 80000, percent: 31.3, children: [] },
        {
          key: 'tools',
          label: 'Tools',
          tokens: 25000,
          percent: 9.8,
          children: [
            { label: 'builtin_tools', tokens: 15000, reportedTokens: 15000, percent: 5.9 },
            { label: 'mcp_github', tokens: 10000, reportedTokens: 10000, percent: 3.9 }
          ]
        },
        {
          key: 'system',
          label: 'System Prompt',
          tokens: 10000,
          percent: 3.9,
          children: [{ label: 'System Prompt', tokens: 10000, percent: 3.9 }]
        },
        { key: 'skills', label: 'Skills', tokens: 5000, percent: 2.0 },
        { key: 'free', label: '剩余空间', tokens: 136000, percent: 53.1 }
      ],
      models: []
    },
    telemetry: {
      turnCount: 3,
      stepCount: 12,
      totalTokens: 244000,
      requestCount: 5,
      errorCount: 0,
      toolCount: 4,
      tps: 128.5,
      peakTps: 175.0,
      latestTps: 168.0,
      cacheHitPercent: 93.3,
      inputTokens: 16000,
      cacheReadTokens: 224000,
      outputTokens: 4000,
      thinkingTokens: 1200,
      modelTimeMs: 9200,
      toolTimeMs: 1400,
      avgTtftMs: 520,
      p50TtftMs: 410,
      p90TtftMs: 1350,
      lastTtftMs: 310
    },
    progress: { status: 'complete', toolCount: 4, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests: [
      {
        id: 'r1', model: 'Gemini 4 Neon (High)', timestampMs: baseTs + 1000,
        tps: 110, outputTokens: 1200, thinkingTokens: 400, ttftMs: 410,
        tpsMode: 'stream', inputTokens: 2000, cacheReadTokens: 38000,
        retries: 2, retryErrors: ['HTTP 429 rate limit', 'HTTP 503 unavailable']
      },
      {
        id: 'r2', model: 'Gemini 4 Hydrogen (High)', timestampMs: baseTs + 2000,
        tps: 168, outputTokens: 600, thinkingTokens: 0, ttftMs: 1350,
        tpsMode: 'whole', inputTokens: 1000, cacheReadTokens: 19000,
        retries: 0, retryErrors: []
      }
    ],
    errors: []
  };

  let currentSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  let envRef = null;
  p.context.__agyPanels = value => { envRef = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...currentSettings });
      } else if (req.method === 'settings.set') {
        currentSettings = { ...currentSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...currentSettings });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(richState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { ...currentSettings };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const collectTips = (node, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) collectTips(c, acc); return acc; }
    if (typeof node.props?.['data-pt-tip'] === 'string') acc.push(node.props['data-pt-tip']);
    collectTips(node.children, acc);
    return acc;
  };
  const renderSlot = (slot, el) => { activeSlot = slot; hookIdx = 0; return expand(el); };
  const forbiddenDot = /[\u00b7\u2022\u2027\u30fb]/u;

  assert.ok(lastRingEl);
  activeSlot = 'ring';
  hookIdx = 0;
  const ringTree = lastRingEl.type(lastRingEl.props);
  const ctxDetailsEl = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-popup')[0].children[0];
  const statsDetailsEl = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0].children[0];

  // 1. ContextDetails accordion expand/collapse + non-expandable rows
  let ctxTree = renderSlot('ctx-264', ctxDetailsEl);
  const toolsRow = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0];
  const chatRow = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-chat')[0];
  const sysRow = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-system')[0];
  const freeRow = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-free')[0];
  assert.equal(toolsRow.type, 'button');
  assert.equal(toolsRow.props['aria-expanded'], false);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-children-tools').length, 0);
  // Empty children, trivial 1-child self-duplicate, and free space stay non-expandable divs
  assert.equal(chatRow.type, 'div');
  assert.equal(chatRow.props['aria-expanded'], undefined);
  assert.equal(sysRow.type, 'div');
  assert.equal(sysRow.props['aria-expanded'], undefined);
  assert.equal(freeRow.type, 'div');

  // Click to expand tools children
  toolsRow.props.onClick();
  ctxTree = renderSlot('ctx-264', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props['aria-expanded'], true);
  const toolsChildren = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-children-tools')[0];
  assert.ok(toolsChildren);
  const toolsChildText = collectText(toolsChildren);
  assert.ok(toolsChildText.includes('builtin_tools') && toolsChildText.includes('15.0k') && toolsChildText.includes('5.9%'));
  assert.ok(toolsChildText.includes('mcp_github') && toolsChildText.includes('10.0k') && toolsChildText.includes('3.9%'));
  assert.equal(forbiddenDot.test(collectText(ctxTree)), false);

  // Click again to collapse
  findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props.onClick();
  ctxTree = renderSlot('ctx-264', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props['aria-expanded'], false);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-children-tools').length, 0);

  // 2. SessionStatsDetails: clean single-row TTFT & cache tooltips (no protruding sub-rows), retries, flat single-line multi-model breakdown, zero-jump sparkline detail bar
  let statsTree = renderSlot('stats-264', statsDetailsEl);
  const ttftRow = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-ttft-row')[0];
  assert.ok(ttftRow);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-ttft-dist').length, 0);
  assert.equal(ttftRow.props['data-pt-tip'], '最近 310ms | P50 410ms | P90 1.4秒 | 均值 520ms');

  // No cost row or cache-savings tooltip remains in the stats popover
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-cost-row').length, 0);
  const cacheRow = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-cache-row')[0];
  assert.ok(cacheRow);
  assert.equal(cacheRow.props['data-pt-tip'], undefined);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-cache-savings').length, 0);

  // Auto retries (>0 shown with latest error tooltip)
  const retriesRow = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-retries-row')[0];
  assert.ok(retriesRow);
  assert.ok(collectText(retriesRow).includes('自动重试') && collectText(retriesRow).includes('2'));
  assert.ok(retriesRow.props['data-pt-tip'].includes('HTTP 503 unavailable'));
  assert.ok(retriesRow.props['data-pt-tip'].includes('HTTP 429 rate limit'));

  // Multi-model collapsible section: collapsed by default, expands into clean single-line rows with full details in tooltip
  const modelsToggle = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-models-toggle')[0];
  assert.ok(modelsToggle);
  assert.equal(modelsToggle.props['aria-expanded'], false);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-models-list').length, 0);
  modelsToggle.props.onClick();
  statsTree = renderSlot('stats-264', statsDetailsEl);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-models-toggle')[0].props['aria-expanded'], true);
  const modelsList = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-models-list')[0];
  const modelsText = collectText(modelsList);
  assert.ok(modelsText.includes('Neon') && modelsText.includes('180.0k'));
  assert.ok(modelsText.includes('Hydrogen') && modelsText.includes('64.0k'));
  assert.equal(/\$|¥/.test(modelsText), false);
  const neonRow = findAll(modelsList, n => n.props?.['data-testid'] === 'agy-stats-model-row-gemini-4-neon')[0];
  assert.ok(neonRow.props['data-pt-tip'].includes('3 次请求') && neonRow.props['data-pt-tip'].includes('180.0k') && neonRow.props['data-pt-tip'].includes('112.4 tok/s'));
  const hydroRow = findAll(modelsList, n => n.props?.['data-testid'] === 'agy-stats-model-row-gemini-4-hydrogen')[0];
  assert.ok(hydroRow.props['data-pt-tip'].includes('2 次请求') && hydroRow.props['data-pt-tip'].includes('64.0k') && hydroRow.props['data-pt-tip'].includes('168 tok/s'));

  // Sparkline detail bar is ALWAYS mounted (idle shows latest point #2 -> zero height jump!) with output+TTFT on left and mode+retries on right
  const idleDetail = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-detail')[0];
  assert.ok(idleDetail);
  assert.equal(idleDetail.props['data-active'], undefined);
  assert.equal(collectText(findAll(idleDetail, n => n.props?.['data-testid'] === 'agy-spark-detail-output')[0]), '输出 600');
  assert.equal(collectText(findAll(idleDetail, n => n.props?.['data-testid'] === 'agy-spark-detail-ttft')[0]), 'TTFT 1.4秒');
  assert.equal(collectText(findAll(idleDetail, n => n.props?.['data-testid'] === 'agy-spark-detail-mode')[0]), '整包');

  // Hover point #1 (stream, ttft 410ms, output 1.2k, retries 2) updates in-place with left/right split
  const sparkSvg = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0];
  sparkSvg.props.onMouseMove({ clientX: 5, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 244 }) } });
  statsTree = renderSlot('stats-264', statsDetailsEl);
  const detail1 = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-detail')[0];
  assert.ok(detail1);
  assert.equal(detail1.props['data-active'], 'true');
  const detail1Left = findAll(detail1, n => n.props?.['data-testid'] === 'agy-spark-detail-left')[0];
  const detail1Right = findAll(detail1, n => n.props?.['data-testid'] === 'agy-spark-detail-right')[0];
  assert.ok(detail1Left && detail1Right);
  assert.equal(collectText(findAll(detail1Left, n => n.props?.['data-testid'] === 'agy-spark-detail-output')[0]), '输出 1.2k');
  assert.equal(collectText(findAll(detail1Left, n => n.props?.['data-testid'] === 'agy-spark-detail-ttft')[0]), 'TTFT 410ms');
  assert.equal(collectText(findAll(detail1Right, n => n.props?.['data-testid'] === 'agy-spark-detail-mode')[0]), '流式');
  assert.equal(collectText(findAll(detail1Right, n => n.props?.['data-testid'] === 'agy-spark-detail-retries')[0]), '重试 2');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(JSON.stringify(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-throughput-sparkline')[0])), false);

  findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0].props.onMouseMove({ clientX: 244, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 244 }) } });
  statsTree = renderSlot('stats-264', statsDetailsEl);
  const detail2 = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-detail')[0];
  assert.equal(collectText(findAll(detail2, n => n.props?.['data-testid'] === 'agy-spark-detail-output')[0]), '输出 600');
  assert.equal(collectText(findAll(detail2, n => n.props?.['data-testid'] === 'agy-spark-detail-ttft')[0]), 'TTFT 1.4秒');
  assert.equal(collectText(findAll(detail2, n => n.props?.['data-testid'] === 'agy-spark-detail-mode')[0]), '整包');
  assert.equal(findAll(detail2, n => n.props?.['data-testid'] === 'agy-spark-detail-retries').length, 0);

  // Zero forbidden middle dots across all rendered text and tooltips
  assert.equal(forbiddenDot.test(collectText(statsTree)), false);
  for (const tip of collectTips(statsTree)) assert.equal(forbiddenDot.test(tip), false, `Forbidden dot in tooltip: ${tip}`);

  // Mouse leave stays mounted with latest point (no layout bounce) and clears active highlight
  findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0].props.onMouseLeave();
  statsTree = renderSlot('stats-264', statsDetailsEl);
  const detailAfterLeave = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-detail')[0];
  assert.ok(detailAfterLeave);
  assert.equal(detailAfterLeave.props['data-active'], undefined);
  assert.equal(collectText(findAll(detailAfterLeave, n => n.props?.['data-testid'] === 'agy-spark-detail-output')[0]), '输出 600');

  // 3. 中文提示渲染
  statsTree = renderSlot('stats-264', statsDetailsEl);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-stats-ttft-row')[0].props['data-pt-tip'], '最近 310ms | P50 410ms | P90 1.4秒 | 均值 520ms');

  // 4. Single-model, zero-retry, partial/NaN TTFT edge cases stay clean and uncluttered
  const cleanState = {
    conversationId: 'conv-264-clean',
    modelName: 'Gemini 4 Neon (High)',
    modelBreakdown: [],
    contextWindow: { usedTokens: 1000, maxTokens: 100000, usedPercent: 1, categories: [] },
    telemetry: {
      turnCount: 1, stepCount: 2, totalTokens: 1500, requestCount: 1, errorCount: 0, toolCount: 0,
      tps: 100, peakTps: 100, latestTps: 100, cacheHitPercent: 0,
      inputTokens: 1000, cacheReadTokens: 0, outputTokens: 500, thinkingTokens: 0,
      modelTimeMs: 5000, toolTimeMs: null,
      avgTtftMs: 420, p50TtftMs: Number.NaN, p90TtftMs: 900, lastTtftMs: null
    },
    requests: [{ id: 's1', model: 'Gemini 4 Neon (High)', timestampMs: baseTs, tps: 100, outputTokens: 500, retries: 0, retryErrors: [] }],
    errors: []
  };
  const cleanTree = renderSlot('stats-264-clean', { ...statsDetailsEl, props: { data: cleanState } });
  assert.equal(findAll(cleanTree, n => n.props?.['data-testid'] === 'agy-stats-retries-row').length, 0);
  assert.equal(findAll(cleanTree, n => n.props?.['data-testid'] === 'agy-stats-cache-savings').length, 0);
  assert.equal(findAll(cleanTree, n => n.props?.['data-testid'] === 'agy-stats-models-section').length, 0);
  assert.equal(findAll(cleanTree, n => n.props?.['data-testid'] === 'agy-stats-cost-row').length, 0);
  const partialTtftTip = findAll(cleanTree, n => n.props?.['data-testid'] === 'agy-stats-ttft-row')[0].props['data-pt-tip'];
  assert.equal(partialTtftTip, 'P90 900ms | 均值 420ms');
  assert.equal(/NaN|null|undefined/.test(partialTtftTip), false);
  assert.equal(findAll(cleanTree, n => n.props?.['data-testid'] === 'agy-stats-ttft-dist').length, 0);

  p.context.__agyPowertools.dispose();
});

test('Issue #282 Conversation context menu Markdown export modal: menu entry, options, Download .md Blob, Copy Markdown, error state, dismiss, and localization', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-282';
  const flexParent = { children: [], style: {}, append() {}, insertBefore() {} };
  const card = { dataset: {}, querySelector: () => null };
  const model = {
    isConnected: true,
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });

  const keyListeners = new Set();
  p.context.window = {
    addEventListener(type, fn) { if (type === 'keydown') keyListeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'keydown') keyListeners.delete(fn); }
  };

  const downloadedLinks = [];
  const createdBlobs = [];
  const revokedUrls = [];
  const clipboardWrites = [];
  const scheduledTimers = [];
  let objectUrlSeq = 0;

  const baseCreateEl = p.document.createElement;
  p.document.createElement = tag => {
    const el = baseCreateEl(tag);
    el.tagName = String(tag || '').toUpperCase();
    el.style = {};
    el.clicked = false;
    el.removed = false;
    el.click = () => { el.clicked = true; };
    el.remove = () => { el.removed = true; el.isConnected = false; };
    if (tag === 'a') downloadedLinks.push(el);
    return el;
  };
  p.context.Blob = class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type || '';
      createdBlobs.push(this);
    }
  };
  p.context.URL = {
    createObjectURL: blob => `blob:mock-${++objectUrlSeq}-${blob.type}`,
    revokeObjectURL: url => { revokedUrls.push(url); }
  };
  p.context.navigator = {
    clipboard: {
      async writeText(text) { clipboardWrites.push(text); }
    }
  };
  p.context.setTimeout = (fn, ms) => {
    const id = scheduledTimers.length + 1;
    scheduledTimers.push({ id, fn, ms, cleared: false });
    return id;
  };
  p.context.clearTimeout = id => {
    const entry = scheduledTimers.find(item => item.id === id);
    if (entry) entry.cleared = true;
  };

  const stateStores = new Map();
  const refStores = new Map();
  const effectStores = new Map();
  let activeSlot = 'root';
  let hookIdx = 0;
  let refIdx = 0;
  let effectIdx = 0;
  let idSeq = 0;
  let lastRingEl = null;
  let exportModalEl = null;
  let exportModalMounted = false;
  let exportModalUnmounts = 0;
  const runEffectCleanups = slot => {
    const list = effectStores.get(slot) || [];
    effectStores.delete(slot);
    for (const item of list) { try { item?.cleanup?.(); } catch {} }
  };
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect(fn, deps) {
      if (activeSlot !== 'export-modal') return;
      if (!effectStores.has(activeSlot)) effectStores.set(activeSlot, []);
      const arr = effectStores.get(activeSlot);
      const i = effectIdx++;
      const prev = arr[i];
      const changed = !prev || !Array.isArray(deps) || !Array.isArray(prev.deps)
        || deps.length !== prev.deps.length
        || deps.some((d, idx) => !Object.is(d, prev.deps[idx]));
      if (changed) {
        try { prev?.cleanup?.(); } catch {}
        const cleanup = fn();
        arr[i] = { deps: Array.isArray(deps) ? [...deps] : null, cleanup: typeof cleanup === 'function' ? cleanup : null };
      }
    },
    useId: () => `:r${++idSeq}:`,
    useRef: init => {
      if (!refStores.has(activeSlot)) refStores.set(activeSlot, []);
      const arr = refStores.get(activeSlot);
      const i = refIdx++;
      if (!(i in arr)) arr[i] = { current: init };
      return arr[i];
    },
    useState: init => {
      if (!stateStores.has(activeSlot)) stateStores.set(activeSlot, []);
      const arr = stateStores.get(activeSlot);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], v => { arr[i] = typeof v === 'function' ? v(arr[i]) : v; }];
    },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.dq = props => ({ type: 'dq', props, children: [] });
  p.context.lHc = () => [
    { id: 'rename', label: 'Rename' },
    { id: 'copy-cascade-id', label: 'Copy Conversation ID' },
    { id: 'split', label: 'Split' },
    { id: 'archive', label: 'Archive' }
  ];
  p.context.ReactDOM = {
    createRoot(mount) {
      const kind = mount.dataset?.agyPowertoolsRoot;
      return {
        render(tree) {
          if (kind === 'ring') lastRingEl = tree;
          if (kind === 'export-markdown-modal') {
            stateStores.delete('export-modal');
            refStores.delete('export-modal');
            runEffectCleanups('export-modal');
            exportModalEl = tree;
            exportModalMounted = true;
          }
        },
        unmount() {
          if (kind === 'export-markdown-modal') {
            exportModalMounted = false;
            exportModalEl = null;
            exportModalUnmounts++;
            runEffectCleanups('export-modal');
          }
        }
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-282';
  p.context.__agyNativeAdapter.conversationSummary = id => (id === 'conv-282' ? { id, title: 'Markdown Export Demo' } : null);
  p.context.__agyToZhTw = toZhTw;

  const sampleState = {
    conversationId: 'conv-282',
    modelName: 'Gemini 4 Neon (High)',
    contextWindow: { usedTokens: 12000, maxTokens: 256000, usedPercent: 4.7, categories: [] },
    telemetry: {
      turnCount: 2, stepCount: 6, totalTokens: 12000, requestCount: 2, errorCount: 0, toolCount: 1,
      tps: 110, peakTps: 120, latestTps: 110, cacheHitPercent: 80,
      inputTokens: 2000, cacheReadTokens: 9000, outputTokens: 1000, thinkingTokens: 200,
      modelTimeMs: 4000, toolTimeMs: 500, avgTtftMs: 320
    },
    turns: [{ turnNumber: 1, promptTitle: 'Markdown Export Demo', status: 'complete' }],
    requests: [],
    errors: []
  };

  let currentSettings = { enabled: true, responseBranch: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  let envRef = null;
  let exportReplyMode = 'ok';
  const exportRequests = [];
  const retitleRequests = [];
  let rejectTitlePromptSave = false;
  p.context.__agyPanels = value => { envRef = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...currentSettings });
      } else if (req.method === 'settings.set') {
        if (rejectTitlePromptSave && Object.hasOwn(req.settings, 'betaSidebarTitlePrompt')) {
          p.context.__agyPowertoolsReceive(req.id, { error: 'disk write failed' });
          return;
        }
        currentSettings = { ...currentSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...currentSettings });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else if (req.method === 'beta.retitleConversation') {
        retitleRequests.push(req.conversationId);
        p.context.__agyPowertoolsReceive(req.id, { ok: true, title: 'Updated title' });
      } else if (req.method === 'session.conversationPath') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, path: '/home/test/brain/conv-282/transcript.jsonl' });
      } else if (req.method === 'session.exportMarkdown') {
        exportRequests.push(req);
        if (exportReplyMode === 'empty') {
          p.context.__agyPowertoolsReceive(req.id, { error: '当前会话暂无可导出的内容', errorCode: 'EMPTY_CONVERSATION' });
        } else {
          const md = `# ${req.title || 'Conversation'}\n\nExported: 2026-05-03 09:07 | Turns: 2\n\n## User\n\nHi\n\n## Assistant\n\nHello\n`;
          p.context.__agyPowertoolsReceive(req.id, {
            ok: true,
            filename: 'Markdown-Export-Demo-20260503-0907.md',
            markdown: md,
            turnCount: 2
          });
        }
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { ...currentSettings };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const renderSlot = (slot, el) => {
    activeSlot = slot;
    hookIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    return expand(el);
  };
  const forbiddenDot = /[\u00b7\u2022\u2027\u30fb]/u;

  // 1. Session Stats popover stays pure telemetry: zero export trigger/panel inside it
  assert.ok(lastRingEl);
  activeSlot = 'ring';
  hookIdx = 0;
  refIdx = 0;
  const ringTree = lastRingEl.type(lastRingEl.props);
  assert.equal(findAll(ringTree, n => n.props?.['data-testid'] === 'agy-export-md-trigger').length, 0);
  const statsDetailsEl = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0].children[0];
  const statsTree = renderSlot('stats-282', statsDetailsEl);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-export-md-trigger').length, 0);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-export-md-panel').length, 0);

  // 2. Conversation context menu injects Export Markdown right after Branch Conversation and before Split
  const menuItems = p.context.lHc('conv-282', {});
  assert.deepEqual(
    Array.from(menuItems, item => item.id),
    ['rename', 'copy-cascade-id', 'agy-copy-conversation-path', 'agy-native-fork', 'agy-native-export-md', 'split', 'archive']
  );
  const pathItem = menuItems.find(item => item.id === 'agy-copy-conversation-path');
  assert.equal(pathItem.label, '复制对话路径');
  assert.equal(pathItem.testId, 'agy-copy-conversation-path-menu-item');
  await pathItem.onClick();
  assert.equal(clipboardWrites.shift(), '/home/test/brain/conv-282/transcript.jsonl');
  const exportItem = menuItems.find(item => item.id === 'agy-native-export-md');
  assert.equal(exportItem.label, '导出 Markdown');
  assert.equal(exportItem.testId, 'agy-export-markdown-menu-item');
  assert.equal(exportItem.icon.props.name, 'download');

  // Still available on archived conversations (even though fork is omitted)
  const archivedItems = p.context.lHc('conv-282', { isArchived: true });
  assert.deepEqual(
    Array.from(archivedItems, item => item.id),
    ['rename', 'copy-cascade-id', 'agy-copy-conversation-path', 'agy-native-export-md', 'split', 'archive']
  );

  // Still available when responseBranch is off
  await envRef.change({ responseBranch: false });
  await new Promise(r => setImmediate(r));
  assert.deepEqual(
    Array.from(p.context.lHc('conv-282', {}), item => item.id),
    ['rename', 'copy-cascade-id', 'agy-copy-conversation-path', 'agy-native-export-md', 'split', 'archive']
  );

  await envRef.change({ betaThinkingEngine: 'free' });

  // 3. Clicking context menu entry mounts ExportMarkdownModal with title & both options unchecked by default
  exportItem.onClick();
  assert.equal(exportModalMounted, true);
  assert.ok(exportModalEl);
  let modalTree = renderSlot('export-modal', exportModalEl);
  const panel = findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-panel')[0];
  assert.ok(panel);
  assert.equal(collectText(findAll(panel, n => n.props?.['data-testid'] === 'agy-export-md-conv-title')[0]), 'Markdown Export Demo');
  assert.equal(forbiddenDot.test(collectText(panel)), false);
  assert.ok(collectText(panel).includes('附带工具调用摘要与轮次统计'));
  assert.ok(collectText(panel).includes('包含思考过程 (Thinking)'));
  const optTools = findAll(panel, n => n.props?.['data-testid'] === 'agy-export-opt-tools')[0];
  const optThinking = findAll(panel, n => n.props?.['data-testid'] === 'agy-export-opt-thinking')[0];
  assert.equal(optTools.props.checked, false);
  assert.equal(optThinking.props.checked, false);

  // 4. Toggle both options and click Download .md -> invokes RPC, downloads Blob, revokes URL, shows 已导出
  optTools.props.onChange({ target: { checked: true } });
  optThinking.props.onChange({ target: { checked: true } });
  modalTree = renderSlot('export-modal', exportModalEl);
  assert.equal(findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-opt-tools')[0].props.checked, true);
  assert.equal(findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-opt-thinking')[0].props.checked, true);

  const downloadBtn = findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-download')[0];
  assert.equal(collectText(downloadBtn), '下载 .md');
  downloadBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(exportRequests.length, 1);
  assert.equal(exportRequests[0].conversationId, 'conv-282');
  assert.equal(exportRequests[0].includeTools, true);
  assert.equal(exportRequests[0].includeThinking, true);
  assert.equal(exportRequests[0].title, 'Markdown Export Demo');
  assert.equal(createdBlobs.length, 1);
  assert.equal(createdBlobs[0].type, 'text/markdown;charset=utf-8');
  assert.equal(downloadedLinks.length, 1);
  assert.equal(downloadedLinks[0].download, 'Markdown-Export-Demo-20260503-0907.md');
  assert.equal(downloadedLinks[0].clicked, true);
  assert.equal(downloadedLinks[0].removed, true);
  const revokeTimer = scheduledTimers.find(item => item.ms === 1500 && !item.cleared);
  assert.ok(revokeTimer);
  revokeTimer.fn();
  assert.equal(revokedUrls.length, 1);
  assert.equal(revokedUrls[0], downloadedLinks[0].href);

  modalTree = renderSlot('export-modal', exportModalEl);
  assert.equal(collectText(findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-download')[0]), '已导出');
  // Auto-dismisses modal after brief confirmation delay
  const downloadCloseTimer = scheduledTimers.find(item => item.ms === 450 && !item.cleared);
  assert.ok(downloadCloseTimer);
  downloadCloseTimer.fn();
  assert.equal(exportModalMounted, false);

  // 5. Re-open, check thinking only, click Copy Markdown -> writes clipboard, shows 已复制, then auto-dismisses
  p.context.lHc('conv-282', {}).find(item => item.id === 'agy-native-export-md').onClick();
  assert.equal(exportModalMounted, true);
  modalTree = renderSlot('export-modal', exportModalEl);
  findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-opt-thinking')[0].props.onChange({ target: { checked: true } });
  modalTree = renderSlot('export-modal', exportModalEl);
  const copyBtn = findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-copy')[0];
  assert.equal(collectText(copyBtn), '复制 Markdown');
  copyBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(exportRequests.length, 2);
  assert.equal(exportRequests[1].includeTools, false);
  assert.equal(exportRequests[1].includeThinking, true);
  assert.equal(clipboardWrites.length, 1);
  assert.ok(clipboardWrites[0].includes('# Markdown Export Demo'));
  modalTree = renderSlot('export-modal', exportModalEl);
  assert.equal(collectText(findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-copy')[0]), '已复制');
  const copyCloseTimer = scheduledTimers.filter(item => item.ms === 450 && !item.cleared).at(-1);
  assert.ok(copyCloseTimer);
  copyCloseTimer.fn();
  assert.equal(exportModalMounted, false);

  // 6. Graceful error state keeps modal open so user can read the error
  p.context.lHc('conv-282', {}).find(item => item.id === 'agy-native-export-md').onClick();
  assert.equal(exportModalMounted, true);
  modalTree = renderSlot('export-modal', exportModalEl);
  const closeTimersBeforeError = scheduledTimers.filter(item => item.ms === 450).length;
  exportReplyMode = 'empty';
  findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-download')[0].props.onClick();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  modalTree = renderSlot('export-modal', exportModalEl);
  const errEl = findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-error')[0];
  assert.ok(errEl);
  assert.equal(collectText(errEl), '当前会话暂无可导出的内容');
  assert.equal(exportModalMounted, true);
  assert.equal(scheduledTimers.filter(item => item.ms === 450).length, closeTimersBeforeError);

  // 7. 中文文案 & close button, backdrop click, Escape key, and dispose cleanup
  assert.equal(p.context.lHc('conv-282', {}).find(item => item.id === 'agy-native-export-md').label, '导出 Markdown');
  modalTree = renderSlot('export-modal', exportModalEl);
  const enPanel = findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-panel')[0];
  const enPanelText = collectText(enPanel);
  assert.ok(enPanelText.includes('导出 Markdown'));
  assert.ok(enPanelText.includes('附带工具调用摘要与轮次统计'));
  assert.ok(enPanelText.includes('包含思考过程 (Thinking)'));
  assert.ok(enPanelText.includes('下载 .md'));
  assert.ok(enPanelText.includes('复制 Markdown'));
  assert.equal(forbiddenDot.test(enPanelText), false);

  // Close via close button
  findAll(enPanel, n => n.props?.['data-testid'] === 'agy-export-md-close')[0].props.onClick();
  assert.equal(exportModalMounted, false);
  assert.equal(keyListeners.size, 0);

  // Re-open and close via backdrop click
  p.context.lHc('conv-282', {}).find(item => item.id === 'agy-native-export-md').onClick();
  assert.equal(exportModalMounted, true);
  modalTree = renderSlot('export-modal', exportModalEl);
  const backdrop = findAll(modalTree, n => n.props?.['data-testid'] === 'agy-export-md-backdrop')[0];
  backdrop.props.onClick({ target: backdrop, currentTarget: backdrop });
  assert.equal(exportModalMounted, false);

  // Re-open and close via Escape key
  p.context.lHc('conv-282', {}).find(item => item.id === 'agy-native-export-md').onClick();
  assert.equal(exportModalMounted, true);
  renderSlot('export-modal', exportModalEl);
  assert.equal(keyListeners.size, 1);
  for (const fn of [...keyListeners]) fn({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(exportModalMounted, false);
  assert.equal(keyListeners.size, 0);

  // Re-open and verify dispose() unmounts modal cleanly
  p.context.lHc('conv-282', {}).find(item => item.id === 'agy-native-export-md').onClick();
  assert.equal(exportModalMounted, true);
  p.context.__agyPowertools.dispose();
  assert.equal(exportModalMounted, false);
  assert.ok(exportModalUnmounts >= 4);
});

test('Issue #280: keepTurnOutline takes over when native conversation-navigator is removed or visually hidden without overview panel and reverts cleanly when visible again', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-outline-280';

  const timeouts = [];
  p.context.setTimeout = (fn, ms) => { const entry = { fn, ms, cleared: false }; timeouts.push(entry); return timeouts.length; };
  p.context.clearTimeout = id => { if (timeouts[id - 1]) timeouts[id - 1].cleared = true; };
  const flushMountTimers = () => {
    for (let i = 0; i < timeouts.length; i++) {
      const t = timeouts[i];
      if (!t.cleared && (t.ms === 40 || t.ms === 80 || t.ms === 0)) {
        t.cleared = true;
        t.fn();
      }
    }
  };

  const attrObservers = [];
  p.context.MutationObserver = class MockMutationObserver {
    constructor(cb) { this.cb = cb; this.targets = []; this.disconnected = false; }
    observe(target, opts) {
      this.targets.push({ target, opts });
      if (opts?.attributes) attrObservers.push(this);
    }
    disconnect() { this.disconnected = true; }
    trigger() { if (!this.disconnected) this.cb([]); }
  };
  const resizeObservers = [];
  p.context.ResizeObserver = class MockResizeObserver {
    constructor(cb) { this.cb = cb; this.targets = []; this.disconnected = false; resizeObservers.push(this); }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
    trigger() { if (!this.disconnected) this.cb([]); }
  };
  const winResizeListeners = new Set();
  p.context.window = {
    addEventListener(type, fn) { if (type === 'resize') winResizeListeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'resize') winResizeListeners.delete(fn); }
  };

  let outlineMounted = false;
  let outlineMounts = 0;
  let outlineUnmounts = 0;
  const navClasses = new Set();
  let navComputed = { visibility: 'visible', display: 'flex', opacity: '1' };
  let navRect = { width: 28, height: 180 };
  const nativeNav = {
    isConnected: true,
    hidden: false,
    style: {},
    get className() { return [...navClasses].join(' '); },
    classList: { contains: cls => navClasses.has(cls) },
    hasAttribute: () => false,
    getBoundingClientRect: () => navRect
  };
  let hasNativeNav = true;
  const viewEl = {
    isConnected: true,
    children: [],
    insertBefore(n) { n.isConnected = true; this.children.push(n); },
    querySelector: sel => (sel === '[data-testid="conversation-navigator"]' && hasNativeNav ? nativeNav : null)
  };
  // Deliberately return null for [data-testid="overview-panel"] to simulate narrow window / expanded right pane
  p.document.querySelector = sel => (sel === '[data-testid="conversation-view"]' ? viewEl : null);
  p.context.getComputedStyle = el => (el === nativeNav ? navComputed : { display: 'block', visibility: 'visible', opacity: '1' });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render() {
          if (mount.dataset?.agyPowertoolsRoot === 'outline') {
            outlineMounted = true;
            outlineMounts++;
          }
        },
        unmount() {
          if (mount.dataset?.agyPowertoolsRoot === 'outline') {
            outlineMounted = false;
            outlineUnmounts++;
          }
        }
      };
    }
  };
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, Outline: () => null, Progress: () => null, dispose() {} });
  p.context.__agyNativeAdapter.installPage = () => true;

  const settings = { enabled: true, keepTurnOutline: true, language: 'en' };
  p.context.__agyInitialSettings = { ...settings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, settings);
      else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, {
          conversationId: req.conversationId,
          stateRev: 1,
          settings,
          turns: [{ turnNumber: 1, status: 'complete' }, { turnNumber: 2, status: 'complete' }],
          contextWindow: {},
          telemetry: {},
          requests: []
        });
      } else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Visible native outline: plugin stays out of the way
  assert.equal(outlineMounted, false);
  assert.equal(outlineMounts, 0);
  assert.ok(attrObservers.length >= 1, 'targeted attribute observer should attach to native conversation-navigator');
  assert.ok(resizeObservers.length >= 1, 'ResizeObserver should attach while native conversation-navigator is mounted');

  // 1b. CSS keeps Antigravity's native conversation-navigator visible when only Tailwind invisible is applied;
  // when computed visibility stays 'visible' via CSS override, plugin avoids double-mounting fallback outline.
  assert.ok(
    p.nodes.some(node => String(node?.textContent || '').includes('html[data-agy-keep-outline] [data-testid="conversation-navigator"].invisible{visibility:visible!important}')),
    'densityStyle must unhide native conversation-navigator.invisible when keepTurnOutline is enabled'
  );
  navClasses.add('invisible');
  navComputed = { visibility: 'visible', display: 'flex', opacity: '1' };
  attrObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, false, 'plugin must not double-mount fallback outline when CSS keeps native navigator visible');

  // 2. When computed visibility is genuinely hidden (e.g. CSS override absent or inline visibility:hidden), fallback outline takes over
  navClasses.add('invisible');
  navComputed = { visibility: 'hidden', display: 'flex', opacity: '1' };
  attrObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, true, 'plugin outline must take over when native outline has Tailwind invisible');
  assert.equal(outlineMounts, 1);

  // 3. Reverts cleanly when native outline becomes visible again
  navClasses.delete('invisible');
  navComputed = { visibility: 'visible', display: 'flex', opacity: '1' };
  attrObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, false, 'plugin outline must unmount when native outline becomes visible again');
  assert.equal(outlineUnmounts, 1);

  // 4. CSS visibility: hidden without class toggle (e.g. viewport media query) triggers takeover on resize
  navComputed = { visibility: 'hidden', display: 'flex', opacity: '1' };
  for (const fn of winResizeListeners) fn();
  flushMountTimers();
  assert.equal(outlineMounted, true, 'plugin outline must take over when computed visibility is hidden');

  // 5. display: none, opacity: 0, and zero-box bounding rect all trigger takeover; display: contents stays visible
  navComputed = { visibility: 'visible', display: 'none', opacity: '1' };
  resizeObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, true, 'plugin outline must stay mounted for display: none');

  navComputed = { visibility: 'visible', display: 'flex', opacity: '0' };
  resizeObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, true, 'plugin outline must stay mounted for opacity: 0');

  navComputed = { visibility: 'visible', display: 'flex', opacity: '1' };
  navRect = { width: 0, height: 0 };
  resizeObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, true, 'plugin outline must stay mounted for zero-size native outline');

  navComputed = { visibility: 'visible', display: 'contents', opacity: '1' };
  resizeObservers.at(-1).trigger();
  flushMountTimers();
  assert.equal(outlineMounted, false, 'display: contents wrapper with 0x0 own rect must not be misclassified as hidden');

  // 6. Removed native outline (pre-2.37.0 behavior) takes over even without overview panel
  navComputed = { visibility: 'visible', display: 'flex', opacity: '1' };
  navRect = { width: 28, height: 180 };
  hasNativeNav = false;
  for (const fn of winResizeListeners) fn();
  flushMountTimers();
  assert.equal(outlineMounted, true, 'plugin outline must take over when native outline is removed from DOM');

  p.context.__agyPowertools.dispose();
  assert.equal(attrObservers.every(o => o.disconnected), true);
  assert.equal(resizeObservers.every(o => o.disconnected), true);
});


test('PR #236: Linux viewport guard clamps overflowing X11 bounds and Base UI viewport metrics while ignoring zoom-out and non-Linux', () => {
  const createViewportPage = (platform, initialMetrics) => {
    const p = page(true);
    const attrs = new Map();
    const styles = new Map();
    const winListeners = new Map();
    const state = { ...initialMetrics };

    p.document.documentElement = {
      toggleAttribute(name, force) {
        const next = force === undefined ? !attrs.has(name) : Boolean(force);
        if (next) attrs.set(name, ''); else attrs.delete(name);
      },
      setAttribute(name, val = '') { attrs.set(name, String(val)); },
      removeAttribute(name) { attrs.delete(name); },
      hasAttribute(name) { return attrs.has(name); },
      style: {
        setProperty: (k, v) => styles.set(k, String(v)),
        removeProperty: k => styles.delete(k),
        getPropertyValue: k => styles.get(k) || ''
      }
    };
    p.document.body = {
      ...p.node(),
      append(child) { child.isConnected = true; }
    };

    p.context.__agyPlatform = platform;
    p.context.__vpState = state;
    p.context.__winListeners = winListeners;

    vm.runInContext(`
      globalThis.window = globalThis;
      globalThis.Element = class Element {};
      globalThis.VisualViewport = class VisualViewport {
        get scale() { return globalThis.__vpState.scale || 1; }
      };
      globalThis.visualViewport = new VisualViewport();
      Object.defineProperty(window, 'innerWidth', {
        configurable: true, enumerable: true,
        get() { return globalThis.__vpState.innerW; }
      });
      Object.defineProperty(window, 'innerHeight', {
        configurable: true, enumerable: true,
        get() { return globalThis.__vpState.innerH; }
      });
      Object.defineProperty(window, 'outerWidth', {
        configurable: true, enumerable: true,
        get() { return globalThis.__vpState.outerW; }
      });
      Object.defineProperty(window, 'outerHeight', {
        configurable: true, enumerable: true,
        get() { return globalThis.__vpState.outerH; }
      });
      Object.defineProperty(Element.prototype, 'clientWidth', {
        configurable: true, enumerable: true,
        get() { return this.__rawW ?? globalThis.__vpState.innerW; }
      });
      Object.defineProperty(Element.prototype, 'clientHeight', {
        configurable: true, enumerable: true,
        get() { return this.__rawH ?? globalThis.__vpState.innerH; }
      });
      Object.defineProperty(VisualViewport.prototype, 'width', {
        configurable: true, enumerable: true,
        get() { return globalThis.__vpState.innerW / (this.scale || 1); }
      });
      Object.defineProperty(VisualViewport.prototype, 'height', {
        configurable: true, enumerable: true,
        get() { return globalThis.__vpState.innerH / (this.scale || 1); }
      });
      window.addEventListener = (type, fn) => {
        if (!globalThis.__winListeners.has(type)) globalThis.__winListeners.set(type, new Set());
        globalThis.__winListeners.get(type).add(fn);
      };
      window.removeEventListener = (type, fn) => {
        globalThis.__winListeners.get(type)?.delete(fn);
      };
    `, p.context);

    Object.setPrototypeOf(p.document.documentElement, p.context.Element.prototype);
    Object.setPrototypeOf(p.document.body, p.context.Element.prototype);
    const otherEl = Object.create(p.context.Element.prototype);
    otherEl.__rawW = 320;
    otherEl.__rawH = 240;

    return { p, attrs, styles, state, winListeners, otherEl };
  };

  // 1. Linux overflowing Electron window (1902x1210 inner vs 1870x1168 outer)
  const linux = createViewportPage('linux', { innerW: 1902, innerH: 1210, outerW: 1870, outerH: 1168, scale: 1 });
  linux.p.context.__agyBundleHash = 'linuxvphash11111';
  vm.runInContext(source, linux.p.context);

  assert.equal(linux.attrs.has('data-agy-linux-viewport'), true);
  assert.equal(linux.styles.get('--agy-viewport-width'), '1870px');
  assert.equal(linux.styles.get('--agy-viewport-height'), '1168px');
  assert.equal(linux.styles.get('--agy-viewport-excess-w'), '32px');
  assert.equal(linux.styles.get('--agy-viewport-excess-h'), '42px');

  assert.equal(linux.p.context.innerWidth, 1870);
  assert.equal(linux.p.context.innerHeight, 1168);
  assert.equal(linux.p.document.documentElement.clientWidth, 1870);
  assert.equal(linux.p.document.documentElement.clientHeight, 1168);
  assert.equal(linux.p.document.body.clientWidth, 1870);
  assert.equal(linux.p.document.body.clientHeight, 1168);
  assert.equal(linux.p.context.visualViewport.width, 1870);
  assert.equal(linux.p.context.visualViewport.height, 1168);
  linux.state.scale = 2;
  assert.equal(linux.p.context.visualViewport.width, 1870 / 2);
  assert.equal(linux.p.context.visualViewport.height, 1168 / 2);
  linux.state.scale = 1;
  assert.equal(linux.otherEl.clientWidth, 320);
  assert.equal(linux.otherEl.clientHeight, 240);

  const densityStyle = linux.p.nodes.find(n => typeof n.textContent === 'string' && n.textContent.includes('data-agy-linux-viewport'));
  assert.ok(densityStyle, 'Injected style must contain Linux viewport clamp rules');
  assert.ok(densityStyle.textContent.includes('#root > :first-child'));
  assert.ok(densityStyle.textContent.includes('.toast-viewport'));
  assert.ok(densityStyle.textContent.includes('[data-agy-ov-floating]'));
  assert.ok(densityStyle.textContent.includes('.pt-tip-pop'));

  // Re-injection with new bundleHash must preserve genuine native getters without double-wrapping
  linux.p.context.__agyBundleHash = 'linuxvphash22222';
  vm.runInContext(source, linux.p.context);
  assert.equal(linux.p.context.innerHeight, 1168);

  // Proportional browser zoom-out (e.g. 80% zoom: inner = outer / 0.8) must NOT be clamped
  linux.state.innerW = Math.round(1870 / 0.8);
  linux.state.innerH = Math.round(1168 / 0.8);
  for (const fn of linux.winListeners.get('resize') || []) fn();
  assert.equal(linux.attrs.has('data-agy-linux-viewport'), false);
  assert.equal(linux.styles.size, 0);
  assert.equal(linux.p.context.innerWidth, Math.round(1870 / 0.8));

  // Resizing back to matching bounds keeps clamp disabled
  linux.state.innerW = 1870;
  linux.state.innerH = 1168;
  for (const fn of linux.winListeners.get('resize') || []) fn();
  assert.equal(linux.attrs.has('data-agy-linux-viewport'), false);
  assert.equal(linux.styles.size, 0);
  assert.equal(linux.p.context.innerHeight, 1168);

  // Re-trigger overflow and verify dispose() restores original getters and clears markers
  linux.state.innerW = 1902;
  linux.state.innerH = 1210;
  for (const fn of linux.winListeners.get('resize') || []) fn();
  assert.equal(linux.attrs.has('data-agy-linux-viewport'), true);
  assert.equal(linux.p.context.innerHeight, 1168);

  linux.p.context.__agyPowertools.dispose();
  assert.equal(linux.p.context.__agyLinuxViewportState, undefined);
  assert.equal(linux.attrs.has('data-agy-linux-viewport'), false);
  assert.equal(linux.styles.size, 0);
  assert.equal(linux.p.context.innerWidth, 1902);
  assert.equal(linux.p.context.innerHeight, 1210);
  assert.equal(linux.p.document.documentElement.clientHeight, 1210);
  assert.equal(linux.p.context.visualViewport.height, 1210);

  // 2. Windows / macOS remain completely untouched even if inner > outer (e.g. zoom-out)
  for (const plat of ['win32', 'darwin']) {
    const nonLinux = createViewportPage(plat, { innerW: 1600, innerH: 1000, outerW: 1400, outerH: 900, scale: 1 });
    vm.runInContext(source, nonLinux.p.context);
    assert.equal(nonLinux.attrs.has('data-agy-linux-viewport'), false);
    assert.equal(nonLinux.styles.size, 0);
    assert.equal(nonLinux.p.context.innerWidth, 1600);
    assert.equal(nonLinux.p.context.innerHeight, 1000);
    assert.equal(nonLinux.p.document.documentElement.clientHeight, 1000);
    assert.equal(nonLinux.p.context.visualViewport.height, 1000);
    nonLinux.p.context.__agyPowertools.dispose();
  }
});

test('Issue #390: keepTurnOutline attaches native-only hover tips when Antigravity disables navigator triggers (.invisible / data-fits=false) and clears them when native recovers', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-outline-390';
  const timers = [];
  p.context.setTimeout = (fn, ms) => { const entry = { fn, ms, cleared: false }; timers.push(entry); return timers.length; };
  p.context.clearTimeout = id => { if (timers[id - 1]) timers[id - 1].cleared = true; };
  const flushTimers = () => {
    for (let i = 0; i < 4; i++) {
      for (const entry of timers) {
        if (!entry.cleared && entry.ms <= 200) { entry.cleared = true; entry.fn(); }
      }
    }
  };

  const makeBtn = (attrs = {}) => {
    const map = new Map(Object.entries(attrs));
    return {
      isConnected: true,
      getAttribute: k => (map.has(k) ? map.get(k) : null),
      setAttribute: (k, v) => map.set(k, String(v)),
      removeAttribute: k => map.delete(k),
      hasAttribute: k => map.has(k)
    };
  };

  const turnBtn1 = makeBtn({ 'aria-label': 'Turn 1', 'data-step-index': '0', 'data-trigger-disabled': '' });
  const turnBtn2 = makeBtn({ 'aria-label': 'Turn 2', 'data-step-index': '3', 'data-trigger-disabled': '' });
  const chapterBtn = makeBtn({
    'data-testid': 'conversation-navigator-group',
    'data-group-key': 'chapter:3',
    'aria-label': '11月17日周二, 5:36 – 22:49, 2 turns',
    'data-trigger-disabled': ''
  });
  let navButtons = [turnBtn1, turnBtn2];
  const navClasses = new Set(['invisible']);
  const navAttrs = new Map([['data-testid', 'conversation-navigator'], ['data-fits', 'false']]);
  const nativeNav = {
    isConnected: true,
    classList: { contains: c => navClasses.has(c) },
    get className() { return [...navClasses].join(' '); },
    getAttribute: k => (navAttrs.has(k) ? navAttrs.get(k) : null),
    hasAttribute: k => navAttrs.has(k),
    querySelectorAll: sel => (sel === 'button,[role="button"]' ? navButtons : []),
    getBoundingClientRect: () => ({ width: 28, height: 180 })
  };
  p.context.getComputedStyle = el => (el === nativeNav ? { visibility: 'visible', display: 'flex', opacity: '1' } : {});
  const view = {
    isConnected: true,
    children: [],
    append(n) { n.isConnected = true; this.children.push(n); },
    insertBefore(n) { n.isConnected = true; this.children.push(n); },
    querySelector: sel => (sel === '[data-testid="conversation-navigator"]' ? nativeNav : null)
  };
  const origQuery = p.document.querySelector.bind(p.document);
  p.document.querySelector = sel => (sel === '[data-testid="conversation-view"]' ? view : origQuery(sel));

  let outlineMounts = 0;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.wrap = el => el;
  const origCreateRoot = p.context.ReactDOM.createRoot;
  p.context.ReactDOM.createRoot = mount => {
    const r = origCreateRoot(mount);
    return {
      render(tree) { if (mount?.dataset?.agyPowertoolsRoot === 'outline') outlineMounts++; return r.render(tree); },
      unmount() { return r.unmount(); }
    };
  };
  const attrObservers = [];
  const OrigMO = p.context.MutationObserver;
  p.context.MutationObserver = class extends OrigMO {
    constructor(cb) { super(cb); this._cb = cb; this._targets = []; }
    observe(target, opts) { this._targets.push(target); if (target === nativeNav) attrObservers.push(this); return super.observe?.(target, opts); }
    trigger() { this._cb([]); }
  };
  p.context.__agyPanels = () => ({ Page: () => null, Outline: () => null, dispose() {} });
  const settings = { enabled: true, keepTurnOutline: true, language: 'zh-CN' };
  p.context.__agyInitialSettings = { ...settings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    const result = req.method === 'state'
      ? {
          conversationId: 'conv-outline-390',
          turns: [
            { turnNumber: 1, stepIndex: 0, promptTitle: '修复大纲悬停提示' },
            { turnNumber: 2, stepIndex: 3, promptTitle: '补充单元测试' }
          ],
          requests: [], totals: { costUsd: 0 }, context: { currentTokens: 0, limit: 1000000, ratio: 0 }, settings
        }
      : settings;
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, result));
  };

  vm.runInContext(source, p.context);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  flushTimers();

  // 1. Zero fallback redraw; pointer-events CSS restored; native turn buttons get right-placed tips
  assert.equal(outlineMounts, 0, 'Must reuse native conversation-navigator without redrawing fallback Outline');
  assert.ok(
    p.nodes.some(n => String(n?.textContent || '').includes('html[data-agy-keep-outline] [data-testid="conversation-navigator"].invisible :is(ol,button,[role="button"]){pointer-events:auto!important}')),
    'CSS must restore pointer-events on native invisible navigator buttons'
  );
  assert.equal(turnBtn1.getAttribute('data-pt-tip'), '1. 修复大纲悬停提示');
  assert.equal(turnBtn1.getAttribute('data-pt-tip-place'), 'right');
  assert.equal(turnBtn2.getAttribute('data-pt-tip'), '2. 补充单元测试');

  // 2. Chapter mode combines native aria-label with the chapter's first turn preview
  navButtons = [chapterBtn];
  attrObservers.at(-1).trigger();
  flushTimers();
  assert.equal(chapterBtn.getAttribute('data-pt-tip'), '11月17日周二, 5:36 – 22:49, 2 turns\n补充单元测试');
  assert.equal(turnBtn1.getAttribute('data-pt-tip'), null, 'Removed button tips must be cleaned up');

  // 3. When wide window restores native tooltips (not invisible, data-fits=true, no data-trigger-disabled), tips are stripped so no double tooltip occurs
  navClasses.delete('invisible');
  navAttrs.set('data-fits', 'true');
  chapterBtn.removeAttribute('data-trigger-disabled');
  attrObservers.at(-1).trigger();
  flushTimers();
  assert.equal(chapterBtn.getAttribute('data-pt-tip'), null, 'Must remove plugin tip once native Base UI hover card is active');

  // 4. Re-enter invisible mode, then dispose() must cleanly strip attributes
  navClasses.add('invisible');
  navAttrs.set('data-fits', 'false');
  attrObservers.at(-1).trigger();
  flushTimers();
  assert.ok(chapterBtn.getAttribute('data-pt-tip'));
  p.context.__agyPowertools.dispose();
  assert.equal(chapterBtn.getAttribute('data-pt-tip'), null);
  assert.equal(chapterBtn.getAttribute('data-agy-native-outline-tip'), null);
});

test('chunked RPC replies reassemble end-to-end, dashboard uses 30s timeout and knownDataVersion reuse, and abort/timeout/dispose clean up', async () => {
  const p = page(true);
  const timers = new Map();
  let nextTimerId = 1;
  const dashboardTimeouts = [];
  p.context.setTimeout = (fn, ms) => {
    const id = nextTimerId++;
    timers.set(id, { fn, ms });
    return id;
  };
  p.context.clearTimeout = id => { timers.delete(id); };
  let env;
  p.context.__agyInitialSettings = { enabled: true };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.capabilities = () => ({ email: 'alice@example.com' });
  p.context.__agyPanels = value => { env = value; return { Page: () => null, dispose() {} }; };

  const dashRequests = [];
  let handleDashboard = () => {};
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'dashboard') {
      const latestTimer = [...timers.entries()].at(-1);
      dashboardTimeouts.push(latestTimer);
      dashRequests.push(req);
      handleDashboard(req);
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(req.id, p.context.__agyInitialSettings));
  };

  vm.runInContext(source, p.context);
  await new Promise(resolve => setImmediate(resolve));

  const fullV1 = {
    dataVersion: 1,
    activeAccountEmail: 'alice@example.com',
    totalRequests: 1,
    totalErrors: 0,
    accountEmails: ['alice@example.com'],
    requests: [{ id: 'r-1', projectName: '中文🚀项目' }],
    errors: [{ id: 'e-1', error: 'rate limit' }],
    days: [{ day: '2026-12-05', requests: 1 }]
  };
  const v1Json = JSON.stringify(fullV1);
  const splitAt = v1Json.indexOf('\uD83D\uDE80') + 1;
  handleDashboard = req => {
    queueMicrotask(() => sendHostReply(
      { send: async (_m, params) => ({ result: { value: vm.runInContext(params.expression, p.context) } }) },
      1, req.id, fullV1, { chunkChars: splitAt }
    ));
  };
  const r1 = await env.loadDashboard(false, { refreshQuota: false });
  assert.equal(dashboardTimeouts[0][1].ms, 30000);
  assert.equal(Object.hasOwn(dashRequests[0], 'knownDataVersion'), false);
  assert.equal(r1.requests[0].projectName, '中文🚀项目');

  const cachedRequestsRef = p.context.__agyPowertools.dashboard.requests;
  const cachedErrorsRef = p.context.__agyPowertools.dashboard.errors;
  const cachedEmailsRef = p.context.__agyPowertools.dashboard.accountEmails;
  const cachedDaysRef = p.context.__agyPowertools.dashboard.days;
  handleDashboard = req => {
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {
      unchanged: true,
      dataVersion: 1,
      activeAccountEmail: 'bob@example.com',
      totalRequests: 1,
      totalErrors: 0
    }));
  };
  const r2 = await env.loadDashboard(false, { refreshQuota: false });
  assert.equal(dashRequests[1].knownDataVersion, 1);
  assert.equal(Object.hasOwn(r2, 'unchanged'), false);
  assert.equal(r2.activeAccountEmail, 'bob@example.com');
  assert.equal(r2.requests, cachedRequestsRef);
  assert.equal(r2.errors, cachedErrorsRef);
  assert.equal(r2.accountEmails, cachedEmailsRef);
  assert.equal(r2.days, cachedDaysRef);

  const fullV99 = {
    dataVersion: 99,
    activeAccountEmail: 'carol@example.com',
    totalRequests: 1,
    totalErrors: 0,
    accountEmails: ['bob@example.com'],
    requests: [{ id: 'r-99', projectName: 'refetched' }],
    errors: [],
    days: [{ day: '2026-12-05', requests: 1 }]
  };
  let mismatchCalls = 0;
  handleDashboard = req => {
    mismatchCalls += 1;
    queueMicrotask(() => p.context.__agyPowertoolsReceive(
      req.id,
      mismatchCalls === 1 ? { unchanged: true, dataVersion: 99 } : fullV99
    ));
  };
  const r3 = await env.loadDashboard(false, { refreshQuota: false });
  assert.equal(mismatchCalls, 2);
  assert.equal(dashRequests[2].knownDataVersion, 1);
  assert.equal(Object.hasOwn(dashRequests[3], 'knownDataVersion'), false);
  assert.equal(r3.dataVersion, 99);
  assert.equal(r3.requests[0].id, 'r-99');

  handleDashboard = () => {};
  const timedOut = env.loadDashboard(true, { refreshQuota: false });
  const timeoutReq = dashRequests.at(-1);
  assert.equal(Object.hasOwn(timeoutReq, 'knownDataVersion'), false);
  assert.equal(p.context.__agyPowertoolsReceiveChunk(timeoutReq.id, 0, 3, '{"a":'), 'ok');
  dashboardTimeouts.at(-1)[1].fn();
  await assert.rejects(() => timedOut, /连接中断/);
  assert.equal(p.context.__agyPowertoolsReceiveChunk(timeoutReq.id, 1, 3, '1}'), 'abort');

  const tooMany = env.loadDashboard(true, { refreshQuota: false });
  const tooManyReq = dashRequests.at(-1);
  assert.equal(p.context.__agyPowertoolsReceiveChunk(tooManyReq.id, 0, 513, '{}'), 'abort');
  await assert.rejects(() => tooMany, /连接中断/);

  const disposed = env.loadDashboard(true, { refreshQuota: false });
  const disposedReq = dashRequests.at(-1);
  assert.equal(p.context.__agyPowertoolsReceiveChunk(disposedReq.id, 0, 2, '{"x":'), 'ok');
  p.context.__agyPowertools.dispose();
  await assert.rejects(() => disposed, /已断开/);
  assert.equal(p.context.__agyPowertoolsReceiveChunk, undefined);
});

test('Boundary isolates non-page errors from status.healthy and recovers page errors on retry or route change', () => {
  const p = page(true);
  p.context.location = { pathname: '/powertools', search: '' };
  p.context.console = { error() {} };
  p.context.React = {
    Component: class {
      constructor(props) { this.props = props; }
      setState(patch) { this.state = { ...this.state, ...patch }; }
    },
    createElement: (type, props, ...children) => ({ type, props, children })
  };
  let pageRender = null;
  p.context.__agyPanels = () => ({ Page: () => 'ok-page', dispose() {} });
  p.context.__agyNativeAdapter.installPage = fn => { pageRender = fn; return true; };
  vm.runInContext(source, p.context);

  assert.equal(typeof pageRender, 'function');
  const boundaryEl = pageRender();
  const BoundaryClass = boundaryEl.type;

  // 1. Non-page Boundary does not poison global status.healthy
  const widgetInst = new BoundaryClass({ page: false, children: 'widget' });
  widgetInst.state = { ...widgetInst.state, ...BoundaryClass.getDerivedStateFromError() };
  widgetInst.componentDidCatch(new Error('widget boom'));
  assert.equal(widgetInst.render(), null);
  assert.equal(p.context.__agyPowertools.status.healthy, true);

  // 2. Page Boundary records renderError, renders retry button, and recovers on click
  const pageInst = new BoundaryClass({ page: true, children: 'page-body' });
  pageInst.state = { ...pageInst.state, ...BoundaryClass.getDerivedStateFromError() };
  pageInst.componentDidCatch(new Error('page boom'));
  assert.equal(p.context.__agyPowertools.status.healthy, false);
  assert.equal(p.context.__agyPowertools.status.error, 'page boom');
  const fallback = pageInst.render();
  const retryBtn = fallback.children.find(ch => ch?.props?.['data-testid'] === 'agy-boundary-retry');
  assert.ok(retryBtn);
  retryBtn.props.onClick();
  assert.equal(pageInst.state.failed, false);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  assert.equal(pageInst.render(), 'page-body');

  // 3. Page Boundary also auto-recovers on route change in componentDidUpdate
  pageInst.state = { ...pageInst.state, ...BoundaryClass.getDerivedStateFromError() };
  pageInst.componentDidCatch(new Error('transient route boom'));
  assert.equal(p.context.__agyPowertools.status.healthy, false);
  p.context.location.pathname = '/c/conv-next';
  pageInst.componentDidUpdate();
  assert.equal(pageInst.state.failed, false);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  p.context.__agyPowertools.dispose();
});

test('SpeedStats honors compacted requestSummary, requestIndex, and cacheHit fields', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-lazy-ui';
  const mounted = new Map();
  const evalTree = (node, hookPath = 'root') => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((c, i) => evalTree(c, `${hookPath}[${c?.props?.key != null ? `k:${c.props.key}` : i}]`));
    if (typeof node.type === 'function') {
      const fnPath = `${hookPath}>${node.type.name || 'fn'}${node.props?.key != null ? `#${node.props.key}` : ''}`;
      let sIdx = 0;
      let eIdx = 0;
      const bucket = mounted.get(fnPath) || { states: [], effects: [], pendingEffects: [] };
      mounted.set(fnPath, bucket);
      p.context.React.useState = init => {
        const idx = sIdx++;
        if (!(idx in bucket.states)) bucket.states[idx] = typeof init === 'function' ? init() : init;
        return [bucket.states[idx], v => { bucket.states[idx] = typeof v === 'function' ? v(bucket.states[idx]) : v; }];
      };
      p.context.React.useEffect = (fn, deps) => {
        const idx = eIdx++;
        const prev = bucket.effects[idx];
        const changed = !prev || deps === undefined || !Array.isArray(prev.deps)
          || deps.length !== prev.deps.length
          || deps.some((d, j) => !Object.is(d, prev.deps[j]));
        if (changed) {
          bucket.pendingEffects.push({ idx, fn, deps: Array.isArray(deps) ? deps.slice() : undefined });
        }
      };
      p.context.React.useRef = init => ({ current: init });
      const rendered = node.type({ ...(node.props || {}), children: node.children });
      return evalTree(rendered, fnPath);
    }
    return { ...node, children: (node.children || []).map((c, i) => evalTree(c, `${hookPath}.${c?.props?.key != null ? `k:${c.props.key}` : i}`)) };
  };
  const roots = new Map();
  p.context.React = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useEffect() {},
    useRef: init => ({ current: init }),
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.ReactDOM = {
    createRoot(host) {
      return {
        render(el) { roots.set(host.dataset?.agyPowertoolsRoot || host, el); },
        unmount() { roots.delete(host.dataset?.agyPowertoolsRoot || host); }
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.HC = ({ children }) => ({ type: 'popover', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'trigger', props: {}, children });
  p.context.JC = props => ({ type: 'dialog', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'button', props, children: props.children || [] });
  p.context.k0 = function StatefulK0(props) {
    const [expanded, setExpanded] = p.context.React.useState(Boolean(props.defaultExpanded));
    return {
      type: 'disclosure',
      props: { ...props, 'data-expanded': String(expanded), onToggle: () => setExpanded(v => !v) },
      children: [props.trigger, ...(expanded ? (props.children || []) : [])]
    };
  };
  p.context.Sy = props => ({ type: 'tooltip', props, children: props.children || [] });
  p.context.dq = props => ({ type: 'icon', props, children: [] });
  p.context.HU = m => m?.stepIndex;
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-lazy-ui';
  let panelEnv = null;
  p.context.__agyPanels = env => { panelEnv = env; return { Page: () => null, Sidebar: () => null, dispose() {} }; };

  const parent = { insertBefore(child) { child.isConnected = true; } };
  const trigger = { isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? {} : null };
  const responseEl = {
    isConnected: true,
    firstChild: null,
    children: [],
    insertBefore(child) { child.isConnected = true; },
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  p.context.__agyNativeAdapter.fiber = el => el === responseEl ? { memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { stepIndex: 10 } }] } }, return: null } : null;
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [trigger];
    if (sel === '[data-testid="agent-response"]') return [responseEl];
    return [];
  };

  let curSettings = { enabled: true, speedStats: true, contextRing: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ...curSettings }));
    } else if (req.method === 'settings.set') {
      curSettings = { ...curSettings, ...(req.settings || {}) };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ...curSettings }));
    } else if (req.method === 'state') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {
        conversationId: 'conv-lazy-ui',
        modelName: 'Gemini 4 Neon',
        telemetry: { turnCount: 1, stepCount: 15, requestCount: 50, tps: 80, peakTps: 100, latestTps: 90, totalTokens: 5000, inputTokens: 4000, cacheReadTokens: 500, outputTokens: 500, cacheHitPercent: 11.1, toolCount: 3 },
        contextWindow: { usedPercent: 10, usedTokens: 10000, maxTokens: 100000, categories: [] },
        turns: [{ turnNumber: 1, stepIndexStart: 10, stepIndexEnd: 14, status: 'complete', durationMs: 5000, completedAtIso: '2026-12-06T10:00:05Z', toolCallCount: 3 }],
        requests: [
          { requestIndex: 49, id: 'r-49', model: 'Gemini 4 Neon', timestampMs: 1_796_000_000_000, inputTokens: 1000, cacheReadTokens: 4000, outputTokens: 200, tps: 85, tpsMode: 'stream', tpsDurationMs: 2350, durationMs: 2600 },
          { requestIndex: 50, id: 'r-50', model: 'Gemini 4 Neon', timestampMs: 1_796_000_005_000, inputTokens: 500, cacheReadTokens: 4500, outputTokens: 300, tps: 95, tpsMode: 'stream', tpsDurationMs: 3150, durationMs: 3400, retries: 1 }
        ],
        requestSummary: { totalCount: 50, retryTotal: 4, streamStallCount: 2, latestRetrySamples: ['stream idle timeout'], lastRequestId: 'r-50', lastRequestTimestampMs: 1_796_000_005_000, lastRequestCacheHitPercent: null, lastRequestInputTokens: 500, lastRequestCacheReadTokens: 4500 },
        modelBreakdown: [],
        errors: []
      }));
    }
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 20));

  const entryEl = [...roots.values()].find(el => el?.type?.name === 'NativeEntry');
  assert.ok(entryEl, 'NativeEntry should mount');
  const entryTree = JSON.stringify(evalTree(entryEl, 'entry'));
  assert.ok(entryTree.includes('#50 95 tok/s'), 'SpeedStats should preserve true 1-based requestIndex #50');
  assert.ok(entryTree.includes('90%'), 'SpeedStats should preserve per-request cacheHitPercent (4500/5000=90%)');
  assert.ok(entryTree.includes('stream idle timeout'), 'SpeedStats should render latestRetrySamples from requestSummary');

  p.context.__agyPowertools.dispose();
});

test('Issue #434: sidebar nav coexists with sibling third-party plugin at anchor.nextSibling without flicker while keeping native items after Powertools', () => {
  const p = page(true);
  const children = [];
  const syncSiblings = () => {
    for (let i = 0; i < children.length; i++) children[i].nextSibling = children[i + 1] || null;
  };
  let insertCount = 0;
  let navIdentified = true;
  const navContainer = {
    id: 'sidebar-nav',
    nodeType: 1,
    isConnected: true,
    insertBefore(node, before) {
      insertCount++;
      const existingIdx = children.indexOf(node);
      if (existingIdx >= 0) children.splice(existingIdx, 1);
      node.isConnected = true;
      node.parentElement = navContainer;
      if (before && children.includes(before)) children.splice(children.indexOf(before), 0, node);
      else children.push(node);
      syncSiblings();
    }
  };
  const makeItem = (id, { href = '', testId = '', hasChildHref = false } = {}) => ({
    id,
    nodeType: 1,
    dataset: {},
    isConnected: true,
    parentElement: navContainer,
    nextSibling: null,
    matches: sel => sel === 'a[href]' && Boolean(href),
    querySelector: sel => (sel === 'a[href]' && hasChildHref ? { href: '/nested' } : null),
    getAttribute: attr => (attr === 'data-testid' ? testId : null),
    closest: sel => (sel === '[data-testid="sidebar-navigation-items"]' && navIdentified ? navContainer : null)
  });
  const newChat = makeItem('new-chat', { href: '/new' });
  const custLink = makeItem('cust', { href: '/customizations' });
  const settingsLink = makeItem('settings', { href: '/settings' });
  const sidebarNativeBtn = makeItem('sidebar-native', { testId: 'sidebar-automations' });
  const pulseBtn = makeItem('pulse-plugin');
  children.push(newChat, custLink, settingsLink, sidebarNativeBtn);
  syncSiblings();

  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p.document.querySelector = sel => {
    if (sel === 'a[href="/customizations"]') return custLink;
    if (sel === '[data-testid="sidebar-navigation-items"]' && navIdentified) return navContainer;
    return null;
  };
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);

  assert.deepEqual(
    children.map(c => c.id || c.dataset?.agyPowertoolsRoot),
    ['new-chat', 'cust', 'management', 'settings', 'sidebar-native']
  );

  // Third-party plugin (antigravity-pulse) inserts itself directly after /customizations
  children.splice(children.indexOf(custLink) + 1, 0, pulseBtn);
  syncSiblings();
  const countBeforeTick = insertCount;

  // Trigger multiple observer ticks on navContainer path: zero insertBefore swaps
  for (let i = 0; i < 3; i++) {
    observerCb?.([{ target: { closest: () => null } }]);
    scheduled?.();
  }
  assert.equal(insertCount, countBeforeTick, 'navContainer path must not swap or flicker against sibling plugin');
  assert.deepEqual(
    children.map(c => c.id || c.dataset?.agyPowertoolsRoot),
    ['new-chat', 'cust', 'pulse-plugin', 'management', 'settings', 'sidebar-native']
  );

  // Fallback path (when sidebar-navigation-items marker is absent): still zero swaps
  navIdentified = false;
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.equal(insertCount, countBeforeTick, 'fallback parent path must not swap or flicker against sibling plugin');
  assert.deepEqual(
    children.map(c => c.id || c.dataset?.agyPowertoolsRoot),
    ['new-chat', 'cust', 'pulse-plugin', 'management', 'settings', 'sidebar-native']
  );

  p.context.__agyPowertools.dispose();

  // Also verify initial mount when sibling plugin is already mounted before Powertools
  const p2 = page(true);
  const c2 = [];
  const sync2 = () => { for (let i = 0; i < c2.length; i++) c2[i].nextSibling = c2[i + 1] || null; };
  const nav2 = {
    id: 'sidebar-nav-2',
    nodeType: 1,
    isConnected: true,
    insertBefore(node, before) {
      const idx = c2.indexOf(node);
      if (idx >= 0) c2.splice(idx, 1);
      node.isConnected = true;
      node.parentElement = nav2;
      if (before && c2.includes(before)) c2.splice(c2.indexOf(before), 0, node);
      else c2.push(node);
      sync2();
    }
  };
  const mk2 = (id, opts = {}) => ({
    id, nodeType: 1, dataset: {}, isConnected: true, parentElement: nav2, nextSibling: null,
    matches: sel => sel === 'a[href]' && Boolean(opts.href),
    querySelector: sel => (sel === 'a[href]' && opts.hasChildHref ? { href: '/nested' } : null),
    getAttribute: attr => (attr === 'data-testid' ? (opts.testId || '') : null),
    closest: sel => (sel === '[data-testid="sidebar-navigation-items"]' ? nav2 : null)
  });
  const cust2 = mk2('cust', { href: '/customizations' });
  const pulse2 = mk2('pulse-plugin');
  const settings2 = mk2('settings', { href: '/settings' });
  c2.push(cust2, pulse2, settings2);
  sync2();
  p2.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p2.context.__agyNativeAdapter.installPage = () => true;
  p2.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p2.document.querySelector = sel => sel === 'a[href="/customizations"]' ? cust2 : sel === '[data-testid="sidebar-navigation-items"]' ? nav2 : null;
  p2.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p2.context);
  assert.deepEqual(c2.map(c => c.id || c.dataset?.agyPowertoolsRoot), ['cust', 'pulse-plugin', 'management', 'settings']);
  p2.context.__agyPowertools.dispose();
});

test('Issue #470: toggling localizeHostUi updates localizer without changing Powertools language', async () => {
  const p = page(true);
  const settings = { enabled: true, language: 'zh-CN', localizeHostUi: true };
  p.context.__agyInitialSettings = settings;
  const applyCalls = [];
  p.context.__agyLocalization = {
    language: 'zh-CN',
    apply(lang, persist) {
      this.language = lang;
      applyCalls.push({ lang, persist });
    },
    rescan() {},
    dispose() {},
    originalText: el => el?.textContent || ''
  };
  let env;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = e => { env = e; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyPowertoolsHost = raw => {
    const { id, method, settings: patch } = JSON.parse(raw);
    if (method === 'settings.set') Object.assign(settings, patch);
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(id, { ...settings }));
  };
  vm.runInContext(source, p.context);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(env.options().language, 'zh-CN');
  assert.equal(env.options().localizeHostUi, true);
  assert.equal(p.context.__agyLocalization.language, 'zh-CN');

  applyCalls.length = 0;
  await env.change({ localizeHostUi: false });
  assert.equal(env.options().language, 'zh-CN');
  assert.equal(env.options().localizeHostUi, false);
  assert.equal(p.context.__agyLocalization.language, 'en');
  assert.deepEqual(applyCalls.at(-1), { lang: 'en', persist: false });

  await env.change({ localizeHostUi: true });
  assert.equal(env.options().language, 'zh-CN');
  assert.equal(env.options().localizeHostUi, true);
  assert.equal(p.context.__agyLocalization.language, 'zh-CN');
  assert.deepEqual(applyCalls.at(-1), { lang: 'zh-CN', persist: true });

  p.context.__agyPowertools.dispose();
});

test('Issue #470: syncSettings updates an open Hub window on non-conversation route "/" immediately', async () => {
  const p = page(true);
  p.context.location.pathname = '/';
  const settings = { enabled: true, language: 'zh-CN', localizeHostUi: true };
  p.context.__agyInitialSettings = { ...settings };
  const applyCalls = [];
  p.context.__agyLocalization = {
    language: 'zh-CN',
    apply(lang, persist) {
      this.language = lang;
      applyCalls.push({ lang, persist });
    },
    rescan() {},
    dispose() {},
    originalText: el => el?.textContent || ''
  };
  let env;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = e => { env = e; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(req.id, { ...settings }));
  };

  vm.runInContext(source, p.context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.context.__agyLocalization.language, 'zh-CN');

  // Hub on "/" receives host broadcast without any conversation state polling
  applyCalls.length = 0;
  await p.context.__agyPowertools.syncSettings({ enabled: true, language: 'zh-CN', localizeHostUi: false });
  assert.equal(env.options().localizeHostUi, false);
  assert.equal(env.options().language, 'zh-CN');
  assert.equal(p.context.__agyLocalization.language, 'en');
  assert.deepEqual(applyCalls.at(-1), { lang: 'en', persist: false });

  p.context.__agyPowertools.dispose();
});
