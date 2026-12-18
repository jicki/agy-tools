// 侧栏运行态监控。
// 把适配器推导出的运行 / 待确认 / 未读状态投影到宿主侧栏会话行上：
// 运行中按所选动效（液态棱镜 / 丝绸极光 / 非对称彗星 / 交汇脉冲 / 冰晶霜纹 / 液态水银）与配色显示，
// 待确认固定为琥珀色外光晕脉冲；可选在标题后显示「运行中 / 待确认」标签。
// 不做会话分组、标题前缀或任务栏未读计数。

export const AGY_SB_STYLES = Object.freeze(['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome']);
export const AGY_SB_PALETTES = Object.freeze(['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald']);
export const AGY_SB_STYLE_LABELS = Object.freeze({ prism: '液态棱镜', silk: '丝绸极光', comet: '非对称彗星', orbit: '交汇脉冲', frost: '冰晶霜纹', chrome: '液态水银' });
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
// 纯 CSS 非均匀素数周期三向斜交晶棱（无网格圆点、无外链命名空间）
const frostFacets = [
  'repeating-linear-gradient(118deg,transparent 0 11px,color-mix(in srgb,var(--agy-sb-c1) 46%,#fff) 11px 11.7px,transparent 11.7px 23px)',
  'repeating-linear-gradient(62deg,transparent 0 15px,color-mix(in srgb,var(--agy-sb-c2) 40%,#fff) 15px 15.7px,transparent 15.7px 31px)',
  'repeating-linear-gradient(-24deg,transparent 0 19px,color-mix(in srgb,#fff 55%,var(--agy-sb-c3)) 19px 19.6px,transparent 19.6px 39px)',
  'linear-gradient(90deg,color-mix(in srgb,var(--agy-sb-c1) 14%,transparent),transparent 24%,transparent 76%,color-mix(in srgb,var(--agy-sb-c3) 14%,transparent))'
].join(',');

