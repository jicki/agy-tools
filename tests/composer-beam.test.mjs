import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../lib/native-composer-beam.js', import.meta.url), 'utf8')
  .replaceAll('export const', 'const')
  .replaceAll('export function', 'function');

function element(tag = 'div') {
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: tag,
    className: '',
    textContent: '',
    isConnected: false,
    children: [],
    parent: null,
    dataset: {},
    style: {},
    width: 0,
    height: 0,
    setAttribute(name, value) { attrs.set(name, String(value)); },
    getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
    removeAttribute(name) { attrs.delete(name); },
    append(child) { child.parent = el; child.parentElement = el; child.isConnected = true; el.children.push(child); },
    appendChild(child) { el.append(child); },
    remove() {
      if (el.parent) {
        const index = el.parent.children.indexOf(el);
        if (index >= 0) el.parent.children.splice(index, 1);
        el.parent = null;
        el.parentElement = null;
      }
      el.isConnected = false;
    },
    addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
    removeEventListener(name, fn) {
      const list = listeners.get(name) || [];
      const index = list.indexOf(fn);
      if (index >= 0) list.splice(index, 1);
    },
    listenerCount(name) { return (listeners.get(name) || []).length; },
    querySelector(selector) {
      if (selector.startsWith('.')) {
        const name = selector.slice(1);
        return el.children.find(child => child.className === name) || null;
      }
      const attrMatch = /^\[([^=\]]+)="([^"]*)"\]$/.exec(selector);
      if (attrMatch) {
        return el.children.find(child => child.getAttribute?.(attrMatch[1]) === attrMatch[2]) || null;
      }
      return null;
    },
    querySelectorAll() { return []; },
    getBoundingClientRect: () => ({ width: 0, height: 0 }),
  };
  return el;
}

function fakeGl() {
  const calls = { draw: 0, cancel: 0, uniform1i: [], uniform1f: new Map() };
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    ARRAY_BUFFER: 5, STATIC_DRAW: 6, FLOAT: 7, TRIANGLE_STRIP: 8, COLOR_BUFFER_BIT: 9,
    createShader: () => ({}),
    shaderSource() {},
    compileShader() {},
    getShaderParameter: () => true,
    deleteShader() {},
    createProgram: () => ({}),
    attachShader() {},
    linkProgram() {},
    getProgramParameter: () => true,
    deleteProgram() {},
    createBuffer: () => ({}),
    bindBuffer() {},
    bufferData() {},
    getAttribLocation: () => 0,
    enableVertexAttribArray() {},
    vertexAttribPointer() {},
    useProgram() {},
    getUniformLocation: (_prog, name) => ({ name }),
    uniform2f() {},
    uniform1f(loc, value) { if (loc?.name) calls.uniform1f.set(loc.name, value); },
    uniform1i(_loc, value) { calls.uniform1i.push(value); },
    uniform4fv(_loc, value) { calls.colors = Array.from(value); },
    clearColor() {},
    clear() {},
    viewport() {},
    drawArrays() { calls.draw += 1; },
    isContextLost: () => false,
  };
  return { gl, calls };
}

function makeRaf() {
  let id = 0;
  const pending = new Map();
  const calls = [];
  const canceled = [];
  return {
    calls,
    pending,
    canceled,
    request(cb) {
      id += 1;
      pending.set(id, cb);
      calls.push(id);
      return id;
    },
    cancel(handle) {
      canceled.push(handle);
      pending.delete(handle);
    },
    run(handle, ts = 16) {
      const cb = pending.get(handle);
      if (!cb) return;
      pending.delete(handle);
      cb(ts);
    },
  };
}

