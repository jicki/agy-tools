// 侧栏运行态监控（精简版）。
// 把适配器推导出的运行 / 待确认 / 未读状态投影到宿主侧栏会话行上，
// 并为运行中的行插入固定 sweep 流光。样式只有一套 gemini 三色，不读取调色板配置，
// 也不做会话分组、标题前缀或任务栏未读计数。

const AGY_SB_STYLE = `
@keyframes agy-sb-sweep{
  0%{transform:translate3d(-62%,0,0);opacity:0}
  12%{opacity:1}
  88%{opacity:1}
  100%{transform:translate3d(164%,0,0);opacity:0}
}
html[data-agy-sb-hide-spinner] [data-testid="conversation-row-sidebar"] .animate-spin{display:none}
[data-agy-sb-running="true"]{position:relative;isolation:isolate}
[data-agy-sb-running="true"]>.agy-sb-beam{
  position:absolute;left:0;right:0;bottom:0;height:3px;pointer-events:none;
  overflow:hidden;border-radius:inherit;z-index:20;
}
[data-agy-sb-running="true"]>.agy-sb-beam::before{
  content:'';position:absolute;left:0;top:0;bottom:0;width:42%;min-width:64px;
  background:linear-gradient(90deg,transparent 0%,#4285F4 22%,#9B72CB 50%,#D96570 78%,transparent 100%);
  filter:blur(.3px);opacity:.9;will-change:transform,opacity;
  animation:agy-sb-sweep 2.8s linear infinite;
}
[data-agy-sb-running="true"][data-agy-sb-tone="waiting"]>.agy-sb-beam::before{
  background:linear-gradient(90deg,transparent 0%,var(--warning,#F59E0B) 50%,transparent 100%);
}
[data-agy-sb-unread="true"]{position:relative}
[data-agy-sb-unread="true"]>.agy-sb-dot{
  position:absolute;right:8px;top:50%;margin-top:-3px;width:6px;height:6px;
  border-radius:50%;background:var(--primary,#4285F4);pointer-events:none;z-index:21;
}
@media (prefers-reduced-motion: reduce){
  [data-agy-sb-running="true"]{box-shadow:inset 0 0 0 1px var(--primary,#4285F4)}
  [data-agy-sb-running="true"][data-agy-sb-tone="waiting"]{box-shadow:inset 0 0 0 1px var(--warning,#F59E0B)}
  [data-agy-sb-running="true"]>.agy-sb-beam{display:none}
}
`;

const ROW_SELECTOR = '[data-testid="conversation-row-sidebar"]';
// 优先用语义插入点解析（testid 改结构后仍可命中），失败再退回原选择器
function queryRows(doc) {
  const viaSlot = typeof resolveSlotAll === 'function' ? resolveSlotAll(doc, 'conversationRow') : [];
  if (viaSlot.length) return viaSlot;
  try { return Array.from(doc?.querySelectorAll?.(ROW_SELECTOR) || []); } catch { return []; }
}

