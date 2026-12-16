// 侧栏运行态监控。
// 把适配器推导出的运行 / 待确认 / 未读状态投影到宿主侧栏会话行上：
// 运行中按所选动效（底部扫光 / 内发光脉冲）与配色（Gemini / 极光）显示，
// 待确认固定为琥珀色外光晕脉冲；可选在标题后显示「运行中 / 待确认」标签。
// 不做会话分组、标题前缀或任务栏未读计数。

export const AGY_SB_STYLES = Object.freeze(['sweep', 'glow', 'dual', 'breath', 'sparkle', 'wave']);
export const AGY_SB_PALETTES = Object.freeze(['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald']);
export const AGY_SB_STYLE_LABELS = Object.freeze({ sweep: '底部扫光', glow: '内发光脉冲', dual: '双流对冲', breath: '呼吸边框', sparkle: '星点闪烁', wave: '波浪起伏' });
export const AGY_SB_PALETTE_LABELS = Object.freeze({ gemini: 'Gemini', aurora: '极光', sunset: '落日', ocean: '深海', sakura: '樱粉', emerald: '翡翠' });
// 三色一组，索引 1 是主色。输入框流光按同一张表取色，两处必须一致（测试会比对）。
export const AGY_SB_PALETTE_COLORS = Object.freeze({
  gemini: Object.freeze(['#4285F4', '#9B72CB', '#D96570']),
  aurora: Object.freeze(['#22D3EE', '#A78BFA', '#F472B6']),
  sunset: Object.freeze(['#FF8A65', '#FFB74D', '#FFD54F']),
  ocean: Object.freeze(['#22D3EE', '#3B82F6', '#6366F1']),
  sakura: Object.freeze(['#F472B6', '#E879F9', '#C084FC']),
  emerald: Object.freeze(['#34D399', '#10B981', '#059669'])
});
const paletteVars = Object.entries(AGY_SB_PALETTE_COLORS)
  .map(([name, [c1, c2, c3]]) => `[data-agy-sb-running="true"][data-agy-sb-palette="${name}"]{--agy-sb-c1:${c1};--agy-sb-c2:${c2};--agy-sb-c3:${c3}}`)
  .join('\n');
const beamGradient = reverse => reverse
  ? 'linear-gradient(90deg,transparent 0%,var(--agy-sb-c3) 22%,var(--agy-sb-c2) 50%,var(--agy-sb-c1) 78%,transparent 100%)'
  : 'linear-gradient(90deg,transparent 0%,var(--agy-sb-c1) 22%,var(--agy-sb-c2) 50%,var(--agy-sb-c3) 78%,transparent 100%)';