function setup({ withGl, running = [], hidden = false, options, activeId = 'c1', composerCascadeId, ResizeObserver } = {}) {
  const card = element('div');
  card.style = {};
  let rectCalls = 0, styleCalls = 0;
  card.getBoundingClientRect = () => { rectCalls += 1; return { width: 320, height: 96 }; };
  card.clientWidth = 320;
  card.clientHeight = 96;
  const documentElement = element('html');
  documentElement.classList = { contains: () => false };
  const head = element('head');
  const created = [];
  const doc = {
    documentElement,
    head,
    hidden,
    createElement(tag) {
      const el = tag === 'canvas' ? element('canvas') : element(tag);
      if (tag === 'canvas') {
        el.getContext = type => (withGl && (type === 'webgl' || type === 'experimental-webgl') ? gl : null);
      }
      created.push(el);
      return el;
    },
    querySelector: selector => (selector === '.surface-composer-card' ? card : null),
    addEventListener(name, fn) { doc.__listeners[name] = (doc.__listeners[name] || 0) + 1; },
    removeEventListener(name) { doc.__listeners[name] = Math.max(0, (doc.__listeners[name] || 0) - 1); },
    __listeners: {},
  };
  const win = {
    __listeners: {},
    addEventListener(name) { win.__listeners[name] = (win.__listeners[name] || 0) + 1; },
    removeEventListener(name) { win.__listeners[name] = Math.max(0, (win.__listeners[name] || 0) - 1); },
  };
  const glx = fakeGl();
  const gl = glx.gl;
  const raf = makeRaf();
  let items = running;
  let currentActiveId = activeId;
  const adapter = {
    runningConversations: () => items,
    ...(typeof composerCascadeId === 'function' ? { composerCascadeId } : {}),
  };
  const context = vm.createContext({ console });
  vm.runInContext(`${code}\nglobalThis.createComposerBeam = createComposerBeam;\nglobalThis.CB_PALETTE_HEX = CB_PALETTE_HEX;\nglobalThis.CB_FRAG = CB_FRAG;`, context);
  const beam = context.createComposerBeam({
    document: doc,
    window: win,
    adapter,
    options: () => options || { enabled: true, composerBeam: true },
    activeId: () => currentActiveId,
    getComputedStyle: () => { styleCalls += 1; return { position: 'relative', borderTopLeftRadius: '16px', borderRadius: '16px' }; },
    requestAnimationFrame: raf.request,
    cancelAnimationFrame: raf.cancel,
    ...(ResizeObserver ? { ResizeObserver } : {}),
  });
  return {
    beam, card, doc, win, raf, head, created, gl, glCalls: glx.calls, paletteHex: context.CB_PALETTE_HEX, fragSrc: context.CB_FRAG,
    get rectCalls() { return rectCalls; },
    get styleCalls() { return styleCalls; },
    setRunning(next) { items = next; },
    setActiveId(next) { currentActiveId = next; },
  };
}

test('无 WebGL 时不抛错并退化为 CSS 渐变边框', () => {
  const fixture = setup({ withGl: false, running: [{ id: 'c1', status: 'running' }] });
  const fallback = fixture.card.querySelector('.agy-composer-beam-fallback');
  assert.ok(fallback, '缺少 CSS 回退节点');
  assert.equal(fallback.style.cssText, '');
  assert.equal(fixture.card.querySelector('.agy-composer-beam'), null);
  assert.equal(fixture.raf.calls.length, 0);
  fixture.beam.dispose();
});

test('无运行中会话不启动 RAF，运行后启动一次，空闲后停止', () => {
  const fixture = setup({ withGl: true, running: [] });
  assert.equal(fixture.raf.calls.length, 0);
  assert.ok(fixture.card.querySelector('.agy-composer-beam'));
  // 空闲时必须不可见：只停 RAF 会把最后一帧定格在输入框上
  assert.equal(fixture.card.querySelector('.agy-composer-beam').style.display, 'none');

  fixture.setRunning([{ id: 'c1', status: 'running' }]);
  fixture.beam.sync();
  assert.equal(fixture.raf.calls.length, 1);
  assert.equal(fixture.raf.pending.size, 1);
  assert.notEqual(fixture.card.querySelector('.agy-composer-beam').style.display, 'none');

  fixture.setRunning([]);
  fixture.beam.sync();
  assert.equal(fixture.raf.canceled.length, 1);
  assert.equal(fixture.raf.pending.size, 0);
  assert.equal(fixture.raf.calls.length, 1);
  assert.equal(fixture.card.querySelector('.agy-composer-beam').style.display, 'none');
  fixture.beam.dispose();
});

test('文档隐藏时暂停，恢复可见后继续', () => {
  const fixture = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], hidden: true });
  assert.equal(fixture.raf.calls.length, 0);
  fixture.doc.hidden = false;
  fixture.beam.sync();
  assert.equal(fixture.raf.calls.length, 1);
  fixture.beam.dispose();
});

test('dispose 取消 RAF、移除画布与样式表并解绑事件', () => {
  const fixture = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }] });
  assert.equal(fixture.raf.pending.size, 1);
  assert.equal(fixture.head.children.length, 1);
  assert.ok(fixture.card.querySelector('.agy-composer-beam'));
  fixture.beam.dispose();
  assert.equal(fixture.raf.pending.size, 0);
  assert.equal(fixture.card.querySelector('.agy-composer-beam'), null);
  assert.equal(fixture.head.children.length, 0);
  assert.equal(fixture.doc.__listeners.visibilitychange, 0);
  assert.equal(fixture.win.__listeners.blur, 0);
  assert.equal(fixture.win.__listeners.focus, 0);
});