export function createSidebarMonitor(env = {}) {
  const doc = env.document || (typeof document !== 'undefined' ? document : null);
  const adapter = env.adapter || {};
  const optionsOf = typeof env.options === 'function' ? env.options : () => env.settings || {};
  const activeIdOf = typeof env.activeId === 'function' ? env.activeId : () => '';
  const focusedOf = typeof env.focused === 'function' ? env.focused : () => true;

  const decorated = new Map();
  let styleEl = null;
  let timer = 0;
  let hideSet = false;
  let disposed = false;

  function readOptions() {
    try {
      const value = optionsOf();
      return value && typeof value === 'object' ? value : {};
    } catch {
      return {};
    }
  }

  function prefersReducedMotion() {
    try {
      const media = env.matchMedia || (typeof globalThis !== 'undefined' ? globalThis.matchMedia : null);
      if (typeof media !== 'function') return false;
      return Boolean(media('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  }

  // 上游用 waitingSteps 与 status 双重判定审批态；适配器已把前者折叠进 status，
  // 这里保留两个表达式，宿主状态结构变化时任一命中即可。
  function isWaiting(item) {
    return item?.status === 'waiting'
      || item?.status === 'approval'
      || (Array.isArray(item?.waitingSteps) && item.waitingSteps.length > 0);
  }

  function enableHostSwitch() {
    if (hideSet || !doc?.documentElement) return;
    try {
      doc.documentElement.setAttribute?.('data-agy-sb-hide-spinner', 'true');
      hideSet = true;
    } catch {}
  }

  function ensureStyle() {
    if (styleEl) return styleEl;
    try {
      const host = doc?.head || doc?.documentElement;
      if (!host || typeof doc?.createElement !== 'function') return null;
      const el = doc.createElement('style');
      el.setAttribute?.('data-agy-sb-style', '');
      el.textContent = AGY_SB_STYLE;
      if (typeof host.append === 'function') host.append(el);
      else host.appendChild?.(el);
      styleEl = el;
    } catch {
      styleEl = null;
    }
    return styleEl;
  }

  function rowId(row) {
    try {
      const explicit = row?.getAttribute?.('data-cascade-id');
      if (explicit) return explicit;
      const dataset = row?.dataset;
      return dataset?.cascadeId || dataset?.cascadeID || '';
    } catch {
      return '';
    }
  }

  function insertSpan(row, className) {
    try {
      const el = doc.createElement('span');
      el.className = className;
      el.setAttribute?.('aria-hidden', 'true');
      if (typeof row.insertBefore === 'function') row.insertBefore(el, row.firstChild || null);
      else row.append?.(el);
      return el;
    } catch {
      return null;
    }
  }

  function drop(node) {
    try {
      node?.remove?.();
    } catch {}
  }

  function clearRecord(record) {
    if (!record) return;
    const { row } = record;
    try {
      row?.removeAttribute?.('data-agy-sb-running');
      row?.removeAttribute?.('data-agy-sb-tone');
      row?.removeAttribute?.('data-agy-sb-unread');
    } catch {}
    drop(record.beam);
    drop(record.dot);
    record.beam = null;
    record.dot = null;
    if (decorated.get(record.id) === record) decorated.delete(record.id);
  }

  function clearAll() {
    for (const record of [...decorated.values()]) clearRecord(record);
    decorated.clear();
  }

  function apply(row, id, runningItem, unread, reduceMotion) {
    let record = decorated.get(id);
    if (record && record.row !== row) {
      clearRecord(record);
      record = null;
    }
    if (!record) {
      record = { id, row, beam: null, dot: null };
      decorated.set(id, record);
    }
    if (runningItem) {
      row.setAttribute?.('data-agy-sb-running', 'true');
      if (isWaiting(runningItem)) row.setAttribute?.('data-agy-sb-tone', 'waiting');
      else row.removeAttribute?.('data-agy-sb-tone');
      row.removeAttribute?.('data-agy-sb-unread');
      drop(record.dot);
      record.dot = null;
      if (reduceMotion) {
        drop(record.beam);
        record.beam = null;
      } else if (!record.beam || record.beam.isConnected === false) {
        // 宿主重渲染会清掉行内额外节点，断连时重新插入。
        drop(record.beam);
        record.beam = insertSpan(row, 'agy-sb-beam');
      }
      return;
    }
    if (unread) {
      row.removeAttribute?.('data-agy-sb-running');
      row.removeAttribute?.('data-agy-sb-tone');
      row.setAttribute?.('data-agy-sb-unread', 'true');
      drop(record.beam);
      record.beam = null;
      if (!record.dot || record.dot.isConnected === false) {
        drop(record.dot);
        record.dot = insertSpan(row, 'agy-sb-dot');
      }
      return;
    }
    clearRecord(record);
  }

  function snapshot() {
    const rows = [];
    try {
      const list = queryRows(doc);
      for (const row of list) rows.push(row);
    } catch {}
    const running = new Map();
    try {
      const list = adapter.runningConversations?.() || [];
      for (const item of list) if (item?.id) running.set(item.id, item);
    } catch {}
    const unread = new Set();
    try {
      const list = adapter.unreadConversations?.(activeIdOf(), focusedOf()) || [];
      for (const item of list) if (item?.id) unread.add(item.id);
    } catch {}
    return { rows, running, unread };
  }

  function sync() {
    if (disposed || !doc) return;
    const options = readOptions();
    if (options.enabled === false || options.sidebarBeam === false) {
      clearAll();
      return;
    }
    ensureStyle();
    const { rows, running, unread } = snapshot();
    const reduceMotion = prefersReducedMotion();
    const byId = new Map();
    for (const row of rows) {
      const id = rowId(row);
      if (id) byId.set(id, row);
    }
    for (const [id, row] of byId) {
      const runningItem = running.get(id) || null;
      if (runningItem || unread.has(id)) apply(row, id, runningItem, !runningItem && unread.has(id), reduceMotion);
      else {
        const record = decorated.get(id);
        if (record && record.row === row) clearRecord(record);
      }
    }
    // 行被宿主回收或替换后，清掉不再对应现有行的装饰，避免残留属性。
    for (const [id, record] of [...decorated]) {
      if (byId.get(id) === record.row) continue;
      clearRecord(record);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearAll();
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
    drop(styleEl);
    styleEl = null;
    if (hideSet) {
      try {
        doc?.documentElement?.removeAttribute?.('data-agy-sb-hide-spinner');
      } catch {}
      hideSet = false;
    }
    decorated.clear();
  }

  enableHostSwitch();
  if (typeof setInterval === 'function') timer = setInterval(sync, 1000);
  sync();

  return { sync, dispose };
}