// 预览卡（设置页）与真实侧栏共用这份样式：只依赖行上的 data-agy-sb-* 属性。
// 铺底氛围层使用 z-index:-1（借助行上 isolation:isolate 落在行背景之上、文字与标签之下），
// 且一律不画整圈实心硬边框，保持侧栏列表轻盈通透。
export const AGY_SB_STYLE = `
@keyframes agy-sb-prism{
  0%{transform:translate3d(-78%,0,0);opacity:.15}
  16%{opacity:1}
  84%{opacity:1}
  100%{transform:translate3d(185%,0,0);opacity:.15}
}
@keyframes agy-sb-silk{
  0%{background-position:0% 50%;opacity:.68}
  50%{background-position:100% 50%;opacity:1}
  100%{background-position:0% 50%;opacity:.68}
}
@keyframes agy-sb-comet{
  0%{transform:translate3d(-82%,0,0);opacity:0}
  10%{opacity:1}
  88%{opacity:1}
  100%{transform:translate3d(195%,0,0);opacity:0}
}
@keyframes agy-sb-orbit-fwd{
  0%{transform:translate3d(-66%,0,0);opacity:0}
  14%{opacity:.95}
  86%{opacity:.95}
  100%{transform:translate3d(172%,0,0);opacity:0}
}
@keyframes agy-sb-orbit-rev{
  0%{transform:translate3d(172%,0,0);opacity:0}
  14%{opacity:.95}
  86%{opacity:.95}
  100%{transform:translate3d(-66%,0,0);opacity:0}
}
@keyframes agy-sb-frost{
  0%,100%{opacity:.52}
  50%{opacity:.96}
}
@keyframes agy-sb-chrome{
  0%{transform:translate3d(-130%,0,0) skewX(-24deg);opacity:0}
  18%{opacity:.76}
  82%{opacity:.76}
  100%{transform:translate3d(280%,0,0) skewX(-24deg);opacity:0}
}
@keyframes agy-sb-pulse{0%,100%{opacity:.35}50%{opacity:1}}
html[data-agy-sb-hide-spinner] [data-testid="conversation-row-sidebar"] .animate-spin{display:none}
[data-agy-sb-running="true"]{position:relative;isolation:isolate;
  --agy-sb-c1:#4285F4;--agy-sb-c2:#9B72CB;--agy-sb-c3:#D96570;--agy-sb-warn:var(--warning,#F59E0B)}
${paletteVars}
/* 默认（液态棱镜 prism）：无整圈硬框，仅底边双层折射光丝 + 极轻底缘柔晕 */
[data-agy-sb-running="true"]>.agy-sb-beam{
  position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:inherit;z-index:-1;
  background:linear-gradient(0deg,color-mix(in srgb,var(--agy-sb-c2) 10%,transparent) 0%,color-mix(in srgb,var(--agy-sb-c1) 4%,transparent) 32%,transparent 65%);
}
[data-agy-sb-running="true"]>.agy-sb-beam::before{
  content:'';position:absolute;left:0;bottom:0;height:2px;width:48%;min-width:68px;border-radius:999px;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c1) 20%,color-mix(in srgb,var(--agy-sb-c2) 55%,#fff) 50%,var(--agy-sb-c3) 80%,transparent 100%);
  box-shadow:0 -1px 6px color-mix(in srgb,var(--agy-sb-c2) 48%,transparent);opacity:.95;will-change:transform,opacity;
  animation:agy-sb-prism 2.6s ease-in-out infinite;
}
[data-agy-sb-running="true"]>.agy-sb-beam::after{
  content:'';position:absolute;left:0;bottom:0;height:1.5px;width:30%;min-width:44px;border-radius:999px;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c3) 28%,#fff 52%,var(--agy-sb-c1) 76%,transparent 100%);
  opacity:.72;will-change:transform,opacity;
  animation:agy-sb-prism 2.6s ease-in-out -1.3s infinite;
}
/* 丝绸极光 silk：无边框，底层柔和三色雾气缓慢流动，文字完全清晰 */
[data-agy-sb-running="true"][data-agy-sb-style="silk"]>.agy-sb-beam{
  background:none;
}
[data-agy-sb-running="true"][data-agy-sb-style="silk"]>.agy-sb-beam::before{
  inset:0;height:auto;width:auto;min-width:0;border-radius:inherit;box-shadow:none;
  background:linear-gradient(108deg,color-mix(in srgb,var(--agy-sb-c1) 14%,transparent) 0%,color-mix(in srgb,var(--agy-sb-c2) 18%,transparent) 34%,color-mix(in srgb,var(--agy-sb-c3) 14%,transparent) 68%,color-mix(in srgb,var(--agy-sb-c1) 14%,transparent) 100%);
  background-size:240% 100%;
  animation:agy-sb-silk 4.2s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="silk"]>.agy-sb-beam::after{
  inset:auto 10% 0 10%;width:auto;min-width:0;height:1.5px;opacity:.65;
  background:linear-gradient(90deg,transparent,var(--agy-sb-c1) 25%,var(--agy-sb-c2) 50%,var(--agy-sb-c3) 75%,transparent);
  animation:agy-sb-silk 4.2s ease-in-out infinite;
}
/* 非对称彗星 comet：无整圈框，纯粹底边炽亮白芯光头 + 长尾高速掠过 */
[data-agy-sb-running="true"][data-agy-sb-style="comet"]>.agy-sb-beam{
  background:none;
}
[data-agy-sb-running="true"][data-agy-sb-style="comet"]>.agy-sb-beam::before{
  bottom:0;height:2.5px;width:54%;min-width:76px;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--agy-sb-c3) 38%,transparent) 26%,var(--agy-sb-c2) 64%,var(--agy-sb-c1) 88%,#fff 96%,transparent 100%);
  box-shadow:0 0 8px color-mix(in srgb,var(--agy-sb-c1) 65%,transparent);
  animation:agy-sb-comet 2.1s cubic-bezier(.35,.05,.25,1) infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="comet"]>.agy-sb-beam::after{
  bottom:0;height:10px;width:36%;min-width:52px;border-radius:0;
  background:radial-gradient(ellipse at 90% 100%,color-mix(in srgb,var(--agy-sb-c1) 28%,transparent) 0%,color-mix(in srgb,var(--agy-sb-c2) 10%,transparent) 45%,transparent 75%);
  opacity:.9;
  animation:agy-sb-comet 2.1s cubic-bezier(.35,.05,.25,1) infinite;
}
/* 交汇脉冲 orbit：无整圈框，底边双轨异速反向追赶交汇 */
[data-agy-sb-running="true"][data-agy-sb-style="orbit"]>.agy-sb-beam{
  background:none;
}
[data-agy-sb-running="true"][data-agy-sb-style="orbit"]>.agy-sb-beam::before{
  bottom:0;height:2.5px;width:44%;min-width:64px;box-shadow:none;
  background:${beamGradient(false)};
  filter:blur(.25px);opacity:.92;
  animation:agy-sb-orbit-fwd 2.8s linear infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="orbit"]>.agy-sb-beam::after{
  bottom:0;height:2px;width:32%;min-width:48px;
  background:${beamGradient(true)};
  box-shadow:0 0 6px color-mix(in srgb,var(--agy-sb-c3) 55%,transparent);opacity:.95;
  animation:agy-sb-orbit-rev 2.2s linear infinite;
}
/* 冰晶霜纹 frost：无整圈硬框、无网格点，仅底缘与两端附着斜交冰晶折面 + 底边冷光扫过 */
[data-agy-sb-running="true"][data-agy-sb-style="frost"]>.agy-sb-beam{
  background:linear-gradient(0deg,color-mix(in srgb,var(--agy-sb-c1) 14%,transparent) 0%,color-mix(in srgb,var(--agy-sb-c2) 6%,transparent) 38%,transparent 78%);
}
[data-agy-sb-running="true"][data-agy-sb-style="frost"]>.agy-sb-beam::before{
  inset:0;width:auto;min-width:0;height:auto;border-radius:inherit;box-shadow:none;
  background-image:${frostFacets};
  -webkit-mask-image:linear-gradient(0deg,#000 0%,rgba(0,0,0,.55) 38%,transparent 78%);
  mask-image:linear-gradient(0deg,#000 0%,rgba(0,0,0,.55) 38%,transparent 78%);
  animation:agy-sb-frost 2.8s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="frost"]>.agy-sb-beam::after{
  bottom:0;height:2px;width:46%;min-width:64px;border-radius:999px;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c1) 25%,color-mix(in srgb,var(--agy-sb-c2) 35%,#fff) 52%,var(--agy-sb-c3) 78%,transparent 100%);
  box-shadow:0 0 6px color-mix(in srgb,var(--agy-sb-c1) 50%,transparent);opacity:.9;
  animation:agy-sb-prism 3.0s ease-in-out infinite;
}
/* 液态水银 chrome：无深粗整框，底层斜向铂银镜面光束掠过 + 底部拉丝金属微光细轨 */
[data-agy-sb-running="true"][data-agy-sb-style="chrome"]>.agy-sb-beam{
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--foreground,#475569) 6%,transparent) 50%,transparent 100%);
}
[data-agy-sb-running="true"][data-agy-sb-style="chrome"]>.agy-sb-beam::before{
  top:-4px;bottom:-4px;height:auto;width:32%;min-width:54px;border-radius:0;box-shadow:none;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--foreground,#475569) 10%,transparent) 26%,color-mix(in srgb,var(--agy-sb-c1) 24%,color-mix(in srgb,var(--foreground,#475569) 16%,#fff)) 50%,color-mix(in srgb,var(--foreground,#475569) 10%,transparent) 74%,transparent 100%);
  animation:agy-sb-chrome 2.9s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="chrome"]>.agy-sb-beam::after{
  inset:auto 6% 0 6%;width:auto;min-width:0;height:1.5px;border-radius:999px;opacity:.85;animation:none;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--foreground,#475569) 34%,transparent) 22%,color-mix(in srgb,var(--agy-sb-c1) 42%,var(--foreground,#475569)) 50%,color-mix(in srgb,var(--foreground,#475569) 34%,transparent) 78%,transparent 100%);
}
/* 待确认：不论所选动效，统一为琥珀色外光晕脉冲 */
[data-agy-sb-running="true"][data-agy-sb-tone="waiting"]>.agy-sb-beam{top:0;height:auto;overflow:visible;background:none;z-index:20}
[data-agy-sb-running="true"][data-agy-sb-tone="waiting"]>.agy-sb-beam::before{
  width:auto;min-width:0;inset:0;height:auto;filter:none;opacity:1;border-radius:inherit;background:none;-webkit-mask-image:none;mask-image:none;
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

export const resolveSidebarStyle = value => AGY_SB_STYLES.includes(value) ? value : 'prism';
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
