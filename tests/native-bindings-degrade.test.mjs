import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const bindingsSource = readFileSync(new URL('../lib/native-bindings.js', import.meta.url), 'utf8');
// vm 沙箱里的数组与本域原型不同，deepStrictEqual 前先转成本域对象
const plain = value => JSON.parse(JSON.stringify(value));

// 与宿主指纹一一对应的最小桩；remove 中的键模拟「宿主改版后该组件匹配不到」。
function resolveWith(remove = [], extra = {}) {
  const Sy = () => null; Sy.displayName = 'CompactTooltip';
  const created = [];
  const all = {
    React: { createElement: (type, props, ...children) => { const el = { type, props: props || {}, children }; created.push(el); return el; } },
    createFileRoute: () => opts => opts,
    HC: () => ({ defaultOpen: 1, matchTriggerWidth: 1, disableMobileSheet: 1 }),
    IC: () => ({ startDragTracking: 1, tag: 'popover-trigger-element', asChild: 1 }),
    JC: () => ({ scrollContainerClassName: 1, arrowNavigable: 1, matchTriggerWidth: 1 }),
    KC: () => ({ asChild: 1, isMobile: 1, setIsOpen: 1 }),
    GC: () => ({ tooltipPlace: 1, secondaryAction: 1, tag: 'main-row-trigger' }),
    Uy: () => ({ paddingClassName: 1, computedAriaLabel: 1, asChild: 1 }),
    // 指纹匹配的是宿主压缩后的源码，桩函数需保持同样的紧凑写法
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
    menuFn: function m(a,{onRenameClick:b}) { return { b, onRestoreClick: 1, onCreateGroup: 1 }; },
    Proto: { CascadeConfigSchema: {} },
    Wb: x => { const o = Object.create(null); o.$typeName=x.members+'oneof'; return o; }
  };
  for (const key of remove) delete all[key];
  const ctx = vm.createContext({ ...all, ...extra });
  vm.runInContext(bindingsSource, ctx);
  return { resolve: () => ctx.__agyResolveNativeBindings([]), created };
}

test('全部匹配时没有降级项', () => {
  const { bindings, degraded } = resolveWith().resolve();
  assert.deepEqual(plain(degraded), []);
  assert.equal(bindings.Sy.displayName, 'CompactTooltip');
});

test('非核心组件缺失只降级对应功能，并提供可用的替代件', () => {
  const { resolve, created } = resolveWith(['Sy', 'XP', 'UP', 'TP', 'VP', 'kT', 'HU', 'KC', 'GC', 'k0', 'menuFn', 'Wb', 'Proto']);
  const { bindings, degraded } = resolve();
  const byKey = Object.fromEntries(degraded.map(d => [d.key, d.feature]));
  assert.equal(byKey.Sy, '提示框');
  assert.equal(byKey.XP, '设置页');
  assert.equal(byKey.kT, '下拉选择');
  assert.equal(byKey.HU, '会话分支');
  assert.equal(byKey.menu, '侧栏分支菜单');
  assert.equal(byKey.I, '会话分支');
  assert.ok(degraded.every(d => d.reason === 'missing'));

  // 替代件：提示框静默、步骤序号读取与宿主实现等价、开关与折叠可交互
  assert.equal(bindings.Sy({ id: 'x' }), null);
  assert.equal(bindings.HU({ sourceTrajectoryStepInfo: { stepIndex: 7 } }), 7);
  assert.equal(bindings.HU({}), -1);
  let toggled = null;
  const sw = bindings.XP({ checked: false, onCheckedChange: v => { toggled = v; }, 'data-testid': 'agy-setting-x' });
  assert.equal(sw.type, 'button');
  assert.equal(sw.props.role, 'switch');
  assert.equal(sw.props['aria-checked'], false);
  assert.equal(sw.props['data-testid'], 'agy-setting-x', '测试 ID 等关键属性要透传');
  sw.props.onClick();
  assert.equal(toggled, true);
  assert.equal(bindings.k0({ trigger: '详情', defaultExpanded: false, children: 'body' }).type, 'details');
  const child = { type: 'button' };
  assert.equal(bindings.KC({ asChild: true, children: child }), child);
  assert.equal(bindings.kT, undefined, '下拉组件留空，由调用方回退原生 select');
  assert.equal(bindings.Wb, undefined);
  assert.ok(created.length > 0);
});

test('核心组件缺失仍整体中止并给出兼容性错误', () => {
  for (const key of ['HC', 'IC', 'JC', 'Uy', 'dq']) {
    assert.throws(() => resolveWith([key]).resolve(), new RegExp(`^Error: Antigravity compatibility: ${key} \\(missing\\)`), key);
  }
});

test('同一指纹出现多个候选时记为 ambiguous，不随便挑一个', () => {
  const twin = () => null; twin.displayName = 'CompactTooltip';
  const { bindings, degraded } = resolveWith([], { twinTooltip: twin }).resolve();
  assert.deepEqual(plain(degraded.map(d => [d.key, d.reason])), [['Sy', 'ambiguous']]);
  assert.equal(bindings.Sy({}), null, '歧义时同样使用替代件');
});

test('2.43.0 文本输入设置行（含 placeholder）不与 UP 设置行组件冲突', () => {
  const textInputRow = ({label: a, description: b, placeholder: c}) => ({ label: a, description: b, descriptionId: 1, rightElement: c, extraContent: 1 });
  const { names, degraded } = resolveWith([], { QJc: textInputRow }).resolve();
  assert.deepEqual(plain(degraded), []);
  assert.equal(names.UP, 'UP');
});
