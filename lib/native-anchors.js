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
  'agent-response',
  'user-input-step',
  'agent-input-box'
]);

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
