import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import vm from'node:vm';
const fontsCode=readFileSync(new URL('../lib/native-fonts.js',import.meta.url),'utf8').replaceAll('export const','var').replaceAll('export function','function');
const anchorsCode = readFileSync(new URL('../lib/native-anchors.js', import.meta.url), 'utf8').replaceAll('export const', 'var').replaceAll('export function', 'function');
const compatCode=readFileSync(new URL('../lib/native-compat.js', import.meta.url), 'utf8').replaceAll('export const', 'var').replaceAll('export function', 'function');
const themesCode=readFileSync(new URL('../lib/native-themes.js',import.meta.url),'utf8').replaceAll('export const','var').replaceAll('export function','function');
function render(status,tasks=[]){
 const R={createElement:(type,props,...children)=>({type,props:props||{},children}),useSyncExternalStore:(_,snapshot)=>snapshot()};
 const context=vm.createContext({React:R,dq:'icon',document:{createElement:()=>({dataset:{},remove(){}}),head:{append(){}}}});
 vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'),context);
 const panels=context.__agyPanels({t:v=>v,options:()=>({progress:true,language:'en'}),state:()=>({conversationId:'test',progress:{status,tasks}}),subscribe:()=>()=>{},revision:()=>0});
 function text(node){if(typeof node==='string')return node;if(Array.isArray(node))return node.map(text).join(' ');return node&&typeof node==='object'?text(node.children):'';}
 return text(panels.Progress());
}
test('progress distinguishes active, failed, stopped and stopping states even when a checklist is complete',()=>{
 const done=[{title:'Example task',status:'complete'}];
 assert.ok(render('running',done).includes('进行中'));assert.ok(render('error',done).includes('错误'));
 assert.ok(render('stopped',done).includes('已停止'));assert.ok(!render('stopped',done).includes('已完成'));
 assert.ok(render('canceling').includes('正在停止'));assert.ok(render('stopped').includes('已停止'));
});

test('progress integrates live phase into header, collapses activity trail by default and formats step durations when expanded', () => {
  const findByTestId = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const c of node) { const hit = findByTestId(c, id); if (hit) return hit; }
      return null;
    }
    if (node.props?.['data-testid'] === id) return node;
    return findByTestId(node.children, id);
  };
  const collectText = node => {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return node && typeof node === 'object' ? collectText(node.children) : '';
  };
  const renderProgress = (progress, { expandTrail = false } = {}) => {
    const states = [];
    let idx = 0;
    const R = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
      useState: init => {
        const i = idx++;
        if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
        return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
      },
      useSyncExternalStore: (_, snapshot) => snapshot()
    };
    const context = vm.createContext({ React: R, dq: 'icon', document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } } });
    vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), context);
    const panels = context.__agyPanels({
      t: v => v,
      options: () => ({ progress: true, language: 'zh-CN' }),
      state: () => ({ conversationId: 'conv-1', progress }),
      subscribe: () => () => {},
      revision: () => 0
    });
    idx = 0;
    let tree = panels.Progress();
    if (expandTrail) {
      const toggle = findByTestId(tree, 'agy-progress-tools-toggle');
      assert.ok(toggle);
      toggle.props.onClick();
      idx = 0;
      tree = panels.Progress();
    }
    return tree;
  };

  const runningProgress = {
    status: 'running',
    phase: 'tool',
    phaseDetail: 'run_command',
    toolCount: 2,
    elapsedMs: 17000,
    recentActivity: [
      { id: 'c1', label: 'Read config.json', groupKey: 'reads', status: 'complete', durationMs: 420 },
      { id: 'c2', label: 'Run npm test', groupKey: 'commands', status: 'running', durationMs: null }
    ]
  };
  const collapsedRunningTree = renderProgress(runningProgress);
  assert.equal(findByTestId(collapsedRunningTree, 'agy-progress-activity'), null);
  const runningTree = renderProgress(runningProgress, { expandTrail: true });
  const runningText = collectText(runningTree);
  assert.ok(runningText.includes('正在执行：run_command'));
  assert.ok(runningText.includes('0.4s'));
  assert.ok(runningText.includes('执行中'));
  assert.ok(!runningText.includes('最近活动'));
  assert.equal(runningText.includes('\u00b7'), false);

  const doneTree = renderProgress({
    status: 'complete',
    toolCount: 2,
    elapsedMs: 25000,
    recentActivity: [{ id: 'c1', label: 'Read config.json', groupKey: 'reads', status: 'complete', durationMs: 420 }]
  });
  const doneText = collectText(doneTree);
  assert.ok(doneText.includes('已完成'));
  assert.ok(!doneText.includes('本轮已结束'));
  assert.ok(!doneText.includes('最近活动'));
  assert.ok(doneText.includes('0:25'));
  assert.equal(findByTestId(doneTree, 'agy-progress-activity'), null);

  const longTree = renderProgress({
    status: 'complete',
    toolCount: 3,
    elapsedMs: 3725000,
    recentActivity: [{ id: 'c3', label: 'Long build', groupKey: 'commands', status: 'complete', durationMs: 3725000 }]
  }, { expandTrail: true });
  const longText = collectText(longTree);
  assert.ok(longText.includes('1:02:05'));
  assert.ok(longText.includes('1h 2m 5s'));
});