test('输入框配色跟随自己的设置：极光换成青→紫→粉，gemini 与回退样式同步', () => {
  const aurora = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true, composerBeamPalette: 'aurora' } });
  aurora.raf.run(aurora.raf.calls[0], 16);
  const colors = aurora.glCalls.colors;
  assert.ok(colors, '每帧上传调色板');
  assert.equal(colors.length, 12);
  const near = (a, b) => Math.abs(a - b) < 0.01;
  assert.ok(near(colors[0], 0.133) && near(colors[1], 0.827) && near(colors[2], 0.933), '极光首色为青色');
  assert.ok(near(colors[8], 0.957) && near(colors[9], 0.447) && near(colors[10], 0.714), '极光末色为粉色');
  aurora.beam.dispose();

  const gemini = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true } });
  gemini.raf.run(gemini.raf.calls[0], 16);
  assert.ok(near(gemini.glCalls.colors[0], 0.259), '默认仍是 gemini 蓝');
  gemini.beam.dispose();

  // 退化路径没有逐帧重绘，配色靠 data 属性切换
  const css = setup({ withGl: false, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true, composerBeamPalette: 'aurora' } });
  const fallback = css.card.querySelector('.agy-composer-beam-fallback');
  assert.equal(fallback.getAttribute('data-agy-cb-palette'), 'aurora');
  css.beam.dispose();
});

test('输入框流光与侧栏同色同名，动效按输入框自己的样式映射到着色器模式', async () => {
  const sidebar = await import('../lib/native-sidebar-monitor.js');
  const fixture = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true, composerBeamStyle: 'silk' } });
  assert.deepEqual(JSON.parse(JSON.stringify(fixture.paletteHex)), JSON.parse(JSON.stringify(sidebar.AGY_SB_PALETTE_COLORS)), '两处配色表必须一致');
  const first = fixture.raf.calls[0];
  fixture.raf.run(first, 16);
  assert.equal(fixture.glCalls.uniform1i[0], 1, 'silk 对应模式 1');
  fixture.beam.dispose();

  const modes = { prism: 0, silk: 1, comet: 2, orbit: 3, frost: 4, chrome: 5, sleigh: 6, cat: 7, firefly: 8 };
  const ornamentClass = { sleigh: '.agy-cb-sleigh-track', cat: '.agy-cb-cat-track', firefly: '.agy-cb-firefly-track' };
  for (const [style, mode] of Object.entries(modes)) {
    const f = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true, composerBeamStyle: style } });
    f.raf.run(f.raf.calls[0], 16);
    assert.equal(f.glCalls.uniform1i[0], mode, `${style} 对应模式 ${mode}`);
    for (const [ornStyle, selector] of Object.entries(ornamentClass)) {
      const node = f.card.querySelector(selector);
      if (style === ornStyle) {
        assert.ok(node, `${ornStyle} 模式挂载对应顶边装饰`);
        assert.equal(node.getAttribute('data-active'), 'true');
      } else {
        assert.equal(node, null, `${style} 模式不挂载 ${ornStyle} 装饰`);
      }
    }
    f.beam.dispose();
  }

  const crimson = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true, composerBeamStyle: 'sleigh', composerBeamPalette: 'crimson' } });
  const track = crimson.card.querySelector('.agy-cb-sleigh-track');
  assert.equal(track?.getAttribute('data-agy-cb-palette'), 'crimson');
  assert.equal(track?.getAttribute('data-active'), 'true');
  crimson.setRunning([]);
  crimson.beam.sync();
  assert.equal(track?.getAttribute('data-active'), 'false', '运行结束后暂停并隐藏雪橇');
  crimson.beam.dispose();
  assert.equal(crimson.card.querySelector('.agy-cb-sleigh-track'), null, 'dispose 清理雪橇节点');

  // 宿主开启节日积雪覆层（兄弟节点 z-[2]）时，雪橇/小猫/星萤均挂到父容器并抬高到雪檐之上，避免被积雪遮挡
  for (const [style, selector] of Object.entries(ornamentClass)) {
    const withSnow = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }], options: { enabled: true, composerBeam: true, composerBeamStyle: style, composerBeamPalette: 'crimson' } });
    const wrapper = withSnow.doc.createElement('div');
    const snowOverlay = withSnow.doc.createElement('div');
    snowOverlay.setAttribute('data-testid', 'holiday-snow-overlay');
    wrapper.append(snowOverlay);
    wrapper.append(withSnow.card);
    withSnow.beam.sync();
    const snowTrack = wrapper.querySelector(selector);
    assert.ok(snowTrack, `存在节日积雪覆层时 ${style} 挂到父容器压在积雪之上`);
    assert.equal(snowTrack.parentElement, wrapper);
    assert.equal(snowTrack.getAttribute('data-holiday-snow'), 'true');
    assert.equal(snowTrack.getAttribute('data-active'), 'true');
    withSnow.beam.dispose();
    assert.equal(wrapper.querySelector(selector), null, `dispose 清理父容器上的 ${style} 节点`);
  }
});