// 预览卡（设置页）与真实侧栏共用这份样式：只依赖行上的 data-agy-sb-* 属性。
export const AGY_SB_STYLE = `
@keyframes agy-sb-sweep{
  0%{transform:translate3d(-62%,0,0);opacity:0}
  12%{opacity:1}
  88%{opacity:1}
  100%{transform:translate3d(164%,0,0);opacity:0}
}
@keyframes agy-sb-sweep-rev{
  0%{transform:translate3d(164%,0,0);opacity:0}
  12%{opacity:1}
  88%{opacity:1}
  100%{transform:translate3d(-62%,0,0);opacity:0}
}
@keyframes agy-sb-waverun{
  0%{transform:translate3d(-62%,0,0) rotate(-1.4deg);opacity:0}
  12%{opacity:1}
  50%{transform:translate3d(51%,-1.5px,0) rotate(1.4deg)}
  88%{opacity:1}
  100%{transform:translate3d(164%,0,0) rotate(-1.4deg);opacity:0}
}
@keyframes agy-sb-pulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes agy-sb-breath{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes agy-sb-sparkle{0%,100%{opacity:.2}50%{opacity:1}}
html[data-agy-sb-hide-spinner] [data-testid="conversation-row-sidebar"] .animate-spin{display:none}
[data-agy-sb-running="true"]{position:relative;isolation:isolate;
  --agy-sb-c1:#4285F4;--agy-sb-c2:#9B72CB;--agy-sb-c3:#D96570;--agy-sb-warn:var(--warning,#F59E0B)}
${paletteVars}
[data-agy-sb-running="true"]>.agy-sb-beam{
  position:absolute;left:0;right:0;bottom:0;height:3px;pointer-events:none;
  overflow:hidden;border-radius:inherit;z-index:20;
}
[data-agy-sb-running="true"]>.agy-sb-beam::before{
  content:'';position:absolute;left:0;top:0;bottom:0;width:42%;min-width:64px;
  background:${beamGradient(false)};
  filter:blur(.3px);opacity:.9;will-change:transform,opacity;
  animation:agy-sb-sweep 2.8s linear infinite;
}
/* 双流对冲：反向追赶的第二条光带 */
[data-agy-sb-running="true"][data-agy-sb-style="dual"]>.agy-sb-beam::after{
  content:'';position:absolute;left:0;top:0;bottom:0;width:42%;min-width:64px;
  background:${beamGradient(true)};
  filter:blur(.3px);opacity:.85;will-change:transform,opacity;
  animation:agy-sb-sweep-rev 3.4s linear infinite;
}
/* 波浪起伏：同一条光带，沿边缘轻微起伏 */
[data-agy-sb-running="true"][data-agy-sb-style="wave"]>.agy-sb-beam{overflow:visible}
[data-agy-sb-running="true"][data-agy-sb-style="wave"]>.agy-sb-beam::before{
  animation:agy-sb-waverun 3.2s ease-in-out infinite;
}
/* 星点闪烁：扫光外加一排呼吸的亮点 */
[data-agy-sb-running="true"][data-agy-sb-style="sparkle"]>.agy-sb-beam::after{
  content:'';position:absolute;left:0;right:0;bottom:0;height:3px;pointer-events:none;
  background-image:radial-gradient(circle,var(--agy-sb-c2) 0 1px,transparent 1.6px),radial-gradient(circle,var(--agy-sb-c1) 0 1px,transparent 1.6px);
  background-size:37px 3px,53px 3px;background-position:0 50%,17px 50%;background-repeat:repeat-x;
  animation:agy-sb-sparkle 1.6s ease-in-out infinite;
}
/* 内发光脉冲：整行内侧一圈柔光，随呼吸节奏明暗 */
[data-agy-sb-running="true"][data-agy-sb-style="glow"]>.agy-sb-beam{top:0;height:auto}
[data-agy-sb-running="true"][data-agy-sb-style="glow"]>.agy-sb-beam::before{
  width:auto;min-width:0;inset:0;filter:none;opacity:1;border-radius:inherit;
  background:linear-gradient(90deg,color-mix(in srgb,var(--agy-sb-c1) 16%,transparent),color-mix(in srgb,var(--agy-sb-c2) 12%,transparent),color-mix(in srgb,var(--agy-sb-c3) 16%,transparent));
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--agy-sb-c2) 45%,transparent),inset 0 0 10px color-mix(in srgb,var(--agy-sb-c1) 35%,transparent);
  animation:agy-sb-pulse 2.4s ease-in-out infinite;
}
/* 呼吸边框：一圈细描边缓慢明暗，不做位移 */
[data-agy-sb-running="true"][data-agy-sb-style="breath"]>.agy-sb-beam{top:0;height:auto;overflow:visible}
[data-agy-sb-running="true"][data-agy-sb-style="breath"]>.agy-sb-beam::before{
  width:auto;min-width:0;inset:0;filter:none;opacity:1;border-radius:inherit;background:none;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--agy-sb-c2) 70%,transparent),0 0 9px color-mix(in srgb,var(--agy-sb-c1) 50%,transparent);
  animation:agy-sb-breath 3.6s ease-in-out infinite;
}
/* 待确认：不论所选动效，统一为琥珀色外光晕脉冲 */
[data-agy-sb-running="true"][data-agy-sb-tone="waiting"]>.agy-sb-beam{top:0;height:auto;overflow:visible}
[data-agy-sb-running="true"][data-agy-sb-tone="waiting"]>.agy-sb-beam::before{
  width:auto;min-width:0;inset:0;filter:none;opacity:1;border-radius:inherit;background:none;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--agy-sb-warn) 70%,transparent),0 0 8px 1px color-mix(in srgb,var(--agy-sb-warn) 45%,transparent);
  animation:agy-sb-pulse 1.8s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-tone="waiting"]>.agy-sb-beam::after{display:none}
/* 宿主在悬停时把行尾换成归档 / 更多按钮（绝对定位浮在行上），标签让位，避免被压住。用 visibility 而非 display，防止标题宽度在悬停时跳动。 */
[data-testid="conversation-row-sidebar"]:hover .agy-sb-pill{visibility:hidden}
.agy-sb-pill{flex:0 0 auto;margin-left:6px;padding:0 6px;border-radius:999px;font-size:10.5px;line-height:16px;font-weight:500;white-space:nowrap;
  color:var(--primary,#4285F4);background:color-mix(in srgb,var(--primary,#4285F4) 14%,transparent)}
.agy-sb-pill[data-tone="waiting"]{color:var(--agy-sb-warn,#D97706);background:color-mix(in srgb,var(--warning,#F59E0B) 18%,transparent)}
[data-agy-sb-unread="true"]{position:relative}
[data-agy-sb-unread="true"]>.agy-sb-dot{
  position:absolute;right:8px;top:50%;margin-top:-3px;width:6px;height:6px;
  border-radius:50%;background:var(--primary,#4285F4);pointer-events:none;z-index:21;
}
@media (prefers-reduced-motion: reduce){
  [data-agy-sb-running="true"]{box-shadow:inset 0 0 0 1px var(--agy-sb-c1)}
  [data-agy-sb-running="true"][data-agy-sb-tone="waiting"]{box-shadow:0 0 0 1px var(--agy-sb-warn)}
  [data-agy-sb-running="true"]>.agy-sb-beam{display:none}
}
`;

