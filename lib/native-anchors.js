// 宿主锚点自检：Antigravity 升级可能改掉 data-testid，注入点会静默失效。
// 这里只负责"报告缺了哪些"，不阻塞任何渲染——各注入点自身已有 if(!host) return 的降级。

// 任何页面都应存在的锚点
export const ALWAYS_ANCHORS = Object.freeze([
  'conversation-row-sidebar',
  'sidebar-navigation-items'
]);

// 只有在会话打开后才存在的锚点
export const CONVERSATION_ANCHORS = Object.freeze([
  'model-selector-trigger',
  'agent-input-box'
]);

// 消息锚点：长会话会虚拟滚动，可视区可能只有回复或只有用户消息，任一存在即说明结构未变
export const MESSAGE_ANCHORS = Object.freeze(['agent-response', 'user-input-step']);

// 前缀匹配：概览面板的行由宿主动态编号
export const CONVERSATION_PREFIXES = Object.freeze(['overview-panel-row-']);

function has(doc, selector) {
  try {
    return Boolean(doc?.querySelector?.(selector));
  } catch {
    return false;
  }
}

export function missingAnchors(doc, { conversationActive = false } = {}) {
  const required = conversationActive
    ? [...ALWAYS_ANCHORS, ...CONVERSATION_ANCHORS]
    : ALWAYS_ANCHORS;
  const missing = [];
  for (const id of required) {
    if (!has(doc, `[data-testid="${id}"]`)) missing.push(id);
  }
  if (conversationActive) {
    if (!MESSAGE_ANCHORS.some(id => has(doc, `[data-testid="${id}"]`))) missing.push(MESSAGE_ANCHORS.join('|'));
    for (const prefix of CONVERSATION_PREFIXES) {
      if (!has(doc, `[data-testid^="${prefix}"]`)) missing.push(`${prefix}*`);
    }
  }
  return missing;
}

// 只在缺失集合发生变化时返回提示文本，避免每次轮询刷屏
export function anchorWarning(missing, previous = '') {
  if (!missing.length) return '';
  const key = missing.join(',');
  return key === previous ? '' : `缺少宿主锚点: ${key}`;
}

// 插入点：每个语义点登记多组候选，按顺序命中第一个通过校验的元素。
// 首选仍是 data-testid（精确），失败再退到结构与可访问性特征（更稳定）。
// 元素没有 closest 能力时（测试桩、非标准容器）不据此判负，只按候选能否命中决定。
function within(el, selector) {
  if (!el || typeof el.closest !== 'function') return true;
  try { return Boolean(el.closest(selector)); } catch { return false; }
}

export const AGY_SLOTS = Object.freeze({
  conversationRow: Object.freeze({
    many: true,
    candidates: Object.freeze(['[data-testid="conversation-row-sidebar"]', 'a[href^="/c/"]']),
    validate: el => within(el, 'nav') || within(el, 'aside') || within(el, '[role="listitem"]')
  }),
  composerInput: Object.freeze({
    many: false,
    candidates: Object.freeze(['[data-testid="agent-input-box"]', '[contenteditable="true"]']),
    validate: el => within(el, '.surface-composer-card') || within(el, 'form')
  }),
  composerAnchor: Object.freeze({
    many: false,
    candidates: Object.freeze(['[data-testid="model-selector-trigger"]', '.surface-composer-card [role="button"][aria-haspopup]']),
    validate: el => within(el, '.surface-composer-card')
  }),
  overviewHost: Object.freeze({
    many: true,
    candidates: Object.freeze(['[data-testid^="overview-panel-row-"]', '[data-testid="overview-panel-customize-trigger"]', '[role="complementary"] [role="button"][aria-expanded]']),
    validate: () => true
  }),
  titlebar: Object.freeze({
    many: false,
    candidates: Object.freeze(['[data-testid="pane-titlebar-toolbar"]', 'header [role="toolbar"]']),
    validate: () => true
  })
});

function safely(fn, fallback) {
  try { return fn(); } catch { return fallback; }
}

export function resolveSlot(doc, name) {
  const slot = AGY_SLOTS[name];
  if (!slot || !doc || typeof doc.querySelector !== 'function') return null;
  for (const selector of slot.candidates) {
    const el = safely(() => doc.querySelector(selector), null);
    if (!el) continue;
    const ok = safely(() => (slot.validate ? slot.validate(el) : true), false);
    if (ok) return { el, selector, slot: name };
  }
  return null;
}

export function resolveSlotAll(doc, name) {
  const slot = AGY_SLOTS[name];
  if (!slot || !doc || typeof doc.querySelectorAll !== 'function') return [];
  const seen = new Set(), out = [];
  for (const selector of slot.candidates) {
    const list = safely(() => Array.from(doc.querySelectorAll(selector)), []);
    for (const el of list) {
      if (seen.has(el)) continue;
      const ok = safely(() => (slot.validate ? slot.validate(el) : true), false);
      if (!ok) continue;
      seen.add(el);
      out.push(el);
    }
  }
  return out;
}

// 供状态上报：每个语义点是否解析成功
export function resolvedSlots(doc) {
  const result = {};
  for (const name of Object.keys(AGY_SLOTS)) {
    const slot = AGY_SLOTS[name];
    result[name] = slot.many ? resolveSlotAll(doc, name).length > 0 : Boolean(resolveSlot(doc, name));
  }
  return result;
}