test('progress supports native-style collapsing with compact status badge and persists state', () => {
  const storage = new Map();
  let stateVal;
  let hookInit = false;
  const R = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useSyncExternalStore: (_, snapshot) => snapshot(),
    useState: init => {
      if (!hookInit) {
        stateVal = typeof init === 'function' ? init() : init;
        hookInit = true;
      }
      return [stateVal, next => { stateVal = typeof next === 'function' ? next(stateVal) : next; }];
    }
  };
  const states = [];
  let idx = 0;
  R.useState = init => {
    const i = idx++;
    if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
    return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
  };
  const context = vm.createContext({
    React: R,
    dq: 'icon',
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) },
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } }
  });
  vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), context);
  const panels = context.__agyPanels({
    t: v => v,
    options: () => ({ progress: true, language: 'zh-CN' }),
    state: () => ({ conversationId: 'conv-1', progress: { status: 'complete', toolCount: 5, elapsedMs: 65000, recentActivity: [{ id: 'a1', label: 'Read app.js', status: 'complete', durationMs: 300 }] } }),
    subscribe: () => () => {},
    revision: () => 0
  });
  const findByTestId = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === id) return node;
    for (const c of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findByTestId(c, id);
      if (hit) return hit;
    }
    return null;
  };
  const collectText = node => typeof node === 'string' ? node : Array.isArray(node) ? node.map(collectText).join(' ') : (node && typeof node === 'object' ? collectText(node.children) : '');

  idx = 0;
  const expanded = panels.Progress();
  const toggle = findByTestId(expanded, 'agy-progress-toggle');
  assert.ok(toggle);
  assert.equal(toggle.props['aria-expanded'], true);
  assert.ok(collectText(expanded).includes('工具调用 5'));
  assert.equal(findByTestId(expanded, 'agy-progress-activity'), null);

  toggle.props.onClick();
  assert.equal(storage.get('agy-powertools:ov-open:progress'), '0');

  idx = 0;
  const collapsed = panels.Progress();
  const collapsedToggle = findByTestId(collapsed, 'agy-progress-toggle');
  assert.equal(collapsedToggle.props['aria-expanded'], false);
  const collapsedText = collectText(collapsed);
  assert.ok(collapsedText.includes('任务进度'));
  assert.ok(collapsedText.includes('已完成 1:05'));
  assert.ok(!collapsedText.includes('工具调用 5'));
  assert.ok(!collapsedText.includes('Read app.js'));
  assert.equal(collapsedText.includes('\u00b7'), false);
});