test('输入框流光只读自己的设置，侧栏动效与配色不影响它，旧样式名回落默认 prism', () => {
  const fixture = setup({
    withGl: true,
    running: [{ id: 'c1', status: 'running' }],
    options: { enabled: true, composerBeam: true, composerBeamStyle: 'prism', composerBeamPalette: 'gemini', sidebarBeamStyle: 'frost', sidebarBeamPalette: 'sakura' },
  });
  fixture.raf.run(fixture.raf.calls[0], 16);
  assert.equal(fixture.glCalls.uniform1i[0], 0, '侧栏 frost 不影响输入框模式');
  const near = (a, b) => Math.abs(a - b) < 0.01;
  assert.ok(near(fixture.glCalls.colors[0], 0x42 / 255), '侧栏樱粉不影响输入框配色');
  fixture.beam.dispose();

  const legacy = setup({
    withGl: true,
    running: [{ id: 'c1', status: 'running' }],
    options: { enabled: true, composerBeam: true, composerBeamStyle: 'sweep' },
  });
  legacy.raf.run(legacy.raf.calls[0], 16);
  assert.equal(legacy.glCalls.uniform1i[0], 0, '旧样式名回落到 prism (模式 0)');
  legacy.beam.dispose();

  const css = setup({
    withGl: false,
    running: [{ id: 'c1', status: 'running' }],
    options: { enabled: true, composerBeam: true, composerBeamStyle: 'chrome', composerBeamPalette: 'ocean', sidebarBeamStyle: 'silk', sidebarBeamPalette: 'aurora' },
  });
  const fallback = css.card.querySelector('.agy-composer-beam-fallback');
  assert.equal(fallback.getAttribute('data-agy-cb-palette'), 'ocean');
  assert.equal(fallback.getAttribute('data-agy-cb-style'), 'chrome');
  css.beam.dispose();
});

test('运行后支持 320ms 平滑淡入与淡出收尾，淡出归零后自动隐藏并停止 RAF', () => {
  const fixture = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }] });
  let ts = 100;
  for (let i = 0; i < 6; i++) {
    fixture.raf.run(fixture.raf.calls.at(-1), ts);
    ts += 100;
  }
  assert.equal(fixture.glCalls.uniform1f.get('u_fade'), 1, '运行足够时长后淡入至 1');

  fixture.setRunning([]);
  fixture.beam.sync();
  assert.equal(fixture.raf.pending.size, 1, '已渲染可见时停止会先走淡出收尾');
  assert.notEqual(fixture.card.querySelector('.agy-composer-beam').style.display, 'none');

  fixture.raf.run(fixture.raf.calls.at(-1), ts);
  ts += 100;
  const midFade = fixture.glCalls.uniform1f.get('u_fade');
  assert.ok(midFade > 0 && midFade < 1, `淡出中 u_fade 处于 (0,1)，实际 ${midFade}`);

  for (let i = 0; i < 6 && fixture.raf.pending.size > 0; i++) {
    fixture.raf.run(fixture.raf.calls.at(-1), ts);
    ts += 100;
  }
  assert.equal(fixture.raf.pending.size, 0, '淡出归零后停止 RAF');
  assert.equal(fixture.card.querySelector('.agy-composer-beam').style.display, 'none', '淡出归零后隐藏画布');
  fixture.beam.dispose();
});

test('暗色主题检测跟随宿主 html.dark 类切换', () => {
  const fixture = setup({ withGl: true, running: [{ id: 'c1', status: 'running' }] });
  fixture.raf.run(fixture.raf.calls.at(-1), 16);
  assert.equal(fixture.glCalls.uniform1f.get('u_dark'), 0);
  fixture.doc.documentElement.classList = { contains: name => name === 'dark' };
  fixture.raf.run(fixture.raf.calls.at(-1), 32);
  assert.equal(fixture.glCalls.uniform1f.get('u_dark'), 1);
  fixture.doc.documentElement.classList = { contains: () => false };
  fixture.raf.run(fixture.raf.calls.at(-1), 48);
  assert.equal(fixture.glCalls.uniform1f.get('u_dark'), 0);
  fixture.beam.dispose();
});