export const resolveSidebarStyle = value => AGY_SB_STYLES.includes(value) ? value : 'sweep';
export const resolveSidebarPalette = value => AGY_SB_PALETTES.includes(value) ? value : 'gemini';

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

  // 标签放在标题文字所在的弹性容器末尾：标题先截断、标签始终可见，且不压住行尾的时间与悬停按钮。
  function titleHost(row) {
    try {
      const title = row?.querySelector?.('.truncate');
      return title?.parentElement && title.parentElement !== row ? title.parentElement : null;
    } catch {
      return null;
    }
  }

  function syncPill(record, waiting, show) {
    if (!show) {
      drop(record.pill);
      record.pill = null;
      return;
    }
    const tone = waiting ? 'waiting' : 'running';
    if (!record.pill || record.pill.isConnected === false) {
      drop(record.pill);
      record.pill = null;
      const host = titleHost(record.row);
      if (!host) return;
      try {
        const el = doc.createElement('span');
        el.className = 'agy-sb-pill';
        el.setAttribute?.('data-testid', 'agy-sb-pill');
        host.append?.(el);
        record.pill = el;
      } catch {
        return;
      }
    }
    if (record.pill.getAttribute?.('data-tone') !== tone) {
      record.pill.setAttribute?.('data-tone', tone);
      record.pill.textContent = waiting ? '待确认' : '运行中';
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
      row?.removeAttribute?.('data-agy-sb-style');
      row?.removeAttribute?.('data-agy-sb-palette');
    } catch {}
    drop(record.beam);
    drop(record.dot);
    drop(record.pill);
    record.beam = null;
    record.dot = null;
    record.pill = null;
    if (decorated.get(record.id) === record) decorated.delete(record.id);
  }

  function clearAll() {
    for (const record of [...decorated.values()]) clearRecord(record);
    decorated.clear();
  }

  function apply(row, id, runningItem, unread, reduceMotion, look) {
    let record = decorated.get(id);
    if (record && record.row !== row) {
      clearRecord(record);
      record = null;
    }
    if (!record) {
      record = { id, row, beam: null, dot: null, pill: null };
      decorated.set(id, record);
    }
    if (runningItem) {
      const waiting = isWaiting(runningItem);
      row.setAttribute?.('data-agy-sb-running', 'true');
      if (waiting) row.setAttribute?.('data-agy-sb-tone', 'waiting');
      else row.removeAttribute?.('data-agy-sb-tone');
      if (row.getAttribute?.('data-agy-sb-style') !== look.style) row.setAttribute?.('data-agy-sb-style', look.style);
      if (row.getAttribute?.('data-agy-sb-palette') !== look.palette) row.setAttribute?.('data-agy-sb-palette', look.palette);
      syncPill(record, waiting, look.pill);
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
      row.removeAttribute?.('data-agy-sb-style');
      row.removeAttribute?.('data-agy-sb-palette');
      drop(record.pill);
      record.pill = null;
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
    const look = { style: resolveSidebarStyle(options.sidebarBeamStyle), palette: resolveSidebarPalette(options.sidebarBeamPalette), pill: options.sidebarStatusPill !== false };
    const byId = new Map();
    for (const row of rows) {
      const id = rowId(row);
      if (id) byId.set(id, row);
    }
    for (const [id, row] of byId) {
      const runningItem = running.get(id) || null;
      if (runningItem || unread.has(id)) apply(row, id, runningItem, !runningItem && unread.has(id), reduceMotion, look);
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