test('progress renders subagent and background phases in expanded and collapsed views', () => {
  const renderWith = (progress, language = 'zh-CN', initiallyOpen = true) => {
    const storage = new Map([['agy-powertools:ov-open:progress', initiallyOpen ? '1' : '0']]);
    const states = [];
    let idx = 0;
    const R = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
      useSyncExternalStore: (_, snapshot) => snapshot(),
      useState: init => {
        const i = idx++;
        if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
        return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
      }
    };
    const context = vm.createContext({
      React: R,
      dq: 'icon',
      localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) },
      document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } }
    });
    vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), context);
    const panels = context.__agyPanels({
      t: v => v,
      options: () => ({ progress: true, language }),
      state: () => ({ conversationId: 'conv-1', progress }),
      subscribe: () => () => {},
      revision: () => 0
    });
    const collectText = node => typeof node === 'string' ? node : Array.isArray(node) ? node.map(collectText).join(' ') : (node && typeof node === 'object' ? collectText(node.children) : '');
    return collectText(panels.Progress());
  };

  const singleZh = renderWith({ status: 'running', phase: 'subagent', activeSubagentCount: 1, phaseDetail: 'UI Verification', elapsedMs: 75000 });
  assert.ok(singleZh.includes('子智能体运行中：UI Verification'));
  assert.ok(!singleZh.includes('已完成'));
  assert.equal(singleZh.includes('\u00b7'), false);

  const multiZh = renderWith({ status: 'running', phase: 'subagent', activeSubagentCount: 3, phaseDetail: '3', elapsedMs: 75000 });
  assert.ok(multiZh.includes('子智能体运行中（3 个）'));

  const bgZh = renderWith({ status: 'running', phase: 'background', elapsedMs: 30000 });
  assert.ok(bgZh.includes('等待后台任务完成'));

  const collapsedSubZh = renderWith({ status: 'running', phase: 'subagent', activeSubagentCount: 1, phaseDetail: 'UI Verification', elapsedMs: 75000 }, 'zh-CN', false);
  assert.ok(collapsedSubZh.includes('子智能体 1:15'));
  assert.equal(collapsedSubZh.includes('\u00b7'), false);
});