test('createComposerBeamPreview 共享单个 RAF 驱动多张卡片，支持热切配色与完整清理', () => {
  const documentElement = element('html');
  documentElement.classList = { contains: () => false };
  const head = element('head');
  const glList = [];
  const doc = {
    documentElement,
    head,
    hidden: false,
    createElement(tag) {
      const el = element(tag);
      if (tag === 'canvas') {
        const glx = fakeGl();
        glList.push(glx);
        el.getContext = () => glx.gl;
      }
      return el;
    },
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
  };
  const win = { addEventListener() {}, removeEventListener() {} };
  const raf = makeRaf();
  const cards = ['prism', 'silk', 'chrome'].map(style => {
    const el = element('div');
    el.getBoundingClientRect = () => ({ width: 240, height: 64 });
    return { style, el };
  });
  const context = vm.createContext({ console });
  vm.runInContext(`${code}\nglobalThis.createComposerBeamPreview = createComposerBeamPreview;`, context);
  const preview = context.createComposerBeamPreview({
    document: doc,
    window: win,
    cards,
    palette: 'gemini',
    requestAnimationFrame: raf.request,
    cancelAnimationFrame: raf.cancel,
  });

  assert.equal(raf.calls.length, 1, '多张卡片只启动一个共享 RAF');
  raf.run(raf.calls[0], 16);
  assert.deepEqual(glList.map(g => g.calls.uniform1i[0]), [0, 1, 5], '三张卡片分别按 prism / silk / chrome 渲染');

  preview.setPalette('aurora');
  const near = (a, b) => Math.abs(a - b) < 0.01;
  assert.ok(glList.every(g => near(g.calls.colors[0], 0.133)), '切换配色后全部预览卡同步换色');

  preview.dispose();
  assert.equal(raf.pending.size, 0, 'dispose 停止共享 RAF');
  assert.ok(cards.every(c => c.el.children.length === 0), 'dispose 移除所有预览画布');
  assert.equal(head.children.length, 0, 'dispose 清理自建样式表');
});

test('createComposerBeamPreview 支持 2D+单离屏 WebGL 共享分发与动态 setItems 增删', () => {
  const documentElement = element('html');
  documentElement.classList = { contains: () => false };
  const head = element('head');
  let webglContexts = 0;
  let drawImages = 0;
  const doc = {
    documentElement,
    head,
    hidden: false,
    createElement(tag) {
      const el = element(tag);
      if (tag === 'canvas') {
        el.getContext = type => {
          if (type === '2d') return { clearRect() {}, drawImage() { drawImages += 1; } };
          if (type === 'webgl' || type === 'experimental-webgl') { webglContexts += 1; return fakeGl().gl; }
          return null;
        };
      }
      return el;
    },
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
  };
  const win = { addEventListener() {}, removeEventListener() {} };
  const raf = makeRaf();
  const rowA = element('div'), rowB = element('div');
  rowA.getBoundingClientRect = () => ({ width: 220, height: 36 });
  rowB.getBoundingClientRect = () => ({ width: 220, height: 36 });
  const context = vm.createContext({ console });
  vm.runInContext(`${code}\nglobalThis.createComposerBeamPreview = createComposerBeamPreview;`, context);
  const renderer = context.createComposerBeamPreview({
    document: doc,
    window: win,
    pad: 4,
    markAttr: 'data-agy-sb-gl',
    useFallback: false,
    requestAnimationFrame: raf.request,
    cancelAnimationFrame: raf.cancel,
  });

  renderer.setItems([{ el: rowA, style: 'frost', palette: 'gemini' }, { el: rowB, style: 'chrome', palette: 'aurora' }]);
  assert.equal(webglContexts, 1, '两行共用同一个离屏 WebGL Context');
  assert.equal(rowA.getAttribute('data-agy-sb-gl'), 'true');
  assert.equal(rowB.getAttribute('data-agy-sb-gl'), 'true');
  raf.run(raf.calls[0], 16);
  assert.equal(drawImages, 2, '每行均从离屏 WebGL 拷贝到自身 2D 画布');

  renderer.setItems([{ el: rowB, style: 'prism', palette: 'ocean' }]);
  assert.equal(rowA.getAttribute('data-agy-sb-gl'), null, '移除的行清除 WebGL 标记');
  assert.equal(rowA.children.length, 0, '移除的行卸载画布');

  renderer.setItems([]);
  assert.equal(raf.pending.size, 0, '清空条目后停止 RAF');
  assert.equal(rowB.getAttribute('data-agy-sb-gl'), null);

  // 侧边栏行高度紧凑，不挂载雪橇/小猫/星萤图形装饰（仅保留纯流光边框，避免遮挡会话标题与标签）
  renderer.setItems([
    { el: rowA, style: 'cat', palette: 'aurora' },
    { el: rowB, style: 'firefly', palette: 'emerald' },
  ]);
  assert.equal(rowA.querySelector('.agy-cb-cat-track'), null, '侧栏行不挂载巡边小猫装饰');
  assert.equal(rowB.querySelector('.agy-cb-firefly-track'), null, '侧栏行不挂载星萤装饰');
  renderer.setItems([{ el: rowA, style: 'sleigh', palette: 'crimson' }]);
  assert.equal(rowA.querySelector('.agy-cb-sleigh-track'), null, '侧栏行不挂载圣诞雪橇装饰');
  renderer.dispose();
});

