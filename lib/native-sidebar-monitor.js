// 侧栏运行态监控。
// 把适配器推导出的运行 / 待确认 / 未读状态投影到宿主侧栏会话行上：
// 运行中按所选动效（侧栏 7 种纯光效 / 输入框 9 种含陪伴动效）与配色显示，
// 待确认固定为琥珀色外光晕脉冲；可选在标题后显示「运行中 / 待确认」标签。
// 不做会话分组、标题前缀或任务栏未读计数。

export const AGY_SB_STYLES = Object.freeze(['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome', 'firefly']);
export const AGY_CB_STYLES = Object.freeze(['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome', 'sleigh', 'cat', 'firefly']);
export const AGY_SB_PALETTES = Object.freeze(['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald', 'crimson']);
export const AGY_SB_STYLE_LABELS = Object.freeze({ prism: '液态棱镜', silk: '丝绸极光', comet: '非对称彗星', orbit: '交汇脉冲', frost: '冰晶霜纹', chrome: '液态水银', sleigh: '圣诞雪橇', cat: '巡边小猫', firefly: '星萤漫游' });
export const AGY_SB_PALETTE_LABELS = Object.freeze({ gemini: 'Gemini', aurora: '极光', sunset: '落日', ocean: '深海', sakura: '樱粉', emerald: '翡翠', crimson: '圣诞红' });
// 三色一组，索引 1 是主色。输入框流光按同一张表取色，两处必须一致（测试会比对）。
export const AGY_SB_PALETTE_COLORS = Object.freeze({
  gemini: Object.freeze(['#4285F4', '#9B72CB', '#D96570']),
  aurora: Object.freeze(['#22D3EE', '#A78BFA', '#F472B6']),
  sunset: Object.freeze(['#FF8A65', '#FFB74D', '#FFD54F']),
  ocean: Object.freeze(['#22D3EE', '#3B82F6', '#6366F1']),
  sakura: Object.freeze(['#F472B6', '#E879F9', '#C084FC']),
  emerald: Object.freeze(['#34D399', '#10B981', '#059669']),
  crimson: Object.freeze(['#DC2626', '#F43F5E', '#F59E0B'])
});
const paletteVars = Object.entries(AGY_SB_PALETTE_COLORS)
  .map(([name, [c1, c2, c3]]) => `[data-agy-sb-running="true"][data-agy-sb-palette="${name}"]{--agy-sb-c1:${c1};--agy-sb-c2:${c2};--agy-sb-c3:${c3}}`)
  .join('\n');
// 纯 CSS 非均匀素数周期三向斜交晶棱（无网格圆点、无外链命名空间）
const frostFacets = [
  'repeating-linear-gradient(118deg,transparent 0 11px,color-mix(in srgb,var(--agy-sb-c1) 42%,#fff) 11px 11.7px,transparent 11.7px 23px)',
  'repeating-linear-gradient(62deg,transparent 0 15px,color-mix(in srgb,var(--agy-sb-c2) 36%,#fff) 15px 15.7px,transparent 15.7px 31px)',
  'repeating-linear-gradient(-24deg,transparent 0 19px,color-mix(in srgb,#fff 50%,var(--agy-sb-c3)) 19px 19.6px,transparent 19.6px 39px)'
].join(',');

