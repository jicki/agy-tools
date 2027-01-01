(() => {
  const version = typeof globalThis.__agyVersion === 'string' && globalThis.__agyVersion ? globalThis.__agyVersion : '0.0.0-dev';
  const bundleHash = typeof globalThis.__agyBundleHash === 'string' ? globalThis.__agyBundleHash : '';
  if (globalThis.__agyPowertools?.version === version && (!bundleHash || globalThis.__agyPowertools?.bundleHash === bundleHash)) return;
  globalThis.__agyPowertools?.dispose();
  if (!document.head || !document.body || !globalThis.ReactDOM?.createRoot || typeof HC !== 'function') {
    if (!globalThis.__agyPowertoolsPending) {
      globalThis.__agyPowertoolsPending = true;
      let attempts = 0;
      const retry = () => {
        if (!document.head || !document.body || !globalThis.ReactDOM?.createRoot || typeof HC !== 'function') {
          if (++attempts < 50) { setTimeout(retry, 200); return; }
        }
        delete globalThis.__agyPowertoolsPending;
        initialize();
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', retry, { once: true });
      else setTimeout(retry, 200);
    }
    return;
  }
  initialize();

  function initialize() {
    if (globalThis.__agyPowertools) return;
    if (!document.body || !globalThis.ReactDOM?.createRoot || typeof HC !== 'function') return;
    const R = globalThis.React;
    const h = R.createElement;
    const adapter = globalThis.__agyNativeAdapter;
    if (!adapter) return;
    const roots = new Map(), pending = new Map(), modelFlexAnchors = new WeakMap(), responseDoneCache = new WeakMap();
    let sequence = 0, state = null, lastId = '', busy = false, disposed = false, lastDocStyleKey = '';
    let notify = null;
    const defaults = { enabled: true, fontSize: 15, compact: true, contextRing: true, speedStats: true, quickOverview: true, overviewQuota: true, progress: true, pinOverview: false, keepOverviewOpen: true, responseBranch: true, localizeHostUi: true, sidebarBeam: true, sidebarBeamStyle: 'prism', sidebarBeamPalette: 'gemini', sidebarStatusPill: true, composerBeam: true, composerBeamStyle: 'prism', composerBeamPalette: 'gemini', ...(globalThis.__agyDefaultSettings && typeof globalThis.__agyDefaultSettings === 'object' ? globalThis.__agyDefaultSettings : {}) };
    let options = { ...defaults,...globalThis.__agyInitialSettings }, settingsLoaded = false;
    // 软门禁：未验证版本照常运行，只在状态里带上提示；是否停用由启动阶段按核心组件解析结果决定。
    const gate = evaluateClientGate(globalThis.navigator?.userAgent || '', globalThis.__agyForceUi === true);
    const clientVersion = gate.clientVersion;
    const t = text => text;
    const uiText = zh => zh;
    let settingsRevision = 0;
    async function acceptSettings(next) {
      ++settingsRevision;
      options = { ...defaults, ...next };
      applyFontSize(options);
    }
    const localizer = globalThis.__agyLocalization;
    const listeners = new Set(); let revision = 0, dashboard = null, lastConversation = null, lastAccountAt = 0, lastAccountFailAt = 0, accountReqSeq = 0, loadingDashboard = null, loadingDashboardForce = false, dashboardReqSeq = 0, pageInstalled = false;
    let quotaSnapshot = null, quotaHistoryCache = {}, quotaSnapshotsCache = {}, loadingQuotaHistory = null;
    let requestedTab = '';
    const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
    const useRevision = () => R.useSyncExternalStore ? R.useSyncExternalStore(subscribe, () => revision) : revision;
    const emit = () => { revision++; for (const listener of listeners) listener(); };
    let renderError='';
    const Boundary=R.Component?class extends R.Component{
      constructor(props){super(props);this.state={failed:false,pathKey:typeof location==='object'?`${location.pathname}${location.search}`:''};}
      static getDerivedStateFromError(){return{failed:true};}
      componentDidCatch(error){if(this.props?.page)renderError=error?.message||String(error||'');try{console.error('[agy-tools] render error:',error);}catch{}}
      componentDidUpdate(){
        if(!this.state.failed)return;
        const curKey=typeof location==='object'?`${location.pathname}${location.search}`:'';
        if(curKey!==this.state.pathKey){if(this.props?.page)renderError='';this.setState({failed:false,pathKey:curKey});}
      }
      render(){
        if(!this.state.failed)return this.props.children;
        if(!this.props.page)return null;
        return h('div',{role:'alert',className:'p-6 text-muted-foreground',style:{display:'flex',alignItems:'center',gap:12}},
          h('span',null,uiText('agy-tools 需要更新')),
          h('button',{type:'button','data-testid':'agy-boundary-retry',onClick:()=>{renderError='';this.setState({failed:false,pathKey:typeof location==='object'?`${location.pathname}${location.search}`:''});},style:{padding:'4px 10px',borderRadius:6,border:'1px solid var(--border)',background:'var(--secondary)',color:'var(--foreground)',fontSize:12,cursor:'pointer'}},uiText('重试')));
      }
    }:null;
    const signalController = new AbortController();
    const densityStyle = document.createElement('style');
    densityStyle.dataset.agyDensityStyle = '';
    densityStyle.textContent = `
      html[data-agy-keep-outline] [data-testid="conversation-navigator"].invisible{visibility:visible!important}
      html[data-agy-keep-outline] [data-testid="conversation-navigator"].invisible :is(ol,button,[role="button"]){pointer-events:auto!important}
      html[data-agy-keep-outline] :is([data-testid="overview-panel-host"],[data-testid="conversation-view"]):has([data-testid="conversation-navigator"].invisible){--conversation-nav-reserve:2rem}
      html[data-agy-keep-outline] [data-testid="overview-panel-host"][style*="--overview-panel-reserve: 336px"],
      html[data-agy-keep-outline] [data-testid="overview-panel-host"][style*="--overview-panel-reserve:336px"],
      html[data-agy-keep-outline][data-agy-pin-overview] [data-testid="overview-panel-host"][style*="--overview-panel-reserve"]:not([style*="--overview-panel-reserve: 0"]):not([style*="--overview-panel-reserve:0"]){--conversation-nav-reserve:3.5rem}
      @media (max-width: 1120px){
        html[data-agy-pin-overview] [data-testid="overview-panel-host"][style*="--overview-panel-reserve"]:not([style*="--overview-panel-reserve: 0"]):not([style*="--overview-panel-reserve:0"]){--overview-panel-reserve:clamp(220px,28vw,320px)!important}
        html[data-agy-pin-overview] [data-testid="overview-panel-host-sibling"]{width:clamp(220px,28vw,320px)!important;max-width:clamp(220px,28vw,320px)!important}
      }
      [data-agy-ov-flex]{min-height:0!important}
      [data-agy-ov-native-scroll]{flex:1 1 auto;min-height:0!important;overscroll-behavior:contain}
      [data-agy-ov-scroll]{flex:1 1 auto;min-height:0!important;overflow-y:auto!important;overscroll-behavior:contain}
      [data-agy-ov-floating]{max-block-size:calc(100vh - var(--pt-ov-top,72px) - 16px)}
      [data-agy-ov-toolbar]{position:sticky;top:0;z-index:2;background:inherit;flex-shrink:0}
      .agy-overview-pin-btn{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;margin-right:2px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);opacity:.55;cursor:pointer;transition:background-color 140ms ease,color 140ms ease,opacity 140ms ease;outline:none}
      .agy-overview-pin-btn:hover{background:color-mix(in srgb,var(--foreground) 8%,transparent);color:var(--foreground)!important;opacity:1!important}
      .agy-overview-pin-btn:focus-visible{box-shadow:0 0 0 1.5px var(--border);opacity:1!important}
      .agy-overview-pin-btn[aria-pressed="true"]{color:var(--foreground);background:transparent;opacity:.85}
      .agy-overview-pin-btn[aria-pressed="true"]:hover{background:color-mix(in srgb,var(--foreground) 8%,transparent);color:var(--foreground)!important;opacity:1!important}
      .agy-overview-pin-btn svg{width:13px;height:13px;display:block;flex-shrink:0;transition:transform 140ms ease}
      @media(prefers-reduced-motion:reduce){.agy-overview-pin-btn,.agy-overview-pin-btn svg{transition:none}}
      html[data-agy-keep-outline] body[data-agy-theme] .agy-sidebar-row[data-selected="true"],
      html[data-agy-keep-outline] [data-testid="conversation-row-sidebar"][data-selected="true"]{--agy-sel-bg:color-mix(in srgb,var(--primary,#2F75C3) 8.5%,#FFFFFF);--row-bg:var(--agy-sel-bg)!important;background-color:var(--agy-sel-bg)!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--primary,#2F75C3) 14%,transparent)}
      html[data-agy-keep-outline].dark body[data-agy-theme] .agy-sidebar-row[data-selected="true"],
      html[data-agy-keep-outline] body[data-agy-theme]:is(.dark,.theme-dark) .agy-sidebar-row[data-selected="true"],
      html[data-agy-keep-outline].dark [data-testid="conversation-row-sidebar"][data-selected="true"],
      html[data-agy-keep-outline] body:is(.dark,.theme-dark) [data-testid="conversation-row-sidebar"][data-selected="true"]{--agy-sel-bg:color-mix(in srgb,var(--primary,#5BA4F5) 16%,var(--sidebar,#141418));--row-bg:var(--agy-sel-bg)!important;background-color:var(--agy-sel-bg)!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--primary,#5BA4F5) 24%,transparent)}
      html[data-agy-keep-outline] body[data-agy-theme] .agy-sidebar-row[data-selected="true"][data-agy-sb-running="true"],
      html[data-agy-keep-outline] [data-testid="conversation-row-sidebar"][data-selected="true"][data-agy-sb-running="true"]{--agy-sel-bg:color-mix(in srgb,var(--agy-sb-c1,var(--primary,#2F75C3)) 5%,#FFFFFF);--row-bg:var(--agy-sel-bg)!important;background-color:var(--agy-sel-bg)!important;box-shadow:none}
      html[data-agy-keep-outline].dark body[data-agy-theme] .agy-sidebar-row[data-selected="true"][data-agy-sb-running="true"],
      html[data-agy-keep-outline] body[data-agy-theme]:is(.dark,.theme-dark) .agy-sidebar-row[data-selected="true"][data-agy-sb-running="true"],
      html[data-agy-keep-outline].dark [data-testid="conversation-row-sidebar"][data-selected="true"][data-agy-sb-running="true"],
      html[data-agy-keep-outline] body:is(.dark,.theme-dark) [data-testid="conversation-row-sidebar"][data-selected="true"][data-agy-sb-running="true"]{--agy-sel-bg:color-mix(in srgb,var(--agy-sb-c1,var(--primary,#5BA4F5)) 10%,var(--sidebar,#141418));--row-bg:var(--agy-sel-bg)!important;background-color:var(--agy-sel-bg)!important;box-shadow:none}
      html[data-agy-keep-outline] body[data-agy-theme] .agy-sidebar-row[data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"],
      html[data-agy-keep-outline] [data-testid="conversation-row-sidebar"][data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"]{--agy-sel-bg:color-mix(in srgb,var(--agy-sb-warn,#F59E0B) 6%,#FFFFFF);--row-bg:var(--agy-sel-bg)!important;background-color:var(--agy-sel-bg)!important;box-shadow:none}
      html[data-agy-keep-outline].dark body[data-agy-theme] .agy-sidebar-row[data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"],
      html[data-agy-keep-outline] body[data-agy-theme]:is(.dark,.theme-dark) .agy-sidebar-row[data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"],
      html[data-agy-keep-outline].dark [data-testid="conversation-row-sidebar"][data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"],
      html[data-agy-keep-outline] body:is(.dark,.theme-dark) [data-testid="conversation-row-sidebar"][data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"]{--agy-sel-bg:color-mix(in srgb,var(--agy-sb-warn,#F59E0B) 12%,var(--sidebar,#141418));--row-bg:var(--agy-sel-bg)!important;background-color:var(--agy-sel-bg)!important;box-shadow:none}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"]::before{content:"";position:absolute;left:3px;top:50%;transform:translateY(-50%);width:2.5px;height:50%;border-radius:999px;background:var(--primary,#2F75C3);pointer-events:none;z-index:4}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"][data-agy-sb-running="true"]::before{background:var(--agy-sb-c1,var(--primary,#2F75C3))}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"]::before{background:var(--agy-sb-warn,#F59E0B)}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .truncate{font-weight:500;color:color-mix(in srgb,var(--primary,#2F75C3) 30%,var(--foreground,#0A0A0C))}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"][data-agy-sb-running="true"] .truncate{color:color-mix(in srgb,var(--agy-sb-c1,var(--primary,#2F75C3)) 22%,var(--foreground,#0A0A0C))}
      html[data-agy-keep-outline].dark :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .truncate,
      html[data-agy-keep-outline] body:is(.dark,.theme-dark) :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .truncate{color:color-mix(in srgb,var(--primary,#5BA4F5) 24%,#FFFFFF)}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .agy-sb-pill{background:color-mix(in srgb,#FFFFFF 80%,var(--agy-sb-c1,var(--primary,#2F75C3)) 8%);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--agy-sb-c1,var(--primary,#2F75C3)) 24%,transparent);color:color-mix(in srgb,var(--agy-sb-c1,var(--primary,#2F75C3)) 82%,var(--foreground,#0A0A0C))}
      html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .agy-sb-pill[data-tone="waiting"]{background:color-mix(in srgb,#FFFFFF 80%,var(--agy-sb-warn,#F59E0B) 12%);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--agy-sb-warn,#F59E0B) 32%,transparent);color:color-mix(in srgb,var(--agy-sb-warn,#D97706) 86%,var(--foreground,#0A0A0C))}
      html[data-agy-keep-outline].dark :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .agy-sb-pill,
      html[data-agy-keep-outline] body:is(.dark,.theme-dark) :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .agy-sb-pill{background:color-mix(in srgb,var(--agy-sb-c1,var(--primary,#5BA4F5)) 22%,#141418);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--agy-sb-c1,var(--primary,#5BA4F5)) 32%,transparent);color:color-mix(in srgb,var(--agy-sb-c1,var(--primary,#5BA4F5)) 65%,#FFFFFF)}
      html[data-agy-keep-outline].dark :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .agy-sb-pill[data-tone="waiting"],
      html[data-agy-keep-outline] body:is(.dark,.theme-dark) :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"] .agy-sb-pill[data-tone="waiting"]{background:color-mix(in srgb,var(--agy-sb-warn,#F59E0B) 22%,#141418);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--agy-sb-warn,#F59E0B) 36%,transparent);color:color-mix(in srgb,var(--agy-sb-warn,#F59E0B) 72%,#FFFFFF)}
      @media(prefers-reduced-motion:reduce){
        html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"][data-agy-sb-running="true"]{box-shadow:inset 0 0 0 1px var(--agy-sb-c1,var(--primary,#2F75C3))}
        html[data-agy-keep-outline] :is(.agy-sidebar-row,[data-testid="conversation-row-sidebar"])[data-selected="true"][data-agy-sb-running="true"][data-agy-sb-tone="waiting"]{box-shadow:0 0 0 1px var(--agy-sb-warn,#F59E0B)}
      }
      html[data-agy-compact] [data-testid="agent-response"]{line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] :is([data-markdown-root],p,li,pre,code,button,.text-base){line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] :is(.text-sm,.text-compact){line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] :is([data-testid="worked-for-collapsible"],[data-testid="agy-completion-tools-toggle"],[data-testid="tool-group-collapsible"],div.group.min-h-8){min-height:24px;padding-block:2px}
      html[data-agy-compact] [data-testid="agent-response"] [data-testid="cascade-system-message-toolbar"]{gap:4px}
      html[data-agy-compact] [data-testid="cascade-system-message-toolbar"]{line-height:1.4;gap:4px}
      html[data-agy-compact] [data-testid="cascade-system-message-toolbar"] :is([data-markdown-root],p,pre,code,button,.text-base){line-height:1.4}
      html[data-agy-compact] [data-testid="cascade-system-message-toolbar"] :is(p,ul,ol){margin-block:.35em}
      html[data-agy-compact] [data-testid="user-input-step"],html[data-agy-compact] [data-testid="user-input-step"] .text-base{line-height:1.4}
      /* Native markdown is a flex column. Keep one source of block spacing,
         including the host's important heading and divider margins. */
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root]{line-height:1.4;gap:0}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(p,ul,ol,blockquote){margin-block:0}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > :not(style) + :not(style){margin-block-start:8px}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(h1,h2,h3,h4,h5,h6){line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] li{margin-block:2px}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(li,blockquote) > :not(style) + :not(style){margin-block-start:6px}
      /* Important native utilities live in a cascade layer. An earlier host
         layer is required to override them, regardless of specificity. */
      @layer theme {
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(h1,h2,h3,h4,h5,h6){margin-block:12px 0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] blockquote > :first-child{margin-block-start:0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] hr{margin-block:12px!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] hr + :not(style){margin-block-start:0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > :first-child,html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > style + :not(style){margin-block-start:0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > :last-child{margin-block-end:0!important}
      }
      html[data-agy-compact] [data-testid="user-input-step"]{padding-top:.75rem}
      html[data-agy-compact] [data-agy-powertools-root="completion"]{margin-block:.125rem}
      [data-agy-powertools-root="compact-turn-meta"]{display:flex;flex:0 0 auto;align-self:stretch;justify-content:flex-end;margin-block:2px 4px;text-align:right}
      @keyframes agy-soft-in{from{opacity:0}to{opacity:1}}
      [data-agy-powertools-root="ring"],[data-agy-powertools-root="progress"],[data-agy-powertools-root="overview-quota"]{animation:agy-soft-in 140ms ease-out both}
      @media(prefers-reduced-motion:reduce){[data-agy-powertools-root="ring"],[data-agy-powertools-root="progress"],[data-agy-powertools-root="overview-quota"]{animation:none}}
      .agy-composer-footer:has([data-agy-powertools-root="ring"]) > :first-child{overflow:hidden}
      [data-testid="holiday-snow-overlay"]{contain:layout style}
      @container input-footer (max-width: 500px){
        [data-testid="agy-speed-stats-trigger"]{width:28px;min-width:28px;padding-inline:0;gap:0;justify-content:center}
        [data-testid="agy-speed-stats-trigger"] .agy-composer-label{display:none}
      }
      @container input-footer (max-width: 400px){
        [data-testid="agy-context-ring-trigger"]{width:28px;min-width:28px;padding-inline:0;gap:0;justify-content:center}
        [data-testid="agy-context-ring-trigger"] .agy-composer-label{display:none}
      }
      @container input-footer (max-width: 240px){
        [data-testid="agy-speed-stats-trigger"]{display:none}
      }
      .agy-ctx-seg{transition:opacity 140ms ease,filter 140ms ease;cursor:pointer}
      .agy-ctx-seg[data-active="true"]{filter:brightness(1.14)}
      .agy-ctx-seg[data-dimmed="true"]{opacity:.32}
      .agy-ctx-row{border-radius:6px;padding:4px 6px;margin-inline:-6px;transition:background-color 120ms ease,opacity 140ms ease;cursor:default}
      .agy-ctx-row:hover,.agy-ctx-row[data-active="true"]{background:color-mix(in srgb,var(--foreground) 6%,transparent)}
      .agy-ctx-row[data-dimmed="true"]{opacity:.46}
      .agy-ctx-row-expandable{cursor:pointer;border:0;background:transparent;font:inherit;width:calc(100% + 12px);text-align:left}
      .agy-ctx-row-expandable:focus-visible{outline:none;box-shadow:inset 0 0 0 1.5px var(--border)}
      .agy-ctx-chevron{display:inline-flex;align-items:center;justify-content:center;width:12px;height:12px;flex-shrink:0;color:var(--muted-foreground);opacity:.72;transition:transform 140ms ease,opacity 140ms ease}
      .agy-ctx-row-expandable:hover .agy-ctx-chevron,.agy-ctx-row-expandable[aria-expanded="true"] .agy-ctx-chevron{opacity:1;color:var(--foreground)}
      .agy-ctx-row-expandable[aria-expanded="true"] .agy-ctx-chevron{transform:rotate(90deg)}
      .agy-ctx-children{margin:1px 0 4px 4px;padding-left:14px;border-left:1px solid color-mix(in srgb,var(--border) 85%,transparent)}
      .agy-ctx-child-row{padding:2px 0;font-size:11px;line-height:1.35}
      .agy-step-cache-bar{display:flex;height:6px;gap:2px;border-radius:9999px;overflow:hidden;background:var(--secondary);margin-bottom:6px}
      .agy-step-cache-seg{height:100%;transition:width 220ms ease}
      .agy-spark-card{margin:4px 8px 6px;padding:8px 10px 7px;border-radius:8px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 45%,transparent);display:flex;flex-direction:column;gap:5px}
      .agy-spark-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11px;line-height:1.35;font-variant-numeric:tabular-nums;min-height:15px}
      .agy-spark-title{color:var(--muted-foreground);white-space:nowrap;flex-shrink:0}
      .agy-spark-val{color:var(--foreground);font-weight:var(--agy-fw-semibold,600);white-space:nowrap;flex-shrink:0}
      .agy-spark-speed-val{color:var(--primary);font-weight:var(--agy-fw-semibold,600);white-space:nowrap;flex-shrink:0}
      .agy-spark-cache-val{color:var(--success);font-weight:var(--agy-fw-semibold,600);white-space:nowrap;flex-shrink:0}
      .agy-spark-meta{color:var(--muted-foreground);flex:1 1 auto;min-width:0;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .agy-spark-legend{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:3px 8px;font-size:10px;line-height:1.2;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .agy-spark-legend-item{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
      .agy-spark-legend-swatch{width:8px;height:2.5px;border-radius:9999px;flex-shrink:0}
      .agy-spark-detail{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:18px;padding-top:4px;border-top:1px solid color-mix(in srgb,var(--border) 75%,transparent);font-size:10px;line-height:1.3;color:var(--muted-foreground);font-variant-numeric:tabular-nums;min-width:0}
      .agy-spark-detail[data-active="true"]{color:var(--secondary-foreground)}
      .agy-spark-detail-left{display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden}
      .agy-spark-detail-right{display:inline-flex;align-items:center;gap:4px;flex-shrink:0}
      .agy-spark-detail-item{display:inline-flex;align-items:center;gap:3px;white-space:nowrap;flex-shrink:0}
      .agy-spark-tag{display:inline-flex;align-items:center;padding:0 4px;border-radius:4px;background:color-mix(in srgb,var(--foreground) 7%,transparent);color:var(--secondary-foreground);font-size:9.5px;line-height:1.45;white-space:nowrap}
      .agy-spark-tag[data-tone="warn"]{background:color-mix(in srgb,var(--warning) 16%,transparent);color:var(--warning)}
      .agy-stats-models-toggle{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:12px;cursor:pointer;text-align:left;transition:background-color 120ms ease,color 120ms ease}
      .agy-stats-models-toggle:hover{background:color-mix(in srgb,var(--foreground) 6%,transparent);color:var(--foreground)}
      .agy-stats-models-toggle:focus-visible{outline:none;box-shadow:inset 0 0 0 1.5px var(--border)}
      .agy-stats-models-toggle[aria-expanded="true"] .agy-ctx-chevron{transform:rotate(90deg);opacity:1;color:var(--foreground)}
      .agy-stats-models-list{display:flex;flex-direction:column;padding-bottom:2px}
      .agy-stats-model-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:3px 8px 3px 16px;font-variant-numeric:tabular-nums;min-width:0}
      @media(prefers-reduced-motion:reduce){.agy-ctx-seg,.agy-ctx-row,.agy-ctx-chevron,.agy-step-cache-seg,.agy-stats-models-toggle{transition:none}}
      .pt-tip-pop{position:fixed;top:0;left:0;z-index:99999;width:max-content;max-width:min(360px,calc(100vw - 20px));max-height:min(240px,calc(100vh - 20px));padding:7px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--foreground) 10%,var(--border));background:var(--card);color:var(--foreground);font-size:12px;line-height:1.45;font-weight:var(--agy-fw-normal,400);white-space:pre-line;overflow:hidden;overflow-wrap:anywhere;word-break:break-word;pointer-events:none;visibility:hidden;opacity:0;transform:translate3d(0,2px,0) scale(.985);transition:opacity 110ms ease,transform 110ms cubic-bezier(.16,1,.3,1);box-shadow:0 8px 22px rgba(0,0,0,.12),0 2px 6px rgba(0,0,0,.06)}
      .dark .pt-tip-pop{background:color-mix(in srgb,var(--card) 92%,var(--background));border-color:color-mix(in srgb,var(--foreground) 14%,var(--border));box-shadow:0 12px 30px rgba(0,0,0,.42),0 2px 8px rgba(0,0,0,.22)}
      .pt-tip-pop[data-open=true]{visibility:visible;opacity:1;transform:translate3d(0,0,0) scale(1)}
      .pt-tip-pop[data-mono=true]{font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;line-height:1.45}
      .pt-tip-pop-body{display:-webkit-box;-webkit-line-clamp:10;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
      @media(prefers-reduced-motion:reduce){.pt-tip-pop{transition:none}}
      [data-agy-modal-root] {
        -webkit-app-region: no-drag;
        app-region: no-drag;
      }
      html[data-agy-linux-viewport],
      html[data-agy-linux-viewport] body,
      html[data-agy-linux-viewport] #root > :first-child {
        width: var(--agy-viewport-width, 100vw) !important;
        max-width: var(--agy-viewport-width, 100vw) !important;
        height: var(--agy-viewport-height, 100vh) !important;
        max-height: var(--agy-viewport-height, 100vh) !important;
      }
      html[data-agy-linux-viewport],
      html[data-agy-linux-viewport] body {
        overflow: hidden !important;
      }
      html[data-agy-linux-viewport] .toast-viewport {
        right: calc(var(--agy-viewport-excess-w, 0px) + 0.75rem) !important;
        bottom: calc(var(--agy-viewport-excess-h, 0px) + 0.75rem) !important;
      }
      html[data-agy-linux-viewport] [data-agy-ov-floating] {
        max-block-size: calc(var(--agy-viewport-height, 100vh) - var(--pt-ov-top, 72px) - 16px) !important;
      }
      html[data-agy-linux-viewport] .pt-tip-pop {
        max-width: min(360px, calc(var(--agy-viewport-width, 100vw) - 20px)) !important;
        max-height: min(240px, calc(var(--agy-viewport-height, 100vh) - 20px)) !important;
      }
      html[data-agy-linux-viewport] .pt-qp-pop {
        max-width: calc(var(--agy-viewport-width, 100vw) - 24px) !important;
        height: clamp(420px, calc(var(--agy-viewport-height, 100vh) * 0.76), 760px) !important;
        max-height: calc(var(--agy-viewport-height, 100vh) - 84px) !important;
      }
    `;
    document.head.append(densityStyle);
    const fontSizeStyle = document.createElement('style');
    fontSizeStyle.id = 'agy-tools-font-size';
    fontSizeStyle.textContent = buildFontSizeCss(options.fontSize);
    document.head.append(fontSizeStyle);
    function applyFontSize(next) {
      const px = resolveFontSize(next?.fontSize);
      document.documentElement.setAttribute?.('data-agy-font-size', String(px));
      fontSizeStyle.textContent = buildFontSizeCss(px);
    }
    applyFontSize(options);
    try {
      document.querySelector?.('#agy-tools-theme')?.remove?.();
      document.documentElement?.removeAttribute?.('data-agy-theme');
      for (const el of document.querySelectorAll?.('[data-agy-theme-surface]') || []) el?.removeAttribute?.('data-agy-theme-surface');
    } catch {}
    const isHostPlatform = (target, match) => {
      if (typeof globalThis.__agyPlatform === 'string' && globalThis.__agyPlatform) return globalThis.__agyPlatform === target;
      const raw = typeof navigator === 'object' ? (navigator.platform || navigator.userAgent || '') : '';
      return match(raw);
    };
    const isLinuxHost = () => isHostPlatform('linux', raw => /Linux/i.test(raw) && !/Android/i.test(raw));
    const createLinuxViewportGuard = () => {
      if (typeof window === 'undefined' || typeof Object?.getOwnPropertyDescriptor !== 'function') return null;
      if (globalThis.__agyLinuxViewportState) return globalThis.__agyLinuxViewportState;
      const elProto = typeof Element !== 'undefined' ? Element.prototype : null;
      const vvProto = typeof VisualViewport !== 'undefined' ? VisualViewport.prototype : null;
      const state = { excessW: 0, excessH: 0, outerW: 0, outerH: 0, patched: false };
      const specs = [
        [window, 'innerWidth', 'W', () => true, 0],
        [window, 'innerHeight', 'H', () => true, 0],
        ...(elProto ? [
          [elProto, 'clientWidth', 'W', self => self === document?.documentElement || self === document?.body, 0],
          [elProto, 'clientHeight', 'H', self => self === document?.documentElement || self === document?.body, 0]
        ] : []),
        ...(vvProto ? [
          [vvProto, 'width', 'W', self => self === window.visualViewport, 1],
          [vvProto, 'height', 'H', self => self === window.visualViewport, 1]
        ] : [])
      ].map(([target, prop, axis, match, scaled]) => ({
        target, prop, axis, match, scaled,
        desc: Object.getOwnPropertyDescriptor(target, prop)
      }));
      state.rawW = () => (specs[0].desc?.get ? specs[0].desc.get.call(window) : window.innerWidth);
      state.rawH = () => (specs[1].desc?.get ? specs[1].desc.get.call(window) : window.innerHeight);
      // Base UI / Floating UI computes portal bounds from visualViewport and documentElement.client*;
      // clamp those layout-viewport getters only on Linux when Electron X11 overstates inner > outer.
      state.apply = () => {
        if (state.patched) return;
        try {
          for (const { target, prop, axis, match, scaled, desc } of specs) {
            if (!desc?.configurable || typeof desc.get !== 'function') continue;
            Object.defineProperty(target, prop, {
              configurable: true,
              enumerable: desc.enumerable,
              get() {
                const v = desc.get.call(this ?? window);
                const excess = axis === 'W' ? state.excessW : state.excessH;
                const outer = axis === 'W' ? state.outerW : state.outerH;
                if (excess > 0 && outer > 0 && match(this)) {
                  return Math.min(v, scaled ? outer / (this.scale || 1) : outer);
                }
                return v;
              }
            });
          }
          state.patched = true;
        } catch {}
      };
      state.restore = () => {
        if (!state.patched) return;
        try {
          for (const { target, prop, desc } of specs) {
            if (desc?.configurable) Object.defineProperty(target, prop, desc);
          }
        } catch {}
        state.patched = false;
        state.excessW = 0;
        state.excessH = 0;
      };
      globalThis.__agyLinuxViewportState = state;
      return state;
    };
    const clearViewportProps = docEl => {
      docEl.removeAttribute?.('data-agy-linux-viewport');
      docEl.style?.removeProperty?.('--agy-viewport-width');
      docEl.style?.removeProperty?.('--agy-viewport-height');
      docEl.style?.removeProperty?.('--agy-viewport-excess-w');
      docEl.style?.removeProperty?.('--agy-viewport-excess-h');
    };
    const syncViewportBounds = () => {
      if (typeof window === 'undefined' || !document?.documentElement) return;
      const docEl = document.documentElement;
      if (!isLinuxHost() || options.enabled === false) {
        globalThis.__agyLinuxViewportState?.restore?.();
        clearViewportProps(docEl);
        return;
      }
      const vpState = createLinuxViewportGuard();
      const rawInnerH = vpState ? vpState.rawH() : window.innerHeight;
      const rawInnerW = vpState ? vpState.rawW() : window.innerWidth;
      const outerH = window.outerHeight;
      const outerW = window.outerWidth;
      const ratioW = outerW > 0 ? rawInnerW / outerW : 0;
      const ratioH = outerH > 0 ? rawInnerH / outerH : 0;
      const isLikelyZoomOut = ratioW >= 1.08 && ratioH >= 1.08 && Math.abs(ratioW - ratioH) <= 0.03;
      const excessH = !isLikelyZoomOut && rawInnerH > outerH && outerH > 0 ? rawInnerH - outerH : 0;
      const excessW = !isLikelyZoomOut && rawInnerW > outerW && outerW > 0 ? rawInnerW - outerW : 0;
      if (vpState) {
        vpState.excessW = excessW;
        vpState.excessH = excessH;
        vpState.outerW = outerW;
        vpState.outerH = outerH;
      }
      if (excessH > 0 || excessW > 0) {
        vpState?.apply?.();
        docEl.setAttribute?.('data-agy-linux-viewport', '');
        docEl.style?.setProperty?.('--agy-viewport-width', `${outerW}px`);
        docEl.style?.setProperty?.('--agy-viewport-height', `${outerH}px`);
        docEl.style?.setProperty?.('--agy-viewport-excess-w', `${excessW}px`);
        docEl.style?.setProperty?.('--agy-viewport-excess-h', `${excessH}px`);
      } else {
        vpState?.restore?.();
        clearViewportProps(docEl);
      }
    };
    syncViewportBounds();
    let restorePromotedNativeTitles = () => {};
    let prunePromotedNativeTitles = () => {};
    let refreshActiveNativeTip = () => {};
    function installThemeTooltips(doc, signal) {
      if (!doc || typeof doc.addEventListener !== 'function') return;
      let pop = null, body = null, activeTarget = null, activeViaFocus = false, showTimer = 0, lastHideAt = 0, describedTarget = null, moveGuardAttached = false;
      const promotedNativeTitles = new Set();
      const TIP_ID = 'agy-pt-tip-pop';
      const prunePromoted = () => {
        for (const host of promotedNativeTitles) {
          if (!host || host.isConnected === false) promotedNativeTitles.delete(host);
        }
      };
      prunePromotedNativeTitles = prunePromoted;
      const restoreNativeTitle = host => {
        if (!host) return;
        try {
          const orig = host.getAttribute?.('data-agy-native-title');
          if (orig != null) host.setAttribute?.('title', orig);
          host.removeAttribute?.('data-agy-native-title');
          host.removeAttribute?.('data-pt-tip');
          host.removeAttribute?.('data-pt-tip-place');
        } catch {}
        promotedNativeTitles.delete(host);
      };
      const translateNativeTip = (origTip, el) => {
        if (!origTip) return '';
        if (options.enabled === false || options.localizeHostUi === false) return origTip;
        const lang = 'zh-CN';
        try {
          const hit = typeof globalThis.__agyI18n?.tAttr === 'function'
            ? globalThis.__agyI18n.tAttr(el, origTip, lang)
            : globalThis.__agyI18n?.t?.(origTip, lang);
          if (hit && hit !== origTip) return hit;
        } catch {}
        return origTip;
      };
      const promoteOverviewTitle = node => {
        if (!options.enabled) return null;
        prunePromoted();
        const el = node && typeof node.closest === 'function' ? node : node?.parentElement;
        if (!el || typeof el.closest !== 'function') return null;
        let candidate = null;
        try {
          candidate = el.closest('[data-testid="overview-panel"] [title], [data-testid="overview-panel-host-overlay"] [title]');
        } catch {
          candidate = null;
        }
        if (!candidate || candidate.closest?.('[data-agy-powertools-root],[data-agy-ext-root]')) return null;
        const origAttr = String(candidate.getAttribute?.('data-agy-original-title') || '').trim();
        const raw = origAttr || String(candidate.getAttribute?.('title') || '').trim();
        if (!raw) return null;
        candidate.setAttribute?.('data-agy-native-title', raw);
        candidate.removeAttribute?.('title');
        candidate.removeAttribute?.('data-agy-original-title');
        candidate.setAttribute?.('data-pt-tip', raw);
        if (!candidate.hasAttribute?.('data-pt-tip-place')) {
          candidate.setAttribute?.('data-pt-tip-place', 'left');
        }
        promotedNativeTitles.add(candidate);
        return candidate;
      };
      const removeStalePops = keep => {
        if (typeof doc.querySelectorAll !== 'function') return;
        try {
          for (const stale of [...doc.querySelectorAll(`#${TIP_ID}`)]) {
            if (stale && stale !== keep) stale.remove?.();
          }
        } catch {}
      };
      const ensurePop = () => {
        if (pop && pop.isConnected) {
          removeStalePops(pop);
          return pop;
        }
        removeStalePops(null);
        if (!doc.body || typeof doc.createElement !== 'function') return null;
        pop = doc.createElement('div');
        pop.id = TIP_ID;
        pop.className = 'pt-tip-pop';
        pop.setAttribute('role', 'tooltip');
        pop.setAttribute('aria-hidden', 'true');
        pop.dataset.open = 'false';
        body = doc.createElement('div');
        body.className = 'pt-tip-pop-body';
        pop.append(body);
        doc.body.append(pop);
        return pop;
      };
      const clearTimer = () => { if (showTimer) { clearTimeout(showTimer); showTimer = 0; } };
      const detachAria = () => {
        if (!describedTarget) return;
        try {
          if (describedTarget.getAttribute?.('aria-describedby') === TIP_ID) describedTarget.removeAttribute?.('aria-describedby');
        } catch {}
        describedTarget = null;
      };
      const isPointOutsideTarget = (target, x, y, tol = 2) => {
        if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return false;
        if (typeof target?.getBoundingClientRect !== 'function') return false;
        const rect = target.getBoundingClientRect();
        if (!rect) return false;
        if (!rect.width && !rect.height) return true;
        return x < rect.left - tol || x > rect.right + tol || y < rect.top - tol || y > rect.bottom + tol;
      };
      const onActivePointerMove = e => {
        if (!activeTarget) { detachMoveGuard(); return; }
        if (activeTarget.isConnected === false) { hide(true); return; }
        const x = e?.clientX;
        const y = e?.clientY;
        if (
          typeof x === 'number' && typeof y === 'number' &&
          Number.isFinite(x) && Number.isFinite(y) &&
          isPointOutsideTarget(activeTarget, x, y, 2) &&
          e?.target !== activeTarget &&
          !activeTarget.contains?.(e?.target) &&
          findHost(e?.target) !== activeTarget
        ) {
          hide(true);
        }
      };
      const attachMoveGuard = () => {
        if (moveGuardAttached || signal?.aborted) return;
        moveGuardAttached = true;
        doc.addEventListener('pointermove', onActivePointerMove, { capture: true, passive: true, signal });
      };
      const detachMoveGuard = () => {
        if (!moveGuardAttached) return;
        moveGuardAttached = false;
        doc.removeEventListener?.('pointermove', onActivePointerMove, { capture: true });
      };
      const hide = (recordWarm = true) => {
        clearTimer();
        detachMoveGuard();
        detachAria();
        const wasOpen = pop?.dataset?.open === 'true';
        if (wasOpen && recordWarm) lastHideAt = Date.now();
        if (pop) {
          pop.dataset.open = 'false';
          pop.setAttribute('aria-hidden', 'true');
        }
        activeTarget = null;
        activeViaFocus = false;
        prunePromoted();
      };
      const restoreAllPromotedNativeTitles = () => {
        if (activeTarget && promotedNativeTitles.has(activeTarget)) hide(false);
        for (const host of [...promotedNativeTitles]) {
          if (!host || host.isConnected === false) {
            promotedNativeTitles.delete(host);
            continue;
          }
          restoreNativeTitle(host);
        }
        promotedNativeTitles.clear();
      };
      restorePromotedNativeTitles = restoreAllPromotedNativeTitles;
      refreshActiveNativeTip = () => {
        if (!activeTarget || activeTarget.isConnected === false) return;
        if (pop?.dataset?.open !== 'true' || !body) return;
        if (!activeTarget.hasAttribute?.('data-agy-native-title')) return;
        const origTip = String(activeTarget.getAttribute('data-agy-native-title') || '').trim();
        const textVal = origTip ? translateNativeTip(origTip, activeTarget) : '';
        if (!textVal) { hide(false); return; }
        if (body.textContent !== textVal) {
          body.textContent = textVal;
          position(activeTarget);
        }
      };
      const position = target => {
        if (!pop || !target || typeof target.getBoundingClientRect !== 'function') return;
        const rect = target.getBoundingClientRect();
        if (!rect || (!rect.width && !rect.height)) return;
        const vw = Math.max(240, Number(globalThis.innerWidth) || doc.documentElement?.clientWidth || 1280);
        const vh = Math.max(180, Number(globalThis.innerHeight) || doc.documentElement?.clientHeight || 800);
        const pr = typeof pop.getBoundingClientRect === 'function' ? pop.getBoundingClientRect() : null;
        const pw = Math.max(24, pr?.width || pop.offsetWidth || 180);
        const ph = Math.max(20, pr?.height || pop.offsetHeight || 28);
        const gap = 8, pad = 10;
        const pref = target.getAttribute?.('data-pt-tip-place') || 'top';
        let left = rect.left + (rect.width - pw) / 2;
        let top = rect.top - ph - gap;
        if (pref === 'right') {
          left = rect.right + gap;
          top = rect.top + (rect.height - ph) / 2;
          if (left + pw > vw - pad && rect.left - pw - gap >= pad) left = rect.left - pw - gap;
        } else if (pref === 'left') {
          left = rect.left - pw - gap;
          top = rect.top + (rect.height - ph) / 2;
          if (left < pad && rect.right + pw + gap <= vw - pad) left = rect.right + gap;
        } else if (pref === 'bottom') {
          top = rect.bottom + gap;
          if (top + ph > vh - pad && rect.top - ph - gap >= pad) top = rect.top - ph - gap;
        } else {
          if (top < pad && rect.bottom + ph + gap <= vh - pad) top = rect.bottom + gap;
        }
        left = Math.max(pad, Math.min(vw - pw - pad, left));
        top = Math.max(pad, Math.min(vh - ph - pad, top));
        if (pop.style) {
          pop.style.left = `${Math.round(left)}px`;
          pop.style.top = `${Math.round(top)}px`;
        }
      };
      const isPointerStillHovering = target => (
        typeof target?.matches === 'function'
          ? (() => { try { return Boolean(target.matches(':hover')); } catch { return true; } })()
          : true
      );
      const showNow = target => {
        if (!target || target.isConnected === false) { hide(false); return; }
        const rawTip = String(target.getAttribute?.('data-pt-tip') || '').trim();
        const origTip = target.hasAttribute?.('data-agy-native-title')
          ? String(target.getAttribute('data-agy-native-title') || '').trim()
          : '';
        const textVal = origTip ? translateNativeTip(origTip, target) : rawTip;
        if (!textVal) { hide(false); return; }
        const el = ensurePop();
        if (!el || !body) return;
        activeTarget = target;
        attachMoveGuard();
        body.textContent = textVal;
        if (target.getAttribute?.('data-pt-tip-mono') === 'true') el.dataset.mono = 'true';
        else delete el.dataset.mono;
        el.setAttribute('aria-hidden', 'false');
        position(target);
        el.dataset.open = 'true';
        detachAria();
        if (!target.getAttribute?.('aria-describedby')) {
          try { target.setAttribute?.('aria-describedby', TIP_ID); describedTarget = target; } catch {}
        }
      };
      const scheduleShow = (target, immediate = false, viaFocus = false) => {
        if (!target) return;
        const textVal = String(target.getAttribute?.('data-pt-tip') || '').trim();
        if (!textVal) { if (activeTarget === target) hide(false); return; }
        clearTimer();
        activeTarget = target;
        activeViaFocus = Boolean(viaFocus);
        attachMoveGuard();
        const warm = pop?.dataset?.open === 'true' || (Date.now() - lastHideAt) < 360;
        if (immediate || warm) { showNow(target); return; }
        showTimer = setTimeout(() => {
          showTimer = 0;
          if (activeTarget !== target || target.isConnected === false) {
            if (activeTarget === target) hide(false);
            return;
          }
          if (!activeViaFocus && !isPointerStillHovering(target)) {
            hide(false);
            return;
          }
          showNow(target);
        }, 180);
      };
      const findHost = node => {
        const promoted = promoteOverviewTitle(node);
        if (promoted) return promoted;
        const el = node && typeof node.closest === 'function' ? node : node?.parentElement;
        if (!el || typeof el.closest !== 'function') return null;
        const host = el.closest('[data-pt-tip]');
        return host && String(host.getAttribute?.('data-pt-tip') || '').trim() ? host : null;
      };
      doc.addEventListener('pointerover', e => {
        const host = findHost(e?.target);
        if (!host) { if (activeTarget) hide(true); return; }
        if (host === activeTarget && (pop?.dataset?.open === 'true' || showTimer)) return;
        scheduleShow(host, false, false);
      }, { signal, capture: true });
      doc.addEventListener('pointerout', e => {
        if (!activeTarget) return;
        const nextHost = findHost(e?.relatedTarget);
        if (nextHost === activeTarget) return;
        if (nextHost) { scheduleShow(nextHost, true, false); return; }
        hide(true);
      }, { signal, capture: true });
      const isKeyboardFocus = (target, host) => {
        const el = target && typeof target.matches === 'function'
          ? target
          : (host && typeof host.matches === 'function' ? host : null);
        if (!el) return true;
        try { return Boolean(el.matches(':focus-visible')); } catch { return true; }
      };
      doc.addEventListener('focusin', e => {
        if (e?.target && typeof e.target.matches === 'function') {
          try { if (!e.target.matches(':focus-visible')) return; } catch {}
        }
        const host = findHost(e?.target);
        if (!host) return;
        if (!isKeyboardFocus(e?.target, host)) return;
        scheduleShow(host, true, true);
      }, { signal, capture: true });
      doc.addEventListener('focusout', e => {
        if (!activeTarget) return;
        const nextHost = findHost(e?.relatedTarget);
        if (nextHost && nextHost !== activeTarget && isKeyboardFocus(e?.relatedTarget, nextHost)) { scheduleShow(nextHost, true, true); return; }
        hide(false);
      }, { signal, capture: true });
      doc.addEventListener('pointerdown', () => hide(false), { signal, capture: true });
      doc.addEventListener('pointercancel', () => { if (activeTarget) hide(false); }, { signal, capture: true });
      doc.documentElement?.addEventListener?.('pointerleave', () => { if (activeTarget) hide(false); }, { signal });
      doc.documentElement?.addEventListener?.('mouseleave', () => { if (activeTarget) hide(false); }, { signal });
      doc.addEventListener('visibilitychange', () => { if (doc.hidden && activeTarget) hide(false); }, { signal });
      doc.addEventListener('scroll', () => { if (activeTarget) hide(false); }, { signal, capture: true, passive: true });
      doc.addEventListener('keydown', e => { if (e?.key === 'Escape' && activeTarget) hide(false); }, { signal, capture: true });
      if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('blur', () => hide(false), { signal });
        globalThis.addEventListener('resize', () => { if (activeTarget && pop?.dataset?.open === 'true') position(activeTarget); }, { signal });
      }
      signal?.addEventListener?.('abort', () => {
        refreshActiveNativeTip = () => {};
        restoreAllPromotedNativeTitles();
        hide(false);
        pop?.remove?.();
        pop = null;
        body = null;
      }, { once: true });
    }
    installThemeTooltips(document, signalController.signal);
    const requestTimeoutMs = method => {
      if (method === 'dashboard') return 30000;
      return 10000;
    };
    const windowStartedAtMs = Number.isFinite(globalThis.performance?.timeOrigin) ? Math.floor(globalThis.performance.timeOrigin) : Date.now();
    const MAX_RECEIVE_CHUNKS = 512;
    const receiveChunks = new Map();
    const request = (method, payload, timeoutMs) => new Promise((resolve, reject) => {
      const host = method === 'file.savePastedText' ? globalThis.__agyPowertoolsPasteHost : globalThis.__agyPowertoolsHost;
      if (typeof host !== 'function') throw new Error(t('连接中断'));
      const id = ++sequence;
      const effectiveTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : requestTimeoutMs(method);
      const timer = setTimeout(() => { pending.delete(id); receiveChunks.delete(id); reject(new Error(t('连接中断'))); }, effectiveTimeout);
      pending.set(id, { resolve, reject, timer });
      try {
        host(JSON.stringify({ ...payload, windowStartedAtMs, id, method }));
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        receiveChunks.delete(id);
        reject(error);
      }
    });
    globalThis.__agyPowertoolsReceive = (id, reply) => {
      receiveChunks.delete(id);
      const entry = pending.get(id); if (!entry) return;
      clearTimeout(entry.timer); pending.delete(id);
      if (reply?.error && reply.ok !== false && typeof reply.status !== 'string') {
        const err = new Error(reply.error);
        if (reply.errorCode) err.code = reply.errorCode;
        entry.reject(err);
      } else {
        entry.resolve(reply);
      }
    };
    globalThis.__agyPowertoolsReceiveChunk = (id, index, total, chunk) => {
      if (index < 0 || !pending.has(id)) {
        receiveChunks.delete(id);
        return 'abort';
      }
      if (!Number.isInteger(index) || !Number.isInteger(total) || total <= 0 || total > MAX_RECEIVE_CHUNKS || index >= total || typeof chunk !== 'string') {
        receiveChunks.delete(id);
        globalThis.__agyPowertoolsReceive?.(id, { error: t('连接中断') });
        return 'abort';
      }
      let slot = receiveChunks.get(id);
      if (!slot || slot.total !== total) {
        slot = { total, received: 0, parts: new Array(total) };
        receiveChunks.set(id, slot);
      }
      if (slot.parts[index] === undefined) slot.received += 1;
      slot.parts[index] = chunk;
      if (slot.received < slot.total) return 'ok';
      receiveChunks.delete(id);
      const joined = slot.parts.join('');
      slot.parts.length = 0;
      let parsed;
      try {
        parsed = JSON.parse(joined);
      } catch {
        globalThis.__agyPowertoolsReceive?.(id, { error: t('连接中断') });
        return 'abort';
      }
      globalThis.__agyPowertoolsReceive?.(id, parsed);
      return 'ok';
    };
    let settingsError = '';
    const resolveDisplayContextWindow = (cw = {}) => {
      const usedTokens = Number(cw?.usedTokens) || 0;
      const isOverCapacity = cw?.usedPercent == null && Number(cw?.reportedMaxTokens) > 0 && usedTokens > Number(cw.reportedMaxTokens);
      return { usedTokens, maxTokens: cw?.maxTokens ?? null, usedPercent: cw?.usedPercent ?? null, isOverCapacity, overTarget: false };
    };
    // 侧栏运行态与输入框流光都按 1 秒轮询兜底；设置一改就立刻同步，免得选完还要等一下才变。
    let composerBeamSync=()=>{}, sidebarMonitorSync=()=>{};
    const applyOptions=()=>{if(!options.enabled){restorePromotedNativeTitles();}else{prunePromotedNativeTitles();refreshActiveNativeTip();}try{sidebarMonitorSync();composerBeamSync();}catch{}};
    const changeSettings = async (patch, { throwOnError = false } = {}) => {
      try {
        const next = await request('settings.set', { settings: patch });
        if (next?.ok === false) throw new Error(next.error || 'settings.set failed');
        await acceptSettings(next);
        applyOptions(); settingsError='';
        mount();
        if (patch && patch.overviewQuota && !currentQuota() && options.enabled) {
          void refreshAccount(false).catch(() => {});
        }
      }
      catch(error){
        settingsError=error.message;
        if (throwOnError) { emit(); throw error; }
      }
      emit();
    };
    let loadingAccount = null;
    const ACCOUNT_POLL_MS = 60000;
    const ACCOUNT_FAIL_BACKOFF_MS = 10000;
    const TURN_FINISH_PASSIVE_MIN_GAP_MS = 15000;
    const MANUAL_FORCE_COOLDOWN_MS = 30000;
    let lastManualForceAt = -Infinity;
    function needsBackgroundQuotaSync() {
      if (!options.enabled) return false;
      const managementOpen = location.pathname === '/agy-tools';
      const quickPanelOpen = options.quickOverview && Boolean(document.querySelector('[data-testid="agy-titlebar-quick-trigger"][aria-expanded="true"]'));
      return Boolean(options.overviewQuota || managementOpen || quickPanelOpen);
    }
    const toResetMs = ts => ts && ts.seconds != null ? Number(ts.seconds) * 1000 + Math.floor((Number(ts.nanos) || 0) / 1e6) : null;
    const quotaEmail = value => String(value || '').trim().toLowerCase();
    function serializeQuotaGroups(rawGroups) {
      return (Array.isArray(rawGroups) ? rawGroups : [])
        .filter(g => g && typeof g === 'object')
        .map(g => ({
          displayName: typeof g.displayName === 'string' ? g.displayName : '',
          buckets: (Array.isArray(g.buckets) ? g.buckets : [])
            .filter(b => b && b.disabled !== true)
            .map(b => {
              const rawFrac = b.remaining?.case === 'remainingFraction' ? b.remaining.value : b.remainingFraction;
              const remainingFraction = typeof rawFrac === 'number' && Number.isFinite(rawFrac)
                ? Math.max(0, Math.min(1, rawFrac))
                : null;
              const rawResetMs = toResetMs(b.resetTime) ?? (Number.isFinite(b.resetTimeMs) ? b.resetTimeMs : null);
              const resetTimeMs = (remainingFraction != null && remainingFraction >= 1 && b.description === '') ? null : rawResetMs;
              return {
                bucketId: String(b.bucketId || ''),
                window: b.window === 'weekly' || /weekly/i.test(b.bucketId || '') ? 'weekly' : '5h',
                remainingFraction,
                resetTimeMs
              };
            })
        }));
    }
    function currentQuota() {
      if (!quotaSnapshot) return null;
      return quotaSnapshot.email === quotaEmail(adapter.capabilities?.()?.email) ? quotaSnapshot : null;
    }
    async function observeQuota(snapshot) {
      if (!snapshot?.response?.groups?.length || snapshot !== currentQuota()) return;
      const groups = serializeQuotaGroups(snapshot.response.groups);
      const reply = await request('quota.observe', { groups, accountKey: snapshot.accountKey });
      if (reply?.history && typeof reply.history === 'object') quotaHistoryCache = reply.history;
      if (reply?.snapshots && typeof reply.snapshots === 'object') quotaSnapshotsCache = reply.snapshots;
      if (reply?.estimates && !disposed && snapshot === currentQuota()) {
        snapshot.estimates = reply.estimates;
        emit();
      }
    }
    async function loadQuotaHistory() {
      if (disposed || !options.enabled) return null;
      if (loadingQuotaHistory) return loadingQuotaHistory;
      const promise = request('quota.history', {}).then(res => {
        if (disposed) return res;
        if (res?.history && typeof res.history === 'object') quotaHistoryCache = res.history;
        if (res?.snapshots && typeof res.snapshots === 'object') quotaSnapshotsCache = res.snapshots;
        emit();
        return res;
      }).catch(() => null).finally(() => {
        if (loadingQuotaHistory === promise) loadingQuotaHistory = null;
      });
      loadingQuotaHistory = promise;
      return promise;
    }
    function refreshAccount(force = false, { forceSource = 'manual' } = {}){
      if(disposed || (typeof adapter.service !== 'function' && typeof adapter.retrieveUserQuotaSummary !== 'function' && typeof adapter.cloudCodeService !== 'function'))return Promise.resolve({ ok: false, skipped: true });
      const nowMs = Date.now();
      const onCooldown = forceSource === 'manual' && nowMs - lastManualForceAt < MANUAL_FORCE_COOLDOWN_MS;
      const isForce = Boolean(force && !onCooldown);
      if(loadingAccount && !isForce)return loadingAccount;
      if (isForce && forceSource === 'manual') lastManualForceAt = nowMs;
      const seq = ++accountReqSeq;
      // The signed-in user comes from the native app's own auth state (adapter.capabilities().email).
      const cap = adapter.capabilities?.() || {};
      const email = quotaEmail(cap.email);
      const stale = () => seq !== accountReqSeq || disposed || email !== quotaEmail(adapter.capabilities?.()?.email);
      const staleResult = { ok: false, stale: true };
      const reqPromise = Promise.resolve()
        .then(() => {
          let svc = null;
          try { svc = typeof adapter.service === 'function' ? adapter.service() : null; } catch {}
          if (typeof svc?.retrieveUserQuotaSummary === 'function') {
            return svc.retrieveUserQuotaSummary(isForce ? { forceRefresh: true } : {});
          }
          if (typeof adapter.retrieveUserQuotaSummary === 'function') {
            return adapter.retrieveUserQuotaSummary(isForce ? { forceRefresh: true } : {});
          }
          const ccs = typeof adapter.cloudCodeService === 'function' ? adapter.cloudCodeService() : null;
          if (typeof ccs?.retrieveUserQuotaSummary === 'function') {
            return ccs.retrieveUserQuotaSummary(Boolean(isForce));
          }
          const mqData = adapter.store?.()?.getState?.()?.modelQuotaApi?.queries?.all?.data;
          if (mqData && Array.isArray(mqData.groups) && mqData.groups.length) {
            return { response: mqData };
          }
          throw new Error('Antigravity quota service is unavailable');
        })
        .then(async reply => {
          if (stale()) return staleResult;
          const fetchedAt = Date.now();
          const response = reply?.response || null;
          lastAccountAt = fetchedAt;
          lastAccountFailAt = 0;
          const snapshot = { response, fetchedAt, email, accountKey: email, estimates: [] };
          quotaSnapshot = snapshot;
          emit();
          await observeQuota(snapshot).catch(() => null);
          if (stale()) return staleResult;
          return { ok: true, estimates: snapshot.estimates };
        })
        .catch(err => {
          if (seq === accountReqSeq) lastAccountFailAt = Date.now();
          throw err;
        })
        .finally(() => {
          if (loadingAccount === reqPromise) loadingAccount = null;
        });
      loadingAccount = reqPromise;
      return reqPromise;
    }
    const openNativeSettings=()=>{document.querySelector('[data-testid="settings-button"]')?.click();};
    let managementNavigationRevision=0;
    const openManagementTab=tabName=>{requestedTab=tabName;managementNavigationRevision++;emit();void adapter.router?.()?.navigate?.({to:'/agy-tools'});};
    const consumeRequestedTab=()=>{const next=requestedTab;requestedTab='';return next;};
    const isTerminalExecReason=reason=>reason===2||[1,3,6,11].includes(reason);
    const isExecActive=ex=>Boolean(ex&&(ex.status===2||ex.status===4||(ex.status===1&&!isTerminalExecReason(ex.terminationReason)&&(ex.notFullyIdle||ex.activeSubagents?.length))));
    const isCurrentTurnRunning = () => {
      const cid = currentId();
      if (!cid) return false;
      const ex = adapter.executionState?.(cid);
      if (ex && (!ex.conversationId || ex.conversationId === cid)) return isExecActive(ex);
      const ids = adapter.runningConversationIds?.();
      return Array.isArray(ids) && ids.includes(cid);
    };
    const isTurnRunning=()=>isExecActive(adapter.executionState?.(currentId()))||((adapter.runningConversationIds?.()?.length||0)>0);
    const DASHBOARD_QUOTA_STALE_MS = 15000;
    const loadDashboard = (force = false, { refreshQuota = true, replacePending = false, skipKnownVersion = false } = {}) => {
      const isForce = Boolean(force);
      const nowMs = Date.now();
      const shouldForceQuota = Boolean(isForce);
      const shouldRefreshQuota = Boolean(isForce || !currentQuota() || nowMs - lastAccountAt > DASHBOARD_QUOTA_STALE_MS);
      if (options.enabled && refreshQuota && shouldRefreshQuota) {
        void refreshAccount(shouldForceQuota).catch(() => null);
      }
      if (!replacePending && loadingDashboard && (!isForce || loadingDashboardForce)) return loadingDashboard;
      const seq = ++dashboardReqSeq;
      const cap = adapter.capabilities?.() || {};
      const knownDataVersion = !isForce && !skipKnownVersion && Number.isInteger(dashboard?.dataVersion) && Array.isArray(dashboard?.requests)
        ? dashboard.dataVersion
        : undefined;
      const supportsCompactRows = typeof globalThis.__agyDashboard?.decodeCompactRows === 'function';
      const reqPromise = request('dashboard', {
        force: isForce,
        accountKey: cap.email || '',
        ...(supportsCompactRows ? { compactRows: true } : {}),
        ...(knownDataVersion != null ? { knownDataVersion } : {})
      }).then(rawData => {
        let data = rawData;
        if (data && (data.compactRequests || data.compactErrors)) {
          const decodeRows = globalThis.__agyDashboard?.decodeCompactRows;
          if (typeof decodeRows !== 'function') throw new Error(t('连接中断'));
          const { compactRequests, compactErrors, ...rest } = data;
          data = {
            ...rest,
            ...(compactRequests ? { requests: decodeRows(compactRequests) } : {}),
            ...(compactErrors ? { errors: decodeRows(compactErrors) } : {})
          };
        }
        if (seq === dashboardReqSeq) {
          if (data?.unchanged === true) {
            if (data?.dataVersion != null && dashboard?.dataVersion === data.dataVersion && Array.isArray(dashboard?.requests)) {
              const { unchanged: _omitUnchanged, ...meta } = data;
              dashboard = { ...meta, requests: dashboard.requests, errors: dashboard.errors, accountEmails: dashboard.accountEmails, days: dashboard.days };
            } else if (!skipKnownVersion) {
              return loadDashboard(isForce, { refreshQuota: false, replacePending: true, skipKnownVersion: true });
            } else {
              throw new Error(t('连接中断'));
            }
          } else {
            dashboard = data?.dataVersion != null && dashboard?.dataVersion === data.dataVersion && Array.isArray(dashboard?.requests)
              ? { ...data, requests: dashboard.requests, errors: dashboard.errors, accountEmails: dashboard.accountEmails, days: data.days ?? dashboard.days }
              : data;
          }
          if (data?.quotaHistory && typeof data.quotaHistory === 'object') quotaHistoryCache = data.quotaHistory;
          if (data?.quotaSnapshots && typeof data.quotaSnapshots === 'object') quotaSnapshotsCache = data.quotaSnapshots;
          emit();
        }
        return dashboard || data;
      }).finally(() => {
        if (loadingDashboard === reqPromise) {
          loadingDashboard = null;
          loadingDashboardForce = false;
        }
      });
      loadingDashboard = reqPromise;
      loadingDashboardForce = isForce;
      return reqPromise;
    };
    let updateInfo = null, updateChecking = false, updateTimer = null, updatePending = null;
    const loadUpdateStatus = (force = false) => {
      if (disposed) return Promise.resolve(updateInfo);
      if (updatePending && !force) return updatePending;
      if (force) { updateChecking = true; emit(); }
      const job = request('update.check', { force: force === true })
        .then(info => {
          if (disposed) return info;
          if (info && typeof info === 'object') updateInfo = info;
          return updateInfo;
        })
        .catch(() => updateInfo)
        .finally(() => {
          if (updatePending === job) updatePending = null;
          updateChecking = false;
          if (!disposed) emit();
        });
      updatePending = job;
      return job;
    };
    const dismissUpdate = ver => {
      const target = String(ver || updateInfo?.latestVersion || '').trim();
      if (updateInfo && target) {
        updateInfo = { ...updateInfo, dismissedVersion: target, dismissed: updateInfo.latestVersion === target && updateInfo.hasUpdate };
        emit();
      }
      return request('update.dismiss', { version: target })
        .then(info => {
          if (!disposed && info && typeof info === 'object') { updateInfo = info; emit(); }
          return updateInfo;
        })
        .catch(() => updateInfo);
    };
    const panelBindings = {
      ...(typeof k0 !== 'undefined' ? { k0 } : {}),
      ...(typeof HC !== 'undefined' ? { HC } : {}),
      ...(typeof IC !== 'undefined' ? { IC } : {}),
      ...(typeof JC !== 'undefined' ? { JC } : {}),
      ...(typeof Uy !== 'undefined' ? { Uy } : {}),
      ...(typeof dq !== 'undefined' ? { dq } : {}),
      ...(globalThis.__agyNativeBindings && typeof globalThis.__agyNativeBindings === 'object' ? globalThis.__agyNativeBindings : {})
    };
    const panels = globalThis.__agyPanels?.({ adapter, bindings: panelBindings, t, version, defaults, project:globalThis.__agyProject, platform:typeof globalThis.__agyPlatform==='string'?globalThis.__agyPlatform:'', state:()=>state||lastConversation, options:()=>options, account:()=>currentQuota()?.response||null, accountFetchedAt:()=>currentQuota()?.fetchedAt||null, quotaHistory:()=>quotaHistoryCache, quotaSnapshots:()=>quotaSnapshotsCache, loadQuotaHistory,
      currentState:()=>state?.conversationId===currentId()?state:null,
      dashboard:()=>dashboard, estimates:()=>currentQuota()?.estimates||[], capabilities:()=>adapter.capabilities?.(), settingsError:()=>settingsError, degraded:()=>Array.isArray(globalThis.__agyNativeDegraded)?globalThis.__agyNativeDegraded:[], clientWarning:()=>gate.warning, updateInfo:()=>updateInfo, updateChecking:()=>updateChecking, checkUpdate:(force=true)=>loadUpdateStatus(force), dismissUpdate, refreshState:refresh, change:changeSettings, request, loadDashboard,
      currentConversationId: () => currentId(),
      openNativeSettings, openManagementTab, consumeRequestedTab, managementNavigationRevision:()=>managementNavigationRevision, isTurnRunning, navigateTurn:turn=>adapter.navigateTurn?.(turn),
      subscribe:listener=>{listeners.add(listener);return()=>listeners.delete(listener);}, revision:()=>revision });
    const readSearchParam = (search, key) => {
      if (!search) return '';
      if (typeof search === 'object') return typeof search[key] === 'string' ? search[key] : '';
      const raw = String(search).replace(/^\?/, '');
      if (!raw) return '';
      for (const part of raw.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        const rawKey = eq >= 0 ? part.slice(0, eq) : part;
        let decodedKey = rawKey;
        try { decodedKey = decodeURIComponent(rawKey); } catch {}
        if (decodedKey !== key) continue;
        const rawVal = eq >= 0 ? part.slice(eq + 1) : '';
        try { return decodeURIComponent(rawVal); } catch { return rawVal; }
      }
      return '';
    };
    const parseConversationIdFromLocation = (pathname = '', search = '') => {
      if (typeof adapter.parseActiveConversationId === 'function') {
        return adapter.parseActiveConversationId(pathname, search);
      }
      const match = String(pathname || '').match(/^\/c\/([^/]+)/);
      let ids = [];
      if (match) {
        let decoded = match[1];
        try { decoded = decodeURIComponent(decoded); } catch {}
        ids = decoded.split('+').filter(Boolean);
      }
      if (!ids.length) {
        const rawCid = readSearchParam(search, 'cascadeId');
        if (rawCid) ids = rawCid.split('+').filter(Boolean);
      }
      const focused = String(readSearchParam(search, 'focused') || '').trim();
      const valid = id => Boolean(id && id !== '_new' && !id.startsWith('_view:'));
      if (focused && ids.includes(focused) && valid(focused)) return focused;
      return ids.find(valid) || '';
    };
    const currentId = () => parseConversationIdFromLocation(location.pathname, location.search);
    // 侧栏运行态与输入框流光各自维护 1 秒同步节拍；两者都只读适配器与自身 DOM，不改宿主状态。
    const sidebarMonitor = typeof createSidebarMonitor === 'function' ? createSidebarMonitor({
      adapter,
      options: () => options,
      activeId: () => currentId(),
      focused: () => (typeof document.hasFocus === 'function' ? document.hasFocus() : true)
    }) : null;
    const composerBeam = typeof createComposerBeam === 'function' ? createComposerBeam({
      adapter,
      options: () => options,
      activeId: () => currentId()
    }) : null;
    if (sidebarMonitor) sidebarMonitorSync = () => sidebarMonitor.sync?.();
    if (composerBeam) composerBeamSync = () => composerBeam.sync?.();
    const stateCache = new Map();
    const rememberState = (id, value) => {
      if (!id || !value) return;
      stateCache.delete(id);
      stateCache.set(id, value);
      if (stateCache.size > 32) stateCache.delete(stateCache.keys().next().value);
    };
    const composerConversationId = (model, card) =>
      adapter.composerCascadeId?.(model) || adapter.composerCascadeId?.(card) || currentId();
    const stateForConversation = cid =>
      !cid ? null : (cid === currentId() ? (state?.conversationId === cid ? state : (stateCache.get(cid) || null)) : (stateCache.get(cid) || null));
    const prefetching = new Set();
    const prefetchConversation = id => {
      if (!id || disposed || !options.enabled || prefetching.has(id) || stateCache.has(id)) return;
      prefetching.add(id);
      void request('state', { conversationId: id, execution: adapter.executionState?.(id) })
        .then(reply => {
          rememberState(id, reply);
          if (id === currentId() && state?.conversationId !== id) {
            state = reply; lastConversation = reply;
          }
          mount(); emit();
        })
        .catch(() => {})
        .finally(() => prefetching.delete(id));
    };
    let overviewSnapshot=null, overviewNavigation=null, mountedConversationId='', outlineReadyAt=0, outlineGraceTimer=null;
    const clearOutlineGraceTimer = () => { if (outlineGraceTimer) { clearTimeout(outlineGraceTimer); outlineGraceTimer = null; } };
    let outlineAttrObserver = null, outlineResizeObserver = null, observedNativeOutline = null, observedNativeOutlineParent = null, observedOutlineView = null;
    const nativeOutlineTipHosts = new Set();
    const clearNativeOutlineTips = () => {
      for (const btn of nativeOutlineTipHosts) {
        try {
          if (btn?.getAttribute?.('data-agy-native-outline-tip') === '1') {
            btn.removeAttribute?.('data-pt-tip');
            btn.removeAttribute?.('data-pt-tip-place');
            btn.removeAttribute?.('data-agy-native-outline-tip');
          }
        } catch {}
      }
      nativeOutlineTipHosts.clear();
    };
    const isNativeOutlineTooltipDisabled = (nav, btn) => Boolean(
      nav && (
        nav.classList?.contains?.('invisible') ||
        (typeof nav.className === 'string' && /(?:^|\s)invisible(?:\s|$)/.test(nav.className)) ||
        nav.getAttribute?.('data-fits') === 'false' ||
        btn?.hasAttribute?.('data-trigger-disabled')
      )
    );
    const resolveNativeOutlineButtonTip = (btn, idx, totalBtns, turns) => {
      const aria = String(btn?.getAttribute?.('aria-label') || '').trim();
      const testId = String(btn?.getAttribute?.('data-testid') || '').trim();
      const groupKey = String(btn?.getAttribute?.('data-group-key') || '').trim();
      const list = Array.isArray(turns) ? turns : [];
      if (testId === 'conversation-navigator-group' || groupKey.startsWith('chapter:')) {
        const startMatch = groupKey.match(/^chapter:(\d+)$/);
        const startStep = startMatch ? Number(startMatch[1]) : NaN;
        const matchedTurn = Number.isFinite(startStep)
          ? (list.find(item => item?.stepIndex === startStep) || list.find(item => Number.isFinite(item?.stepIndex) && item.stepIndex >= startStep))
          : null;
        const preview = String(matchedTurn?.promptTitle || '').trim();
        if (aria && preview && !aria.includes(preview)) return `${aria}\n${preview}`;
        return aria || (preview && matchedTurn ? `${matchedTurn.turnNumber}. ${preview}` : '');
      }
      const stepAttr = btn?.getAttribute?.('data-step-index') ?? btn?.getAttribute?.('data-step');
      const turnAttr = btn?.getAttribute?.('data-turn-number') ?? btn?.getAttribute?.('data-turn-index');
      let matchedTurn = null;
      if (stepAttr !== null && stepAttr !== undefined && stepAttr !== '') {
        const stepNum = Number(stepAttr);
        if (Number.isFinite(stepNum)) matchedTurn = list.find(item => item?.stepIndex === stepNum) || null;
      }
      if (!matchedTurn && turnAttr !== null && turnAttr !== undefined && turnAttr !== '') {
        const turnNum = Number(turnAttr);
        if (Number.isFinite(turnNum)) {
          matchedTurn = list.find(item => item?.turnNumber === turnNum) || list[turnNum] || null;
        }
      }
      if (!matchedTurn && list.length > 0 && totalBtns === list.length) {
        matchedTurn = list[idx] || null;
      }
      const promptTitle = String(matchedTurn?.promptTitle || '').trim();
      if (matchedTurn && promptTitle) {
        const genericAria = !aria || /^(?:turn|message|step|第)\s*\d+/i.test(aria);
        if (genericAria || aria.length < promptTitle.length) {
          return `${matchedTurn.turnNumber}. ${promptTitle}`;
        }
      }
      return aria || (matchedTurn && promptTitle ? `${matchedTurn.turnNumber}. ${promptTitle}` : '');
    };
    const syncNativeOutlineTips = (nativeOutline, turns) => {
      if (!options.enabled || !nativeOutline || nativeOutline.isConnected === false) {
        clearNativeOutlineTips();
        return;
      }
      const btns = typeof nativeOutline.querySelectorAll === 'function'
        ? [...nativeOutline.querySelectorAll('button,[role="button"]')]
        : [];
      const activeSet = new Set();
      for (let i = 0; i < btns.length; i++) {
        const btn = btns[i];
        if (!isNativeOutlineTooltipDisabled(nativeOutline, btn)) continue;
        const tip = resolveNativeOutlineButtonTip(btn, i, btns.length, turns);
        if (!tip) continue;
        if (btn.getAttribute?.('data-pt-tip') !== tip) btn.setAttribute?.('data-pt-tip', tip);
        if (btn.getAttribute?.('data-pt-tip-place') !== 'right') btn.setAttribute?.('data-pt-tip-place', 'right');
        if (btn.getAttribute?.('data-agy-native-outline-tip') !== '1') btn.setAttribute?.('data-agy-native-outline-tip', '1');
        nativeOutlineTipHosts.add(btn);
        activeSet.add(btn);
      }
      for (const prev of [...nativeOutlineTipHosts]) {
        if (activeSet.has(prev)) continue;
        try {
          if (prev?.getAttribute?.('data-agy-native-outline-tip') === '1') {
            prev.removeAttribute?.('data-pt-tip');
            prev.removeAttribute?.('data-pt-tip-place');
            prev.removeAttribute?.('data-agy-native-outline-tip');
          }
        } catch {}
        nativeOutlineTipHosts.delete(prev);
      }
    };
    const clearOutlineAttrObserver = () => {
      clearNativeOutlineTips();
      try { outlineAttrObserver?.disconnect?.(); } catch {}
      try { outlineResizeObserver?.disconnect?.(); } catch {}
      outlineAttrObserver = null;
      outlineResizeObserver = null;
      observedNativeOutline = null;
      observedNativeOutlineParent = null;
      observedOutlineView = null;
    };
    const isElementVisuallyHidden = el => {
      if (!el || el.isConnected === false) return true;
      if (el.hidden === true || el.hasAttribute?.('hidden') === true) return true;
      let style = null;
      try {
        style = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
      } catch {}
      const visibility = style?.visibility || el.style?.visibility || '';
      const display = style?.display || el.style?.display || '';
      const rawOpacity = (style?.opacity !== undefined && style.opacity !== '') ? style.opacity : el.style?.opacity;
      if (visibility === 'hidden' || visibility === 'collapse' || display === 'none') return true;
      if (!visibility && (el.classList?.contains?.('invisible') || (typeof el.className === 'string' && /(?:^|\s)invisible(?:\s|$)/.test(el.className)))) return true;
      if (!display && (el.classList?.contains?.('hidden') || (typeof el.className === 'string' && /(?:^|\s)hidden(?:\s|$)/.test(el.className)))) return true;
      if (rawOpacity !== undefined && rawOpacity !== null && String(rawOpacity).trim() !== '' && Number(rawOpacity) === 0) return true;
      if (display !== 'contents' && typeof el.getBoundingClientRect === 'function') {
        try {
          const rect = el.getBoundingClientRect();
          if (rect && Number.isFinite(rect.width) && Number.isFinite(rect.height) && (rect.width === 0 || rect.height === 0)) {
            return true;
          }
        } catch {}
      }
      return false;
    };
    const syncOutlineAttrObserver = (target, view) => {
      const next = (options.enabled && target) ? target : null;
      const nextParent = next?.parentElement && next.parentElement !== view && next.parentElement !== document.body && next.parentElement !== document.documentElement
        ? next.parentElement
        : null;
      const nextView = next && view ? view : null;
      if (observedNativeOutline === next && observedNativeOutlineParent === nextParent && observedOutlineView === nextView) return;
      clearOutlineAttrObserver();
      if (!next) return;
      if (typeof MutationObserver === 'function') {
        try {
          const obs = new MutationObserver(() => scheduleMount(40));
          obs.observe(next, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'data-fits', 'data-mode'], childList: true, subtree: true });
          if (nextParent) {
            try { obs.observe(nextParent, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] }); } catch {}
          }
          outlineAttrObserver = obs;
        } catch {}
      }
      if (typeof ResizeObserver === 'function') {
        try {
          const ro = new ResizeObserver(() => scheduleMount(80));
          ro.observe(next);
          if (nextView && nextView !== next) {
            try { ro.observe(nextView); } catch {}
          }
          outlineResizeObserver = ro;
        } catch {}
      }
      if (outlineAttrObserver || outlineResizeObserver) {
        observedNativeOutline = next;
        observedNativeOutlineParent = nextParent;
        observedOutlineView = nextView;
      }
    };
    const rememberOverview = event => {
      const link=event.target.closest?.('a[href^="/c/"]');
      if(!link||!options.enabled)return;
      const href = link.getAttribute('href') || '';
      const qIdx = href.indexOf('?');
      const nextId = parseConversationIdFromLocation(qIdx >= 0 ? href.slice(0, qIdx) : href, qIdx >= 0 ? href.slice(qIdx) : '');
      if(nextId&&event.type==='pointerdown')prefetchConversation(nextId);
      if(!options.keepOverviewOpen)return;
      const panel=adapter.overview?.();
      if(nextId&&nextId!==currentId()&&panel?.cascadeId===currentId()){
        // Capture before the native outside-click handler dismisses an overlay.
        // Preserve the pointerdown snapshot through the following click event.
        if(overviewNavigation?.id!==nextId)overviewNavigation={id:nextId,open:panel.isPanelVisible,at:Date.now()};
      }
    };
    document.addEventListener('pointerdown',rememberOverview,{capture:true,signal:signalController.signal});
    document.addEventListener('click',rememberOverview,{capture:true,signal:signalController.signal});
    let subscribedRouter = null, stopOverviewNavigation = null, stopResolvedNavigation = null;
    function ensureRouterSubscriptions() {
      if (disposed) return;
      const r = adapter.router?.();
      if (!r || typeof r.subscribe !== 'function' || r === subscribedRouter) return;
      try { stopOverviewNavigation?.(); } catch {}
      try { stopResolvedNavigation?.(); } catch {}
      subscribedRouter = r;
      stopOverviewNavigation = r.subscribe('onBeforeNavigate', event => {
        const id = parseConversationIdFromLocation(event.toLocation?.pathname, event.toLocation?.searchStr ?? event.toLocation?.search);
        if (id) prefetchConversation(id);
        if (!options.enabled || !options.keepOverviewOpen) return;
        const panel = adapter.overview?.();
        if (id && panel && panel.cascadeId !== id && !(overviewNavigation?.id === id && Date.now() - overviewNavigation.at < 5000)) {
          overviewNavigation = { id, open: panel.isPanelVisible, at: Date.now() };
        }
      });
      stopResolvedNavigation = r.subscribe('onResolved', () => {
        const id = currentId();
        const prevMounted = mountedConversationId;
        if (id && stateCache.has(id)) { state = stateCache.get(id); lastId = id; }
        mount();
        if (!busy || (id && activeRefreshId !== id) || prevMounted === id) void refresh();
      });
    }
    ensureRouterSubscriptions();
    let lastOverviewPinKey = '', lastOverviewPinAt = 0, overviewPinResizeTimer = null, lastOverviewPinResizeAt = 0, userClosedOverviewId = '';
    const clearOverviewPinResizeTimer = () => {
      if (overviewPinResizeTimer) { clearTimeout(overviewPinResizeTimer); overviewPinResizeTimer = null; }
    };
    document.addEventListener?.('click', e => {
      const toggleBtn = e?.target?.closest?.('[data-testid="toggle-overview-panel"]');
      if (!toggleBtn) return;
      const ov = adapter.overview?.();
      const cid = ov?.cascadeId || currentId() || '';
      if (!cid) return;
      if (ov?.isPanelVisible) userClosedOverviewId = cid;
      else if (userClosedOverviewId === cid) userClosedOverviewId = '';
    }, { capture: true, signal: signalController.signal });
    function syncOverviewPin(ovArg) {
      if (disposed || !options.enabled || !options.pinOverview) {
        lastOverviewPinKey = '';
        lastOverviewPinAt = 0;
        userClosedOverviewId = '';
        clearOverviewPinResizeTimer();
        return false;
      }
      const ov = ovArg || adapter.overview?.();
      if (!ov || !ov.cascadeId || ov.hostMounted === false || ov.presentation === 'dropdown' || ov.breakpoint !== 'small' || typeof ov.setBreakpoint !== 'function') {
        return false;
      }
      if (userClosedOverviewId && userClosedOverviewId === ov.cascadeId) return false;
      const now = Date.now();
      const pinKey = `${ov.cascadeId || ''}|${ov.breakpoint}`;
      if (pinKey === lastOverviewPinKey && now - lastOverviewPinAt < 60) return false;
      lastOverviewPinKey = pinKey;
      lastOverviewPinAt = now;
      try {
        ov.setBreakpoint('medium', ov.cascadeId);
        if (ov.overlayOpen === true && typeof ov.setOverlayOpen === 'function') {
          ov.setOverlayOpen(false);
        }
        return true;
      } catch {
        return false;
      }
    }
    let overviewLayoutMarks = [];
    let floatingOverview = null;
    const onOverviewPinResize = () => {
      updateOverviewLimit();
      if (disposed || !options.enabled) return;
      scheduleMount(80);
      if (!options.pinOverview) return;
      const now = Date.now();
      if (now - lastOverviewPinResizeAt >= 80) {
        lastOverviewPinResizeAt = now;
        syncOverviewPin();
      }
      clearOverviewPinResizeTimer();
      overviewPinResizeTimer = setTimeout(() => {
        overviewPinResizeTimer = null;
        if (disposed || !options.enabled || !options.pinOverview) return;
        lastOverviewPinResizeAt = Date.now();
        syncOverviewPin();
      }, 140);
    };
    const onWindowResize = () => {
      syncViewportBounds();
      onOverviewPinResize();
    };
    const overviewPinResizeTarget = typeof window !== 'undefined' && typeof window.addEventListener === 'function'
      ? window
      : (typeof globalThis.addEventListener === 'function' ? globalThis : null);
    if (overviewPinResizeTarget) {
      overviewPinResizeTarget.addEventListener('resize', onWindowResize, { passive: true, signal: signalController.signal });
    }
    function followOverview(){
      const id=currentId(),panel=adapter.overview?.();
      if(!id||panel?.cascadeId!==id){syncOverviewPin(panel);return;}
      if(!options.enabled||!options.keepOverviewOpen){overviewNavigation=null;overviewSnapshot={id,open:panel.isPanelVisible};syncOverviewPin(panel);return;}
      if((overviewNavigation?.id===id||overviewSnapshot&&overviewSnapshot.id!==id)&&options.keepOverviewOpen){
        const carry=overviewNavigation?.id===id&&Date.now()-overviewNavigation.at<5000?overviewNavigation.open:overviewSnapshot?.open;
        overviewNavigation=null;
        if(carry&&!panel.isPanelVisible){
          if(panel.presentation==='dropdown')panel.setDropdownOpen(true);
          else if(panel.breakpoint==='small'){
            if(options.pinOverview&&typeof panel.setBreakpoint==='function'){
              if(panel.isOpen===false){
                panel.setBreakpoint('medium',panel.cascadeId);
                panel.togglePanel?.();
              }else{
                syncOverviewPin(panel);
              }
            }else{
              panel.setOverlayOpen(true);
            }
          }
          else panel.togglePanel();
        }
      }
      syncOverviewPin(panel);
      overviewSnapshot={id,open:panel.isPanelVisible||Boolean(options.pinOverview&&panel.isOpen!==false&&panel.hasContent!==false&&panel.presentation!=='dropdown')};
    }
    const stripTrailingZero = str => str.replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
    const tokens = n => {
      if (n == null || !Number.isFinite(Number(n))) return '-';
      const v = Number(n);
      const abs = Math.abs(v);
      return abs >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : abs >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : abs >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(v);
    };
    const duration = (ms, lang = 'zh-CN') => {
      if (ms == null || !Number.isFinite(Number(ms))) return '-';
      const totalSec = Math.max(0, Math.round(Number(ms) / 1000));
      const hours = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      if (lang === 'en') return hours > 0 ? `${hours}h ${mins}m ${secs}s` : mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      return hours > 0 ? `${hours}小时${mins}分${secs}秒` : mins > 0 ? `${mins}分${secs}秒` : `${secs}秒`;
    };
    const formatLatency = ms => {
      if (ms == null || !Number.isFinite(Number(ms))) return '-';
      const num = Math.max(0, Number(ms));
      if (num < 1000) return `${Math.round(num)}ms`;
      if (num < 10000) {
        const sec = stripTrailingZero((num / 1000).toFixed(1));
        return `${sec}秒`;
      }
      return duration(num);
    };
    const row = (label, value, key) => h('div', { key, className: 'flex items-center justify-between gap-3 px-2 py-1 text-compact tabular-nums' },
      h('span', { className: 'text-muted-foreground' }, t(label)), h('span', { className: 'text-foreground whitespace-nowrap' }, value));
    const separator = key => h('div', { key, className: 'h-px bg-border my-2 -mx-1' });
    // 分类色块必须彼此可辨，所以保留各自色相；只让中性灰向当前前景色偏移一点，
    // 避免浅色底发白、暗色底发灰。
    const neutralSwatch = hex => `color-mix(in srgb, ${hex} 82%, var(--foreground))`;
    const contextPalette = {
      'Chat Messages': '#2563eb',
      'System Prompt': '#ea580c',
      'Tools': '#0d9488',
      'MCP Tools': neutralSwatch('#64748b'),
      'MCP tools': neutralSwatch('#64748b'),
      'Skills': neutralSwatch('#78716c'),
      'Subagents': '#6366f1',
      'Plugins': '#8b5cf6',
      'Rules': neutralSwatch('#94a3b8'),
      'Memories': neutralSwatch('#a1a1aa'),
      'Memory files': neutralSwatch('#a1a1aa'),
      'Unspecified': neutralSwatch('#9ca3af'),
      '输入上下文': '#2563eb'
    };
    const fallbackSwatches = [neutralSwatch('#64748b'), neutralSwatch('#78716c'), neutralSwatch('#94a3b8'), neutralSwatch('#a1a1aa')];
    const contextCategoryName = raw => {
      const map = { 'Chat Messages': '消息', 'System Prompt': '系统提示', 'Tools': '系统工具', 'MCP Tools': 'MCP 工具', 'MCP tools': 'MCP 工具', 'Skills': '技能', 'Subagents': '子智能体', 'Plugins': '插件', 'Rules': '规则', 'Memories': '记忆文件', 'Memory files': '记忆文件', 'Unspecified': '其他开销', '输入上下文': '输入上下文', '剩余空间': '剩余空间' };
      return map[raw] || t(raw);
    };
    const contextChildName = raw => {
      const text = String(raw || '').trim();
      const norm = text.toLowerCase().replace(/[\s-]+/g, '_');
      const categoryAliases = {
        chat_messages: 'Chat Messages',
        messages: 'Chat Messages',
        system_prompt: 'System Prompt',
        tools: 'Tools',
        system_tools: 'Tools',
        mcp_tools: 'MCP Tools',
        skills: 'Skills',
        subagents: 'Subagents',
        plugins: 'Plugins',
        rules: 'Rules',
        memories: 'Memories',
        memory_files: 'Memory files',
        unspecified: 'Unspecified'
      };
      if (Object.hasOwn(categoryAliases, norm)) return contextCategoryName(categoryAliases[norm]);
      if (norm === 'tool_calls') return t('工具调用');
      return text;
    };
    const validLatencyMs = value => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;
    const buildTtftMeta = tel => {
      const lastMs = validLatencyMs(tel?.lastTtftMs);
      const p50Ms = validLatencyMs(tel?.p50TtftMs);
      const p90Ms = validLatencyMs(tel?.p90TtftMs);
      const avgMs = validLatencyMs(tel?.avgTtftMs);
      const hasDistribution = lastMs != null || p50Ms != null || p90Ms != null;
      const tipParts = [];
      if (hasDistribution) {
        if (lastMs != null) tipParts.push(`${uiText('最近')} ${formatLatency(lastMs)}`);
        if (p50Ms != null) tipParts.push(`P50 ${formatLatency(p50Ms)}`);
        if (p90Ms != null) tipParts.push(`P90 ${formatLatency(p90Ms)}`);
        if (avgMs != null) tipParts.push(`${uiText('均值')} ${formatLatency(avgMs)}`);
      }
      const distParts = [];
      if (p50Ms != null) distParts.push(`P50 ${formatLatency(p50Ms)}`);
      if (p90Ms != null) distParts.push(`P90 ${formatLatency(p90Ms)}`);
      return {
        tooltip: tipParts.length ? tipParts.join(' | ') : undefined,
        subText: distParts.length ? distParts.join(' / ') : ''
      };
    };
    const ChevronIcon = () => h('svg', {
      width: 10, height: 10, viewBox: '0 0 12 12', fill: 'none',
      stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round',
      'aria-hidden': true
    }, h('path', { d: 'M4.25 2.5L7.75 6L4.25 9.5' }));
    const categoryRank = label => {
      if (label === 'Chat Messages' || label === '输入上下文') return 0;
      if (label === 'System Prompt') return 1;
      if (label === 'Tools') return 2;
      if (label === '剩余空间') return 99;
      return 10;
    };

    function Ring({ percent, size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 18 18', className: 'shrink-0 -rotate-90', 'aria-hidden': true },
        h('circle', { cx: 9, cy: 9, r: 6.5, fill: 'none', stroke: 'currentColor', strokeOpacity: 0.2, strokeWidth: 2 }),
        h('circle', { cx: 9, cy: 9, r: 6.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeDasharray: 40.84,
          strokeDashoffset: 40.84 * (1 - Math.min(100, Math.max(0, percent || 0)) / 100) }));
    }

    function ContextDetails({ data, isSubagent = false }) {
      useRevision();
      const [hoveredKey, setHoveredKey] = typeof R.useState === 'function' ? R.useState(null) : [null, () => {}];
      const [expandedKeys, setExpandedKeys] = typeof R.useState === 'function' ? R.useState({}) : [{}, () => {}];
      const liveData = (!isSubagent && data?.conversationId ? stateForConversation(data.conversationId) : null) || data;
      const cw = liveData?.contextWindow || {};
      const displayCw = resolveDisplayContextWindow(cw);
      const categories = [...(Array.isArray(cw.categories) ? cw.categories : [])].sort((a, b) => {
        const ra = categoryRank(a.label), rb = categoryRank(b.label);
        if (ra !== rb) return ra - rb;
        return (b.tokens || 0) - (a.tokens || 0);
      });
      const nonFreeCategories = categories
        .map((c, origIdx) => ({ c, origIdx }))
        .filter(({ c }) => c.key !== 'free');
      const usedCategoryTotal = nonFreeCategories.reduce((sum, { c }) => sum + Math.max(0, Number(c.tokens) || 0), 0);
      const segmentWidthPct = c => {
        if (c.percent != null && Number.isFinite(Number(c.percent))) return Number(c.percent);
        if (usedCategoryTotal > 0 && (Number(c.tokens) || 0) > 0) return (Number(c.tokens) / usedCategoryTotal) * 100;
        return 0;
      };
      const colorFor = (c, idx) => c.key === 'free' ? 'var(--secondary)' : (contextPalette[c.label] || fallbackSwatches[idx % fallbackSwatches.length]);
      const usedHeadline = displayCw.usedPercent == null
        ? `${cw.compactedPending ? '≈' : ''}${tokens(displayCw.usedTokens)}`
        : uiText(`${cw.compactedPending ? '约已使用 ' : '已使用 '}${displayCw.usedPercent}%`);
      const capacityRight = displayCw.maxTokens == null
        ? `${cw.compactedPending ? '≈' : ''}${tokens(displayCw.usedTokens)}`
        : `${cw.compactedPending ? '≈' : ''}${tokens(displayCw.usedTokens)} / ${tokens(displayCw.maxTokens)}`;
      const sectionTip = cw.compactedPending
        ? uiText(
            `刚完成上下文压缩${cw.preCompactPercent != null && cw.usedPercent != null ? `（原 ${cw.preCompactPercent}% -> 约 ${cw.usedPercent}%）` : ''}，下次发消息后将自动更新为服务端精确值。`)
        : uiText('总用量来自最近一次模型请求，各分类占比按客户端估算折算。');
      const stepTotalIn = (cw.cacheReadTokens || 0) + (cw.inputTokens || 0);
      const stepCacheNum = stepTotalIn > 0 ? Math.min(100, Math.max(0, cw.cacheReadTokens / stepTotalIn * 100)) : 0;
      const stepNewNum = stepTotalIn > 0 ? Math.max(0, 100 - stepCacheNum) : 0;
      const stepCachePct = stepTotalIn > 0 ? `${stepCacheNum.toFixed(1)}%` : null;
      const stepNewPct = stepTotalIn > 0 ? `${stepNewNum.toFixed(1)}%` : null;
      const multiModels = Array.isArray(cw.models) ? cw.models : [];
      const showOrchestrator = Boolean(cw.hasOrchestrator) && multiModels.length > 1;
      return h(R.Fragment, null,
        h('div', { className: 'flex flex-col px-2 pt-1.5 pb-1', 'data-testid': 'agy-context-breakdown' },
          h('div', { className: 'flex items-center justify-between gap-2 mb-1.5', 'data-pt-tip': sectionTip },
            h('span', { className: 'text-compact text-muted-foreground' }, uiText('上下文窗口')),
            cw.compactedPending
              ? h('span', {
                  'data-testid': 'agy-compact-pending-badge',
                  style: { fontSize: 11, padding: '1px 6px', borderRadius: 9999, background: 'color-mix(in srgb, var(--primary) 14%, transparent)', color: 'var(--primary)' }
                }, uiText('刚完成压缩（估）'))
              : cw.compactions > 0 && h('span', {
                  style: { fontSize: 11, padding: '1px 6px', borderRadius: 9999, background: 'var(--secondary)', color: 'var(--muted-foreground)' }
                }, uiText(`已压缩 ${cw.compactions} 次`))),
          h('div', { className: 'flex items-baseline justify-between gap-3 mb-2 tabular-nums', 'data-pt-tip': sectionTip },
            h('span', { className: 'text-sm font-semibold text-foreground' }, usedHeadline),
            h('span', { className: 'text-compact text-muted-foreground whitespace-nowrap' }, capacityRight)),
          h('div', {
            style: { display: 'flex', height: 7, gap: 1, borderRadius: 9999, overflow: 'hidden', background: 'var(--secondary)', marginBottom: 8 },
            role: displayCw.usedPercent == null ? 'img' : 'meter',
            'aria-label': t('上下文用量'),
            'aria-valuenow': displayCw.usedPercent ?? undefined,
            'aria-valuemin': 0,
            'aria-valuemax': 100
          },
            nonFreeCategories.filter(({ c }) => segmentWidthPct(c) > 0).map(({ c, origIdx }) => {
              const segKey = c.key || c.label;
              return h('span', {
                key: segKey,
                className: 'agy-ctx-seg',
                'data-testid': `agy-ctx-seg-${segKey}`,
                'data-active': hoveredKey === segKey ? 'true' : undefined,
                'data-dimmed': hoveredKey && hoveredKey !== segKey ? 'true' : undefined,
                onMouseEnter: () => setHoveredKey(segKey),
                onMouseLeave: () => setHoveredKey(null),
                style: { width: `${Math.max(0.4, segmentWidthPct(c))}%`, background: colorFor(c, origIdx), height: '100%' }
              });
            })),
          h('div', { className: 'flex flex-col gap-0.5' },
            ...categories.map((c, i) => {
              const rowKey = c.key || c.label;
              const parentNorm = String(c.label || '').trim().toLowerCase();
              const rawKids = c.key === 'free' || !Array.isArray(c.children)
                ? []
                : c.children.filter(ch => ch && String(ch.label || '').trim() && Number.isFinite(Number(ch.tokens)) && Number(ch.tokens) > 0);
              const childItems = rawKids.length === 1 && String(rawKids[0].label || '').trim().toLowerCase() === parentNorm
                ? []
                : rawKids;
              const expandable = childItems.length > 0;
              const isExpanded = expandable && Boolean(expandedKeys?.[rowKey]);
              const rowContent = [
                h('span', {
                  key: 'swatch',
                  style: {
                    width: 10,
                    height: 10,
                    borderRadius: 2.5,
                    flexShrink: 0,
                    background: colorFor(c, i),
                    boxShadow: c.key === 'free' ? 'inset 0 0 0 1px var(--border)' : 'none'
                  }
                }),
                expandable
                  ? h('span', { key: 'label', className: 'flex-1 min-w-0 inline-flex items-center gap-1' },
                      h('span', { className: 'truncate text-secondary-foreground' }, contextCategoryName(c.label)),
                      h('span', { className: 'agy-ctx-chevron', 'aria-hidden': true }, ChevronIcon()))
                  : h('span', { key: 'label', className: 'flex-1 min-w-0 truncate text-secondary-foreground' }, contextCategoryName(c.label)),
                h('span', { key: 'tokens', className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(c.tokens)),
                h('span', { key: 'pct', className: 'text-foreground font-medium text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, c.percent == null ? '-' : `${Number(c.percent).toFixed(1)}%`)
              ];
              const rowProps = {
                key: expandable ? `${rowKey}-btn` : rowKey,
                className: `agy-ctx-row${expandable ? ' agy-ctx-row-expandable' : ''} flex items-center gap-2.5 text-compact tabular-nums`,
                'data-testid': `agy-ctx-row-${rowKey}`,
                'data-active': hoveredKey === rowKey ? 'true' : undefined,
                'data-dimmed': hoveredKey && hoveredKey !== rowKey ? 'true' : undefined,
                onMouseEnter: () => setHoveredKey(rowKey),
                onMouseLeave: () => setHoveredKey(null),
                ...(expandable ? {
                  type: 'button',
                  'aria-expanded': isExpanded,
                  onClick: () => setExpandedKeys(prev => ({ ...(prev || {}), [rowKey]: !prev?.[rowKey] }))
                } : {})
              };
              const rowEl = h(expandable ? 'button' : 'div', rowProps, ...rowContent);
              if (!expandable) return rowEl;
              return h(R.Fragment, { key: rowKey },
                rowEl,
                isExpanded && h('div', {
                  className: 'agy-ctx-children flex flex-col gap-0.5',
                  'data-testid': `agy-ctx-children-${rowKey}`
                }, ...childItems.map((child, childIdx) => h('div', {
                  key: `${rowKey}-child-${childIdx}-${child.label}`,
                  className: 'agy-ctx-child-row flex items-center gap-2.5 tabular-nums',
                  'data-testid': `agy-ctx-child-${rowKey}-${childIdx}`
                },
                  h('span', { className: 'flex-1 min-w-0 truncate text-muted-foreground', 'data-pt-tip': child.label }, contextChildName(child.label)),
                  h('span', { className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(child.tokens)),
                  h('span', { className: 'text-muted-foreground text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, child.percent == null ? '-' : `${Number(child.percent).toFixed(1)}%`)))));
            })),
          !cw.compactedPending && stepTotalIn > 0 && h('div', { className: 'flex flex-col gap-0.5 mt-2 pt-2 border-t border-border', 'data-testid': 'agy-step-cache-breakdown' },
            h('div', {
              className: 'agy-step-cache-bar',
              'data-testid': 'agy-step-cache-bar',
              role: 'img',
              'aria-label': uiText(`本步输入缓存复用 ${stepCachePct}，新增 ${stepNewPct}`)
            },
              stepCacheNum > 0 && h('span', {
                className: 'agy-step-cache-seg',
                'data-testid': 'agy-step-cache-bar-cached',
                style: {
                  width: `${stepCacheNum.toFixed(2)}%`,
                  background: 'var(--primary)',
                  borderRadius: stepNewNum > 0 ? '9999px 2px 2px 9999px' : '9999px'
                }
              }),
              stepNewNum > 0 && h('span', {
                className: 'agy-step-cache-seg',
                'data-testid': 'agy-step-cache-bar-new',
                style: {
                  width: `${stepNewNum.toFixed(2)}%`,
                  background: 'var(--chart-2, var(--warning))',
                  borderRadius: stepCacheNum > 0 ? '2px 9999px 9999px 2px' : '9999px'
                }
              })),
            h('div', { className: 'flex items-center gap-2.5 py-0.5 text-compact tabular-nums', 'data-pt-tip': uiText('最近一次请求中命中服务端缓存直接复用的上下文 Token') },
              h('span', { style: { width: 8, height: 8, borderRadius: 9999, flexShrink: 0, background: 'var(--primary)' } }),
              h('span', { className: 'flex-1 min-w-0 truncate text-secondary-foreground' }, uiText('缓存复用上下文')),
              h('span', { className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(cw.cacheReadTokens)),
              h('span', { className: 'text-foreground font-medium text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, stepCachePct)),
            h('div', { className: 'flex items-center gap-2.5 py-0.5 text-compact tabular-nums', 'data-pt-tip': uiText('最近一次请求中新发送或未命中缓存的输入 Token') },
              h('span', { style: { width: 8, height: 8, borderRadius: 9999, flexShrink: 0, background: 'var(--chart-2, var(--warning))' } }),
              h('span', { className: 'flex-1 min-w-0 truncate text-secondary-foreground' }, uiText('本步新增输入')),
              h('span', { className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(cw.inputTokens)),
              h('span', { className: 'text-foreground font-medium text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, stepNewPct)))),
        showOrchestrator && h(R.Fragment, null,
          separator('models-separator'),
          h('div', { className: 'flex flex-col px-2 pt-1 pb-1.5 gap-2', 'data-testid': 'agy-model-contexts' },
            h('div', { className: 'text-compact text-muted-foreground' }, uiText('Orchestrator 上下文')),
            ...multiModels.map(entry => {
              const roleText = entry.role === 'execution' ? uiText('执行') : entry.role === 'planner' ? uiText('规划') : '';
              const barPct = Math.min(100, Math.max(0, entry.usedPercent ?? 0));
              const barColor = entry.usedPercent >= 95 ? 'var(--error)' : entry.usedPercent >= 80 ? 'var(--warning)' : entry.isCurrent ? 'var(--primary)' : 'color-mix(in srgb, var(--primary) 60%, transparent)';
              return h('div', { key: entry.key, className: 'flex flex-col gap-1', 'data-pt-tip': entry.fullName || undefined },
                h('div', { className: 'flex items-center justify-between gap-2 text-compact tabular-nums' },
                  h('div', { className: 'flex items-center gap-1.5 min-w-0' },
                    h('span', {
                      style: {
                        width: 7,
                        height: 7,
                        borderRadius: 9999,
                        flexShrink: 0,
                        background: entry.isCurrent ? 'var(--primary)' : 'transparent',
                        border: entry.isCurrent ? 'none' : '1.5px solid var(--muted-foreground)'
                      }
                    }),
                    roleText && h('span', {
                      style: { fontSize: 11, padding: '0 4px', borderRadius: 4, background: 'var(--secondary)', color: 'var(--muted-foreground)', flexShrink: 0 }
                    }, roleText),
                    h('span', { className: `truncate ${entry.isCurrent ? 'font-medium text-foreground' : 'text-secondary-foreground'}` }, entry.shortName),
                    entry.isCurrent && h('span', {
                      style: { fontSize: 10, padding: '0 5px', borderRadius: 4, background: 'color-mix(in srgb, var(--primary) 14%, transparent)', color: 'var(--primary)', flexShrink: 0 }
                    }, uiText('当前')),
                    entry.compactions > 0 && h('span', {
                      style: { fontSize: 10, padding: '0 4px', borderRadius: 9999, background: 'var(--secondary)', color: 'var(--muted-foreground)', flexShrink: 0 },
                      'data-pt-tip': uiText(`已压缩 ${entry.compactions} 次`)
                    }, `${entry.compactions}`)),
                  h('div', { className: 'flex items-center gap-1.5 whitespace-nowrap shrink-0' },
                    entry.usedPercent != null && h('span', { className: 'font-medium text-foreground' }, `${entry.usedPercent.toFixed(1)}%`))),
                h('div', { className: 'flex items-center gap-2 tabular-nums' },
                  h('div', { style: { flex: 1, height: 4, borderRadius: 9999, overflow: 'hidden', background: 'var(--secondary)' } },
                    h('div', { style: { width: `${barPct}%`, height: '100%', background: barColor, borderRadius: 9999 } })),
                  h('span', { style: { fontSize: 11 }, className: 'text-muted-foreground whitespace-nowrap shrink-0' }, entry.maxTokens ? `${tokens(entry.usedTokens)} / ${tokens(entry.maxTokens)}` : tokens(entry.usedTokens))));
            }))),
      );
    }

    let sparklineIdSeq = 0;

    function SessionStatsDetails({ data }) {
      useRevision();
      const [hoveredReqIdx, setHoveredReqIdx] = typeof R.useState === 'function' ? R.useState(null) : [null, () => {}];
      const [modelsExpanded, setModelsExpanded] = typeof R.useState === 'function' ? R.useState(false) : [false, () => {}];
      const fallbackSparkIdRef = typeof R.useRef === 'function' ? R.useRef(null) : null;
      if (fallbackSparkIdRef && !fallbackSparkIdRef.current) fallbackSparkIdRef.current = `s${++sparklineIdSeq}`;
      const rawSparkUid = typeof R.useId === 'function' ? R.useId() : (fallbackSparkIdRef?.current || `s${++sparklineIdSeq}`);
      const sparkGradId = `agy-spark-grad-${String(rawSparkUid).replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const liveData = (data?.conversationId ? stateForConversation(data.conversationId) : null) || data;
      const stats = liveData?.telemetry || {};
      const rawReqs = Array.isArray(liveData?.requests) ? liveData.requests : [];
      const resolveReqCacheHit = r => {
        if (r?.cacheHitPercent != null && Number.isFinite(Number(r.cacheHitPercent))) {
          return Math.min(100, Math.max(0, Number(Number(r.cacheHitPercent).toFixed(1))));
        }
        const inTok = Number(r?.inputTokens);
        const cacheTok = Number(r?.cacheReadTokens);
        const validIn = Number.isFinite(inTok) && inTok > 0 ? inTok : 0;
        const validCache = Number.isFinite(cacheTok) && cacheTok > 0 ? cacheTok : 0;
        const totalIn = validIn + validCache;
        return totalIn > 0 ? Math.min(100, Math.max(0, Number((validCache / totalIn * 100).toFixed(1)))) : null;
      };
      const buildSmoothPath = pts => {
        if (!pts.length) return '';
        let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i], p1 = pts[i + 1];
          const cx = (p0.x + p1.x) / 2;
          d += ` C${cx.toFixed(1)},${p0.y.toFixed(1)} ${cx.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
        }
        return d;
      };
      const isAuxSparkReq = r => r?.kind === 'compaction' || r?.role === 'compaction' || r?.kind === 'checkpoint' || r?.role === 'checkpoint';
      const requestRetryCount = r => {
        const n = Number(r?.retries);
        if (Number.isInteger(n) && n > 0) return n;
        const errs = Array.isArray(r?.retryErrors)
          ? r.retryErrors.filter(e => typeof e === 'string' && e.trim() && e !== r?.error)
          : [];
        return errs.length;
      };
      const speedSeries = rawReqs
        .map((r, i) => ({
          v: Number(r?.tps),
          outTok: Number(r?.outputTokens),
          thinkingTok: Number.isFinite(Number(r?.thinkingTokens)) && Number(r.thinkingTokens) > 0 ? Number(r.thinkingTokens) : 0,
          ttftMs: validLatencyMs(r?.ttftMs),
          tpsMode: r?.tpsMode === 'stream' || r?.tpsMode === 'whole' ? r.tpsMode : null,
          retries: requestRetryCount(r),
          durMs: Number(r?.tpsDurationMs > 0 ? r.tpsDurationMs : r?.durationMs),
          aux: isAuxSparkReq(r),
          cacheHit: resolveReqCacheHit(r),
          idx: Number.isInteger(r?.requestIndex) && r.requestIndex > 0 ? r.requestIndex : i + 1,
          model: typeof r?.model === 'string' ? r.model.trim() : '',
          timestampMs: r?.timestampMs != null && r.timestampMs !== '' && Number.isFinite(Number(r.timestampMs)) ? Number(r.timestampMs) : null
        }))
        .filter(x => !x.aux && Number.isFinite(x.v) && x.v > 0)
        .slice(-14);
      const speedAvg = (() => {
        if (!speedSeries.length) return stats?.tps != null && Number.isFinite(Number(stats.tps)) ? Number(stats.tps) : null;
        const weighted = speedSeries.filter(x => Number.isFinite(x.outTok) && x.outTok > 0 && Number.isFinite(x.durMs) && x.durMs > 0);
        if (weighted.length === speedSeries.length) {
          const sumOut = weighted.reduce((n, x) => n + x.outTok, 0);
          const sumDur = weighted.reduce((n, x) => n + x.durMs, 0);
          if (sumDur > 0) return Number((sumOut * 1000 / sumDur).toFixed(1));
        }
        return Number((speedSeries.reduce((n, x) => n + x.v, 0) / speedSeries.length).toFixed(1));
      })();
      const hasCacheSeries = speedSeries.filter(x => x.cacheHit != null).length >= 2;
      const cwW = 244, cwH = 52, padX = 5, padTop = 7, padBot = 5;
      const plotW = cwW - padX * 2;
      let chartCoords = [], chartLinePath = '', chartAreaPath = '', chartAvgY = null, chartLastCoord = null;
      let cacheLinePath = '', cacheIsolatedPts = [], cacheLastCoord = null;
      if (speedSeries.length >= 2) {
        const vals = speedSeries.map(x => x.v);
        const maxVal = Math.max(...vals, speedAvg ?? 0, 1) * 1.08;
        const minVal = Math.max(0, Math.min(...vals, speedAvg ?? vals[0]) * 0.72);
        const span = Math.max(maxVal - minVal, 1);
        const toY = v => cwH - padBot - ((v - minVal) / span) * (cwH - padTop - padBot);
        const cacheToY = pct => cwH - padBot - (Math.min(100, Math.max(0, pct)) / 100) * (cwH - padTop - padBot);
        chartCoords = speedSeries.map((pt, i) => ({
          x: padX + (i / Math.max(speedSeries.length - 1, 1)) * plotW,
          y: toY(pt.v),
          cacheY: pt.cacheHit != null ? cacheToY(pt.cacheHit) : null,
          ...pt
        }));
        chartLinePath = buildSmoothPath(chartCoords);
        chartAreaPath = `${chartLinePath} L${chartCoords[chartCoords.length - 1].x.toFixed(1)},${cwH - 2} L${chartCoords[0].x.toFixed(1)},${cwH - 2} Z`;
        chartLastCoord = chartCoords[chartCoords.length - 1];
        if (speedAvg != null) chartAvgY = toY(speedAvg);
        if (hasCacheSeries) {
          const cacheSegments = [];
          let currentSeg = [];
          for (const c of chartCoords) {
            if (c.cacheY != null) {
              currentSeg.push({ x: c.x, y: c.cacheY });
            } else if (currentSeg.length) {
              cacheSegments.push(currentSeg);
              currentSeg = [];
            }
          }
          if (currentSeg.length) cacheSegments.push(currentSeg);
          cacheLinePath = cacheSegments.filter(seg => seg.length >= 2).map(buildSmoothPath).join(' ');
          cacheIsolatedPts = cacheSegments.filter(seg => seg.length === 1).map(seg => seg[0]);
          cacheLastCoord = [...chartCoords].reverse().find(c => c.cacheY != null) || null;
        }
      }
      const hoveredPt = hoveredReqIdx != null ? chartCoords.find(c => c.idx === hoveredReqIdx) || null : null;
      const fmtSparkTime = ms => {
        if (!Number.isFinite(ms)) return '';
        try { return new Date(ms).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); } catch { return ''; }
      };
      const hoverMeta = hoveredPt ? [hoveredPt.model, fmtSparkTime(hoveredPt.timestampMs)].filter(Boolean).join(' ') : '';
      const ptHasDetails = pt => Boolean(
        pt && (
          (Number.isFinite(pt.outTok) && pt.outTok > 0) ||
          pt.ttftMs != null ||
          pt.tpsMode === 'stream' ||
          pt.tpsMode === 'whole' ||
          pt.retries > 0
        )
      );
      const anySparkDetails = chartCoords.some(ptHasDetails);
      const detailPt = hoveredPt || (anySparkDetails ? (ptHasDetails(chartLastCoord) ? chartLastCoord : [...chartCoords].reverse().find(ptHasDetails) || null) : null);
      const sparkDetailModeLabel = detailPt?.tpsMode === 'stream'
        ? uiText('流式')
        : detailPt?.tpsMode === 'whole'
          ? uiText('整包')
          : '';
      const sparkDetailTip = ptHasDetails(detailPt)
        ? [
            `#${detailPt.idx} ${detailPt.v} tok/s`,
            detailPt.cacheHit != null ? `${t('缓存命中')} ${detailPt.cacheHit}%` : '',
            Number.isFinite(detailPt.outTok) && detailPt.outTok > 0 ? `${t('输出')} ${tokens(detailPt.outTok)}` : '',
            detailPt.thinkingTok > 0 ? `${t('思考 Token')} ${tokens(detailPt.thinkingTok)}` : '',
            detailPt.ttftMs != null ? `TTFT ${formatLatency(detailPt.ttftMs)}` : '',
            sparkDetailModeLabel,
            detailPt.retries > 0 ? `${uiText('重试')} ${detailPt.retries}` : ''
          ].filter(Boolean).join(' | ')
        : undefined;
      const reqSummary = liveData?.requestSummary && typeof liveData.requestSummary === 'object' ? liveData.requestSummary : null;
      let totalRetries = 0;
      let streamStallCount = 0;
      let latestRetrySamples = [];
      if (reqSummary) {
        totalRetries = Number.isInteger(reqSummary.retryTotal) && reqSummary.retryTotal > 0 ? reqSummary.retryTotal : 0;
        streamStallCount = Number.isInteger(reqSummary.streamStallCount) && reqSummary.streamStallCount > 0 ? reqSummary.streamStallCount : 0;
        latestRetrySamples = Array.isArray(reqSummary.latestRetrySamples) ? reqSummary.latestRetrySamples : [];
      } else {
        const isStreamStallText = msg => /stream\s+idle\s+timeout|stream\s+reading\s+error\b.*(?:unexpected\s+eof|context\s+deadline\s+exceeded|idle\s+timeout)/i.test(String(msg || ''));
        const retryErrorSamples = [];
        const seenRetryErrors = new Set();
        for (const r of rawReqs) {
          totalRetries += requestRetryCount(r);
          const finalErrNorm = String(r?.error || '').trim().replace(/\s+/g, ' ');
          let countedFinalErr = false;
          if (Array.isArray(r?.retryErrors)) {
            for (const rawErr of r.retryErrors) {
              const cleaned = String(rawErr || '').trim().replace(/\s+/g, ' ');
              if (!cleaned) continue;
              if (isStreamStallText(cleaned)) {
                streamStallCount += 1;
                if (cleaned === finalErrNorm) countedFinalErr = true;
              }
              if (seenRetryErrors.has(cleaned)) continue;
              seenRetryErrors.add(cleaned);
              retryErrorSamples.push(cleaned);
            }
          }
          if (!countedFinalErr && isStreamStallText(finalErrNorm)) streamStallCount += 1;
        }
        latestRetrySamples = retryErrorSamples
          .slice(-3)
          .reverse()
          .map(msg => msg.length > 140 ? `${msg.slice(0, 139)}…` : msg);
      }
      if (totalRetries === 0 && Number.isInteger(stats?.retryCount) && stats.retryCount > 0) {
        totalRetries = stats.retryCount;
      }
      const stallSummaryLine = streamStallCount > 0
        ? `${uiText('流式断流超时')}: ${streamStallCount}`
        : '';
      const retryTip = totalRetries > 0
        ? (latestRetrySamples.length === 1
            ? [stallSummaryLine, `${uiText('最近重试错误')}: ${latestRetrySamples[0]}`].filter(Boolean).join('\n')
            : latestRetrySamples.length > 1
              ? [stallSummaryLine, uiText('重试错误摘要'), ...latestRetrySamples].filter(Boolean).join('\n')
              : [stallSummaryLine, uiText('模型请求在最终完成前触发的自动重试次数。')].filter(Boolean).join('\n'))
        : undefined;
      const shortModelFallback = name => {
        const clean = String(name || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
        if (!clean) return 'Unknown';
        const g4 = clean.match(/^gemini[\s-]+4[\s-]+([a-z0-9]+)/i);
        if (g4) return g4[1].charAt(0).toUpperCase() + g4[1].slice(1).toLowerCase();
        const gVer = clean.match(/^gemini[\s-]+(\d+(?:\.\d+)?)[\s-]+(pro|flash)/i);
        if (gVer) return `${gVer[1]} ${gVer[2].charAt(0).toUpperCase()}${gVer[2].slice(1).toLowerCase()}`;
        return clean.replace(/-(?:high|xhigh|medium|low|trial|n)$/i, '');
      };
      const modelBreakdown = (() => {
        if (Array.isArray(liveData?.modelBreakdown)) {
          return liveData.modelBreakdown.length > 1 ? liveData.modelBreakdown : [];
        }
        const D = globalThis.__agyDashboard;
        const groups = new Map();
        for (const r of rawReqs) {
          if (!r || isAuxSparkReq(r)) continue;
          const rawModel = typeof r.model === 'string' ? r.model.trim() : '';
          if (!rawModel) continue;
          const id = D?.modelIdentity ? (D.modelIdentity(rawModel).id || rawModel.toLowerCase()) : rawModel.toLowerCase();
          let entry = groups.get(id);
          if (!entry) {
            entry = {
              id, modelName: rawModel, shortName: shortModelFallback(rawModel),
              requestCount: 0, totalTokens: 0,
              weightedOut: 0, weightedDur: 0, tpsSum: 0, tpsCount: 0
            };
            groups.set(id, entry);
          }
          entry.modelName = rawModel;
          entry.requestCount += 1;
          const inTok = Number.isFinite(Number(r.inputTokens)) && Number(r.inputTokens) > 0 ? Number(r.inputTokens) : 0;
          const cacheTok = Number.isFinite(Number(r.cacheReadTokens)) && Number(r.cacheReadTokens) > 0 ? Number(r.cacheReadTokens) : 0;
          const outTok = Number.isFinite(Number(r.outputTokens)) && Number(r.outputTokens) > 0 ? Number(r.outputTokens) : 0;
          entry.totalTokens += inTok + cacheTok + outTok;
          const durMs = Number(r.tpsDurationMs > 0 ? r.tpsDurationMs : r.durationMs);
          if (outTok > 0 && Number.isFinite(durMs) && durMs > 0) {
            entry.weightedOut += outTok;
            entry.weightedDur += durMs;
          }
          if (Number.isFinite(Number(r.tps)) && Number(r.tps) > 0) {
            entry.tpsSum += Number(r.tps);
            entry.tpsCount += 1;
          }
        }
        if (groups.size <= 1) return [];
        const shortCounts = new Map();
        for (const entry of groups.values()) {
          shortCounts.set(entry.shortName, (shortCounts.get(entry.shortName) || 0) + 1);
        }
        return [...groups.values()].map(entry => ({
          id: entry.id,
          modelName: entry.modelName,
          shortName: shortCounts.get(entry.shortName) > 1
            ? entry.modelName.replace(/\s*\((?:low|medium|high|xhigh|extra\s+high|max|minimal|thinking)\)\s*/gi, ' ').trim()
            : entry.shortName,
          requestCount: entry.requestCount,
          totalTokens: entry.totalTokens,
          avgTps: entry.weightedDur > 0
            ? Number((entry.weightedOut * 1000 / entry.weightedDur).toFixed(1))
            : (entry.tpsCount > 0 ? Number((entry.tpsSum / entry.tpsCount).toFixed(1)) : null)
        })).sort((a, b) => b.totalTokens - a.totalTokens || b.requestCount - a.requestCount || a.shortName.localeCompare(b.shortName));
      })();
      const ttftMeta = buildTtftMeta(stats);
      const latestRespModel = String(liveData.latestResponseModel || (Array.isArray(liveData.responseModels) ? liveData.responseModels.at(-1) : '') || '').trim();
      const sessionRouting = resolveRoutingInfo(liveData.modelName, latestRespModel, liveData.routingKind, liveData.routingBadge);
      const respCounts = Array.isArray(liveData.responseModelCounts) ? liveData.responseModelCounts : [];
      const actualModelTip = latestRespModel ? [
        `${uiText('实际返回')}: ${latestRespModel}`,
        sessionRouting.kind === 'mismatch'
          ? uiText('异族返回')
          : sessionRouting.kind === 'variant'
            ? uiText('同族路由变体（多为灰度或分档）')
            : sessionRouting.kind === 'matched'
              ? uiText('一致')
              : '',
        liveData.variantSwitched ? uiText('会话内切换') : '',
        respCounts.length > 1 ? respCounts.map(item => `${item.responseModel}: ${item.count}`).join(' / ') : ''
      ].filter(Boolean).join('\n') : '';
      return h('div', { className: 'flex flex-col pb-0.5', 'data-testid': 'agy-session-stats' },
        h('div', { className: 'px-2 pt-1.5 pb-1 text-compact font-medium text-muted-foreground' }, t('会话统计')),
        row('轮次 / 步数', `${stats.turnCount} / ${stats.stepCount}`, 'turns'),
        latestRespModel && h('div', {
          key: 'actual-model',
          className: 'flex items-center justify-between gap-2 px-2 py-1 text-compact',
          'data-testid': 'agy-stats-actual-model-row',
          'data-routing': sessionRouting.kind,
          'data-pt-tip': actualModelTip || undefined
        },
          h('span', { className: 'text-muted-foreground whitespace-nowrap shrink-0' }, uiText('实际模型')),
          h('span', { className: 'inline-flex items-center gap-1 min-w-0 justify-end' },
            h('span', {
              className: 'truncate tabular-nums',
              style: { maxWidth: 168, color: sessionRouting.kind === 'mismatch' ? 'var(--warning)' : 'var(--foreground)' }
            }, latestRespModel),
            liveData.variantSwitched && h('span', {
              style: { fontSize: 10, padding: '0 3px', borderRadius: 4, border: '1px solid var(--border)', color: 'var(--muted-foreground)', flexShrink: 0 }
            }, '⇄'))),
        row('累计 Token', tokens(stats.totalTokens), 'tokens'),
        row('平均速度', stats.tps == null ? tokens(null) : `${stats.tps} tok/s`, 'speed'),
        h('div',{'data-pt-tip':t('峰值为单次请求的最高平均速度。')},row('峰值速度', stats.peakTps == null ? tokens(null) : `${stats.peakTps} tok/s`, 'peak')),
        row('最近速度', stats.latestTps == null ? tokens(null) : `${stats.latestTps} tok/s`, 'latest'),
        speedSeries.length >= 2 && h('div', { className: 'agy-spark-card', 'data-testid': 'agy-throughput-sparkline' },
          h('div', { className: 'agy-spark-head' },
            hoveredPt
              ? (hasCacheSeries
                  ? h('span', { className: 'agy-spark-val', 'data-testid': 'agy-spark-req' }, `#${hoveredPt.idx}`)
                  : h('span', { className: 'agy-spark-val', 'data-testid': 'agy-spark-readout' }, `#${hoveredPt.idx} ${hoveredPt.v} tok/s`))
              : h('span', { className: 'agy-spark-title' },
                  hasCacheSeries ? uiText('近期吞吐与缓存') : uiText('近期吞吐趋势')),
            h('span', { className: 'agy-spark-meta', 'data-testid': 'agy-spark-meta' },
              hoveredPt
                ? (hoverMeta || uiText('单次请求'))
                : (speedAvg != null
                    ? uiText(`近 ${speedSeries.length} 次 均值 ${speedAvg} tok/s`)
                    : uiText(`近 ${speedSeries.length} 次`)))),
          h('svg', {
            viewBox: `0 0 ${cwW} ${cwH}`,
            'data-testid': 'agy-spark-svg',
            role: 'img',
            'aria-label': hasCacheSeries
              ? uiText('近期请求吞吐与缓存命中率曲线')
              : uiText('近期请求吞吐曲线'),
            style: { width: '100%', height: cwH, display: 'block', overflow: 'visible', cursor: 'crosshair' },
            onMouseMove: ev => {
              if (!chartCoords.length) return;
              const rect = ev.currentTarget?.getBoundingClientRect?.();
              const width = rect && rect.width > 0 ? rect.width : cwW;
              const height = rect && rect.height > 0 ? rect.height : null;
              const left = rect ? rect.left : 0;
              // Account for SVG xMidYMid meet letterboxing when rendered aspect ratio differs from viewBox.
              const scale = height ? Math.min(width / cwW, height / cwH) : (width / cwW);
              const renderedW = cwW * scale;
              const offsetX = (width - renderedW) / 2;
              const relX = renderedW > 0 ? ((ev.clientX - left - offsetX) / renderedW) * cwW : 0;
              let best = chartCoords[0], bestDist = Infinity;
              for (const c of chartCoords) {
                const d = Math.abs(c.x - relX);
                if (d < bestDist) { bestDist = d; best = c; }
              }
              setHoveredReqIdx(best.idx);
            },
            onMouseLeave: () => setHoveredReqIdx(null)
          },
            h('defs', null,
              h('linearGradient', { id: sparkGradId, x1: '0', y1: '0', x2: '0', y2: '1' },
                h('stop', { offset: '0%', stopColor: 'var(--primary)', stopOpacity: '0.24' }),
                h('stop', { offset: '100%', stopColor: 'var(--primary)', stopOpacity: '0' }))),
            chartAvgY != null && h('line', {
              'data-testid': 'agy-spark-avg-line',
              x1: padX, y1: chartAvgY.toFixed(1), x2: cwW - padX, y2: chartAvgY.toFixed(1),
              stroke: 'var(--muted-foreground)', strokeWidth: 1, strokeDasharray: '3 3', opacity: 0.55
            }),
            h('path', { d: chartAreaPath, fill: `url(#${sparkGradId})` }),
            h('path', { d: chartLinePath, fill: 'none', stroke: 'var(--primary)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
            hasCacheSeries && cacheLinePath && h('path', {
              'data-testid': 'agy-spark-cache-line',
              d: cacheLinePath, fill: 'none', stroke: 'var(--success)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', opacity: 0.92
            }),
            hasCacheSeries && cacheIsolatedPts.map((pt, i) => h('circle', {
              key: `iso-${i}`, cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 1.8, fill: 'var(--success)', opacity: 0.9
            })),
            chartLastCoord && !hoveredPt && h(R.Fragment, null,
              h('circle', { cx: chartLastCoord.x.toFixed(1), cy: chartLastCoord.y.toFixed(1), r: 4.5, fill: 'var(--primary)', opacity: 0.22 }),
              h('circle', { cx: chartLastCoord.x.toFixed(1), cy: chartLastCoord.y.toFixed(1), r: 2.5, fill: 'var(--primary)' }),
              cacheLastCoord && h(R.Fragment, null,
                h('circle', { cx: cacheLastCoord.x.toFixed(1), cy: cacheLastCoord.cacheY.toFixed(1), r: 3.5, fill: 'var(--success)', opacity: 0.2 }),
                h('circle', { cx: cacheLastCoord.x.toFixed(1), cy: cacheLastCoord.cacheY.toFixed(1), r: 2, fill: 'var(--success)' }))),
            hoveredPt && h(R.Fragment, null,
              h('line', {
                'data-testid': 'agy-spark-crosshair',
                x1: hoveredPt.x.toFixed(1), y1: 2, x2: hoveredPt.x.toFixed(1), y2: cwH - 2,
                stroke: 'var(--foreground)', strokeWidth: 1, strokeDasharray: '2 2', opacity: 0.35
              }),
              h('circle', {
                'data-testid': 'agy-spark-dot',
                cx: hoveredPt.x.toFixed(1), cy: hoveredPt.y.toFixed(1), r: 3.5,
                fill: 'var(--card, var(--background))', stroke: 'var(--primary)', strokeWidth: 2
              }),
              hoveredPt.cacheY != null && h('circle', {
                'data-testid': 'agy-spark-cache-dot',
                cx: hoveredPt.x.toFixed(1), cy: hoveredPt.cacheY.toFixed(1), r: 3,
                fill: 'var(--card, var(--background))', stroke: 'var(--success)', strokeWidth: 1.8
              }))),
          hasCacheSeries && h('div', { className: 'agy-spark-legend', 'data-testid': 'agy-spark-legend' },
            h('span', { className: 'agy-spark-legend-item' },
              h('span', { className: 'agy-spark-legend-swatch', style: { background: 'var(--primary)' } }),
              hoveredPt
                ? h(R.Fragment, null,
                    h('span', null, uiText('速度')),
                    h('span', { className: 'agy-spark-speed-val', 'data-testid': 'agy-spark-readout' }, `${hoveredPt.v} tok/s`))
                : h('span', null, uiText('速度 (tok/s)'))),
            h('span', { className: 'agy-spark-legend-item' },
              h('span', { className: 'agy-spark-legend-swatch', style: { background: 'var(--success)' } }),
              hoveredPt && hoveredPt.cacheHit != null
                ? h(R.Fragment, null,
                    h('span', null, uiText('缓存命中')),
                    h('span', { className: 'agy-spark-cache-val', 'data-testid': 'agy-spark-cache-readout' }, `${hoveredPt.cacheHit}%`))
                : h('span', null, uiText('缓存命中率 (%)')))),
          anySparkDetails && h('div', {
            className: 'agy-spark-detail',
            'data-testid': 'agy-spark-detail',
            'data-active': hoveredPt ? 'true' : undefined,
            'data-pt-tip': sparkDetailTip
          },
            h('span', { className: 'agy-spark-detail-left', 'data-testid': 'agy-spark-detail-left' },
              detailPt && Number.isFinite(detailPt.outTok) && detailPt.outTok > 0 && h('span', {
                className: 'agy-spark-detail-item',
                'data-testid': 'agy-spark-detail-output'
              }, `${t('输出')} ${tokens(detailPt.outTok)}`),
              detailPt && detailPt.ttftMs != null && h('span', {
                className: 'agy-spark-detail-item',
                'data-testid': 'agy-spark-detail-ttft'
              }, `TTFT ${formatLatency(detailPt.ttftMs)}`)),
            h('span', { className: 'agy-spark-detail-right', 'data-testid': 'agy-spark-detail-right' },
              detailPt && detailPt.retries > 0 && h('span', {
                className: 'agy-spark-tag',
                'data-tone': 'warn',
                'data-testid': 'agy-spark-detail-retries'
              }, `${uiText('重试')} ${detailPt.retries}`),
              sparkDetailModeLabel && h('span', {
                className: 'agy-spark-tag',
                'data-testid': 'agy-spark-detail-mode'
              }, sparkDetailModeLabel)))),
        h('div', {
          key: 'cache',
          className: 'flex items-center justify-between gap-3 px-2 py-1 text-compact tabular-nums',
          'data-testid': 'agy-stats-cache-row',
        },
          h('span', { className: 'text-muted-foreground' }, t('缓存命中')),
          h('span', { className: 'text-foreground whitespace-nowrap' }, stats.cacheHitPercent == null ? tokens(null) : `${stats.cacheHitPercent}%`)),
        h(k0,{trigger:uiText('更多统计'),defaultExpanded:false},
          row('输入',tokens(stats.inputTokens),'input'),row('缓存读取',tokens(stats.cacheReadTokens),'cache-tokens'),row('输出',tokens(stats.outputTokens),'output'),
          h('div', {
            key: 'thinking',
            className: 'flex items-center justify-between gap-3 pl-4 pr-2 py-1 text-compact tabular-nums',
            'data-testid': 'agy-stats-thinking-row',
            'data-pt-tip': uiText('思考 Token 已计入上方「输出」总量中，不会重复累加到累计 Token。')
          },
            h('span', { className: 'text-muted-foreground' }, t('思考 Token')),
            h('span', { className: 'text-foreground whitespace-nowrap' },
              stats.outputTokens > 0 && stats.thinkingTokens > 0
                ? `${tokens(stats.thinkingTokens)} (${Math.min(100, Math.round(stats.thinkingTokens / stats.outputTokens * 100))}%)`
                : tokens(stats.thinkingTokens))),
          row('请求次数',String(stats.requestCount),'requests'),row('错误次数',String(stats.errorCount),'errors'),
          totalRetries > 0 && h('div', {
            key: 'retries',
            className: 'flex items-center justify-between gap-3 px-2 py-1 text-compact tabular-nums',
            'data-testid': 'agy-stats-retries-row',
            'data-pt-tip': retryTip
          },
            h('span', { className: 'text-muted-foreground' }, uiText('自动重试')),
            h('span', { className: 'text-foreground whitespace-nowrap' }, String(totalRetries))),
          row('工具调用',String(stats.toolCount),'tool-count'),
          modelBreakdown.length > 1 && h('div', { key: 'by-model', className: 'flex flex-col', 'data-testid': 'agy-stats-models-section' },
            h('button', {
              type: 'button',
              className: 'agy-stats-models-toggle',
              'data-testid': 'agy-stats-models-toggle',
              'aria-expanded': modelsExpanded,
              onClick: () => setModelsExpanded(prev => !prev)
            },
              h('span', { className: 'inline-flex items-center gap-1 min-w-0' },
                h('span', { className: 'agy-ctx-chevron', 'aria-hidden': true }, ChevronIcon()),
                h('span', { className: 'truncate' }, uiText('按模型分布'))),
              h('span', { className: 'text-muted-foreground tabular-nums whitespace-nowrap', style: { fontSize: 11 } }, String(modelBreakdown.length))),
            modelsExpanded && h('div', { className: 'agy-stats-models-list', 'data-testid': 'agy-stats-models-list' },
              ...modelBreakdown.map(m => {
                const modelTip = [
                  m.modelName || m.shortName,
                  m.responseModels?.length ? `${uiText('实际返回')}: ${m.responseModels.join(', ')}` : '',
                  `${m.requestCount} ${uiText('次请求')}`,
                  `${tokens(m.totalTokens)} Token`,
                  m.avgTps != null ? `${m.avgTps} tok/s` : ''
                ].filter(Boolean).join(' | ');
                return h('div', {
                  key: m.id,
                  className: 'agy-stats-model-row text-compact',
                  'data-testid': `agy-stats-model-row-${m.id}`,
                  'data-pt-tip': modelTip
                },
                  h('span', { className: 'text-muted-foreground truncate min-w-0' }, m.shortName),
                  h('span', { className: 'text-foreground whitespace-nowrap shrink-0' }, tokens(m.totalTokens)));
              })))),
        separator('time-separator'),
        row('模型用时', duration(stats.modelTimeMs), 'model'), row('工具用时', duration(stats.toolTimeMs), 'tools'),
        h('div', {
          key: 'ttft',
          className: 'flex items-center justify-between gap-3 px-2 py-1 text-compact tabular-nums',
          'data-testid': 'agy-stats-ttft-row',
          'data-pt-tip': ttftMeta.tooltip
        },
          h('span', { className: 'text-muted-foreground' }, t('首 Token 延迟')),
          h('span', { className: 'text-foreground whitespace-nowrap' }, formatLatency(stats.avgTtftMs))),
      );
    }

    function SpeedIcon({ tps }) {
      // Circular dashboard dial inspired by Remix Icon dashboard-2-line, matched 1:1 to Ring (16x16 circle).
      // Logarithmic scale keeps ~47 tok/s near center (0 deg) while still differentiating 100-240+ tok/s models.
      const deg = tps == null
        ? -80
        : Math.round(Math.max(-105, Math.min(105, -105 + (Math.log1p(Math.max(0, Number(tps)) / 15) / Math.log1p(240 / 15)) * 210)));
      return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', className: 'shrink-0', 'aria-hidden': true },
        h('circle', { cx: 12, cy: 12, r: 9.1, strokeWidth: 2.15 }),
        h('path', { d: 'M7.7 16.3a6.1 6.1 0 1 1 8.6 0', strokeWidth: 1.55, strokeOpacity: 0.35 }),
        h('line', { x1: 12, y1: 12.2, x2: 12, y2: 6.4, strokeWidth: 2, style: { transformOrigin: '12px 12.2px', transform: `rotate(${deg}deg)`, transition: 'transform 220ms ease-out' } }),
        h('circle', { cx: 12, cy: 12.2, r: 1.5, fill: 'currentColor', stroke: 'none' }));
    }

    function SidebarEntry({source,container}) {
      let toast = null;
      try { toast = typeof um === 'function' ? um() : null; } catch {}
      R.useEffect?.(() => { if (toast) { notify = toast; } }, [toast]);
      return panels?.Sidebar ? h(panels.Sidebar,{source,container}) : null;
    }

    function NativeEntry({ data }) {
      // Use the exact same providers, components, portals and motion as Antigravity.
      let toast = null;
      try { toast = typeof um === 'function' ? um() : null; } catch {}
      R.useEffect(() => { if (toast) { notify = toast; } }, [toast]);
      const hasConversation = Boolean(data?.conversationId);
      const showContext = Boolean(hasConversation && options.contextRing);
      const showSpeed = Boolean(hasConversation && options.speedStats);
      if (!showContext && !showSpeed) return null;
      const cw = data?.contextWindow || {}, stats = data?.telemetry || {};
      const displayCw = resolveDisplayContextWindow(cw);
      const compactPrefix = cw.compactedPending ? '≈' : '';
      const ringText = displayCw.usedPercent == null
        ? ((displayCw.usedTokens || 0) > 0 ? `${compactPrefix}${tokens(displayCw.usedTokens)}` : '')
        : (displayCw.usedPercent > 0 ? `${compactPrefix}${displayCw.usedPercent}%` : ((displayCw.usedTokens || 0) > 0 ? `${compactPrefix}<0.1%` : ''));
      const showRingLabel = Boolean(ringText);
      const isOverCapacity = displayCw.isOverCapacity;
      const ringPercent = isOverCapacity ? 100 : displayCw.usedPercent;
      const ringColor = (isOverCapacity || (displayCw.usedPercent != null && displayCw.usedPercent >= 95)) ? 'var(--error)' : (displayCw.usedPercent != null && displayCw.usedPercent >= 80) ? 'var(--warning)' : undefined;
      const liveSpeed = stats?.latestTps ?? stats?.tps ?? null;
      const showSpeedLabel = Boolean(liveSpeed != null);
      const speedColor = liveSpeed == null ? undefined : liveSpeed >= 60 ? 'var(--success)' : liveSpeed < 25 ? 'var(--warning)' : undefined;
      // 上下文与速度两个指标各开一张卡，内容按各自关注点分开，不再重复同一份状态。
      const hasStatusCard = typeof panels?.StatusCard === 'function';
      const withStatus = (details, detailsLabel, focus) => hasStatusCard
        ? h(panels.StatusCard, {
            data,
            getData: () => (data?.conversationId ? stateForConversation(data.conversationId) : null) || data,
            details,
            detailsLabel,
            focus,
            close: KC ? h(KC, { asChild: true }, h('button', { type: 'button', className: 'agy-status-btn', 'data-testid': 'agy-status-close' }, t('关闭'))) : null
          })
        : details;
      return h('span', { className: 'inline-flex items-center gap-0.5' },
        showContext && h(HC, { placement: 'top-end', disableMobileSheet: false },
          h(IC, { asChild: true }, h(Uy, {
            variant: 'ghost', size: showRingLabel ? 'sm' : 'icon', type: 'button',
            'aria-label': t('上下文窗口'), 'data-testid': 'agy-context-ring-trigger',
            'data-indicator-tone': 'semantic',
            className: `${showRingLabel ? 'gap-1.5 ' : ''}text-muted-foreground`,
            style: { color: ringColor }
          },
            h(Ring, { percent: ringPercent }),
            showRingLabel ? h('span', { className: 'text-sm tabular-nums agy-composer-label' }, ringText) : null)),
          h(JC, { className: '!w-80 max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-context-popup', 'aria-label': t('上下文'), role: 'dialog' }, withStatus(h(ContextDetails, { data }), t('上下文详情'), 'context'))),
        showSpeed && h(HC, { placement: 'top-end', disableMobileSheet: false },
          h(IC, { asChild: true }, h(Uy, {
            variant: 'ghost', size: showSpeedLabel ? 'sm' : 'icon', type: 'button',
            'aria-label': t('会话统计'), 'data-testid': 'agy-speed-stats-trigger',
            'data-indicator-tone': 'semantic',
            className: `${showSpeedLabel ? 'gap-1 ' : ''}text-muted-foreground`,
            style: { color: speedColor }
          }, h(SpeedIcon, { tps: liveSpeed }), showSpeedLabel ? h('span', { className: 'text-sm tabular-nums agy-composer-label' }, `${liveSpeed} tok/s`) : null)),
          h(JC, { className: `${hasStatusCard ? '!w-80' : '!w-72'} max-h-[80vh] overflow-y-auto pt-popover-card`, 'data-testid': 'agy-stats-popup', 'aria-label': t('会话统计'), role: 'dialog' }, withStatus(h(SessionStatsDetails, { data }), t('会话统计'), 'session')))
        );
    }

    function ResponseActions({ turn, conversationId }) {
      return h(HC, { placement: 'top-end' },
        h(IC, { asChild: true }, h(Uy, { variant: 'ghost', size: 'icon', 'aria-label': `${t('回答操作')} (agy-tools)`, 'data-testid': 'agy-response-actions' }, h(dq, { name: 'more_horiz', size: 16 }))),
        h(JC, { className: '!w-56', arrowNavigable: true },
          h(KC, { asChild: true }, h(GC, { icon: h(dq, { name: 'fork_left', size: 16 }), 'data-testid': 'agy-fork-response', onClick: () => { void branchAndNavigate(conversationId, turn.stepIndexEnd); } }, `${t('分支到新聊天')} (agy-tools)`))));
    }

    function resolveRoutingInfo(modelName, responseModel, fallbackKind, fallbackBadge) {
      const resp = typeof responseModel === 'string' ? responseModel.trim() : '';
      if (!resp) return { kind: 'unknown', badge: '' };
      if (typeof globalThis.__agyDashboard?.classifyModelRouting === 'function') {
        return globalThis.__agyDashboard.classifyModelRouting({ model: modelName || '', responseModel: resp });
      }
      return { kind: fallbackKind || 'unknown', badge: fallbackBadge || '' };
    }

    const turnValueSig = t => t ? JSON.stringify([t.turnNumber, t.status, t.stepIndexStart, t.stepIndexEnd,
      t.durationMs, t.completedAtIso, Number.isInteger(t.toolCallCount) ? t.toolCallCount : t.toolCalls?.length, t.modelName, t.models, t.shortModel,
      t.latestResponseModel, t.responseModels, t.variantSwitched, t.routingKind, t.routingBadge,
      t.newInputTokens, t.cacheReadTokens, t.totalInputTokens, t.outputTokens, t.thinkingTokens,
      t.cacheHitPercent, t.requestCount, t.tps, t.isCompactionTurn, t.compactionCount, t.compactionDurationMs]) : '';
    function ResponseTurnMeta({ turn }) {
      if (!turn || (!turn.isCompactionTurn && !turn.shortModel && !turn.totalInputTokens && !turn.outputTokens && turn.cacheHitPercent == null)) return null;
      const compact = turn.isCompactionTurn === true;
      const tipLines = compact ? [uiText('上下文压缩')] : [];
      const modelFull = turn.models?.length ? turn.models.join(' → ') : turn.modelName;
      if (modelFull) tipLines.push(`${uiText('模型')}: ${modelFull}`);
      const latestTurnResp = compact ? '' : String(turn.latestResponseModel || (Array.isArray(turn.responseModels) ? turn.responseModels.at(-1) : '') || '').trim();
      const respFull = compact ? '' : (Array.isArray(turn.responseModels) && turn.responseModels.length ? turn.responseModels.join(' → ') : latestTurnResp);
      const turnRouting = resolveRoutingInfo(turn.modelName, latestTurnResp, turn.routingKind, turn.routingBadge);
      if (respFull) {
        tipLines.push(`${uiText('实际返回')}: ${respFull}`);
        if (turnRouting.kind === 'mismatch') tipLines.push(uiText('异族返回'));
        else if (turnRouting.kind === 'variant') tipLines.push(uiText('同族路由变体（多为灰度或分档）'));
      }
      if (!compact && turn.variantSwitched) tipLines.push(uiText('本轮切换'));
      if (turn.totalInputTokens > 0) {
        tipLines.push(`${uiText('总输入')}: ${tokens(turn.totalInputTokens)} (${uiText('新增')} ${tokens(turn.newInputTokens)} / ${uiText('缓存')} ${tokens(turn.cacheReadTokens)})`);
      }
      if (turn.cacheHitPercent != null) tipLines.push(`${uiText('缓存命中')}: ${turn.cacheHitPercent}%`);
      if (turn.outputTokens > 0) tipLines.push(`${uiText('输出')}: ${tokens(turn.outputTokens)}`);
      if (turn.thinkingTokens > 0) tipLines.push(`${uiText('思考')}: ${tokens(turn.thinkingTokens)}`);
      if (turn.tps != null) tipLines.push(`${uiText('速度')}: ${turn.tps} tok/s`);
      const count = compact ? turn.compactionCount : turn.requestCount;
      if (count > 0) tipLines.push(`${uiText('请求')}: ${count}${uiText(' 次')}`);
      if (compact && turn.durationMs != null) {
        const time = duration(turn.durationMs);
        tipLines.push(uiText(`压缩总耗时：${time}`));
      }
      const hasIo = turn.totalInputTokens > 0 || turn.outputTokens > 0;
      return h('span', {
        className: `inline-flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums select-text ${compact ? 'justify-end' : 'ml-2'}`,
        'data-testid': 'agy-turn-meta',
        'data-pt-tip': tipLines.join('\n') || undefined
      },
      compact && h('span', { className: 'font-medium' }, uiText('压缩')),
      (turn.shortModel || compact) && h('span', {
        className: 'inline-flex items-center px-1.5 py-0.5 rounded bg-secondary/70 text-secondary-foreground font-medium',
        style: { fontSize: '11px', lineHeight: 1.2 }
      },
        turn.shortModel || uiText('未知模型'),
        !compact && (turnRouting.kind === 'variant' || (turn.variantSwitched && turnRouting.kind !== 'mismatch')) && h('span', {
          'data-testid': 'agy-turn-routing-badge',
          'data-routing': turnRouting.kind === 'variant' ? 'variant' : 'switched',
          className: 'font-mono font-normal',
          style: {
            marginLeft: '5px',
            paddingLeft: '5px',
            borderLeft: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
            fontSize: '10px',
            lineHeight: 1.15,
            opacity: 0.72
          }
        }, turnRouting.kind === 'variant'
          ? (turn.variantSwitched ? `${turnRouting.badge} ⇄` : turnRouting.badge)
          : '⇄')),
      !compact && turnRouting.kind === 'mismatch' && h('span', {
        'data-testid': 'agy-turn-routing-badge',
        'data-routing': 'mismatch',
        className: 'px-1.5 py-0.5 rounded font-medium',
        style: { fontSize: '10px', lineHeight: 1.2, background: 'color-mix(in srgb, var(--warning) 16%, transparent)', color: 'var(--warning)', border: '1px solid color-mix(in srgb, var(--warning) 35%, transparent)' }
      }, turn.variantSwitched ? `${uiText('异族返回')} ⇄` : uiText('异族返回')),
      turn.cacheHitPercent != null && h('span', null, `${uiText('缓存')} ${turn.cacheHitPercent}%`),
      hasIo && h('span', null, `${uiText('输入')} ${tokens(turn.totalInputTokens)} / ${uiText('输出')} ${tokens(turn.outputTokens)}`));
    }

    function OverviewPinButton() {
      useRevision();
      if (!options.enabled) return null;
      const pinned = Boolean(options.pinOverview);
      const label = pinned
        ? uiText('取消固定概览面板')
        : uiText('固定概览面板（窄窗口不自动隐藏）');
      return h('button', {
        type: 'button',
        className: 'agy-overview-pin-btn',
        'data-testid': 'agy-overview-pin-btn',
        'aria-pressed': pinned,
        'aria-label': label,
        'data-pt-tip': label,
        'data-pt-tip-place': 'left',
        style: pinned
          ? { color: 'var(--foreground)', background: 'transparent', opacity: 0.85 }
          : { color: 'var(--muted-foreground)', background: 'transparent', opacity: 0.55 },
        onClick: e => {
          e?.stopPropagation?.();
          void changeSettings({ pinOverview: !options.pinOverview });
        }
      }, h('svg', {
        viewBox: '0 0 24 24',
        fill: pinned ? 'currentColor' : 'none',
        stroke: 'currentColor',
        strokeWidth: pinned ? 1.2 : 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { transform: pinned ? 'rotate(0deg)' : 'rotate(35deg)' },
        'aria-hidden': true
      },
      h('path', { d: 'M12 17v5' }),
      h('path', { d: 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z' })));
    }

    function isHorizontalSidebarRow(element) {
      const style = globalThis.getComputedStyle?.(element);
      if (style) return /^(inline-)?flex$/.test(style.display) && /^row(-reverse)?$/.test(style.flexDirection);
      const classes = typeof element.className === 'string' ? element.className.split(/\s+/) : [];
      return classes.includes('group/plugin-row') ||
        (classes.some(name => /^(inline-)?flex$/.test(name)) && !classes.some(name => /^flex-col(-reverse)?$/.test(name)));
    }

    function resolveBeforeAfterAnchor(parent, anchor) {
      const existingMgmtMount = roots.get('management-nav')?.mount || null;
      let cursor = anchor.nextSibling || null;
      while (cursor) {
        if (cursor === existingMgmtMount) return cursor;
        if (cursor.nodeType === 1
          && !cursor.dataset?.agyPowertoolsRoot
          && !cursor.matches?.('a[href]')
          && !cursor.querySelector?.('a[href]')
          && !(typeof cursor.getAttribute === 'function' && /^sidebar-/.test(cursor.getAttribute('data-testid') || ''))) {
          cursor = cursor.nextSibling || null;
          continue;
        }
        break;
      }
      return cursor || null;
    }

    function resolveSidebarNavTarget() {
      const selector = '[data-testid="sidebar-navigation-items"]';
      const customizations = document.querySelector('a[href="/customizations"]');
      const navContainer = customizations?.closest?.(selector) || document.querySelector(selector);
      for (let anchor = customizations; anchor?.parentElement && navContainer; anchor = anchor.parentElement) {
        if (anchor.parentElement === navContainer) {
          return { parent: navContainer, before: resolveBeforeAfterAnchor(navContainer, anchor), source: customizations };
        }
      }
      if (customizations?.parentElement) {
        let anchor = customizations;
        // The plugins row can appear before the sidebar navigation marker is added.
        let row = anchor.parentElement;
        while (row?.parentElement && row.parentElement !== document.body &&
          row.parentElement !== document.documentElement && isHorizontalSidebarRow(row)) {
          anchor = row;
          row = anchor.parentElement;
        }
        return { parent: anchor.parentElement, before: resolveBeforeAfterAnchor(anchor.parentElement, anchor), source: customizations };
      }
      return navContainer ? { parent: navContainer, before: null, source: navContainer } : null;
    }

    function renderRoot(key, parent, before, source, createElement, kind, sig) {
      let entry = roots.get(key);
      let created = false;
      if (!entry || !entry.mount.isConnected) {
        if (entry) { entry.root.unmount(); entry.mount.remove(); }
        const mount = document.createElement(kind === 'ext-aux-pane' ? 'div' : 'span');
        mount.dataset.agyPowertoolsRoot = kind;
        if (kind === 'ext-aux-pane') mount.setAttribute?.('data-testid', 'agy-ext-aux-pane');
        mount.className = kind === 'outline' ? 'contents' : kind === 'ext-aux-pane' ? 'pt-ext-aux-root' : kind === 'ext-aux-tab' ? 'pt-ext-aux-tab-root' : ['progress','overview-quota','overview-external-workers'].includes(kind) ? 'block w-full shrink-0' : ['management','account-switcher','sidebar-running-group'].includes(kind) ? 'block w-full' : 'inline-flex items-center shrink-0';
        parent.insertBefore(mount, before || null);
        entry = { root: ReactDOM.createRoot(mount), mount, parent, source, kind, sig: undefined };
        roots.set(key, entry);
        created = true;
      } else if (entry.parent !== parent || (before ? (before !== entry.mount && entry.mount.nextSibling !== before) : entry.mount.nextSibling !== null)) {
        parent.insertBefore(entry.mount, before || null);
        entry.parent = parent;
      }
      if (entry.source !== source) {
        entry.source = source;
        entry.sig = undefined;
      }
      if (!created && sig !== undefined && entry.sig === sig) return;
      entry.sig = sig;
      const tree=adapter.wrap(createElement(), source);
      entry.root.render(Boundary?h(Boundary,null,tree):tree);
    }

    function updateOverviewLimit() {
      const top = floatingOverview?.getBoundingClientRect?.().top;
      if (Number.isFinite(top)) {
        const value = `${Math.max(0, top)}px`;
        if (floatingOverview.style?.getPropertyValue?.('--pt-ov-top') !== value) {
          floatingOverview.style?.setProperty?.('--pt-ov-top', value);
        }
      }
    }

    function resolveOverviewHost(panel) {
      const marks = [];
      const mark = (node, attr) => marks.push([node, `data-agy-ov-${attr}`]);
      const customize = '[data-testid="overview-panel-customize-trigger"]';
      const row = '[data-testid^="overview-panel-row-"], [data-testid="subagent-group-collapsible"]';
      const handle = '[role="separator"], [data-testid*="sash"], [data-testid*="resize-handle"], [data-testid*="drag-handle"]';
      const trigger = panel?.querySelector?.(customize);
      const rows = [...(panel?.querySelectorAll?.(row) || [])];
      const computed = el => typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
      let contentHost = panel;
      let floating = null;
      if (panel) {
        // Use native overflow intent, not current scrollHeight, so a short list uses the same host.
        const isNativeScroll = node => !(trigger && node.contains?.(trigger)) && !node.querySelector?.(handle)
          && (/^(auto|scroll|overlay)$/.test(computed(node)?.overflowY || '')
            || /(?:^|\s)overflow(?:-y)?-(?:auto|scroll)(?:\s|$)/.test(node.className || ''));
        let toolbar = null;
        if (rows.length) {
          for (let node = rows[0].parentElement; node && node !== panel; node = node.parentElement) {
            if (rows.every(item => node.contains?.(item)) && isNativeScroll(node)) contentHost = node;
          }
        } else {
          const findBody = node => {
            if (node.matches?.(handle) || node.dataset?.agyPowertoolsRoot || node === trigger) return null;
            if (isNativeScroll(node)) return node;
            for (const child of node.children || []) {
              const body = findBody(child);
              if (body) return body;
            }
            return null;
          };
          for (const child of panel.children || []) {
            const body = findBody(child);
            if (body) { contentHost = body; break; }
          }
        }
        if (contentHost === panel) {
          mark(panel, 'scroll');
          for (let node = trigger?.parentElement; node && node !== panel; node = node.parentElement) {
            if (rows.some(item => node.contains?.(item)) || node.querySelector?.(`${row}, ${handle}`)) break;
            toolbar = node;
          }
          if (toolbar) mark(toolbar, 'toolbar');
        } else mark(contentHost, 'native-scroll');
        const overlayHost = panel.closest?.('[data-testid="overview-panel-host-overlay"]');
        const dockHost = panel.closest?.('[data-testid="overview-panel-host"]');
        const presentation = adapter.overview?.();
        if (overlayHost || presentation?.presentation === 'dropdown' || (!dockHost && presentation?.overlayOpen)) {
          mark(panel, 'floating');
          floating = panel;
        }
        for (let node = contentHost.parentElement; node && (panel.contains?.(node) ||
          (overlayHost || dockHost)?.contains?.(node)); node = node.parentElement) {
          const css = computed(node);
          if ((css?.display?.includes('flex') && css.flexDirection?.startsWith('column')) ||
              /(?:^|\s)flex-col(?:\s|$)/.test(node.className || '')) mark(node, 'flex');
        }
      }
      for (const [node, attr] of overviewLayoutMarks) {
        if (!marks.some(([next, name]) => next === node && name === attr)) node.removeAttribute?.(attr);
      }
      for (const [node, attr] of marks) if (!node.hasAttribute?.(attr)) node.setAttribute?.(attr, '');
      overviewLayoutMarks = marks;
      if (floatingOverview !== floating) floatingOverview?.style?.removeProperty?.('--pt-ov-top');
      floatingOverview = floating;
      updateOverviewLimit();
      return { panel, contentHost };
    }

    function turnFor(response) {
      for (let f = adapter.fiber(response); f; f = f.return) {
        const steps = f.memoizedProps?.container?.steps;
        if (Array.isArray(steps)) {
          const input = steps.find(s => s.step?.case === 'userInput');
          if (input) return state?.turns.find(t => t.stepIndexStart === HU(input.metadata));
          const index = HU(steps.at(-1)?.metadata);
          const turn = state?.turns.find(t => t.stepIndexStart <= index && t.stepIndexEnd >= index);
          if (turn) return turn;
        }
      }
      return null;
    }

    const ACTION_EXCLUDED = '[data-testid="user-input-step"],[data-markdown-root],[data-agy-powertools-root],[data-agy-ext-root],.surface-composer-card';
    const ACTION_BOUNDARY = '[data-markdown-root],[data-testid="agent-response"],[data-testid="user-input-step"],[data-testid="worked-for-collapsible"]';
    function findResponseActionRow(response, scope, adapterRef = adapter) {
      const allowed = el => {
        if (!el || el.closest?.(ACTION_EXCLUDED)) return false;
        const owner = el.closest?.('[data-testid="agent-response"]');
        return !owner || owner === response;
      };
      const rank = (v, icons) => {
        const s = String(v || '').trim();
        if (!s) return 0;
        if (/^(?:Bad response|Good response|无帮助|有帮助|無幫助|有幫助)$/i.test(s) || (icons && /^(?:thumb_down|thumb_up)$/i.test(s))) return 2;
        return (/^(?:Copy|复制|複製)$/i.test(s) || (icons && /^content_copy$/i.test(s))) ? 1 : 0;
      };
      const attrRank = b => Math.max(...['aria-label', 'data-agy-original-aria-label', 'title', 'data-agy-original-title'].map(a => rank(b.getAttribute?.(a))));
      const fallbackRank = b => {
        const p = b.parentElement;
        const tipId = b.getAttribute?.('data-tooltip-id') || (p?.getAttribute?.('data-tooltip-id') && p.querySelectorAll?.('button,[role="button"]').length === 1 ? p.getAttribute('data-tooltip-id') : '');
        let best = Math.max(rank(tipId && document.getElementById?.(tipId)?.textContent), rank(b.getAttribute?.('data-tooltip-content')), rank(b.textContent, 1), ...[...(b.querySelectorAll?.('span,i') || [])].map(n => rank(n.textContent, 1)));
        if (best === 2) return 2;
        const root = adapterRef?.fiber?.(b) || b?.[Object.keys(b).find(k => k.startsWith('__reactFiber$'))];
        for (let f = root, i = 0; f && i < 4 && best < 2; f = f.return, i++) {
          const m = f.memoizedProps;
          best = Math.max(best, rank(m?.tooltip), rank(m?.['aria-label']), rank(m?.title), rank(m?.name, 1));
        }
        for (let stack = root?.child ? [[root.child, 0]] : [], n = 0; stack.length && n < 16 && best < 2; n++) {
          const [f, d] = stack.pop();
          best = Math.max(best, rank(f.memoizedProps?.name, 1), rank(f.memoizedProps?.tooltip));
          if (d < 3 && f.child) stack.push([f.child, d + 1]);
          if (f.sibling) stack.push([f.sibling, d]);
        }
        return best;
      };
      const unwrapRow = btn => {
        const count = el => [...(el?.querySelectorAll?.('button,[role="button"]') || [])].filter(b => !b.closest?.('[data-agy-powertools-root],[data-agy-ext-root]')).length;
        for (let cur = btn.parentElement || null, i = 0; i < 3 && cur?.parentElement && count(cur) === 1; i++) {
          const outer = cur.parentElement;
          if (outer === document.body || outer === document.documentElement || outer.matches?.(ACTION_BOUNDARY) || outer.querySelector?.(ACTION_BOUNDARY)) break;
          const n = count(outer);
          if (n >= 2) return outer;
          if (n === 1) cur = outer; else break;
        }
        return btn.parentElement || null;
      };
      const isTurnBox = el => Boolean(el && el !== document.body && el !== document.documentElement
        && !el.matches?.('[data-testid="conversation-view"],.surface-composer-card')
        && !el.querySelector?.('[data-testid="agent-input-box"],.surface-composer-card,[data-testid="model-selector-trigger"]'));
      const validScope = isTurnBox(scope) && (scope.querySelectorAll?.('[data-testid="agent-response"]').length ?? 1) <= 1 ? scope : null;
      const containers = validScope ? [validScope] : [];
      for (let el = response?.parentElement; isTurnBox(el) && el.querySelectorAll?.('[data-testid="agent-response"]').length === 1; el = el.parentElement) {
        if (el !== validScope) containers.push(el);
      }
      if (!containers.length && response) containers.push(response);
      let attrCopy = null, fbCopy = null;
      for (const box of containers) {
        for (const s of ['[aria-label="Bad response"]', '[aria-label="Good response"]']) { const hit = box.querySelector?.(s); if (allowed(hit)) return unwrapRow(hit); }
        const btns = [...(box.querySelectorAll?.('button,[role="button"]') || [])].filter(allowed);
        for (const b of btns) { const r = attrRank(b); if (r === 2) return unwrapRow(b); if (r === 1 && !attrCopy) attrCopy = b; }
        for (const b of btns) { const r = fallbackRank(b); if (r === 2) return unwrapRow(b); if (r === 1 && !fbCopy) fbCopy = b; }
      }
      return (attrCopy || fbCopy) ? unwrapRow(attrCopy || fbCopy) : null;
    }

    let mountedPath;
    function mount(dirty) {
      if (disposed || adapter.isAutoCommitConversation?.(currentId())) return;
      if (dirty && options.enabled && mountedPath === location.pathname && mountedConversationId === currentId()) {
        if (dirty.responses.size) {
          for (const [key, entry] of roots) {
            if (entry.mount.isConnected && entry.source.isConnected) continue;
            entry.root.unmount(); entry.mount.remove(); roots.delete(key);
          }
          const data = state?.conversationId === currentId() ? state : null;
          if (data) syncResponses(data, dirty.responses);
        }
        return;
      }
      mountedPath = location.pathname;
      ensureRouterSubscriptions();
      syncViewportBounds();
      const activeId = currentId();
      if(mountedConversationId!==activeId){
        const switchingFromChat = Boolean(mountedConversationId && activeId);
        clearOutlineGraceTimer();
        mountedConversationId=activeId;
        if(switchingFromChat){
          outlineReadyAt = Date.now() + 220;
          const prevView = document.querySelector('[data-testid="conversation-view"]');
          if(prevView){
            const prevOutline = roots.get(prevView);
            if(prevOutline?.kind==='outline'){ prevOutline.root.unmount(); prevOutline.mount.remove(); roots.delete(prevView); }
          }
          outlineGraceTimer = setTimeout(() => {
            outlineGraceTimer = null;
            if (!disposed) scheduleMount(0);
          }, 230);
        } else {
          outlineReadyAt = 0;
        }
        if(activeId&&stateCache.has(activeId)){state=stateCache.get(activeId);lastId=activeId;}
        emit();
        if(activeId&&state?.conversationId!==activeId)void refresh();
      }
      const quickPanelActive = Boolean(options.enabled && options.quickOverview);
      const pinOverviewActive = Boolean(options.enabled && options.pinOverview);
      const docStyleKey = `${options.enabled && options.compact ? 1 : 0}|${options.enabled ? 1 : 0}|${pinOverviewActive ? 1 : 0}`;
      if (docStyleKey !== lastDocStyleKey) {
        lastDocStyleKey = docStyleKey;
        document.documentElement.toggleAttribute('data-agy-compact', options.enabled&&options.compact);
        document.documentElement.toggleAttribute('data-agy-keep-outline', options.enabled);
        document.documentElement.toggleAttribute('data-agy-pin-overview', pinOverviewActive);
      }
      followOverview();
      syncOverviewPin();
      localizer?.apply(options.enabled&&options.localizeHostUi!==false?'zh-CN':'en',options.enabled&&options.localizeHostUi!==false);
      for (const [key, entry] of roots) if (!entry.mount.isConnected || !entry.source.isConnected || (entry.kind === 'response-actions' && !options.responseBranch) || (entry.kind === 'progress' && !options.progress) || (entry.kind === 'overview-quota' && !options.overviewQuota) || (entry.kind === 'titlebar-quick' && !quickPanelActive)) {
        entry.root.unmount(); entry.mount.remove(); roots.delete(key);
      }
      if (!options.enabled) clearOutlineAttrObserver();
      if(!options.enabled){
        resolveOverviewHost(null);
        for(const [key,entry]of roots)if(entry.kind!=='management'){entry.root.unmount();entry.mount.remove();roots.delete(key);}
      }
      const navTarget = resolveSidebarNavTarget();
      if (!pageInstalled && panels) pageInstalled = adapter.installPage(Boundary?()=>h(Boundary,{page:true},h(panels.Page)):panels.Page);
      if (navTarget && panels) renderRoot('management-nav', navTarget.parent, navTarget.before, navTarget.source, ()=>h(SidebarEntry,{source:navTarget.source,container:navTarget.parent}), 'management', location.pathname);
      if(!options.enabled)return;
      const titlebarAnchor = document.querySelector('[data-testid="titlebar-more-actions"]')
        || document.querySelector('[data-testid="toggle-overview-panel"]')
        || document.querySelector('[data-testid="toggle-aux-sidebar"]');
      if (titlebarAnchor?.parentElement && panels?.QuickPopover && quickPanelActive) {
        renderRoot('titlebar-quick', titlebarAnchor.parentElement, titlebarAnchor, titlebarAnchor, ()=>h(panels.QuickPopover), 'titlebar-quick', 'mounted');
      } else {
        const staleQuick = roots.get('titlebar-quick');
        if (staleQuick) { staleQuick.root.unmount(); staleQuick.mount.remove(); roots.delete('titlebar-quick'); }
      }
      const overviewHostPanel = document.querySelector('[data-testid="overview-panel"]');
      const overviewCustomizeTrigger = overviewHostPanel?.querySelector?.('[data-testid="overview-panel-customize-trigger"]') || null;
      if (overviewHostPanel && overviewCustomizeTrigger?.parentElement) {
        const pinSig = `${options.pinOverview ? 1 : 0}`;
        renderRoot('overview-pin', overviewCustomizeTrigger.parentElement, overviewCustomizeTrigger, overviewCustomizeTrigger, ()=>h(OverviewPinButton), 'overview-pin', pinSig);
      } else {
        const stalePin = roots.get('overview-pin');
        if (stalePin) { stalePin.root.unmount(); stalePin.mount.remove(); roots.delete('overview-pin'); }
      }
      const data = state?.conversationId === currentId() ? state : null;
      const composerRingSig = d => {
        if (!d?.conversationId) return `none|${options.contextRing ? 1 : 0}|${options.speedStats ? 1 : 0}`;
        const cw = d.contextWindow || {}, tel = d.telemetry || {};
        return [
          d.conversationId,
          options.contextRing ? 1 : 0,
          options.speedStats ? 1 : 0,
          options.contextRing ? (cw.usedPercent === 0 && (cw.usedTokens || 0) > 0 ? '<0.1' : (cw.usedPercent ?? '')) : '',
          options.contextRing && cw.usedPercent == null ? ((cw.usedTokens || 0) > 0 ? `${tokens(cw.usedTokens)}:${Number(cw.reportedMaxTokens) > 0 && (cw.usedTokens || 0) > Number(cw.reportedMaxTokens) ? 1 : 0}` : '') : '',
          options.contextRing && cw.compactedPending ? 1 : 0,
          options.speedStats ? (tel.latestTps ?? tel.tps ?? '') : ''
        ].join('|');
      };
      for (const model of resolveSlotAll(document, 'composerAnchor')) {
        const card = model.closest('.surface-composer-card');
        if (!card) continue;
        const cid = composerConversationId(model, card);
        const composerData = stateForConversation(cid);
        if (cid && cid !== activeId && !composerData) prefetchConversation(cid);
        let anchor = modelFlexAnchors.get(model);
        if (!anchor || !anchor.isConnected || !anchor.parentElement) {
          anchor = model;
          while (anchor.parentElement && getComputedStyle(anchor.parentElement).display !== 'flex') anchor = anchor.parentElement;
          modelFlexAnchors.set(model, anchor);
        }
        const label = (model.textContent || '').trim();
        renderRoot(model, anchor.parentElement, anchor.nextSibling,
          model, () => h(NativeEntry, { data: composerData, modelLabel: label, placement: 'composer' }),
          'ring', composerRingSig(composerData));
      }
      const compactMounts = new Set();
      if (data?.turns?.some(t => t.isCompactionTurn)) {
        const byStart = new Map(data.turns.filter(t => t.isCompactionTurn).map(t => [t.stepIndexStart, t]));
        for (const turn of byStart.values()) {
          const key = `turn-meta:${data.conversationId}:${turn.turnNumber}`;
          const entry = roots.get(key);
          if (entry) { entry.root.unmount(); entry.mount.remove(); roots.delete(key); }
        }
        for (const user of document.querySelectorAll('[data-testid="user-input-step"]')) {
          const message = adapter.userMessage?.(user);
          if (message?.cascadeId !== data.conversationId || !user.parentElement) continue;
          const turn = byStart.get(HU(message.metadata));
          if (!turn) continue;
          const key = `compact-turn-meta:${data.conversationId}:${turn.stepIndexStart}`;
          if (compactMounts.has(key)) continue;
          compactMounts.add(key);
          const entry = roots.get(key);
          if (entry && entry.source !== user) {
            entry.root.unmount(); entry.mount.remove(); roots.delete(key);
          }
          const sig = `${turnValueSig(turn)}`;
          // The user step survives even when native removes the entire response footer.
          renderRoot(key, user.parentElement, user.nextSibling, user, ()=>h(ResponseTurnMeta, { turn }), 'compact-turn-meta', sig);
        }
      }
      for (const [key, entry] of roots) if (entry.kind === 'compact-turn-meta' && !compactMounts.has(key)) {
        entry.root.unmount(); entry.mount.remove(); roots.delete(key);
      }
      if (!data) return;
      const { panel: overview, contentHost } = resolveOverviewHost(
        panels && (options.progress || options.overviewQuota) ? overviewHostPanel : null);
      for (const kind of ['progress','overview-quota']) {
        const entry = roots.get(kind);
        if (entry && entry.source !== overview) {
          entry.root.unmount(); entry.mount.remove(); roots.delete(kind);
        }
      }
      if (contentHost && panels?.OverviewQuota && options.overviewQuota) renderRoot('overview-quota',contentHost,null,overview,()=>h(panels.OverviewQuota),'overview-quota','mounted');
      const quotaEntry = options.overviewQuota ? roots.get('overview-quota') : null;
      const beforeQuota = quotaEntry?.parent === contentHost && quotaEntry.mount.isConnected ? quotaEntry.mount : null;
      if (contentHost && panels?.Progress && options.progress) {
        renderRoot('progress',contentHost,beforeQuota,overview,()=>h(panels.Progress),'progress','mounted');
      }
      const view = document.querySelector('[data-testid="conversation-view"]');
      const nativeOutline = view?.querySelector?.('[data-testid="conversation-navigator"]') || null;
      syncOutlineAttrObserver(nativeOutline, view);
      const nativeOutlineVisible = Boolean(nativeOutline && !isElementVisuallyHidden(nativeOutline));
      syncNativeOutlineTips(nativeOutlineVisible ? nativeOutline : null, data?.turns);
      if (nativeOutlineVisible) {
        clearOutlineGraceTimer();
        outlineReadyAt = 0;
      }
      const outlineGracePending = Boolean(outlineReadyAt && Date.now() < outlineReadyAt);
      if (view && panels?.Outline && !nativeOutlineVisible && !outlineGracePending && data.turns.length > 1) {
        renderRoot(view, view, null, view, ()=>h(panels.Outline), 'outline', 'mounted');
      } else if (view) {
        const entry = roots.get(view);
        if (entry?.kind === 'outline') { entry.root.unmount(); entry.mount.remove(); roots.delete(view); }
      }
      syncResponses(data, document.querySelectorAll('[data-testid="agent-response"]'));
    }

    function syncResponses(data, responses) {
      const turnScope = response => {
        let scope = response.closest?.('[data-turn-content]') || null;
        if (!scope) {
          for (let parent = response.parentElement; parent && parent.querySelectorAll?.('[data-testid="agent-response"]').length === 1; parent = parent.parentElement) {
            if ([...(parent.querySelectorAll?.('button[aria-label="Copy"]') || [])].some(button => !button.closest?.('[data-testid="user-input-step"]')) ||
                parent.querySelector?.('[data-testid="worked-for-collapsible"]')) { scope = parent; break; }
          }
        }
        return scope;
      };
      for (const response of responses) {
        if (response.isConnected === false) continue;
        const cached = responseDoneCache.get(response);
        const fastKey = `${data.conversationId}|${options.responseBranch ? 1 : 0}`;
        const cachedTurn = cached && cached.turnIndex >= 0 ? data.turns?.[cached.turnIndex] : null;
        if (cached && cached.fastKey === fastKey
          && cachedTurn && turnValueSig(cachedTurn) === cached.turnSig
          && (!options.responseBranch || (cached.actionRow && roots.get(cached.actionRow)?.mount?.isConnected))
          && (!cached.metaKey || roots.get(cached.metaKey)?.mount?.isConnected)) {
          continue;
        }
        const turn = turnFor(response);
        if (!turn) continue;
        const scope = turnScope(response);
        let actionRow = null;
        const footerKey = 'turn-meta:' + data.conversationId + ':' + turn.turnNumber;
        if (turn.status === 'running' && roots.has(footerKey)) {
          const entry = roots.get(footerKey);
          entry.root.unmount(); entry.mount.remove(); roots.delete(footerKey);
        }
        let metaKey = '';
        if (turn.status !== 'running') {
          actionRow = findResponseActionRow(response, scope, adapter);
          if (options.responseBranch && actionRow) {
            renderRoot(actionRow, actionRow, null, response, ()=>h(ResponseActions, { turn, conversationId: data.conversationId }), 'response-actions', `${data.conversationId}|${turn.turnNumber}|${turn.status}|${turn.stepIndexEnd}`);
          }
          if (actionRow && !turn.isCompactionTurn) {
            const parentFlex = typeof getComputedStyle === 'function' && actionRow.parentElement && actionRow.nextElementSibling
              ? String(getComputedStyle(actionRow.parentElement)?.display || '').includes('flex')
              : false;
            const metaParent = parentFlex ? actionRow.parentElement : actionRow;
            metaKey = footerKey;
            const metaSig = `${turnValueSig(turn)}`;
            renderRoot(metaKey, metaParent, null, response, ()=>h(ResponseTurnMeta, { turn }), 'turn-meta', metaSig);
          }
        }
        if (turn.status !== 'running' && actionRow) {
          const turnIndex = data.turns.indexOf(turn);
          responseDoneCache.set(response, { fastKey, turnIndex, turnSig: turnValueSig(turn), actionRow, metaKey });
        } else {
          responseDoneCache.delete(response);
        }
      }
    }

    async function navigateToConversation(newId, projectId = '') {
      const r = adapter.router?.();
      if (typeof r?.navigate === 'function') {
        try {
          await r.navigate({
            to: '/c/$cascadeId',
            params: { cascadeId: newId },
            ...(projectId ? { search: { project: projectId } } : {})
          });
          return;
        } catch {}
      }
      location.assign(`/c/${encodeURIComponent(newId)}`);
    }

    async function branchAndNavigate(id, stepIndex = -1) {
      try {
        const result = await adapter.fork(id, stepIndex, { autoRename: false });
        if (result?.warnings?.length) {
          notify?.({ title: t('分支提示'), message: result.warnings.map(w => t(w)).join('\n'), tag: 'agy-branch-warning' });
        }
        if (result?.conversationId) {
          void adapter.renameForkedConversation?.(id, result.conversationId, state?.conversationId === id ? state?.turns?.[0]?.promptTitle : '');
          await navigateToConversation(result.conversationId, result.projectId);
        }
        return result?.conversationId || null;
      } catch (error) {
        notify?.({ title: uiText('无法创建会话分支'), message: t(error.message), tag: 'agy-branch-error' });
      }
    }
    const readNativeHook = name => (name && globalThis.__agyScopeHooks && Object.hasOwn(globalThis.__agyScopeHooks, name))
      ? globalThis.__agyScopeHooks[name]
      : (name ? globalThis[name] : undefined);
    const writeNativeHook = (name, fn) => {
      if (!name) return;
      if (globalThis.__agyScopeHooks && Object.hasOwn(globalThis.__agyScopeHooks, name)) globalThis.__agyScopeHooks[name] = fn;
      else globalThis[name] = fn;
    };
    const menuName=globalThis.__agyNativeBindings?.names?.menu||'lHc';
    const originalMenu = readNativeHook(menuName);
    const extendedMenu = function (id, menuOptions) {
      const items = originalMenu(id, menuOptions);
      if (!options.enabled || !id || !Array.isArray(items)) return items;
      const additions = [];
      if (options.responseBranch && !menuOptions?.isArchived && !items.some(item => item.id === 'agy-native-fork')) {
        additions.push({ id: 'agy-native-fork', label: `${t('分支会话')} (agy-tools)`, icon: h(dq, { name: 'fork_left', size: 16, className: 'shrink-0 text-secondary-foreground' }), testId: 'agy-fork-session-menu-item', onClick: () => { void branchAndNavigate(id); } });
      }
      const index = items.findIndex(item => item.id === 'split');
      const insertAt = index < 0 ? Math.min(3, items.length) : index;
      const result = [...items.slice(0, insertAt), ...additions, ...items.slice(insertAt)];
      return result;
    };
    if (typeof originalMenu === 'function') writeNativeHook(menuName, extendedMenu);
    document.addEventListener('contextmenu', event => {
      if(!options.enabled)return;
      const row = event.target.closest?.('.agy-sidebar-row');
      const link = row?.querySelector('a[href^="/c/"]');
      const button = row?.querySelector('button[aria-label="More options"]');
      if (link && button) {
        event.preventDefault(); event.stopPropagation();
        if (button.getAttribute('aria-expanded') !== 'true') button.click();
        return;
      }
    }, { capture: true, signal: signalController.signal });

    // Issue #50: intercept response toolbar Copy button to copy only the final answer (filtering stage updates & tool summaries)
    let pendingFinalCopy = null;
    const clipObj = typeof globalThis.navigator === 'object' ? globalThis.navigator?.clipboard : null;
    const hadOwnWriteText = Boolean(clipObj && Object.prototype.hasOwnProperty.call(clipObj, 'writeText'));
    const origClipboardWriteText = typeof clipObj?.writeText === 'function' ? clipObj.writeText : null;
    let wrappedClipboardWriteText = null;
    if (origClipboardWriteText && clipObj) {
      wrappedClipboardWriteText = function writeText(value) {
        if (pendingFinalCopy && Date.now() <= pendingFinalCopy.until) {
          const override = pendingFinalCopy.text;
          pendingFinalCopy = null;
          return origClipboardWriteText.call(this, override);
        }
        pendingFinalCopy = null;
        return origClipboardWriteText.call(this, value);
      };
      try { clipObj.writeText = wrappedClipboardWriteText; } catch {}
    }
    document.addEventListener('click', event => {
      if (!options.enabled) return;
      const copyBtn = event.target?.closest?.('[data-testid="cascade-system-message-toolbar"] button[aria-label="Copy"], [data-testid="cascade-system-message-toolbar"] button[aria-label="复制"]');
      if (!copyBtn) return;
      const extracted = adapter.finalResponseText?.(copyBtn);
      if (extracted?.finalText) {
        pendingFinalCopy = { text: extracted.finalText, until: Date.now() + 250 };
      }
    }, { capture: true, signal: signalController.signal });

    let refreshQueued = false, activeRefreshId = '', lastRunningConvId = '', lastStateFetchedAt = 0;
    const stateValueSig = r => {
      if (!r || typeof r !== 'object') return '';
      const cw = r.contextWindow || {}, tel = r.telemetry || {}, prog = r.progress || {};
      const turns = Array.isArray(r.turns) ? r.turns : [];
      const reqs = Array.isArray(r.requests) ? r.requests : [];
      const reqSummary = r.requestSummary && typeof r.requestSummary === 'object' ? r.requestSummary : null;
      const lastReq = reqs.at(-1) || null;
      const retryTotal = reqSummary
        ? (Number.isInteger(reqSummary.retryTotal) && reqSummary.retryTotal > 0 ? reqSummary.retryTotal : 0)
        : reqs.reduce((sum, req) => sum + (Number.isInteger(req?.retries) && req.retries > 0 ? req.retries : 0), 0);
      const stallCount = reqSummary && Number.isInteger(reqSummary.streamStallCount) && reqSummary.streamStallCount > 0 ? reqSummary.streamStallCount : 0;
      const lastReqId = reqSummary ? (reqSummary.lastRequestId || '') : (lastReq?.id || '');
      const lastReqTs = reqSummary ? (reqSummary.lastRequestTimestampMs || '') : (lastReq?.timestampMs || '');
      const lastReqCacheHit = reqSummary ? (reqSummary.lastRequestCacheHitPercent ?? '') : (lastReq?.cacheHitPercent ?? '');
      const lastReqInput = reqSummary ? (reqSummary.lastRequestInputTokens ?? '') : (lastReq?.inputTokens ?? '');
      const lastReqCacheRead = reqSummary ? (reqSummary.lastRequestCacheReadTokens ?? '') : (lastReq?.cacheReadTokens ?? '');
      const reqCount = reqSummary && Number.isInteger(reqSummary.totalCount) ? reqSummary.totalCount : reqs.length;
      const tasks = Array.isArray(prog.tasks) ? prog.tasks : [];
      const tasksSig = tasks.map(t => `${t?.status || ''}:${t?.title || t?.text || ''}`).join(',');
      return [
        r.conversationId || '', r.modelName || '', r.latestResponseModel || '',
        Array.isArray(r.responseModels) ? r.responseModels.join(',') : '',
        r.variantSwitched ? 1 : 0, r.routingKind || '',
        Array.isArray(r.modelBreakdown) ? r.modelBreakdown.map(m => `${m?.id || ''}:${Array.isArray(m?.responseModels) ? m.responseModels.join(',') : ''}`).join(';') : '',
        cw.usedTokens ?? '', cw.maxTokens ?? '', cw.usedPercent ?? '',
        cw.compactedPending ? 1 : 0, cw.compactions || 0,
        cw.inputTokens ?? '', cw.cacheReadTokens ?? '',
        tel.turnCount ?? '', tel.stepCount ?? '', tel.totalTokens ?? '',
        tel.requestCount ?? '', tel.errorCount ?? '', tel.toolCount ?? '',
        tel.tps ?? '', tel.peakTps ?? '', tel.latestTps ?? '', tel.cacheHitPercent ?? '',
        tel.avgTtftMs ?? '', tel.p50TtftMs ?? '', tel.p90TtftMs ?? '', tel.lastTtftMs ?? '',
        retryTotal, stallCount,
        prog.status || '', prog.phase || '', prog.phaseDetail || '', prog.phaseElapsedMs ?? '',
        prog.retryCount ?? '', prog.activeSubagentCount ?? '', prog.toolCount ?? '',
        Array.isArray(prog.recentActivity) ? prog.recentActivity.length : 0,
        tasks.length, tasksSig,
        turns.length,
        turns.map(turnValueSig).join('|'),
        lastReqId, lastReqTs,
        lastReqCacheHit, lastReqInput, lastReqCacheRead,
        reqCount,
        Array.isArray(r.errors) ? r.errors.length : 0
      ].join('|');
    };
    async function refresh(fromInterval = false) {
      if (disposed) return;
      if (busy) { if (!fromInterval) refreshQueued = true; return; }
      busy = true;
      const id = currentId();
      activeRefreshId = id;
      try {
        if (adapter.isAutoCommitConversation?.(id)) return;
        if (!settingsLoaded) { await acceptSettings(await request('settings.get')); applyOptions(); settingsLoaded = true; mount(); emit(); }
        if(!options.enabled) return;
        const switchedId = id !== lastId;
        if (switchedId) {
          state = id ? (stateCache.get(id) || null) : null;
          lastId = id;
          lastStateFetchedAt = 0;
          mount();
          emit();
        }
        const execution = id ? adapter.executionState?.(id) : null;
        const isNowRunning = Boolean(id && execution?.conversationId === id && isExecActive(execution));
        const wasRunning = Boolean(lastRunningConvId && lastRunningConvId === id);
        const turnJustFinished = Boolean(wasRunning && execution?.conversationId === id && !isNowRunning);
        if (isNowRunning) lastRunningConvId = id;
        else if (wasRunning) lastRunningConvId = '';
        if (isNowRunning !== wasRunning) emit();
        const nowMs = Date.now();
        if (quotaSnapshot && !currentQuota()) {
          quotaSnapshot = null;
          lastAccountAt = 0;
          emit();
        }
        const canRetryFail = !lastAccountFailAt || nowMs - lastAccountFailAt > ACCOUNT_FAIL_BACKOFF_MS;
        if (needsBackgroundQuotaSync() && canRetryFail &&
          nowMs - lastAccountAt >= (turnJustFinished ? TURN_FINISH_PASSIVE_MIN_GAP_MS : ACCOUNT_POLL_MS)) {
          void refreshAccount(false).catch(() => {});
        }
        if (fromInterval && !switchedId && !isNowRunning && !wasRunning && !turnJustFinished && id && state?.conversationId === id && lastStateFetchedAt > 0 && nowMs - lastStateFetchedAt < 6000) {
          return;
        }
        const extraIds = [...new Set(
          [...resolveSlotAll(document, 'composerAnchor')]
            .map(el => {
              const card = el.closest('.surface-composer-card');
              return card ? composerConversationId(el, card) : '';
            })
            .filter(cid => cid && cid !== id)
        )].slice(0, 4);
        if (!id && !extraIds.length) return;
        const mainKnownRev = (state?.conversationId === id ? state?.stateRev : stateCache.get(id)?.stateRev) || 0;
        const settingsRevBeforeFetch = settingsRevision;
        const [mainReply, ...extraReplies] = await Promise.all([
          id ? request('state', { conversationId: id, execution, ...(mainKnownRev ? { knownRev: mainKnownRev } : {}) }) : Promise.resolve(null),
          ...extraIds.map(extraId => {
            const extraKnownRev = stateCache.get(extraId)?.stateRev || 0;
            return request('state', { conversationId: extraId, ...(extraKnownRev ? { knownRev: extraKnownRev } : {}) }).then(reply => ({ extraId, reply })).catch(() => null);
          })
        ]);
        let updatedAny = false;
        for (const item of extraReplies) {
          if (item?.reply && !item.reply.unchanged) {
            const prevExtra = stateCache.get(item.extraId);
            const changed = !prevExtra || stateValueSig(prevExtra) !== stateValueSig(item.reply);
            rememberState(item.extraId, item.reply);
            if (changed) updatedAny = true;
          }
        }
        if (id && mainReply && !mainReply.unchanged) {
          const prevMain = (state?.conversationId === id ? state : null) || stateCache.get(id);
          const mainChanged = !prevMain || stateValueSig(prevMain) !== stateValueSig(mainReply);
          let settingsChanged = false;
          if (mainReply.settings && typeof mainReply.settings === 'object' && settingsRevision === settingsRevBeforeFetch) {
            const merged = { ...defaults, ...mainReply.settings };
            const sameSettingVal = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));
            for (const k of Object.keys(merged)) {
              if (!sameSettingVal(options[k], merged[k])) { settingsChanged = true; break; }
            }
            if (settingsChanged) {
              const revBeforeAccept = settingsRevision;
              try {
                await acceptSettings(merged);
              } catch {
                if (settingsRevision === revBeforeAccept + 1) {
                  options = merged;
                }
              }
              applyOptions();
            }
          }
          rememberState(id, mainReply);
          if (id === currentId()) {
            const switchedToMain = state?.conversationId !== mainReply.conversationId;
            const hadState = Boolean(state);
            // Always adopt the latest server snapshot and stateRev so subsequent polls send the updated knownRev;
            // only trigger a UI remount/emit when visible values or settings actually changed.
            state = mainReply;
            lastConversation = mainReply;
            if (switchedToMain || mainChanged || !hadState || settingsChanged) {
              updatedAny = true;
            }
          }
        } else if (id && mainReply?.unchanged) {
          const actMs = execution?.live?.lastActivityAtMs;
          const prevMain = (state?.conversationId === id ? state : null) || stateCache.get(id);
          const prog = prevMain?.progress;
          const syncNow = Date.now();
          if (
            Number.isFinite(actMs) &&
            actMs <= syncNow + 5000 &&
            prog?.status === 'running' &&
            (prog.phase === 'streaming' || prog.phase === 'thinking') &&
            Number.isFinite(prog.silentSinceMs) &&
            prog.silentSinceMs !== actMs
          ) {
            const prevSilentMs = Math.max(prog.silentMs || 0, syncNow - prog.silentSinceMs);
            const nextSilentMs = Math.max(0, syncNow - actMs);
            const updated = { ...prevMain, progress: { ...prog, silentSinceMs: actMs, silentMs: nextSilentMs } };
            rememberState(id, updated);
            if (id === currentId()) {
              state = updated;
              lastConversation = updated;
              if (prevSilentMs >= 90000 && nextSilentMs < 90000) updatedAny = true;
            }
          }
        }
        lastStateFetchedAt = Date.now();
        if (updatedAny) { if (isUserInteracting()) pendingDeferredMount = true; else mount(); emit(); }
      } catch { /* Keep the last confirmed data during a transient host reconnect. */ }
      finally {
        busy = false;
        activeRefreshId = '';
        if (refreshQueued && !disposed) { refreshQueued = false; void refresh(); }
      }
    }
    let mountTimer, touchReleaseTimer, scrollReleaseTimer, typingReleaseTimer, pendingDeferredMount = false, touchDragging = false, scrollActive = false, imeComposing = false, typingActive = false;
    const isUserInteracting = () => touchDragging || scrollActive || imeComposing || typingActive;
    let pendingMountRegions;
    const scheduleMount = (delay = 80, dirty = null) => {
      if (disposed) return;
      if (dirty === null || pendingMountRegions === undefined) pendingMountRegions = dirty;
      else if (pendingMountRegions) {
        pendingMountRegions.sidebar ||= dirty.sidebar;
        for (const response of dirty.responses) pendingMountRegions.responses.add(response);
      }
      if (isUserInteracting()) { pendingDeferredMount = true; return; }
      if (mountTimer) return;
      mountTimer = setTimeout(() => {
        mountTimer = null;
        if (disposed) return;
        if (isUserInteracting()) { pendingDeferredMount = true; return; }
        pendingDeferredMount = false;
        const dirty = pendingMountRegions;
        pendingMountRegions = undefined;
        mount(dirty);
      }, delay);
    };
    const flushDeferredMount = () => {
      if (pendingDeferredMount && !isUserInteracting() && !disposed) {
        pendingDeferredMount = false;
        scheduleMount(40);
      }
    };
    if (typeof document.addEventListener === 'function') {
      const passiveOpts = { capture: true, passive: true, signal: signalController.signal };
      const onTouchActive = () => {
        touchDragging = true;
        clearTimeout(touchReleaseTimer);
        touchReleaseTimer = setTimeout(() => { touchDragging = false; flushDeferredMount(); }, 600);
      };
      const onTouchEnd = () => {
        clearTimeout(touchReleaseTimer);
        touchReleaseTimer = setTimeout(() => { touchDragging = false; flushDeferredMount(); }, 180);
      };
      const onScrollActive = () => {
        scrollActive = true;
        clearTimeout(scrollReleaseTimer);
        scrollReleaseTimer = setTimeout(() => { scrollActive = false; flushDeferredMount(); }, 220);
      };
      const isEditableInputTarget = target => {
        const el = target?.nodeType === 1 ? target : target?.parentElement;
        if (!el) return false;
        if (typeof el.closest === 'function') {
          try { if (el.closest('[contenteditable],textarea,input')) return true; } catch {}
        }
        const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
        return tag === 'TEXTAREA' || tag === 'INPUT' || el.isContentEditable === true;
      };
      const onTypingActive = event => {
        if (event?.target && !isEditableInputTarget(event.target)) return;
        typingActive = true;
        clearTimeout(typingReleaseTimer);
        typingReleaseTimer = setTimeout(() => { typingActive = false; flushDeferredMount(); }, 300);
      };
      document.addEventListener('touchstart', onTouchActive, passiveOpts);
      document.addEventListener('touchmove', onTouchActive, passiveOpts);
      document.addEventListener('touchend', onTouchEnd, passiveOpts);
      document.addEventListener('touchcancel', onTouchEnd, passiveOpts);
      document.addEventListener('wheel', onScrollActive, passiveOpts);
      document.addEventListener('scroll', onScrollActive, passiveOpts);
      document.addEventListener('beforeinput', onTypingActive, passiveOpts);
      document.addEventListener('input', onTypingActive, passiveOpts);
      document.addEventListener('paste', onTypingActive, passiveOpts);
      const clearImeComposing = () => {
        if (!imeComposing) return;
        imeComposing = false;
        flushDeferredMount();
      };
      document.addEventListener('compositionstart', () => { imeComposing = true; }, passiveOpts);
      document.addEventListener('compositionend', clearImeComposing, passiveOpts);
      document.addEventListener('focusout', clearImeComposing, passiveOpts);
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearImeComposing(); }, passiveOpts);
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('blur', clearImeComposing, { passive: true, signal: signalController.signal });
      }
    }
    const OBSERVER_IGNORE_SELECTOR = '[data-agy-modal-root],[data-agy-powertools-root],[data-agy-ext-root],[contenteditable],[data-markdown-root],[data-testid="planner-response-text"],[data-testid="agy-context-popup"],[data-testid="agy-stats-popup"],[data-testid="agy-quota-burn-popover"],[data-testid="agy-conv-context-menu"],[data-testid="agy-conv-context-submenu"],[data-testid="agy-conv-rename-dialog"],[data-testid="agy-conv-delete-dialog"],[data-testid="agy-sidebar-drop-overlay"],.react-tooltip,.pt-tip-pop';
    const isIgnoredObserverRecord = (record, targetCache) => {
      const target = record.target;
      if (target && typeof target === 'object' && targetCache) {
        let ignored = targetCache.get(target);
        if (ignored === undefined) {
          ignored = Boolean(target.closest?.(OBSERVER_IGNORE_SELECTOR));
          targetCache.set(target, ignored);
        }
        if (ignored) return true;
      } else if (target?.closest?.(OBSERVER_IGNORE_SELECTOR)) {
        return true;
      }
      if (record.type === 'childList') {
        const nodes = [...(record.addedNodes || []), ...(record.removedNodes || [])];
        if (nodes.length > 0 && nodes.every(n => n?.nodeType === 1 && n.matches?.('[data-agy-ext-root],[data-agy-modal-root]'))) return true;
      }
      return false;
    };
    const observer = new MutationObserver(records => {
      const dirty = { sidebar: false, responses: new Set() };
      const ignoredTargets = new Map();
      for (const record of records) {
        if (isIgnoredObserverRecord(record, ignoredTargets)) continue;
        const target = record.target;
        const response = target?.closest?.('[data-testid="agent-response"]');
        if (response && target !== response && target?.closest?.('[data-testid="worked-for-collapsible"]')) {
          dirty.responses.add(response);
        } else if (target?.closest?.('.agy-sidebar-row') && !target?.closest?.('[data-testid="sidebar-navigation-items"]')) {
          dirty.sidebar = true;
        } else {
          scheduleMount(80);
          return;
        }
      }
      if (dirty.sidebar || dirty.responses.size) scheduleMount(80, dirty);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    let lastAnchorWarning = '';
    const checkAnchors = () => {
      const missing = missingAnchors(document, { conversationActive: Boolean(state?.conversationId) && currentId() === state.conversationId });
      if (!missing.length) { lastAnchorWarning = ''; return; }
      const text = anchorWarning(missing, lastAnchorWarning);
      if (text) {
        lastAnchorWarning = missing.join(',');
        console.warn(`[agy-tools] ${text}`);
      }
    };
    const periodicRefresh = () => {
      if (disposed || busy) return;
      if (typeof document?.visibilityState === 'string' && document.visibilityState === 'hidden') return;
      if (isUserInteracting()) return;
      checkAnchors();
      void refresh(true);
    };
    const timer = setInterval(periodicRefresh, 2000);
    globalThis.__agyPowertools = {
      version,
      bundleHash,
      get status() {
        const expectedRings = (options.enabled && options.contextRing)
          ? [...resolveSlotAll(document, 'composerAnchor')].filter(el => {
              const card = el.closest('.surface-composer-card');
              if (!card) return false;
              const cid = composerConversationId(el, card);
              return Boolean(stateForConversation(cid)?.conversationId);
            }).length
          : 0;
        const actualRings = document.querySelectorAll('[data-testid="agy-context-ring-trigger"]').length;
        const managementExpected=document.querySelector('a[href="/customizations"],[data-testid="sidebar-navigation-items"]');
        const healthy=!disposed&&!renderError&&(!expectedRings||actualRings===expectedRings)&&(!managementExpected||!!document.querySelector('[data-testid="agy-management-trigger"]'));
        return {conversationId:state?.conversationId||'',clientVersion,clientWarning:gate.warning,verified:gate.verified,supported:true,mounted:[...roots.values()].filter(r=>r.kind==='ring'&&r.mount.isConnected).length,healthy,nativeComponents:true,degraded:Array.isArray(globalThis.__agyNativeDegraded)?globalThis.__agyNativeDegraded:[],error:renderError||undefined,anchors:missingAnchors(document,{conversationActive:Boolean(state?.conversationId)&&currentId()===state.conversationId})};
      },
      fork: adapter.fork,
      get settings() { return { ...options }; },
      async syncSettings(patch) {
        if (disposed || !patch || typeof patch !== 'object') return;
        // 必须走 changeSettings：它负责调用宿主 settings.set 落盘，直接 acceptSettings 只改内存，重启即丢
        await changeSettings({ ...patch });
      },
      get account() {return currentQuota()?.response||null;},
      get dashboard(){return dashboard;},
      dispose() {
        disposed = true;
        loadingQuotaHistory = null;
        lastDocStyleKey = ''; lastOverviewPinKey = ''; lastOverviewPinAt = 0; lastOverviewPinResizeAt = 0; touchDragging = false; scrollActive = false; imeComposing = false; typingActive = false; pendingDeferredMount = false; pendingFinalCopy = null; if (wrappedClipboardWriteText && clipObj?.writeText === wrappedClipboardWriteText) { try { if (hadOwnWriteText) clipObj.writeText = origClipboardWriteText; else delete clipObj.writeText; } catch {} } clearOutlineGraceTimer(); clearOutlineAttrObserver(); clearOverviewPinResizeTimer(); signalController.abort(); stopOverviewNavigation?.(); stopResolvedNavigation?.(); subscribedRouter = null; observer.disconnect(); clearInterval(timer); clearTimeout(mountTimer); clearTimeout(touchReleaseTimer); clearTimeout(scrollReleaseTimer); clearTimeout(typingReleaseTimer); clearTimeout(updateTimer); stateCache.clear();
        if (readNativeHook(menuName) === extendedMenu) writeNativeHook(menuName, originalMenu);
        resolveOverviewHost(null);
        for (const entry of roots.values()) { entry.root.unmount(); entry.mount.remove(); } roots.clear();
        sidebarMonitor?.dispose(); composerBeam?.dispose(); localizer?.dispose(); panels?.dispose(); adapter.dispose?.(); densityStyle.remove(); fontSizeStyle.remove(); globalThis.__agyLinuxViewportState?.restore?.(); delete globalThis.__agyLinuxViewportState; clearViewportProps(document.documentElement); document.documentElement.removeAttribute('data-agy-compact'); document.documentElement.removeAttribute('data-agy-font-size'); document.documentElement.removeAttribute('data-agy-keep-outline'); document.documentElement.removeAttribute('data-agy-pin-overview'); listeners.clear();
        for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(new Error('已断开')); } pending.clear(); receiveChunks.clear();
        delete globalThis.__agyPowertools; delete globalThis.__agyPowertoolsReceive; delete globalThis.__agyPowertoolsReceiveChunk;
      }
    };
    try { applyOptions(); } catch {}
    try { mount(); } catch (err) { try { console.error('[agy-tools] mount error:', err); } catch {} }
    void refresh();
    void request('update.status').then(info => { if (!disposed && info && typeof info === 'object') { updateInfo = info; emit(); } }).catch(() => {});
    updateTimer = setTimeout(() => { updateTimer = null; if (!disposed) void loadUpdateStatus(false); }, 3000);
  }
})();