test('新建会话页与非运行会话不因后台其他会话运行而误亮，支持通过 composerCascadeId 解析归属', () => {
  const blank = setup({
    withGl: true,
    activeId: '',
    running: [{ id: 'bg-1', status: 'running' }],
    options: { enabled: true, composerBeam: true, composerBeamStyle: 'cat' },
  });
  assert.equal(blank.raf.calls.length, 0, '首页无会话 id 时不启动 RAF');
  assert.equal(blank.card.querySelector('.agy-composer-beam').style.display, 'none');
  const catTrack = blank.card.querySelector('.agy-cb-cat-track');
  assert.equal(catTrack?.getAttribute('data-active'), 'false', '首页不激活小猫装饰');
  assert.equal(blank.rectCalls, 0, '空闲新建会话页不触发 getBoundingClientRect');
  blank.beam.sync();
  blank.beam.sync();
  assert.equal(blank.rectCalls, 0, '重复空闲轮询不触发同步重排');
  blank.beam.dispose();

  const other = setup({
    withGl: true,
    activeId: 'idle-2',
    running: [{ id: 'bg-1', status: 'running' }],
    options: { enabled: true, composerBeam: true, composerBeamStyle: 'cat' },
  });
  assert.equal(other.raf.calls.length, 0, '切到空闲会话时不激活流光');
  other.setActiveId('bg-1');
  other.beam.sync();
  assert.equal(other.raf.calls.length, 1, '切回运行中会话后激活流光');
  other.beam.dispose();

  const viaCard = setup({
    withGl: true,
    activeId: '',
    composerCascadeId: el => (el ? 'bg-1' : ''),
    running: [{ id: 'bg-1', status: 'running' }],
    options: { enabled: true, composerBeam: true },
  });
  assert.equal(viaCard.raf.calls.length, 1, '能从卡片解析出归属会话 id 且正在运行时正常激活');
  viaCard.beam.dispose();
});

test('CB_FRAG 内侧空白区执行 discard 早期剔除，且 ResizeObserver 存在时不反复读布局', () => {
  const observed = [];
  let roCb = null;
  class FakeResizeObserver {
    constructor(cb) { roCb = cb; }
    observe(target) { observed.push(target); }
    disconnect() { observed.length = 0; }
  }
  const fixture = setup({
    withGl: true,
    activeId: 'c1',
    running: [{ id: 'c1', status: 'running' }],
    ResizeObserver: FakeResizeObserver,
  });
  assert.match(fixture.fragSrc, /if\(sd>u_pad\|\|-sd>maxIn\)\{discard;\}/, '着色器在 perimeterParam 之前对内外无效像素执行 discard');
  assert.match(fixture.fragSrc, /1\.0-smoothstep\(maxIn-6\.0,maxIn,inDist\)/, '内侧剔除边界平滑过渡无硬边');
  assert.equal(observed.length, 1, '挂载 ResizeObserver 监听卡片尺寸');
  assert.equal(fixture.rectCalls, 1, '首次激活仅测量一次尺寸');
  fixture.beam.sync();
  fixture.beam.sync();
  assert.equal(fixture.rectCalls, 1, '后续 sync 轮询直接复用缓存尺寸');

  roCb([{ target: fixture.card, borderBoxSize: [{ inlineSize: 640, blockSize: 380 }] }]);
  fixture.raf.run(fixture.raf.calls.at(-1), 32);
  assert.equal(fixture.rectCalls, 1, 'ResizeObserver 直接更新尺寸，零 getBoundingClientRect');
  assert.equal(fixture.card.querySelector('.agy-composer-beam').height, 400, '画布高度随 ResizeObserver 同步更新（380 + 20）');
  fixture.beam.dispose();
  assert.equal(observed.length, 0, 'dispose 断开 ResizeObserver');
});