test('Progress renders dot-matrix pill bar, monochrome task icons, and footer trail toggle without a 3D orb', () => {
  const states = [];
  let idx = 0;
  const R = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useSyncExternalStore: (_, snapshot) => snapshot(),
    useState: init => {
      const i = idx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
    }
  };
  const context = vm.createContext({ React: R, dq: 'icon', document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } } });
  vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), context);
  const panels = context.__agyPanels({
    t: v => v,
    options: () => ({ progress: true, language: 'zh-CN' }),
    state: () => ({
      conversationId: 'conv-tasks-trail',
      progress: {
        status: 'running',
        phase: 'tool',
        phaseDetail: 'run_command',
        toolCount: 17,
        elapsedMs: 992000,
        tasks: [
          { title: 'Step 1', status: 'complete' },
          { title: 'Step 2', status: 'running' }
        ],
        recentActivity: [
          { id: 'c1', label: 'Read config.json', status: 'complete', durationMs: 420 },
          { id: 'c2', label: 'Run npm test', status: 'running', durationMs: null }
        ]
      }
    }),
    subscribe: () => () => {},
    revision: () => 0
  });
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findByTestId = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const c of node) { const hit = findByTestId(c, id); if (hit) return hit; }
      return null;
    }
    if (node.props?.['data-testid'] === id) return node;
    return findByTestId(node.children, id);
  };
  const collectText = node => typeof node === 'string' ? node : Array.isArray(node) ? node.map(collectText).join(' ') : (node && typeof node === 'object' ? collectText(node.children) : '');

  idx = 0;
  const collapsedTree = expand(panels.Progress());
  assert.equal(findByTestId(collapsedTree, 'agy-progress-orb'), null);

  const bar = findByTestId(collapsedTree, 'agy-progress-bar');
  assert.ok(bar);
  assert.equal(bar.props.className, 'pt-dot-progress');
  assert.equal(bar.props.role, 'progressbar');
  assert.equal(bar.props['aria-valuenow'], 50);
  assert.equal(bar.props['aria-label'], '任务进度 50%');
  assert.equal(bar.props['data-state'], 'running');
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, out); return out; }
    if (pred(node)) out.push(node);
    return findAll(node.children, pred, out);
  };
  const fill = findAll(bar, n => n.props?.className === 'pt-dot-progress-fill')[0];
  assert.ok(fill);
  assert.equal(fill.props.style?.width, '50%');
  assert.equal(fill.props['data-full'], undefined);
  assert.equal(findAll(fill, n => n.props?.className === 'pt-dot-progress-edge').length, 1);
  const pips = findAll(bar, n => n.props?.className === 'pt-dot-progress-pip');
  assert.equal(pips.length, 20);
  assert.equal(pips.filter(p => p.props['data-filled'] === 'true').length, 10);
  assert.equal(collectText(findByTestId(collapsedTree, 'agy-progress-pct')), '50%');

  // Verify paused/ended turn switches incomplete running task icon to pause (no frozen spinner) and 100% hides frontier edge
  const renderCustom = progress => {
    const c = vm.createContext({ React: R, dq: 'icon', document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } } });
    vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), c);
    const p = c.__agyPanels({ t: v => v, options: () => ({ progress: true, language: 'zh-CN' }), state: () => ({ conversationId: 'conv-dot', progress }), subscribe: () => () => {}, revision: () => 0 });
    return expand(p.Progress());
  };
  idx = 0;
  const pausedTree = renderCustom({
    status: 'complete',
    tasks: [
      { title: 'Done 1', status: 'complete' },
      { title: 'Paused step', status: 'running' },
      { title: 'Pending step', status: 'pending' }
    ]
  });
  const pausedTasks = findAll(pausedTree, n => n.props?.className === 'pt-task');
  assert.equal(pausedTasks.length, 3);
  assert.equal(pausedTasks[1].props['data-paused'], 'true');
  const pausedIcons = pausedTasks.map(r => findAll(r, n => n.type === 'icon')[0]);
  assert.equal(pausedIcons[0].props.name, 'check_circle');
  assert.equal(pausedIcons[0].props.style?.color, 'var(--muted-foreground)');
  assert.equal(pausedIcons[1].props.name, 'pause');
  assert.equal(pausedIcons[1].props.className, undefined);
  assert.equal(pausedIcons[1].props.style?.color, 'var(--muted-foreground)');
  assert.equal(pausedIcons[2].props.name, 'circle');
  assert.equal(pausedIcons[2].props.style?.color, 'var(--muted-foreground)');

  idx = 0;
  const fullTree = renderCustom({ status: 'complete', tasks: [{ title: 'All done', status: 'complete' }] });
  const fullBar = findByTestId(fullTree, 'agy-progress-bar');
  const fullFill = findAll(fullBar, n => n.props?.className === 'pt-dot-progress-fill')[0];
  assert.equal(fullFill.props.style?.width, '100%');
  assert.equal(fullFill.props['data-full'], 'true');
  assert.equal(findAll(fullFill, n => n.props?.className === 'pt-dot-progress-edge').length, 0);
  assert.equal(findAll(fullBar, n => n.props?.className === 'pt-dot-progress-pip' && n.props?.['data-filled'] === 'true').length, 20);

  idx = 0;
  const zeroTree = renderCustom({ status: 'running', tasks: [{ title: 'Not started', status: 'pending' }] });
  const zeroBar = findByTestId(zeroTree, 'agy-progress-bar');
  assert.equal(findAll(zeroBar, n => n.props?.className === 'pt-dot-progress-fill').length, 0);
  assert.equal(findAll(zeroBar, n => n.props?.className === 'pt-dot-progress-pip' && n.props?.['data-filled'] === 'true').length, 0);

  // Recent tool trail stays hidden by default when tasks exist
  assert.equal(findByTestId(collapsedTree, 'agy-progress-activity'), null);
  const toolsToggle = findByTestId(collapsedTree, 'agy-progress-tools-toggle');
  assert.ok(toolsToggle);
  assert.equal(toolsToggle.props['aria-expanded'], false);
  assert.ok(collectText(toolsToggle).includes('工具调用 17'));

  // Clicking the bottom toggle expands the tool trail cleanly
  toolsToggle.props.onClick();
  idx = 0;
  const expandedTree = expand(panels.Progress());
  const expandedToggle = findByTestId(expandedTree, 'agy-progress-tools-toggle');
  assert.equal(expandedToggle.props['aria-expanded'], true);
  const trail = findByTestId(expandedTree, 'agy-progress-activity');
  assert.ok(trail);
  assert.ok(collectText(trail).includes('Read config.json'));
  assert.ok(collectText(trail).includes('Run npm test'));
  assert.equal(collectText(expandedTree).includes('\u00b7'), false);
});