// 预览卡（设置页）与真实侧栏共用这份样式：只依赖行上的 data-agy-sb-* 属性。
// 铺底氛围层使用 z-index:-1（借助行上 isolation:isolate 落在行背景之上、文字与标签之下），
// 且一律不画整圈实心硬边框，保持侧栏列表轻盈通透。
export const AGY_SB_STYLE = `
@keyframes agy-sb-prism{
  0%{transform:translate3d(-78%,0,0);opacity:.12}
  16%{opacity:.95}
  84%{opacity:.95}
  100%{transform:translate3d(185%,0,0);opacity:.12}
}
@keyframes agy-sb-prism-rev{
  0%{transform:translate3d(185%,0,0);opacity:.1}
  18%{opacity:.78}
  82%{opacity:.78}
  100%{transform:translate3d(-78%,0,0);opacity:.1}
}
@keyframes agy-sb-silk{
  0%{background-position:0% 50%;opacity:.72}
  50%{background-position:100% 50%;opacity:1}
  100%{background-position:0% 50%;opacity:.72}
}
@keyframes agy-sb-comet{
  0%{transform:translate3d(-86%,0,0);opacity:0}
  9%{opacity:1}
  88%{opacity:1}
  100%{transform:translate3d(200%,0,0);opacity:0}
}
@keyframes agy-sb-orbit-fwd{
  0%{transform:translate3d(-66%,0,0);opacity:0}
  14%{opacity:.92}
  86%{opacity:.92}
  100%{transform:translate3d(172%,0,0);opacity:0}
}
@keyframes agy-sb-orbit-rev{
  0%{transform:translate3d(172%,0,0);opacity:0}
  14%{opacity:.92}
  86%{opacity:.92}
  100%{transform:translate3d(-66%,0,0);opacity:0}
}
@keyframes agy-sb-frost{
  0%,100%{opacity:.58}
  50%{opacity:.98}
}
@keyframes agy-sb-frost-glint{
  0%{transform:translate3d(-120%,0,0) skewX(-28deg);opacity:0}
  24%{opacity:.42}
  76%{opacity:.42}
  100%{transform:translate3d(260%,0,0) skewX(-28deg);opacity:0}
}
@keyframes agy-sb-chrome{
  0%{transform:translate3d(-140%,0,0) skewX(-24deg);opacity:0}
  18%{opacity:.68}
  82%{opacity:.68}
  100%{transform:translate3d(300%,0,0) skewX(-24deg);opacity:0}
}
@keyframes agy-sb-firefly{
  0%,100%{transform:translate3d(18%,0,0) scale(.92);opacity:.38}
  35%{transform:translate3d(115%,-2px,0) scale(1.12);opacity:.96}
  70%{transform:translate3d(195%,1px,0) scale(.96);opacity:.55}
}
@keyframes agy-sb-pulse{0%,100%{opacity:.35}50%{opacity:1}}
html[data-agy-sb-hide-spinner] [data-testid="conversation-row-sidebar"] .animate-spin{display:none}
[data-agy-sb-running="true"]{position:relative;isolation:isolate;
  --agy-sb-c1:#4285F4;--agy-sb-c2:#9B72CB;--agy-sb-c3:#D96570;--agy-sb-warn:var(--warning,#F59E0B)}
${paletteVars}
/* 默认（液态棱镜 prism）：上下对角轻折射光丝 + 极柔玻璃底晕，无整圈硬框 */
[data-agy-sb-running="true"]>.agy-sb-beam{
  position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:inherit;z-index:-1;
  background:linear-gradient(125deg,color-mix(in srgb,var(--agy-sb-c1) 7%,transparent) 0%,transparent 48%,color-mix(in srgb,var(--agy-sb-c3) 7%,transparent) 100%);
}
[data-agy-sb-running="true"]>.agy-sb-beam::before{
  content:'';position:absolute;left:0;bottom:0;height:2px;width:46%;min-width:66px;border-radius:999px;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c1) 22%,color-mix(in srgb,var(--agy-sb-c2) 55%,#fff) 50%,var(--agy-sb-c3) 78%,transparent 100%);
  box-shadow:0 -1px 6px color-mix(in srgb,var(--agy-sb-c2) 45%,transparent);will-change:transform,opacity;
  animation:agy-sb-prism 2.8s ease-in-out infinite;
}
[data-agy-sb-running="true"]>.agy-sb-beam::after{
  content:'';position:absolute;left:0;top:0;height:1.5px;width:34%;min-width:48px;border-radius:999px;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c3) 26%,color-mix(in srgb,var(--agy-sb-c1) 45%,#fff) 52%,var(--agy-sb-c1) 78%,transparent 100%);
  will-change:transform,opacity;
  animation:agy-sb-prism-rev 3.2s ease-in-out infinite;
}
/* 丝绸极光 silk：纯粹无边界双层柔雾缓缓流动，零生硬线条 */
[data-agy-sb-running="true"][data-agy-sb-style="silk"]>.agy-sb-beam{
  background:none;
}
[data-agy-sb-running="true"][data-agy-sb-style="silk"]>.agy-sb-beam::before{
  inset:0;height:auto;width:auto;min-width:0;border-radius:inherit;box-shadow:none;
  background:linear-gradient(112deg,color-mix(in srgb,var(--agy-sb-c1) 14%,transparent) 0%,color-mix(in srgb,var(--agy-sb-c2) 18%,transparent) 32%,color-mix(in srgb,var(--agy-sb-c3) 14%,transparent) 66%,color-mix(in srgb,var(--agy-sb-c1) 14%,transparent) 100%);
  background-size:240% 100%;
  animation:agy-sb-silk 4.4s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="silk"]>.agy-sb-beam::after{
  inset:0;top:0;height:auto;width:auto;min-width:0;border-radius:inherit;
  background:radial-gradient(ellipse 60% 110% at 25% 100%,color-mix(in srgb,var(--agy-sb-c2) 15%,transparent),transparent 70%),
    radial-gradient(ellipse 55% 100% at 80% 0%,color-mix(in srgb,var(--agy-sb-c1) 12%,transparent),transparent 70%);
  background-size:180% 100%;
  animation:agy-sb-silk 5.6s ease-in-out reverse infinite;
}
/* 非对称彗星 comet：纯粹底边修长拖尾 + 炽亮细光核，无多余晕块切边 */
[data-agy-sb-running="true"][data-agy-sb-style="comet"]>.agy-sb-beam{
  background:none;
}
[data-agy-sb-running="true"][data-agy-sb-style="comet"]>.agy-sb-beam::before{
  bottom:0;height:2px;width:58%;min-width:84px;border-radius:999px;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--agy-sb-c3) 34%,transparent) 28%,var(--agy-sb-c2) 66%,var(--agy-sb-c1) 90%,#fff 97%,transparent 100%);
  box-shadow:0 0 7px color-mix(in srgb,var(--agy-sb-c1) 58%,transparent);
  animation:agy-sb-comet 2.0s cubic-bezier(.38,.04,.22,1) infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="comet"]>.agy-sb-beam::after{display:none}
/* 交汇脉冲 orbit：纯粹底边纤细双轨异速反向交汇，色带分明 */
[data-agy-sb-running="true"][data-agy-sb-style="orbit"]>.agy-sb-beam{
  background:none;
}
[data-agy-sb-running="true"][data-agy-sb-style="orbit"]>.agy-sb-beam::before{
  bottom:0;height:2px;width:40%;min-width:60px;box-shadow:none;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c1) 28%,var(--agy-sb-c2) 68%,transparent 100%);
  opacity:.92;
  animation:agy-sb-orbit-fwd 2.7s linear infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="orbit"]>.agy-sb-beam::after{
  top:auto;bottom:0;height:1.5px;width:30%;min-width:46px;
  background:linear-gradient(90deg,transparent 0%,var(--agy-sb-c3) 30%,var(--agy-sb-c2) 72%,transparent 100%);
  box-shadow:0 0 5px color-mix(in srgb,var(--agy-sb-c3) 50%,transparent);opacity:.94;
  animation:agy-sb-orbit-rev 2.1s linear infinite;
}
/* 冰晶霜纹 frost：不要底边流光，纯粹凝结在边缘与底缘的斜交冰晶折面 + 轻冷光掠过晶面 */
[data-agy-sb-running="true"][data-agy-sb-style="frost"]>.agy-sb-beam{
  background:linear-gradient(90deg,color-mix(in srgb,var(--agy-sb-c1) 12%,transparent) 0%,transparent 22%,transparent 78%,color-mix(in srgb,var(--agy-sb-c2) 12%,transparent) 100%),
    linear-gradient(0deg,color-mix(in srgb,var(--agy-sb-c1) 10%,transparent) 0%,transparent 52%);
}
[data-agy-sb-running="true"][data-agy-sb-style="frost"]>.agy-sb-beam::before{
  inset:0;width:auto;min-width:0;height:auto;border-radius:inherit;box-shadow:none;
  background-image:${frostFacets};
  -webkit-mask-image:radial-gradient(ellipse 72% 72% at 50% 42%,rgba(0,0,0,.06) 0%,rgba(0,0,0,.35) 58%,#000 100%);
  mask-image:radial-gradient(ellipse 72% 72% at 50% 42%,rgba(0,0,0,.06) 0%,rgba(0,0,0,.35) 58%,#000 100%);
  animation:agy-sb-frost 3.2s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="frost"]>.agy-sb-beam::after{
  top:-4px;bottom:-4px;height:auto;width:28%;min-width:46px;border-radius:0;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--agy-sb-c1) 24%,rgba(255,255,255,.32)) 50%,transparent 100%);
  animation:agy-sb-frost-glint 3.6s ease-in-out infinite;
}
/* 液态水银 chrome：去掉静止底线，纯粹双层斜向铂银镜面反光流畅掠过 */
[data-agy-sb-running="true"][data-agy-sb-style="chrome"]>.agy-sb-beam{
  background:linear-gradient(90deg,color-mix(in srgb,var(--foreground,#475569) 4%,transparent),color-mix(in srgb,var(--agy-sb-c1) 6%,transparent) 50%,color-mix(in srgb,var(--foreground,#475569) 4%,transparent));
}
[data-agy-sb-running="true"][data-agy-sb-style="chrome"]>.agy-sb-beam::before{
  top:-4px;bottom:-4px;height:auto;width:36%;min-width:60px;border-radius:0;box-shadow:none;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--foreground,#475569) 12%,transparent) 26%,color-mix(in srgb,var(--agy-sb-c1) 26%,color-mix(in srgb,var(--foreground,#475569) 24%,transparent)) 50%,color-mix(in srgb,var(--foreground,#475569) 12%,transparent) 74%,transparent 100%);
  animation:agy-sb-chrome 2.8s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="chrome"]>.agy-sb-beam::after{
  top:-4px;bottom:-4px;height:auto;width:10%;min-width:16px;border-radius:0;
  background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--agy-sb-c1) 28%,rgba(255,255,255,.38)) 50%,transparent 100%);
  animation:agy-sb-chrome 2.8s ease-in-out .08s infinite;
}
/* 星萤漫游 firefly：柔光萤点错相悬浮呼吸，轻盈静谧 */
[data-agy-sb-running="true"][data-agy-sb-style="firefly"]>.agy-sb-beam{
  background:radial-gradient(ellipse 52% 110% at 24% 60%,color-mix(in srgb,var(--agy-sb-c3) 12%,transparent),transparent 72%),
    radial-gradient(ellipse 48% 110% at 78% 40%,color-mix(in srgb,var(--agy-sb-c1) 12%,transparent),transparent 72%);
}
[data-agy-sb-running="true"][data-agy-sb-style="firefly"]>.agy-sb-beam::before{
  left:0;top:35%;bottom:auto;height:8px;width:26%;min-width:42px;border-radius:999px;box-shadow:none;
  background:radial-gradient(circle at 50% 50%,#fff 0%,var(--agy-sb-c3) 26%,color-mix(in srgb,var(--agy-sb-c1) 42%,transparent) 58%,transparent 80%);
  animation:agy-sb-firefly 5.2s ease-in-out infinite;
}
[data-agy-sb-running="true"][data-agy-sb-style="firefly"]>.agy-sb-beam::after{
  left:0;top:auto;bottom:2px;height:6px;width:22%;min-width:36px;border-radius:999px;
  background:radial-gradient(circle at 50% 50%,#fff 0%,var(--agy-sb-c2) 30%,transparent 76%);
  animation:agy-sb-firefly 6.4s ease-in-out -2.1s reverse infinite;
}
/* 待确认：不论所选动效，统一为琥珀色外光晕脉冲 */
[data-agy-sb-running="true"][data-agy-sb-gl="true"]:not([data-agy-sb-tone="waiting"])>.agy-sb-beam{display:none}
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
export const resolveComposerStyle = value => AGY_CB_STYLES.includes(value) ? value : 'prism';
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
  let glRenderer = null;
  let timer = 0;
  let hideSet = false;
  let disposed = false;

  function syncGl(entries) {
    if (typeof createComposerBeamPreview !== 'function') return;
    if (!entries.length) {
      glRenderer?.setItems?.([]);
      return;
    }
    if (!glRenderer) {
      try {
        glRenderer = createComposerBeamPreview({
          document: doc,
          pad: 4,
          markAttr: 'data-agy-sb-gl',
          useFallback: false,
          matchMedia: env.matchMedia
        });
      } catch { glRenderer = null; }
    }
    glRenderer?.setItems?.(entries);
  }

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
      row?.removeAttribute?.('data-agy-sb-gl');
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
    syncGl([]);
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
    const glEntries = [];
    for (const [id, row] of byId) {
      const runningItem = running.get(id) || null;
      if (runningItem || unread.has(id)) {
        apply(row, id, runningItem, !runningItem && unread.has(id), reduceMotion, look);
        if (runningItem && !isWaiting(runningItem) && !reduceMotion) {
          glEntries.push({ el: row, style: look.style, palette: look.palette });
        }
      } else {
        const record = decorated.get(id);
        if (record && record.row === row) clearRecord(record);
      }
    }
    // 行被宿主回收或替换后，清掉不再对应现有行的装饰，避免残留属性。
    for (const [id, record] of [...decorated]) {
      if (byId.get(id) === record.row) continue;
      clearRecord(record);
    }
    syncGl(glEntries);
  }

  function onVisibility() {
    if (!disposed && !doc?.hidden) sync();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    try { glRenderer?.dispose?.(); } catch {}
    glRenderer = null;
    clearAll();
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
    doc?.removeEventListener?.('visibilitychange', onVisibility);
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
  doc?.addEventListener?.('visibilitychange', onVisibility);
  if (typeof setInterval === 'function') timer = setInterval(() => { if (!doc?.hidden) sync(); }, 1000);
  sync();

  return { sync, dispose };
}