test('createComposerBeamPreview 逐帧渲染缓存尺寸，避免每帧 getBoundingClientRect 与 getComputedStyle 强制重排', () => {
  const documentElement = element('html');
  documentElement.classList = { contains: () => false };
  const head = element('head');
  const doc = {
    documentElement,
    head,
    hidden: false,
    createElement(tag) {
      const el = element(tag);
      if (tag === 'canvas') {
        el.getContext = type => {
          if (type === '2d') return { clearRect() {}, drawImage() {} };
          if (type === 'webgl' || type === 'experimental-webgl') return fakeGl().gl;
          return null;
        };
      }
      return el;
    },
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
  };
  const win = { addEventListener() {}, removeEventListener() {} };
  const raf = makeRaf();
  let rectCalls = 0, styleCalls = 0;
  const rowA = element('div');
  rowA.getBoundingClientRect = () => { rectCalls += 1; return { width: 220, height: 36 }; };
  let roCb = null;
  const observed = new Set();
  class FakeResizeObserver {
    constructor(cb) { roCb = cb; }
    observe(el) { observed.add(el); }
    unobserve(el) { observed.delete(el); }
    disconnect() { observed.clear(); }
  }
  const context = vm.createContext({ console });
  vm.runInContext(`${code}\nglobalThis.createComposerBeamPreview = createComposerBeamPreview;`, context);
  const renderer = context.createComposerBeamPreview({
    document: doc,
    window: win,
    pad: 4,
    markAttr: 'data-agy-sb-gl',
    useFallback: false,
    getComputedStyle: () => { styleCalls += 1; return { borderTopLeftRadius: '8px' }; },
    ResizeObserver: FakeResizeObserver,
    requestAnimationFrame: raf.request,
    cancelAnimationFrame: raf.cancel,
  });

  renderer.setItems([{ el: rowA, style: 'prism', palette: 'gemini' }]);
  assert.equal(observed.has(rowA), true);
  let ts = 16;
  for (let i = 0; i < 10; i++) {
    raf.run(raf.calls.at(-1), ts);
    ts += 16;
  }
  assert.equal(rectCalls, 1, '连续 10 帧只测量一次 getBoundingClientRect');
  assert.equal(styleCalls, 1, '连续 10 帧只读取一次 getComputedStyle');

  roCb([{ target: rowA, borderBoxSize: [{ inlineSize: 260, blockSize: 40 }] }]);
  raf.run(raf.calls.at(-1), ts);
  assert.equal(rectCalls, 1, 'ResizeObserver 更新尺寸无需再调 getBoundingClientRect');
  assert.equal(styleCalls, 2, '尺寸变更后刷新一次圆角样式');
  assert.equal(rowA.children[0]?.width, 268, '画布宽度更新为 260 + 8');

  renderer.dispose();
  assert.equal(observed.size, 0, 'dispose 释放 ResizeObserver');
});

