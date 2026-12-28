import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const i18nSource = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');

function matchesSimple(el, selector) {
  if (!el || el.nodeType !== 1) return false;
  return selector.split(',').some(raw => {
    const part = raw.trim();
    if (!part) return false;
    if (/^[a-z0-9]+$/i.test(part)) return el.tagName === part.toUpperCase();
    const attrEq = /^\[([^=\]]+)="([^"]*)"\]$/.exec(part);
    if (attrEq) return el.getAttribute(attrEq[1]) === attrEq[2];
    const attrOnly = /^\[([^\]]+)\]$/.exec(part);
    if (attrOnly) return el.hasAttribute(attrOnly[1]);
    return false;
  });
}

function makeNode(tag, attrs = {}) {
  return {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attrs: { ...attrs },
    childNodes: [],
    parentElement: null,
    isConnected: true,
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    removeAttribute(k) { delete this.attrs[k]; },
    matches(sel) { return matchesSimple(this, sel); },
    closest(sel) {
      for (let cur = this; cur; cur = cur.parentElement) {
        if (matchesSimple(cur, sel)) return cur;
      }
      return null;
    },
    querySelectorAll() { return []; },
    append(...items) {
      for (const item of items) {
        item.parentElement = this;
        item.parentNode = this;
        this.childNodes.push(item);
      }
      return this;
    }
  };
}

function makeText(value) {
  return { nodeType: 3, nodeValue: value, parentElement: null, parentNode: null, isConnected: true };
}

