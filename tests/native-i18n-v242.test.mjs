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
  const el = {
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
  return el;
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

test('2.42.0 设置页导航、上下文面板、备用重置与浏览器缩放词条均已汉化', () => {
  const ctx = createI18nHarness(makeNode('body'));
  const t = s => ctx.__agyI18n.t(s, 'zh-CN');

  assert.equal(t('Preferences'), '偏好设置');
  assert.equal(t('Agent Access'), '智能体访问');
  assert.equal(t('Import'), '导入');
  assert.equal(t('Project General'), '项目常规');
  assert.equal(t('Project Folders'), '项目文件夹');
  assert.equal(t('Project Agent'), '项目智能体');
  assert.equal(t('Workspace General'), '工作区常规');
  assert.equal(t('Workspace Folders'), '工作区文件夹');
  assert.equal(t('Workspace Agent'), '工作区智能体');

  assert.equal(t('Context Window'), '上下文窗口');
  assert.equal(t('Context window indicator'), '上下文窗口指示器');
  assert.equal(t('Instructions and tools'), '指令与工具');
  assert.equal(t('Compacted since the last response; counts update after the next one.'), '自上次回复后已压缩，数值将在下次回复后更新。');
  assert.equal(t('42% used'), '已用 42%');
  assert.equal(t('42% of the context window used'), '已使用 42% 上下文窗口');
  assert.equal(t('12.5k of 1M tokens'), '已用 12.5k / 1M tokens');

  assert.equal(t('Banked Resets'), '备用重置次数');
  assert.equal(t('Banked resets vault'), '备用重置库');
  assert.equal(t('Use 1 banked reset?'), '使用 1 次备用重置？');
  assert.equal(t('Reset Gemini usage'), '重置 Gemini 用量');
  assert.equal(t('Workspace Browser'), '工作区浏览器');
  assert.equal(t('Zoom in (+)'), '放大 (+)');
  assert.equal(t('Zoom out (-)'), '缩小 (-)');
  assert.equal(t('Reset zoom (0)'), '重置缩放 (0)');
  assert.equal(t('Zoom %, reset to fit'), '缩放比例，点击重置为适配视图');
  ctx.__agyLocalization.dispose();
});

test('2.42.0 上下文消歧：设置分区 h2 的 System 译为「系统」，主题控件保留「跟随系统」；Free 仅在上下文面板内译为「剩余空间」', () => {
  const body = makeNode('body');
  const sectionHeading = makeNode('h2');
  const sectionText = makeText('System');
  sectionHeading.append(sectionText);

  const themeBtn = makeNode('button');
  const themeSpan = makeNode('span');
  const themeText = makeText('System');
  themeSpan.append(themeText);
  themeBtn.append(themeSpan);

  const ctxPanel = makeNode('div', { 'data-testid': 'context-usage-panel' });
  const ctxFreeSpan = makeNode('span');
  const ctxFreeText = makeText('Free');
  ctxFreeSpan.append(ctxFreeText);
  ctxPanel.append(ctxFreeSpan);

  const planSpan = makeNode('span');
  const planFreeText = makeText('Free');
  planSpan.append(planFreeText);

  body.append(sectionHeading, themeBtn, ctxPanel, planSpan);

  const ctx = createI18nHarness(body);
  assert.equal(sectionText.nodeValue, '系统', '设置侧栏分区标题应译为系统');
  assert.equal(themeText.nodeValue, '跟随系统', '主题选择器内 System 应保持跟随系统');
  assert.equal(ctxFreeText.nodeValue, '剩余空间', '上下文面板内 Free 应译为剩余空间');
  assert.equal(planFreeText.nodeValue, 'Free', '上下文面板外 Free 不应被误译');

  ctx.__agyLocalization.apply('en', false);
  assert.equal(sectionText.nodeValue, 'System');
  assert.equal(themeText.nodeValue, 'System');
  assert.equal(ctxFreeText.nodeValue, 'Free');
  ctx.__agyLocalization.dispose();
});