test('Overview Progress omits redundant headline tooltip unless retryError adds distinct detail', () => {
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findNode = (node, pred) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const c of node) { const hit = findNode(c, pred); if (hit) return hit; }
      return null;
    }
    if (pred(node)) return node;
    return findNode(node.children, pred);
  };
  const renderTree = progress => {
    const R = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }), useSyncExternalStore: (_, snapshot) => snapshot() };
    const context = vm.createContext({ React: R, dq: 'icon', document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } } });
    vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), context);
    const panels = context.__agyPanels({
      t: v => v,
      options: () => ({ progress: true, language: 'zh-CN' }),
      state: () => ({ conversationId: 'conv-tip', progress }),
      subscribe: () => () => {},
      revision: () => 0
    });
    return expand(panels.Progress());
  };

  for (const progress of [
    { status: 'complete', elapsedMs: 12000 },
    { status: 'running', phase: 'thinking', phaseDetail: 'thinking', elapsedMs: 5000 },
    { status: 'running', phase: 'retrying', retryCount: 1, retryError: '   ' },
    { status: 'running', phase: 'retrying', retryCount: 1, retryError: '正在重试（第 1 次）' }
  ]) {
    const tree = renderTree(progress);
    const title = findNode(tree, n => n.props?.className === 'pt-progress-title');
    assert.ok(title);
    assert.equal(title.props['data-pt-tip'], undefined);
    assert.equal(title.props['data-pt-tip-place'], undefined);
  }

  const retryTree = renderTree({
    status: 'running',
    phase: 'retrying',
    retryCount: 2,
    retryError: 'HTTP 429 Too Many Requests'
  });
  const retryTitle = findNode(retryTree, n => n.props?.className === 'pt-progress-title');
  assert.ok(retryTitle);
  assert.equal(retryTitle.props['data-pt-tip'], 'HTTP 429 Too Many Requests');
  assert.equal(retryTitle.props['data-pt-tip-place'], 'left');
});

test('Overview Progress collapses recent tool trail by default even when no checklist tasks exist', () => {
  const states = [];
  let idx = 0;
  const R = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState: init => {
      const i = idx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
    },
    useEffect: () => {},
    useRef: v => ({ current: v }),
    useSyncExternalStore: (_, snapshot) => snapshot()
  };
  const ctx = vm.createContext({
    React: R,
    dq: 'icon',
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } }
  });
  vm.runInContext(fontsCode+themesCode+anchorsCode+readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'), ctx);
  const panels = ctx.__agyPanels({
    t: v => v,
    options: () => ({ progress: true, language: 'zh-CN' }),
    state: () => ({
      conversationId: 'conv-no-tasks',
      progress: {
        status: 'complete',
        tasks: [],
        toolCount: 33,
        elapsedMs: 485000,
        recentActivity: [
          { id: 't1', label: 'update_focus', status: 'complete', durationMs: 100 },
          { id: 't2', label: 'native-example.js', status: 'complete', durationMs: 100 }
        ]
      }
    }),
    subscribe: () => () => {},
    revision: () => 0
  });

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findByTestId = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const c of node) { const hit = findByTestId(c, id); if (hit) return hit; }
      return null;
    }
    if (node.props?.['data-testid'] === id) return node;
    return findByTestId(node.children, id);
  };
  const collectText = node => typeof node === 'string' ? node : Array.isArray(node) ? node.map(collectText).join(' ') : (node && typeof node === 'object' ? collectText(node.children) : '');

  idx = 0;
  const collapsedTree = expand(panels.Progress());
  assert.equal(findByTestId(collapsedTree, 'agy-progress-orb'), null);
  assert.equal(findByTestId(collapsedTree, 'agy-progress-activity'), null);
  const toggle = findByTestId(collapsedTree, 'agy-progress-tools-toggle');
  assert.ok(toggle);
  assert.equal(toggle.props['aria-expanded'], false);
  assert.ok(collectText(toggle).includes('工具调用 33'));

  toggle.props.onClick();
  idx = 0;
  const expandedTree = expand(panels.Progress());
  const expandedToggle = findByTestId(expandedTree, 'agy-progress-tools-toggle');
  assert.equal(expandedToggle.props['aria-expanded'], true);
  const trail = findByTestId(expandedTree, 'agy-progress-activity');
  assert.ok(trail);
  assert.ok(collectText(trail).includes('update_focus'));
  assert.ok(collectText(trail).includes('native-example.js'));
});
