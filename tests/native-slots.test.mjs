import test from 'node:test';
import assert from 'node:assert/strict';
import { AGY_SLOTS, resolveSlot, resolveSlotAll, resolvedSlots } from '../lib/native-anchors.js';

// 最小 DOM 桩：按选择器查表，元素用 closest 标记自己落在哪个容器里
function el(containers = []) {
  return { closest: sel => (containers.includes(sel) ? { matched: sel } : null) };
}
function docOf({ one = {}, many = {} } = {}) {
  const calls = [];
  return {
    calls,
    querySelector(sel) { calls.push(sel); return one[sel] ?? null; },
    querySelectorAll(sel) { calls.push(sel); return many[sel] ?? []; }
  };
}

test('单元素插入点命中首个候选后不再尝试后续候选', () => {
  const trigger = el(['.surface-composer-card']);
  const doc = docOf({
    one: {
      '[data-testid="model-selector-trigger"]': trigger,
      '.surface-composer-card [role="button"][aria-haspopup]': el(['.surface-composer-card'])
    }
  });
  const hit = resolveSlot(doc, 'composerAnchor');
  assert.equal(hit.el, trigger);
  assert.equal(doc.calls.includes('.surface-composer-card [role="button"][aria-haspopup]'), false);
});

test('testid 消失后退回语义候选', () => {
  const anchor = el(['.surface-composer-card']);
  const doc = docOf({ one: { '.surface-composer-card [role="button"][aria-haspopup]': anchor } });
  const hit = resolveSlot(doc, 'composerAnchor');
  assert.equal(hit.el, anchor);
  assert.equal(hit.selector, '.surface-composer-card [role="button"][aria-haspopup]');
});

test('语义候选命中但不在预期容器内时继续尝试下一个', () => {
  const outside = el([]);          // 不在 composer 里
  const inside = el(['form']);     // 在 form 里，校验通过
  const doc = docOf({ one: { '[data-testid="agent-input-box"]': outside, '[contenteditable="true"]': inside } });
  const hit = resolveSlot(doc, 'composerInput');
  assert.equal(hit.el, inside);
});

test('多元素插入点按候选去重', () => {
  const shared = el(['nav']);
  const extra = el(['aside']);
  const doc = docOf({ many: { '[data-testid="conversation-row-sidebar"]': [shared], 'a[href^="/c/"]': [shared, extra] } });
  assert.deepEqual(resolveSlotAll(doc, 'conversationRow'), [shared, extra]);
});

test('resolveSlotAll 会过滤掉校验不通过的元素', () => {
  const good = el(['nav']);
  const bad = el([]);
  const doc = docOf({ many: { '[data-testid="conversation-row-sidebar"]': [good, bad] } });
  assert.deepEqual(resolveSlotAll(doc, 'conversationRow'), [good]);
});

test('resolvedSlots 汇报每个插入点是否可用', () => {
  const doc = docOf({
    one: { '[data-testid="model-selector-trigger"]': el(['.surface-composer-card']) },
    many: { '[data-testid="conversation-row-sidebar"]': [el(['nav'])] }
  });
  const slots = resolvedSlots(doc);
  assert.equal(slots.composerAnchor, true);
  assert.equal(slots.conversationRow, true);
  assert.equal(slots.overviewHost, false);
  assert.deepEqual(Object.keys(AGY_SLOTS).sort(), Object.keys(slots).sort());
});

test('未知插入点返回 null 而不是抛错', () => {
  assert.equal(resolveSlot(docOf(), 'notASlot'), null);
  assert.deepEqual(resolveSlotAll(null, 'conversationRow'), []);
});