function createI18nHarness(body) {
  const walkAll = root => {
    const out = [];
    const visit = node => {
      for (const child of node.childNodes || []) {
        out.push(child);
        if (child.nodeType === 1) visit(child);
      }
    };
    visit(root);
    return out;
  };
  const ctx = {
    NodeFilter: { SHOW_TEXT: 4, SHOW_ELEMENT: 1, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    MutationObserver: class { observe() {} disconnect() {} },
    document: {
      body,
      createTreeWalker(root, _mask, filter) {
        const nodes = [];
        const visit = el => {
          for (const child of el.childNodes || []) {
            if (child.nodeType === 1) {
              if (filter.acceptNode(child) === 2) continue;
              nodes.push(child);
              visit(child);
            } else if (child.nodeType === 3) {
              nodes.push(child);
            }
          }
        };
        visit(root);
        let i = -1;
        return { nextNode: () => nodes[++i] || null };
      },
      querySelectorAll: () => walkAll(body).filter(n => n.nodeType === 1)
    }
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(i18nSource, ctx);
  return ctx;
}

test('2.43.0 新增设置项、侧边对话、上下文指示器与对话导航词条均已汉化', () => {
  const ctx = createI18nHarness(makeNode('body'));
  const t = s => ctx.__agyI18n.t(s, 'zh-CN');

  assert.equal(t('Devices'), '设备');
  assert.equal(t('Memory'), '记忆');
  assert.equal(t('Saved memories'), '已保存的记忆');
  assert.equal(t('Response Language'), '回复语言');
  assert.equal(t('Dictation'), '听写');
  assert.equal(t('Native audio dictation'), '原生音频听写');
  assert.equal(t('Remote Execution'), '远程执行');
  assert.equal(t('Computer Use'), '操控电脑');
  assert.equal(t('Guided model selection'), '引导式模型选择');
  assert.equal(t('Approved Sites'), '已批准站点');
  assert.equal(t('Notification badge'), '通知徽标');
  assert.equal(t('Import from another AI app'), '从其他 AI 应用导入');
  assert.equal(t('Import from Claude Code'), '从 Claude Code 导入');
  assert.equal(t('Tools & setup (4)'), '工具与配置 (4)');
  assert.equal(t('Chat sessions (12)'), '聊天会话 (12)');
  assert.equal(t('Imported 3 items.'), '已导入 3 项。');

  assert.equal(t('Side Question Conversation Log'), '侧边对话记录');
  assert.equal(t('Continue as a new conversation'), '作为新会话继续');
  assert.equal(t('Delete side question'), '删除侧边对话');
  assert.equal(t('Side Question: AI Review'), '侧边对话：AI Review');
  assert.equal(t('Edit side question title: AI Review'), '编辑侧边对话标题：AI Review');

  assert.equal(t('Context window 35% full'), '上下文窗口已用 35%');
  assert.equal(t('Context window about 48% full, compacted since the last response'), '上下文窗口已用约 48%，自上次回复后已压缩');
  assert.equal(t('Turn 2 of 5'), '第 2 / 5 轮');
  assert.equal(t('Go to turn 2 of 5'), '跳转到第 2 / 5 轮');
  assert.equal(t('No more older messages'), '没有更多较早消息');
  assert.equal(t('No more older messages, showing 9 of 9'), '没有更多较早消息，已显示 9 / 9');
  assert.equal(t('Load older messages, showing 100 of 150'), '加载更早消息，已显示 100 / 150');
  assert.equal(t('2 banked resets available'), '2 次备用重置可用');
  assert.equal(t('Use banked reset (1 left)'), '使用备用重置（剩余 1 次）');
  assert.equal(t('Saved Gemini API key ending in ab12'), '已保存尾号为 ab12 的 Gemini API 密钥');
  assert.equal(t('Changes take effect after relaunching Antigravity.'), '重启 Antigravity 后生效。');
  ctx.__agyLocalization.dispose();
});

test('2.43.0 短词保护：Red/Amber/Subtle/Trust/Hidden 仅在控件上下文翻译，不误伤普通文本', () => {
  const body = makeNode('body');
  const btn = makeNode('button');
  const btnText = makeText('Trust');
  btn.append(btnText);

  const radio = makeNode('div', { role: 'radio' });
  const radioText = makeText('Amber');
  radio.append(radioText);

  const plainSpan = makeNode('span');
  const plainTrust = makeText('Trust');
  const plainAmber = makeText('Amber');
  plainSpan.append(plainTrust, plainAmber);

  body.append(btn, radio, plainSpan);

  const ctx = createI18nHarness(body);
  assert.equal(btnText.nodeValue, '信任');
  assert.equal(radioText.nodeValue, '琥珀色');
  assert.equal(plainTrust.nodeValue, 'Trust');
  assert.equal(plainAmber.nodeValue, 'Amber');

  ctx.__agyLocalization.apply('en', false);
  assert.equal(btnText.nodeValue, 'Trust');
  assert.equal(radioText.nodeValue, 'Amber');
  ctx.__agyLocalization.dispose();
});

test('2.43.0 DOM 边界：白名单控件翻译 aria-label 并支持还原；侧边对话用户标题保持原文', () => {
  const body = makeNode('body');
  const ctxBtn = makeNode('button', { 'data-testid': 'context-usage-indicator', 'aria-label': 'Context window 35% full' });
  const navTurn = makeNode('button', { 'data-testid': 'conversation-navigator-turn', 'aria-label': 'Turn 2 of 5' });
  const olderBtn = makeNode('button', { 'aria-label': 'No more older messages, showing 9 of 9' });
  const otherBtn = makeNode('button', { 'aria-label': 'Memory' });

  const sideTitleHost = makeNode('span', { 'data-testid': 'side-question-tab-header-name', role: 'button' });
  const sideTitleInner = makeNode('span');
  const sideTitleText = makeText('Memory');
  sideTitleInner.append(sideTitleText);
  sideTitleHost.append(sideTitleInner);

  const sidePrefix = makeNode('span', { 'data-testid': 'side-question-tab-header-prefix' });
  const sidePrefixText = makeText('Side Question:');
  sidePrefix.append(sidePrefixText);

  body.append(ctxBtn, navTurn, olderBtn, otherBtn, sideTitleHost, sidePrefix);

  const ctx = createI18nHarness(body);
  assert.equal(ctxBtn.getAttribute('aria-label'), '上下文窗口已用 35%');
  assert.equal(navTurn.getAttribute('aria-label'), '第 2 / 5 轮');
  assert.equal(olderBtn.getAttribute('aria-label'), '没有更多较早消息，已显示 9 / 9');
  assert.equal(otherBtn.getAttribute('aria-label'), 'Memory', '非白名单控件 aria-label 不翻译');
  assert.equal(sideTitleText.nodeValue, 'Memory', '侧边对话自定义标题必须保持原文');
  assert.equal(sidePrefixText.nodeValue, '侧边对话：', '侧边对话固定前缀应正常翻译');

  ctx.__agyLocalization.apply('en', false);
  assert.equal(ctxBtn.getAttribute('aria-label'), 'Context window 35% full');
  assert.equal(navTurn.getAttribute('aria-label'), 'Turn 2 of 5');
  assert.equal(olderBtn.getAttribute('aria-label'), 'No more older messages, showing 9 of 9');
  assert.equal(sidePrefixText.nodeValue, 'Side Question:');
  ctx.__agyLocalization.dispose();
});

test('输入框 contenteditable 内部高频输入与大量粘贴在 MutationObserver 入口短路，不触发复杂 closest 或大文本扫描', () => {
  const body = makeNode('body');
  const editable = makeNode('div', { contenteditable: 'true', placeholder: 'Ask anything' });
  const paragraph = makeNode('p');
  const text = makeText('a'.repeat(50000));
  paragraph.append(text);
  editable.append(paragraph);
  body.append(editable);

  let observerCb = null;
  const ctx = {
    NodeFilter: { SHOW_TEXT: 4, SHOW_ELEMENT: 1, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    MutationObserver: class {
      constructor(cb) { observerCb = cb; }
      observe() {}
      disconnect() {}
    },
    document: {
      body,
      createTreeWalker(root, _mask, filter) {
        const nodes = [];
        const visit = el => {
          for (const child of el.childNodes || []) {
            if (child.nodeType === 1) {
              if (filter.acceptNode(child) === 2) continue;
              nodes.push(child);
              visit(child);
            } else if (child.nodeType === 3) {
              nodes.push(child);
            }
          }
        };
        visit(root);
        let i = -1;
        return { nextNode: () => nodes[++i] || null };
      },
      querySelectorAll: () => []
    }
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(i18nSource, ctx);

  assert.equal(typeof observerCb, 'function', 'observer 已注册');

  let closestCalls = 0;
  const instrumentClosest = el => {
    const orig = el.closest.bind(el);
    el.closest = sel => { closestCalls += 1; return orig(sel); };
  };
  instrumentClosest(editable);
  instrumentClosest(paragraph);

  // 1) 模拟超长文本节点高频 characterData 编辑
  text.nodeValue = `${text.nodeValue}x`;
  observerCb([{ type: 'characterData', target: text }]);
  assert.equal(closestCalls, 0, 'contenteditable 内 characterData 不触发 closest 复杂选择器匹配');

  // 2) 模拟一次性粘贴 500 个段落节点 + 删除 200 个旧段落节点
  const pasted = [];
  for (let i = 0; i < 500; i++) {
    const p = makeNode('p');
    const t = makeText(`Memory line ${i}`);
    p.append(t);
    instrumentClosest(p);
    editable.append(p);
    pasted.push(p);
  }
  const removed = [];
  for (let i = 0; i < 200; i++) removed.push(makeNode('p'));
  observerCb([{ type: 'childList', target: editable, addedNodes: pasted, removedNodes: removed }]);
  assert.equal(closestCalls, 0, 'contenteditable 内大量 childList 增删直接短路，零 closest 调用');
  assert.equal(pasted[0].childNodes[0].nodeValue, 'Memory line 0', '粘贴文本不被翻译');

  // 3) 模拟 contenteditable 内部后代元素的属性变更
  paragraph.setAttribute('aria-label', 'Turn 1 of 2');
  observerCb([{ type: 'attributes', target: paragraph, attributeName: 'aria-label' }]);
  assert.equal(closestCalls, 0, 'contenteditable 内部后代属性变更直接短路');
  assert.equal(paragraph.getAttribute('aria-label'), 'Turn 1 of 2');

  // 4) contenteditable 自身的本地化属性变更依然正常汉化
  editable.setAttribute('placeholder', 'Ask anything, @ to mention, / for actions');
  observerCb([{ type: 'attributes', target: editable, attributeName: 'placeholder' }]);
  assert.equal(editable.getAttribute('placeholder'), '输入消息，@ 引用，/ 选择操作', 'contenteditable 自身 placeholder 属性仍正常翻译');

  // 5) 若曾被翻译的文本节点被移入 contenteditable，仍会被安全还原原文
  const outsideBtn = makeNode('button');
  const translatedText = makeText('Trust');
  outsideBtn.append(translatedText);
  body.append(outsideBtn);
  observerCb([{ type: 'childList', target: body, addedNodes: [outsideBtn], removedNodes: [] }]);
  assert.equal(translatedText.nodeValue, '信任');

  const movedHost = makeNode('span');
  movedHost.append(translatedText);
  editable.append(movedHost);
  observerCb([{ type: 'childList', target: editable, addedNodes: [translatedText], removedNodes: [] }]);
  assert.equal(translatedText.nodeValue, 'Trust', '曾被翻译的节点移入 contenteditable 后恢复原文');

  ctx.__agyLocalization.dispose();
});
