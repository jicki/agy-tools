import test from 'node:test';
import assert from 'node:assert/strict';
import { ALWAYS_ANCHORS, CONVERSATION_ANCHORS, MESSAGE_ANCHORS, missingAnchors, anchorWarning } from '../lib/native-anchors.js';

// 最小 DOM 桩：只实现 querySelector 的子集语义（精确值、前缀）
function docWith(present) {
  return {
    querySelector(selector) {
      const exact = /^\[data-testid="(.+)"\]$/.exec(selector);
      if (exact) return present.includes(exact[1]) ? { found: exact[1] } : null;
      const prefix = /^\[data-testid\^="(.+)"\]$/.exec(selector);
      if (prefix) return present.some(id => id.startsWith(prefix[1])) ? { found: prefix[1] } : null;
      throw new Error(`未预期的选择器: ${selector}`);
    }
  };
}

test('没有会话时只校验常驻锚点', () => {
  const doc = docWith([...ALWAYS_ANCHORS]);
  assert.deepEqual(missingAnchors(doc), []);
  assert.deepEqual(missingAnchors(doc, { conversationActive: false }), []);
});

test('缺少常驻锚点时逐个报出', () => {
  const doc = docWith(['conversation-row-sidebar']);
  assert.deepEqual(missingAnchors(doc), ['sidebar-navigation-items']);
});

test('会话打开后额外校验输入框与回复锚点', () => {
  const doc = docWith([...ALWAYS_ANCHORS]);
  const missing = missingAnchors(doc, { conversationActive: true });
  for (const id of CONVERSATION_ANCHORS) assert.ok(missing.includes(id), `应报出 ${id}`);
  assert.ok(missing.includes(MESSAGE_ANCHORS.join('|')), '一条消息都没有时报出消息锚点组');
  assert.ok(missing.includes('overview-panel-row-*'));
});

test('概览行按前缀匹配，任意一行存在即满足', () => {
  const doc = docWith([...ALWAYS_ANCHORS, ...CONVERSATION_ANCHORS, ...MESSAGE_ANCHORS, 'overview-panel-row-3']);
  assert.deepEqual(missingAnchors(doc, { conversationActive: true }), []);
});

test('DOM 不可用或选择器抛错时不崩溃', () => {
  assert.deepEqual(missingAnchors(null), [...ALWAYS_ANCHORS]);
  const broken = { querySelector() { throw new Error('boom'); } };
  assert.deepEqual(missingAnchors(broken), [...ALWAYS_ANCHORS]);
});

test('告警文案只在缺失集合变化时返回', () => {
  assert.equal(anchorWarning([]), '');
  const first = anchorWarning(['agent-response'], '');
  assert.match(first, /缺少宿主锚点: agent-response/);
  assert.equal(anchorWarning(['agent-response'], 'agent-response'), '');
  assert.match(anchorWarning(['agent-response', 'agent-input-box'], 'agent-response'), /agent-input-box/);
});

test('长会话虚拟滚动只渲染部分消息时，任一消息锚点存在即不报缺失', () => {
  const base = [...ALWAYS_ANCHORS, ...CONVERSATION_ANCHORS, 'overview-panel-row-1'];
  assert.deepEqual(MESSAGE_ANCHORS, ['agent-response', 'user-input-step']);
  for (const only of MESSAGE_ANCHORS) {
    assert.deepEqual(missingAnchors(docWith([...base, only]), { conversationActive: true }), [], `只有 ${only} 时不应误报`);
  }
  assert.deepEqual(missingAnchors(docWith(base), { conversationActive: true }), ['agent-response|user-input-step']);
});