test('createComposerBeam 优先使用 isConversationRunning，并在连续输入期间自动降帧', () => {
  const docListeners = new Map();
  const card = element('div');
  card.style = {};
  card.getBoundingClientRect = () => ({ width: 360, height: 120 });
  const documentElement = element('html');
  documentElement.classList = { contains: () => false };
  const head = element('head');
  const glx = fakeGl();
  const doc = {
    documentElement,
    head,
    hidden: false,
    createElement(tag) {
      const el = element(tag);
      if (tag === 'canvas') el.getContext = type => ((type === 'webgl' || type === 'experimental-webgl') ? glx.gl : null);
      return el;
    },
    querySelector: selector => (selector === '.surface-composer-card' ? card : null),
    addEventListener(name, fn) {
      if (!docListeners.has(name)) docListeners.set(name, new Set());
      docListeners.get(name).add(fn);
    },
    removeEventListener(name, fn) {
      docListeners.get(name)?.delete(fn);
    },
  };
  const win = { addEventListener() {}, removeEventListener() {} };
  const raf = makeRaf();
  let fullListCalls = 0, fastCalls = 0;
  const adapter = {
    runningConversations() { fullListCalls += 1; return [{ id: 'c1', status: 'running' }]; },
    isConversationRunning(id) { fastCalls += 1; return id === 'c1'; },
  };
  const context = vm.createContext({ console });
  vm.runInContext(`${code}\nglobalThis.createComposerBeam = createComposerBeam;`, context);
  const beam = context.createComposerBeam({
    document: doc,
    window: win,
    adapter,
    options: () => ({ enabled: true, composerBeam: true }),
    activeId: () => 'c1',
    getComputedStyle: () => ({ position: 'relative', borderTopLeftRadius: '16px' }),
    requestAnimationFrame: raf.request,
    cancelAnimationFrame: raf.cancel,
  });

  assert.equal(fastCalls, 1, '优先走轻量 isConversationRunning');
  assert.equal(fullListCalls, 0, '不再调用全量 runningConversations');

  // 第 1 帧正常绘制
  raf.run(raf.calls.at(-1), 100);
  assert.equal(glx.calls.draw, 1);

  // 触发 contenteditable 输入事件，260ms 窗口内 <45ms 的中间帧应跳过绘制
  const editable = { nodeType: 1, tagName: 'DIV', hasAttribute: attr => attr === 'contenteditable', parentElement: null };
  for (const fn of docListeners.get('input') || []) fn({ target: editable });
  raf.run(raf.calls.at(-1), 116);
  raf.run(raf.calls.at(-1), 132);
  assert.equal(glx.calls.draw, 1, '输入活跃窗口内跳过间隔不足 45ms 的中间帧');

  // 间隔达到 48ms 后正常绘制下一帧
  raf.run(raf.calls.at(-1), 148);
  assert.equal(glx.calls.draw, 2, '达到节流间隔后继续平滑渲染');

  beam.dispose();
  assert.equal(docListeners.get('input')?.size || 0, 0, 'dispose 解绑 input 监听器');
  assert.equal(docListeners.get('beforeinput')?.size || 0, 0, 'dispose 解绑 beforeinput 监听器');
});

test('巡边小猫顶边装饰渲染带纹理与滚动动画的毛线球 SVG，并隔离多实例 defs ID', () => {
  const f1 = setup({
    withGl: true,
    running: [{ id: 'c1', status: 'running' }],
    options: { enabled: true, composerBeam: true, composerBeamStyle: 'cat', composerBeamPalette: 'aurora' },
  });
  const track = f1.card.querySelector('.agy-cb-cat-track');
  const yarn = track?.querySelector('.agy-cb-cat-dot');
  assert.ok(yarn, '存在毛线球节点');
  assert.match(yarn.innerHTML, /class="agy-cb-cat-yarn-svg"/, '毛线球使用专属 SVG');
  assert.match(yarn.innerHTML, /class="agy-cb-cat-yarn-spin"/, '包含滚转动画组');
  assert.match(yarn.innerHTML, /class="agy-cb-cat-yarn-tail"/, '包含卷曲毛线尾');
  assert.match(yarn.innerHTML, /id="agyYarnBase_\d+"/, '渐变 ID 含唯一后缀');
  assert.match(yarn.innerHTML, /id="agyYarnClip_\d+"/, '裁切路径 ID 含唯一后缀');
  assert.doesNotMatch(yarn.innerHTML, /id="agyYarnBase"|id="agyYarnClip"/, '原始未带后缀的 defs ID 已替换');
  assert.match(yarn.innerHTML, /#F97316/i, '毛线球固定使用暖橘橙色（贴合 🧶 配色）');
  assert.doesNotMatch(yarn.innerHTML, /var\(--agy-cb-c1\)/, '毛线球不再随蓝色系主题变成蓝色');
  const styleText = f1.head.children[0]?.textContent || '';
  assert.match(styleText, /@keyframes agy-cb-cat-swat\{/, '包含小猫抬爪拍踢毛线球关键帧');
  assert.match(styleText, /@keyframes agy-cb-cat-dot-mini\{/, '包含预览卡小猫拍球因果轨迹关键帧');
  assert.match(styleText, /@keyframes agy-cb-cat-yarn-spin\{/, '包含毛线球自转滚动关键帧');
  assert.match(styleText, /@keyframes agy-cb-cat-yarn-tail\{/, '包含毛线尾轻摆关键帧');
  assert.match(styleText, /\.agy-cb-cat-track\[data-active="false"\][^}]*\.agy-cb-cat-swat[^}]*\.agy-cb-cat-yarn-spin/, '空闲时同步暂停小猫拍爪与毛线球动画');
  const catFlip = track?.querySelector('.agy-cb-cat-mover')?.children?.[0];
  assert.match(catFlip?.innerHTML || '', /class="agy-cb-cat-swat"/, '小猫蹲坐姿态包含可拍击前爪组');
  f1.beam.dispose();
});
