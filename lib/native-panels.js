(() => {
  globalThis.__agyPanels = function createPanels(env) {
    const R=React,h=R.createElement,t=env.t,D=globalThis.__agyDashboard;
    const isReactComponent=c=>typeof c==='function'||Boolean(c&&typeof c==='object'&&(c.$$typeof===Symbol.for('react.memo')||c.$$typeof===Symbol.for('react.forward_ref')));
    const getNativeMarkdown=()=>{
      const md=env.bindings?.markdown??globalThis.__agyNativeBindings?.markdown;
      return isReactComponent(md)?md:null;
    };
    const getNativeCollapsible=()=>{
      const comp=env.bindings?.k0??globalThis.__agyNativeBindings?.k0??(typeof k0!=='undefined'?k0:null);
      return isReactComponent(comp)?comp:null;
    };
    const NativeMarkdownBoundary=R.Component?class extends R.Component{
      constructor(props){super(props);this.state={failed:false,lastText:props.text};}
      static getDerivedStateFromError(){return{failed:true};}
      static getDerivedStateFromProps(props,state){
        if(state.failed&&props.text!==state.lastText)return{failed:false,lastText:props.text};
        return null;
      }
      componentDidCatch(){}
      render(){return this.state.failed?this.props.fallback():this.props.children;}
    }:null;
    const helpers=()=>globalThis.__agyAccounts||null;
    const stripTrailingZero=s=>s.replace(/\.0+$|(\.\d*[1-9])0+$/,'$1');
    const n=value=>{
      if(value==null||!Number.isFinite(Number(value)))return '-';
      const v=Number(value),opts=env.options?.()||{};
      if(opts.tokenUnit==='zh'){
        const abs=Math.abs(v),wan=opts.language==='zh-TW'?'萬':'万',yi=opts.language==='zh-TW'?'億':'亿';
        if(abs>=1e8)return `${stripTrailingZero((v/1e8).toFixed(2))}${yi}`;
        if(abs>=1e4)return `${stripTrailingZero((v/1e4).toFixed(abs>=1e6?1:2))}${wan}`;
        return String(Math.round(v));
      }
      return new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(v);
    };
    const pad2=v=>String(v).padStart(2,'0');
    const time=value=>{if(!value)return '-';const d=new Date(value);return Number.isFinite(d.getTime())?`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`:'-';};
    const toTw=s=>typeof globalThis.__agyToZhTw==='function'?globalThis.__agyToZhTw(s):s;
    const text=(zh,en)=>globalThis.__agyI18n?.uiText?.(zh,en,env.options().language) ?? (env.options().language==='zh-TW'?toTw(zh):env.options().language==='zh-CN'?zh:en);
    const codexServiceTierToken=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(value)?value:'';
    const subLabel=(zh,en)=>text(zh,en);
    const icon=(name,size=16,extra={})=>h(dq,{name:({token:'stacks',payments:'receipt_long',swap_horiz:'compare_arrows',expand_more:'keyboard_arrow_down',delete_sweep:'cleaning_services'})[name]||name,size,...extra});
    const quoteIcon=(size=14,extra={})=>h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'currentColor','aria-hidden':true,style:{flexShrink:0,display:'block'},...extra},h('path',{d:'M6 17h3l2-4V7H5v6h3l-2 4zm8 0h3l2-4V7h-6v6h3l-2 4z'}));
    const globeIcon=(size=14,extra={})=>h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.9,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,style:{flexShrink:0,display:'block'},...extra},h('circle',{cx:12,cy:12,r:9}),h('path',{d:'M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18'}));
    const emptyRows=[];
    const emptyCapabilities=[];
    const useMemo=R.useMemo||((compute)=>compute());
    const useScopedData=(select,deps=[])=>{
      const snapshot=useMemo(()=>{
        let hasRev=false,lastRev,previous,version=0;
        return ()=>{
          const rev=typeof env.revision==='function'?env.revision():undefined;
          if(rev!==undefined&&hasRev&&Object.is(rev,lastRev))return version;
          const next=select();
          lastRev=rev;
          hasRev=rev!==undefined;
          if(!previous||next.length!==previous.length||next.some((value,index)=>!Object.is(value,previous[index]))){previous=next;version++;}
          return version;
        };
      },deps);
      return typeof env.subscribe==='function'?R.useSyncExternalStore?.(env.subscribe,snapshot):0;
    };
    const useData=()=>typeof R.useSyncExternalStore==='function'&&typeof env.subscribe==='function'?R.useSyncExternalStore(env.subscribe,env.revision):0;
    const button=(label,onClick,extra={})=>h(Uy,{variant:'ghost',size:'sm',onClick,...extra},t(label));
    const item=(label,value)=>h(UP,{label:t(label),rightElement:h('span',{className:'tabular-nums'},value)});
    const section=(title,children)=>h(VP,{title:t(title)},children);
    const card=(title,children,right)=>h('section',{className:'pt-card'},h('div',{className:'pt-card-head'},typeof title==='string'?h('h2',null,t(title)):title,right),children);
    const style=document.createElement('style');style.dataset.agyPanelStyle='';style.textContent=`
      .pt-page,.pt-qp{--pt-motion-fast:120ms;--pt-motion-enter:180ms;--pt-ease-out:cubic-bezier(.22,1,.36,1)}
      .pt-page{--pt-success-text:color-mix(in srgb,var(--success) 78%,var(--foreground));--pt-error-text:color-mix(in srgb,var(--error) 78%,var(--foreground));--pt-page-width:880px;container:agy-page/inline-size;height:100%;display:grid;grid-template-rows:auto minmax(0,1fr);overflow:clip;background:var(--background);color:var(--foreground)}
      .pt-page[data-page-tab=requests]{--pt-page-width:980px}
      .pt-page[data-page-tab=errors]{--pt-page-width:1200px}
      .pt-page[data-sticky-filter=true] .pt-content{padding-top:0;scroll-padding-top:64px}
      .pt-header-wrap{position:relative;z-index:20;width:100%;box-sizing:border-box;padding:16px 24px 12px;background:var(--background);border-bottom:1px solid transparent;transition:border-color 140ms ease}
      .pt-header-wrap[data-scrolled]{border-bottom-color:var(--border)}
      .pt-page[data-sticky-filter=true] .pt-header-wrap[data-scrolled]{border-bottom-color:transparent}
      .pt-page .pt-filter-bar{position:sticky;top:0;z-index:19;background:var(--background);padding:16px 4px 12px;margin:0 -4px;border-bottom:1px solid transparent;transition:border-color 140ms ease}
      .pt-page[data-sticky-filter=true][data-scrolled] .pt-filter-bar{border-bottom-color:var(--border)}
      .pt-content{--pt-content-gutter:24px;--pt-content-bottom:26px;box-sizing:border-box;width:100%;min-height:0;padding:8px var(--pt-content-gutter) var(--pt-content-bottom);display:flex;flex-direction:column;gap:16px;overflow:auto;scrollbar-gutter:stable;scroll-padding-top:12px;background:var(--background)}
      .pt-header,.pt-alert,.pt-body{width:100%;max-width:var(--pt-page-width);margin-inline:auto;min-width:0}
      .pt-body{flex:1 0 auto;display:flex;flex-direction:column}
      .pt-content:has(>.pt-body>.pt-settings){padding:8px 0 0;overflow:hidden;scrollbar-gutter:auto}
      .pt-body:has(>.pt-settings){flex:1;min-height:0;max-width:none}
      .pt-header{max-width:880px}
      .pt-header{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:12px 20px}
      .pt-header h1{display:flex;align-items:center;gap:10px;margin:0;font-size:20px;font-weight:var(--agy-fw-semibold,600);letter-spacing:-.025em;line-height:1.25}
      .pt-heading-icon,.pt-metric-icon{display:grid;place-items:center;flex:none;color:var(--primary);background:color-mix(in srgb,var(--primary) 12%,var(--card));border-radius:8px}
      .pt-heading-icon{width:32px;height:32px}
      .pt-header>.pt-toolbar{justify-content:flex-end;flex-wrap:nowrap;gap:10px}
      .pt-header>.pt-toolbar>.pt-tabs{min-width:0}
      .pt-header>.pt-toolbar>button{flex:none}
      .pt-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .pt-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.pt-stack{display:flex;flex-direction:column;gap:16px}
      .pt-page h3,.pt-section-title{margin:0;font-size:15px;font-weight:var(--agy-fw-semibold,600)!important;line-height:1.35;color:var(--foreground);letter-spacing:-.01em}
      .pt-tabs{box-sizing:border-box;display:inline-flex;align-items:center;min-height:32px;border:1px solid var(--border);border-radius:9999px;padding:2px;gap:2px;user-select:none;max-width:100%;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;background:color-mix(in oklab,var(--secondary) 20%,transparent);--pt-tab-active-bg:var(--secondary);--pt-tab-active-shadow:none;--pt-tab-radius:9999px}
      .pt-tabs::-webkit-scrollbar{display:none}
      .pt-tab{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:26px;padding:0 10px;white-space:nowrap;border-radius:9999px;border:0;background:transparent;color:var(--secondary-foreground);cursor:pointer;font:inherit;font-size:13px;font-weight:var(--agy-fw-normal,400);line-height:1.25;outline:none;transition:background-color var(--pt-motion-fast,120ms) ease,color var(--pt-motion-fast,120ms) ease}
      .pt-tab:not([aria-current=page]):hover{background:color-mix(in srgb,var(--foreground) 5%,transparent);color:var(--foreground)}
      .pt-tabs,.pt-qp-tabs{position:relative}
      .pt-tab,.pt-qp-tab{position:relative}
      .pt-tab[aria-current=page],.pt-qp-tab[aria-current=page]{background:var(--pt-tab-active-bg);color:var(--foreground);box-shadow:var(--pt-tab-active-shadow)}
      :is(.pt-tabs,.pt-qp-tabs)[data-tab-indicator]::before{
        content:'';position:absolute;inset:0 auto auto 0;pointer-events:none;
        width:var(--pt-tab-w);height:var(--pt-tab-h);transform:translate(var(--pt-tab-x),var(--pt-tab-y));
        border-radius:var(--pt-tab-radius);background:var(--pt-tab-active-bg);box-shadow:var(--pt-tab-active-shadow)
      }
      :is(.pt-tabs,.pt-qp-tabs)[data-tab-indicator] > [aria-current=page]{background:transparent;box-shadow:none}
      .pt-tab:focus-visible,.pt-field:focus-visible,.pt-table-wrap:focus-visible{outline:2px solid var(--primary);outline-offset:-2px}
      .pt-field{box-sizing:border-box;min-height:34px;border:1px solid var(--border);border-radius:8px;background:var(--card);padding:0 10px;max-width:100%;font-size:13px;line-height:1.35;color:var(--foreground);display:inline-flex;align-items:center;justify-content:space-between;gap:8px;font:inherit;font-size:13px;font-weight:var(--agy-fw-normal,400);line-height:1.35;cursor:pointer;min-width:0;outline:none;transition:background-color var(--pt-motion-fast,120ms) ease,border-color var(--pt-motion-fast,120ms) ease}
      .pt-field:hover:not(:disabled),.pt-field[aria-expanded=true]{background:var(--secondary);border-color:color-mix(in srgb,var(--foreground) 20%,var(--border))}
      .pt-field>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pt-field:disabled{opacity:.42;cursor:not-allowed}
      .pt-search{box-sizing:border-box;display:flex;align-items:center;gap:7px;min-height:32px;height:32px;min-width:min(176px,100%);max-width:100%;flex:1;padding:0 12px;border:1px solid color-mix(in srgb,var(--border) 68%,transparent);border-radius:9999px;background:color-mix(in srgb,var(--secondary) 72%,var(--card));color:var(--muted-foreground);font-size:13px;line-height:1.35;transition:background-color var(--pt-motion-fast,120ms) ease,border-color var(--pt-motion-fast,120ms) ease,box-shadow var(--pt-motion-fast,120ms) ease}
      .pt-search:hover{background:color-mix(in srgb,var(--secondary) 92%,var(--card));border-color:color-mix(in srgb,var(--foreground) 14%,var(--border))}
      .pt-search:focus-within{border-color:color-mix(in srgb,var(--foreground) 24%,var(--border));box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 16%,transparent);background:var(--card)}
      .pt-search input,.pt-search input:focus,.pt-search input:focus-visible,.pt-search input:active,div.pt-search input[type=search]:is(:focus,:focus-visible,:active){min-width:0;width:100%;height:100%;padding:0;margin:0;background:transparent!important;border:0!important;outline:0 none!important;outline-color:transparent!important;outline-width:0!important;outline-style:none!important;outline-offset:0!important;box-shadow:none!important;--tw-ring-shadow:0 0 #0000!important;--tw-ring-offset-shadow:0 0 #0000!important;-webkit-appearance:none;appearance:none;color:var(--foreground);font:inherit;line-height:1.35}
      @layer theme {
        .pt-search input,.pt-search input:focus,.pt-search input:focus-visible,.pt-search input:active{outline:0 none!important;outline-color:transparent!important;outline-width:0!important;outline-style:none!important;outline-offset:0!important;box-shadow:none!important;border:0!important;--tw-ring-shadow:0 0 #0000!important;--tw-ring-offset-shadow:0 0 #0000!important}
      }
      .pt-search input::placeholder{color:var(--muted-foreground);opacity:.85}
      .pt-search input::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}
      .pt-filter-bar .pt-muted{min-width:0;overflow-wrap:anywhere}
      .pt-range-note{display:inline-flex;align-items:center;padding:2px 8px;border-radius:9999px;font-size:11px;line-height:1.35;color:var(--muted-foreground);border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 55%,transparent);cursor:help}
      .pt-active-filters{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-basis:100%}
      .pt-filter-chip{display:inline-flex;align-items:center;gap:5px;max-width:260px;height:24px;padding:0 5px 0 9px;border-radius:9999px;font-size:11.5px;line-height:1;border:1px solid color-mix(in srgb,var(--primary) 34%,var(--border));background:color-mix(in srgb,var(--primary) 10%,var(--card));color:var(--foreground)}
      .pt-filter-chip>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-filter-chip-clear{display:inline-grid;place-items:center;width:16px;height:16px;flex:none;border:0;border-radius:9999px;background:transparent;color:var(--muted-foreground);cursor:pointer;padding:0;font-size:13px;line-height:1;transition:background-color 120ms ease,color 120ms ease}
      .pt-filter-chip-clear:hover{background:color-mix(in srgb,var(--foreground) 10%,transparent);color:var(--foreground)}
      .pt-filter-chip-clear:focus-visible,.pt-filter-chip-action:focus-visible,.pt-drill-link:focus-visible,.pt-drill-btn:focus-visible{outline:2px solid var(--primary);outline-offset:1px}
      .pt-filter-chip-action{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 8px;border-radius:9999px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font:inherit;font-size:11.5px;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}
      .pt-filter-chip-action:hover{background:color-mix(in srgb,var(--secondary) 65%,transparent);color:var(--foreground)}
      .pt-drill-link{border:0;background:transparent;padding:1px 5px;margin:-1px -5px;border-radius:5px;font:inherit;cursor:pointer;transition:background-color 120ms ease}
      .pt-drill-link:hover{background:color-mix(in srgb,var(--error) 12%,transparent);text-decoration:underline;text-underline-offset:2px}
      .pt-drill-btn{display:inline-grid;place-items:center;flex:none;width:20px;height:20px;border:0;border-radius:5px;background:transparent;color:var(--muted-foreground);cursor:pointer;padding:0;opacity:.55;transition:opacity 120ms ease,background-color 120ms ease,color 120ms ease}
      .pt-drill-btn:hover,.pt-drill-btn:focus-visible{opacity:1;background:color-mix(in srgb,var(--foreground) 8%,transparent);color:var(--foreground)}
      .pt-model-row{cursor:pointer;transition:background-color 120ms ease,opacity 120ms ease}
      .pt-model-row:hover{background:color-mix(in srgb,var(--secondary) 48%,transparent)}
      .pt-model-row:hover .pt-drill-btn,.pt-project-row:hover .pt-drill-btn{opacity:.95}
      .pt-model-row[data-selected=true]{background:color-mix(in srgb,var(--primary) 10%,transparent);box-shadow:inset 3px 0 0 var(--primary)}
      .pt-model-row[data-dim=true]{opacity:.52}
      .pt-model-row[data-dim=true]:hover{opacity:.88}
      .pt-model-row:focus-visible{outline:2px solid var(--primary);outline-offset:-2px}
      .pt-empty-state{padding:32px 16px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px}
      .pt-empty-state strong{font-size:13px;font-weight:var(--agy-fw-medium,500);line-height:1.45}
      .pt-empty-icon{display:grid;place-items:center;width:36px;height:36px;border:1px solid var(--border);border-radius:10px;background:var(--secondary);color:var(--muted-foreground)}
      .pt-card.pt-metric{background:linear-gradient(155deg,color-mix(in srgb,var(--primary) 5%,var(--card)),var(--card) 70%)}
      .pt-metric-label{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
      .pt-metric-icon{width:28px;height:28px}
      .pt-metric .pt-value{overflow-wrap:anywhere}
      .pt-metric-counts{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}
      .pt-card{border:1px solid var(--border);border-radius:12px;background:var(--card);overflow:hidden;min-width:0}.pt-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px 10px;flex-wrap:wrap}.pt-card-head h2{font-size:14px;font-weight:var(--agy-fw-medium,500);line-height:1.35;margin:0}
      @keyframes pt-skel-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
      .pt-skel{display:block;border-radius:6px;background:linear-gradient(90deg,color-mix(in srgb,var(--secondary) 78%,transparent) 25%,color-mix(in srgb,var(--foreground) 7%,var(--secondary)) 50%,color-mix(in srgb,var(--secondary) 78%,transparent) 75%);background-size:200% 100%;animation:pt-skel-shimmer 1.6s ease-in-out infinite}
      .pt-skel-pill{border-radius:9999px}
      .pt-skel-ring{width:172px;max-width:100%;aspect-ratio:1;flex:none;background:linear-gradient(90deg,var(--secondary) 25%,color-mix(in srgb,var(--foreground) 7%,var(--secondary)) 50%,var(--secondary) 75%);background-size:200% 100%;mask-image:radial-gradient(circle closest-side,transparent 71%,#000 72% 84%,transparent 85%);animation:pt-skel-shimmer 1.6s ease-in-out infinite}
      .pt-skel-ring-sm{width:128px}
      .pt-skel-table{display:flex;flex-direction:column}
      .pt-skel-tr{display:grid;grid-template-columns:132px minmax(0,1.4fr) 72px 84px 72px;align-items:center;gap:14px;padding:13px 16px;border-bottom:1px solid var(--border)}
      .pt-skel-tr:last-child{border-bottom:0}
      @media(prefers-reduced-motion:reduce){.pt-skel,.pt-skel-ring{animation:none!important}}
      .pt-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.pt-metric .pt-spark{margin-top:auto}.pt-metric{padding:15px 16px;display:flex;flex-direction:column;gap:8px}.pt-muted{color:var(--muted-foreground);font-size:12px;font-weight:var(--agy-fw-normal,400);line-height:1.45}.pt-value{font-size:26px;line-height:1.2;font-weight:var(--agy-fw-semibold,600);font-variant-numeric:tabular-nums;letter-spacing:-.02em}.pt-spark{width:100%;height:34px;display:block;color:var(--primary)}
      .pt-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.pt-table-wrap{overflow:auto;max-width:100%}.pt-table{width:100%;border-collapse:collapse;text-align:left;font-size:13px;font-variant-numeric:tabular-nums}.pt-table th{font-size:12px;color:var(--muted-foreground);font-weight:var(--agy-fw-normal,400);white-space:nowrap}.pt-table th,.pt-table td{padding:9px 11px;border-bottom:1px solid var(--border);vertical-align:middle}.pt-table tr:last-child td{border-bottom:0}.pt-status{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.pt-status[data-state=success]{color:var(--pt-success-text)}.pt-status[data-state=error]{color:var(--pt-error-text)}.pt-status-dot{width:6px;height:6px;flex:none;border-radius:50%;background:var(--muted-foreground)}.pt-status[data-state=success] .pt-status-dot{background:var(--success)}.pt-status[data-state=error] .pt-status-dot{background:var(--error)}.pt-requests{table-layout:fixed;min-width:840px}.pt-requests .pt-date{white-space:nowrap;font-size:12px;overflow:hidden;text-overflow:ellipsis}.pt-table .numeric{text-align:right;white-space:nowrap}
      .pt-errors{table-layout:fixed;min-width:600px}.pt-table thead tr{height:36px}.pt-requests tbody tr,.pt-errors tbody tr{height:46px}.pt-requests tbody tr:hover{background:color-mix(in srgb,var(--secondary) 45%,transparent)}.pt-cache-drop-row{background:color-mix(in srgb,var(--error) 8%,transparent);box-shadow:inset 3px 0 0 var(--error)}.pt-cache-drop-row:hover{background:color-mix(in srgb,var(--error) 13%,transparent)!important}.pt-cache-hit[data-tone=high]{color:var(--pt-success-text);font-weight:var(--agy-fw-medium,500)}.pt-cache-hit[data-tone=low]{color:var(--warning)}.pt-cache-hit[data-tone=drop]{color:var(--pt-error-text);font-weight:var(--agy-fw-semibold,600)}.pt-cache-drop-tag{display:inline-flex;align-items:center;padding:0 5px;height:15px;border-radius:4px;font-size:10px;font-weight:var(--agy-fw-semibold,600);line-height:1;background:color-mix(in srgb,var(--error) 16%,transparent);color:var(--pt-error-text);margin-top:2px}.pt-error-text{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;line-height:18px;max-height:36px}.pt-efforts{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;align-items:center}.pt-effort{font-size:11px;line-height:16px;padding:0 5px;border:1px solid var(--border);border-radius:4px;color:var(--muted-foreground)}
      .pt-errors tbody tr,.pt-errors tbody td{height:58px;box-sizing:border-box}
      .pt-errors tbody td{padding-block:0;vertical-align:middle}
      .pt-errors .pt-error-cell-content{max-height:56px;overflow:hidden}
      .pt-errors .pt-model-cell{flex-wrap:nowrap}
      .pt-errors .pt-model-cell>.pt-error-text{min-width:0}
      .pt-errors .pt-model-cell>.pt-source-tag,.pt-errors .pt-model-cell>.pt-compaction-tag,.pt-errors .pt-model-cell>.pt-cache-drop-tag{flex:none;white-space:nowrap}
      .pt-errors .pt-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-errors .pt-error-copy{text-align:right}
      .pt-price-mode{box-sizing:border-box;display:inline-flex;align-items:center;min-height:30px;gap:2px;padding:2px;border-radius:9999px;border:1px solid var(--border);background:color-mix(in oklab,var(--secondary) 20%,transparent)}
      .pt-price-mode-btn{min-height:24px;height:24px;padding:0 11px;border:0;border-radius:9999px;background:transparent;color:var(--secondary-foreground);font:inherit;font-size:12px;font-weight:var(--agy-fw-normal,400);cursor:pointer;white-space:nowrap;transition:background-color var(--pt-motion-fast,120ms) ease,color var(--pt-motion-fast,120ms) ease}
      .pt-price-mode-btn:not([aria-pressed=true]):hover{background:color-mix(in srgb,var(--foreground) 5%,transparent);color:var(--foreground)}
      .pt-price-mode-btn[aria-pressed=true]{background:var(--secondary);color:var(--foreground);font-weight:var(--agy-fw-medium,500);box-shadow:none}
      .pt-price-mode-btn:focus-visible{outline:2px solid var(--primary);outline-offset:-2px}
      .pt-model-cell{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
      .pt-compaction-tag{display:inline-flex;align-items:center;padding:0 5px;height:16px;border-radius:4px;font-size:10px;font-weight:var(--agy-fw-medium,500);line-height:1;white-space:nowrap;border:1px solid color-mix(in srgb,var(--primary) 28%,var(--border));background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary)}
      .pt-source-tag{display:inline-flex;align-items:center;padding:0 5px;height:16px;border-radius:4px;font-size:10px;font-weight:var(--agy-fw-medium,500);line-height:1;white-space:nowrap;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);background:color-mix(in srgb,var(--secondary) 72%,transparent);color:var(--muted-foreground);flex:none}
      .pt-source-tag[data-source=cli]{border-color:color-mix(in srgb,var(--primary) 32%,var(--border));background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary);font-weight:var(--agy-fw-semibold,600)}
      .pt-source-tag[data-source=t3]{border-color:color-mix(in srgb,#6366f1 34%,var(--border));background:color-mix(in srgb,#6366f1 12%,transparent);color:#5b5ce6;font-weight:var(--agy-fw-semibold,600)}
      .dark .pt-source-tag[data-source=t3]{border-color:color-mix(in srgb,#818cf8 40%,var(--border));background:color-mix(in srgb,#818cf8 16%,transparent);color:#a5b4fc}
      .pt-source-tag[data-source=orca]{border-color:color-mix(in srgb,#0d9488 34%,var(--border));background:color-mix(in srgb,#0d9488 12%,transparent);color:#0f766e;font-weight:var(--agy-fw-semibold,600)}
      .dark .pt-source-tag[data-source=orca]{border-color:color-mix(in srgb,#2dd4bf 40%,var(--border));background:color-mix(in srgb,#2dd4bf 16%,transparent);color:#5eead4}
      .pt-source-tag[data-source=acp]{border-color:color-mix(in srgb,#0284c7 34%,var(--border));background:color-mix(in srgb,#0284c7 12%,transparent);color:#0369a1;font-weight:var(--agy-fw-semibold,600)}
      .dark .pt-source-tag[data-source=acp]{border-color:color-mix(in srgb,#38bdf8 40%,var(--border));background:color-mix(in srgb,#38bdf8 16%,transparent);color:#7dd3fc}
      .pt-acp-box{display:flex;flex-direction:column;gap:8px;padding:10px 0 2px;border-top:1px solid color-mix(in srgb,var(--border) 65%,transparent);margin-top:4px}
      .pt-acp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-acp-list{display:flex;flex-direction:column;gap:6px}
      .pt-acp-row{display:flex;align-items:center;gap:8px;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid color-mix(in srgb,var(--border) 75%,transparent);background:color-mix(in srgb,var(--secondary) 36%,transparent);font-size:12px}
      .pt-acp-row[data-disabled=true]{opacity:.58}
      .pt-acp-row-check{width:14px;height:14px;flex:none;accent-color:var(--primary);cursor:pointer}
      .pt-acp-row-email{font-size:11px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
      .pt-acp-row-path{font-size:10px;font-family:var(--font-mono,ui-monospace,monospace);color:var(--muted-foreground);opacity:.72;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:rtl;text-align:left}
      .pt-acp-custom-bar{display:flex;align-items:center;gap:6px}
      .pt-acp-custom-chips{display:flex;flex-wrap:wrap;gap:6px}
      .pt-acp-chip{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:2px 6px 2px 8px;border-radius:9999px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 65%,transparent);font-size:11px;font-family:var(--font-mono,ui-monospace,monospace);color:var(--foreground)}
      .pt-acp-chip-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px}
      .pt-acp-chip-rm{border:0;background:transparent;color:var(--muted-foreground);cursor:pointer;font-size:13px;line-height:1;padding:0 2px}
      .pt-acp-chip-rm:hover{color:var(--foreground)}
      .pt-routing-tag{display:inline-flex;align-items:center;padding:0 5px;height:16px;border-radius:4px;font-size:10px;font-family:var(--font-mono,ui-monospace,monospace);font-weight:var(--agy-fw-medium,500);line-height:1;white-space:nowrap;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);background:color-mix(in srgb,var(--secondary) 78%,transparent);color:var(--muted-foreground);flex:none}
      .pt-routing-tag[data-routing=mismatch]{border-color:color-mix(in srgb,var(--warning,#d97706) 38%,var(--border));background:color-mix(in srgb,var(--warning,#d97706) 14%,transparent);color:var(--warning,#d97706);font-family:inherit;font-weight:var(--agy-fw-semibold,600)}
      .pt-routing-tag[data-routing=switched]{padding:0 4px;border-color:color-mix(in srgb,var(--primary) 30%,var(--border));background:color-mix(in srgb,var(--primary) 10%,transparent);color:var(--primary)}
      .pt-routing-meta{display:flex;align-items:center;gap:4px;margin-top:2px;min-width:0}
      .pt-routing-meta .pt-source-tag{padding:0 4px;height:15px}
      .pt-routing-subline{font-size:10px;line-height:1.3;letter-spacing:-0.015em;font-family:var(--font-mono,ui-monospace,monospace);color:var(--muted-foreground);opacity:.76;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-routing-subline::before{content:'↳';margin-right:2px;opacity:.72}
      .pt-routing-subline[data-routing=mismatch]{color:var(--warning,#d97706);opacity:.95}
      .pt-variant-toggle{display:inline-flex;align-items:center;gap:2px;height:18px;padding:0 5px;border-radius:4px;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);background:color-mix(in srgb,var(--secondary) 72%,transparent);color:var(--muted-foreground);font:inherit;font-size:10px;font-variant-numeric:tabular-nums;line-height:1;cursor:pointer;flex:none;transition:background-color var(--pt-motion-fast,120ms) ease,color var(--pt-motion-fast,120ms) ease}
      .pt-variant-toggle:hover{background:var(--secondary);color:var(--foreground)}
      .pt-variant-toggle:focus-visible{outline:2px solid var(--primary);outline-offset:1px}
      .pt-variant-chevron{display:inline-flex;transition:transform var(--pt-motion-fast,120ms) ease}
      .pt-variant-toggle[aria-expanded=true] .pt-variant-chevron{transform:rotate(90deg)}
      .pt-model-variant-row td{background:color-mix(in srgb,var(--secondary) 28%,transparent);font-size:12px}
      .pt-model-variant-row[data-dim=true]{opacity:.52}
      .pt-model-variant-row td:first-child{padding-left:28px}
      .pt-model-variant-label{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%}
      .pt-model-variant-name{font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-model-variant-name::before{content:'↳';margin-right:4px;opacity:.58}
      .pt-model-variant-row[data-routing=mismatch] .pt-model-variant-name{color:var(--warning,#d97706)}
      .pt-model-variant-row[data-unrecorded=true] .pt-model-variant-name{font-family:inherit;opacity:.72}
      .pt-extra-src-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 75%,transparent);color:var(--muted-foreground)}
      .pt-heat{padding:0 18px 16px;display:flex;flex-direction:column;gap:6px;overflow:auto}.pt-heat-grid{display:grid;gap:4px;grid-template-rows:repeat(7,1fr);grid-auto-flow:column;grid-auto-columns:minmax(7px,1fr);min-width:430px;aspect-ratio:53/7;width:100%}.pt-heat-cell{border-radius:3px;min-width:0;min-height:7px;background:var(--secondary)}.pt-heat-axis{display:flex;align-items:center;justify-content:space-between;min-width:430px;font-size:10px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-health{padding:0 18px 18px;display:flex;flex-direction:column;gap:10px}.pt-health-row{display:grid;grid-template-columns:135px minmax(0,1fr) 44px;align-items:center;gap:10px;font-size:11px}.pt-health-rail{display:grid;grid-template-columns:repeat(32,1fr);gap:3px}.pt-health-cell{height:16px;border-radius:3px;background:var(--secondary)}.pt-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-distribution{padding:0 18px 20px;display:flex;flex-direction:column;gap:16px;min-width:0}
      .pt-distribution-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;max-width:640px;width:100%;margin-inline:auto}
      .pt-distribution-chart{margin:0;display:flex;justify-content:center;min-width:0}
      .pt-dist-card{padding:2px 16px 16px;display:grid;grid-template-columns:128px minmax(0,1fr);gap:16px;align-items:center;min-width:0}
      .pt-dist-card .pt-donut{width:128px}
      .pt-dist-card-legend{display:flex;flex-direction:column;gap:8px;min-width:0}
      .pt-dist-card-row{display:grid;grid-template-columns:minmax(0,1fr) max-content 42px;align-items:center;column-gap:10px;font-size:12px;min-width:0}
      .pt-dist-card-row>span:not(:first-child){text-align:right;white-space:nowrap}
      .pt-dist-card-share{font-size:11px;color:var(--muted-foreground)}
      .pt-dist-card-empty{font-size:12px;color:var(--muted-foreground);line-height:1.5;min-width:0}
      .pt-donut{position:relative;width:172px;max-width:100%;aspect-ratio:1;container-type:inline-size}
      .pt-donut svg{width:100%;height:100%;display:block}
      .pt-donut-total{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;pointer-events:none}
      .pt-donut-total strong{font-size:clamp(12px,13cqi,22px);line-height:1.2;font-weight:var(--agy-fw-medium,500);letter-spacing:-.025em;font-variant-numeric:tabular-nums;max-width:68%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:auto}
      .pt-donut-total .pt-muted{font-size:clamp(10px,7cqi,12px);line-height:1.25}
      .pt-donut-track{stroke:color-mix(in srgb,var(--muted-foreground) 20%,transparent)}
      .pt-donut-segment{stroke:color-mix(in oklab,var(--pt-chart) 82%,var(--card));transition:stroke 120ms ease-out,opacity 120ms ease-out}
      .pt-donut-segment:hover{stroke:var(--pt-chart)}
      .pt-donut-segment[data-dim=true]{opacity:.28}
      .pt-donut-segment[data-clickable=true]{cursor:pointer}
      .pt-distribution .pt-donut-dot,.pt-dist-card .pt-donut-dot,.pt-projects .pt-donut-dot{background:color-mix(in oklab,var(--pt-chart) 82%,var(--card))}
      .pt-distribution-legend{display:flex;flex-direction:column;gap:12px;max-width:640px;width:100%;margin-inline:auto;min-width:0}
      .pt-distribution-legend-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(64px,max-content) minmax(72px,max-content);align-items:center;column-gap:20px;font-size:12px}
      .pt-distribution-legend-row-4{grid-template-columns:minmax(0,1fr) minmax(56px,max-content) minmax(64px,max-content) minmax(72px,max-content)}
      .pt-distribution-legend-clickable{cursor:pointer;border-radius:6px;padding:3px 6px;margin:-3px -6px;transition:background-color 120ms ease-out}
      .pt-distribution-legend-clickable:hover{background:color-mix(in srgb,var(--secondary) 65%,transparent)}
      .pt-distribution-legend-clickable[data-selected=true]{background:color-mix(in srgb,var(--primary) 10%,transparent)}
      .pt-distribution-legend-row>span:not(:first-child){text-align:right;white-space:nowrap}
      .pt-distribution-model{display:flex;align-items:center;gap:8px;min-width:0}
      .pt-donut-dot{width:7px;height:7px;border-radius:50%;background:var(--pt-chart);flex:none}
      .pt-distribution-empty{text-align:center;line-height:1.5;min-width:0;width:100%;padding-block:4px;overflow-wrap:normal;word-break:normal}
      .pt-chart-0{--pt-chart:var(--chart-1)}
      .pt-chart-1{--pt-chart:var(--chart-2)}
      .pt-chart-2{--pt-chart:var(--chart-3)}
      .pt-chart-3{--pt-chart:var(--chart-4)}
      .pt-chart-4{--pt-chart:var(--chart-5)}
      .pt-chart-5{--pt-chart:var(--muted-foreground)}
      .pt-projects{padding:0 18px 18px;display:grid;grid-template-columns:minmax(200px,240px) minmax(0,1fr);gap:24px;align-items:center;min-width:0}
      .pt-project-donut-wrap{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-width:0}
      .pt-project-donut-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 10px;border-radius:9999px;font-size:11.5px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 65%,transparent);color:var(--foreground)}
      .pt-project-donut-clear{border:0;background:transparent;color:var(--muted-foreground);cursor:pointer;padding:0 2px;font-size:13px;line-height:1}
      .pt-project-donut-clear:hover{color:var(--foreground)}
      .pt-project-list{display:flex;flex-direction:column;gap:8px;min-width:0}
      .pt-project-row{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:8px;border:1px solid transparent;background:color-mix(in srgb,var(--secondary) 28%,transparent);cursor:pointer;text-align:left;width:100%;color:inherit;font:inherit;transition:background-color 120ms ease-out,border-color 120ms ease-out}
      .pt-project-row:hover{background:color-mix(in srgb,var(--secondary) 55%,transparent)}
      .pt-project-row[data-selected=true]{border-color:color-mix(in srgb,var(--primary) 55%,var(--border));background:color-mix(in srgb,var(--primary) 8%,transparent)}
      .pt-project-row:focus-visible{outline:2px solid var(--primary);outline-offset:1px}
      .pt-project-row-head{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;min-width:0}
      .pt-project-row-name{display:flex;align-items:center;gap:7px;min-width:0;font-weight:var(--agy-fw-medium,500)}
      .pt-project-row-share{font-size:11px;color:var(--muted-foreground);font-weight:var(--agy-fw-normal,400);font-variant-numeric:tabular-nums;flex:none}
      .pt-project-row-stats{display:inline-flex;align-items:center;gap:8px;flex:none;font-variant-numeric:tabular-nums;white-space:nowrap}
      .pt-project-heat{display:grid;grid-template-columns:repeat(28,minmax(0,1fr));gap:3px;width:100%}
      .pt-project-heat-cell{height:11px;border-radius:2.5px;background:var(--secondary);min-width:0}
      .pt-project-axis{display:flex;align-items:center;justify-content:space-between;font-size:10px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;padding:2px 10px 0}
      .pt-project-more{align-self:flex-start;margin-top:2px;padding:4px 10px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font:inherit;font-size:11.5px;cursor:pointer;transition:background-color 120ms ease-out,color 120ms ease-out}
      .pt-project-more:hover{background:color-mix(in srgb,var(--secondary) 60%,transparent);color:var(--foreground)}
      .pt-about-head{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
      .pt-about-ver{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:9999px;font-size:11.5px;line-height:1;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums;background:color-mix(in srgb,var(--secondary) 85%,transparent);color:var(--muted-foreground);border:1px solid color-mix(in srgb,var(--border) 85%,transparent)}
      .pt-about-beta{display:inline-flex;align-items:center;height:17px;padding:0 6px;border-radius:9999px;font-size:10.5px;line-height:1;font-weight:var(--agy-fw-semibold,600);letter-spacing:.02em;background:color-mix(in srgb,var(--warning) 14%,transparent);color:var(--warning);border:1px solid color-mix(in srgb,var(--warning) 34%,transparent);white-space:nowrap}
      .pt-about-sub{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;font-weight:var(--agy-fw-normal,400);line-height:1.5;color:var(--muted-foreground)}
      .pt-about-sub[data-tone=ok]{color:var(--pt-success-text)}
      .pt-about-sub[data-tone=error]{color:var(--pt-error-text)}
      .pt-about-sub-link{display:inline-flex;align-items:center;gap:2px;color:var(--primary);text-decoration:none;font-size:12px}
      .pt-about-sub-link:hover{text-decoration:underline;text-underline-offset:2px}
      .pt-about-actions{display:inline-flex;align-items:center;gap:6px;flex:none}
      .pt-about-btn{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
      .pt-about-btn-ok{color:var(--pt-success-text)}
      .pt-release-notes{margin:0;padding:4px 12px 14px;overflow-wrap:anywhere;max-height:260px;overflow:auto;font-size:12px;line-height:1.55;color:var(--secondary-foreground);display:flex;flex-direction:column;gap:6px}.pt-release-notes h4,.pt-release-notes h5{margin:4px 0 0;font-size:12.5px;font-weight:var(--agy-fw-semibold,600);color:var(--foreground);line-height:1.4}.pt-release-notes h4:first-child,.pt-release-notes h5:first-child{margin-top:0}.pt-release-notes p{margin:0}.pt-release-notes ul,.pt-release-notes ol{margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px}.pt-release-notes ul{list-style:disc}.pt-release-notes ol{list-style:decimal}.pt-release-notes ul ul{list-style:circle;margin-top:3px}.pt-release-notes strong{font-weight:var(--agy-fw-semibold,600);color:var(--foreground)}.pt-release-notes code{font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;padding:1px 4px;border-radius:4px;background:var(--secondary);color:var(--foreground)}.pt-release-notes a{color:var(--primary);text-decoration:underline;text-underline-offset:2px}.pt-release-notes hr{border:0;border-top:1px solid var(--border);margin:4px 0}
      .pt-plan-badge{position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:9px;padding:9px 15px;border-radius:9999px;font-size:14px;font-weight:var(--agy-fw-semibold,600);border:1px solid var(--border);background:var(--secondary);white-space:nowrap}.pt-plan-symbol{display:flex;align-items:center;justify-content:center}.pt-plan-badge[data-plan=pro]{background:linear-gradient(115deg,#e0edff,#e0faf4);color:#155b69;border-color:#bbd9f3;box-shadow:0 1px 8px #397cbd15}.pt-plan-badge[data-plan=plus]{background:linear-gradient(110deg,#fff0d7,#fff8ed);color:#815013;border-color:#ecd3a7}.pt-plan-badge[data-plan=team]{background:linear-gradient(110deg,#efe3ff,#fae9f4);color:#643785;border-color:#dec7ee}
      .pt-plan-badge[data-plan^=ultra]{color:#f8f9fa;background:#202124;border-color:#5f6368;box-shadow:inset 0 1px 0 #ffffff14}.pt-plan-badge[data-plan^=ultra] .pt-plan-symbol{color:#f3d28f}.pt-plan-badge[data-plan=ultra5]{background:#202124;border-color:#ad905b;box-shadow:inset 0 1px 0 #eedbb844}.pt-plan-badge[data-plan=ultra20]{background:linear-gradient(110deg,#171819,#303033 60%,#24211a);border-color:#e7c37b;box-shadow:0 0 0 1px #d7b66e24,0 2px 12px #b9984c29,inset 0 1px 0 #fff0c955}.pt-plan-badge[data-plan=ultra20] .pt-plan-symbol{color:#f9df9b}
      .dark .pt-plan-badge[data-plan=pro]{background:linear-gradient(110deg,#1c3b54,#204539);color:#d6f1ff;border-color:#426b79}.dark .pt-plan-badge[data-plan=plus]{background:linear-gradient(110deg,#4a3521,#453d27);color:#ffedcf;border-color:#79633f}.dark .pt-plan-badge[data-plan=team]{background:linear-gradient(110deg,#3c2854,#4d2c47);color:#f3e1ff;border-color:#795689}
      .pt-bar{display:block;width:100%;height:6px;flex-shrink:0;background:var(--secondary);border-radius:9999px;overflow:hidden}.pt-bar-wrap{position:relative;width:100%;flex-shrink:0}.pt-bar-tick{position:absolute;top:-1.5px;bottom:-1.5px;width:1.5px;border-radius:1px;transform:translateX(-50%);background:color-mix(in srgb,var(--foreground) 55%,transparent);z-index:2}.pt-fill{display:block;height:100%;background:var(--primary);border-radius:inherit}@keyframes pt-indeterminate{from{transform:translateX(-100%)}to{transform:translateX(400%)}}.pt-fill[data-indeterminate=true]{animation:pt-indeterminate 1.4s ease-in-out infinite}@media(prefers-reduced-motion:reduce){.pt-fill[data-indeterminate=true]{animation:none}}.pt-quota{padding:18px;display:flex;flex-direction:column;gap:12px;font-size:13px;line-height:1.45}.pt-estimate{display:inline-flex;align-items:center;gap:10px;font-size:12px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-ov-sec{padding:4px;border-top:1px solid var(--border);display:flex;flex-direction:column}
      .pt-ov-toggle{display:flex;align-items:center;gap:6px;width:100%;padding:4px 6px 4px 8px;border:0;border-radius:8px;background:transparent;color:var(--foreground);font:inherit;text-align:left;cursor:pointer;outline:none}
      .pt-ov-toggle:focus-visible{box-shadow:0 0 0 1px var(--ring,var(--primary))}
      .pt-ov-header{display:flex;align-items:center;gap:4px}
      .pt-ov-header>.pt-ov-toggle{flex:1;min-width:0}
      .pt-ext-ov-clear{display:inline-grid;place-items:center;flex:none;width:26px;height:26px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);cursor:pointer}
      .pt-ext-ov-clear:hover:not(:disabled){background:var(--accent);color:var(--foreground)}
      .pt-ext-ov-clear:disabled{opacity:.5;cursor:default}
      .pt-ov-title{font-size:12px;line-height:16px;font-weight:var(--agy-fw-medium,500);opacity:.5;user-select:none;transition:opacity 150ms ease}
      .pt-ov-badge{font-size:10px;line-height:1;font-weight:var(--agy-fw-medium,500);padding:2px 6px;border-radius:9999px;background:var(--border);color:var(--foreground);opacity:.5;font-variant-numeric:tabular-nums;white-space:nowrap;transition:opacity 150ms ease}
      .pt-ov-badge[data-tone=active]{background:color-mix(in srgb,var(--primary) 16%,transparent);color:var(--primary);opacity:.9}
      .pt-ov-badge[data-tone=warning]{background:color-mix(in srgb,var(--warning) 18%,transparent);color:var(--warning);opacity:.95}
      .pt-ov-badge[data-tone=critical]{background:color-mix(in srgb,var(--error) 16%,transparent);color:var(--pt-error-text,var(--error));opacity:.95}
      .pt-ov-chev{color:var(--muted-foreground);opacity:0;transform:rotate(0deg);transition:color 150ms ease,opacity 150ms ease,transform 150ms ease;flex-shrink:0}
      .pt-ov-toggle[aria-expanded=true] .pt-ov-chev{transform:rotate(90deg)}
      .pt-ov-toggle:hover .pt-ov-title,.pt-ov-toggle:focus-visible .pt-ov-title,.pt-ov-toggle:hover .pt-ov-badge,.pt-ov-toggle:focus-visible .pt-ov-badge{opacity:1}
      .pt-ov-toggle:hover .pt-ov-chev,.pt-ov-toggle:focus-visible .pt-ov-chev{opacity:1;color:var(--secondary-foreground)}
      @media(hover:none){.pt-ov-chev{opacity:.65}}
      .pt-ov-body{padding:4px 8px 6px;display:flex;flex-direction:column;gap:8px}
      .pt-progress-top{display:flex;flex-direction:column;gap:7px}
      .pt-progress-header{display:flex;align-items:center;gap:10px}
      .pt-progress-header[data-no-orb=true]{gap:8px}
      .pt-progress-heading{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px}
      .pt-progress-title{font-size:13px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-progress-title[data-phase=retrying],.pt-progress-title[data-phase=waiting]{color:var(--warning)}
      .pt-progress-sub{font-size:11.5px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted-foreground)}
      .pt-progress-pct{flex:none;font-size:11.5px;line-height:1;font-variant-numeric:tabular-nums;font-weight:var(--agy-fw-medium,500);color:var(--muted-foreground)}
      .pt-dot-progress{position:relative;width:100%;height:13px;border-radius:6px;overflow:hidden;box-sizing:border-box;background:color-mix(in srgb,var(--foreground) 3.5%,transparent);border:1px solid color-mix(in srgb,var(--border) 80%,transparent);user-select:none;pointer-events:none}
      .pt-dot-progress-fill{position:absolute;inset:0 auto 0 0;border-radius:5px 2px 2px 5px;background:color-mix(in srgb,var(--foreground) 13%,transparent);transition:width 260ms cubic-bezier(.22,1,.36,1),background-color 180ms ease}
      .pt-dot-progress-fill[data-full=true]{border-radius:inherit}
      .pt-dot-progress[data-state=warning] .pt-dot-progress-fill{background:color-mix(in srgb,var(--warning) 20%,transparent)}
      .pt-dot-progress[data-state=error] .pt-dot-progress-fill{background:color-mix(in srgb,var(--error) 18%,transparent)}
      .pt-dot-progress[data-state=stopped] .pt-dot-progress-fill{background:color-mix(in srgb,var(--foreground) 8%,transparent)}
      .pt-dot-progress-edge{position:absolute;right:0;top:50%;transform:translateY(-50%);width:2px;height:62%;border-radius:1px;background:color-mix(in srgb,var(--foreground) 62%,transparent);transition:background-color 180ms ease}
      .pt-dot-progress[data-state=warning] .pt-dot-progress-edge{background:color-mix(in srgb,var(--warning) 85%,transparent)}
      .pt-dot-progress[data-state=error] .pt-dot-progress-edge{background:color-mix(in srgb,var(--error) 85%,transparent)}
      .pt-dot-progress[data-state=stopped] .pt-dot-progress-edge{background:color-mix(in srgb,var(--foreground) 34%,transparent)}
      .pt-dot-progress-dots{position:relative;z-index:2;display:grid;grid-template-columns:repeat(20,1fr);align-items:center;justify-items:center;width:100%;height:100%;box-sizing:border-box}
      .pt-dot-progress-pip{width:2.5px;height:2.5px;border-radius:9999px;background:color-mix(in srgb,var(--foreground) 22%,transparent);transition:background-color 180ms ease}
      .pt-dot-progress-pip[data-filled=true]{background:color-mix(in srgb,var(--foreground) 58%,transparent)}
      .pt-dot-progress[data-state=warning] .pt-dot-progress-pip[data-filled=true]{background:color-mix(in srgb,var(--warning) 80%,var(--foreground))}
      .pt-dot-progress[data-state=error] .pt-dot-progress-pip[data-filled=true]{background:color-mix(in srgb,var(--error) 80%,var(--foreground))}
      .pt-dot-progress[data-state=stopped] .pt-dot-progress-pip[data-filled=true]{background:color-mix(in srgb,var(--foreground) 38%,transparent)}
      .pt-task-list{display:flex;flex-direction:column;gap:1px;max-height:184px;overflow:auto}
      .pt-task{display:flex;align-items:center;gap:7px;padding:3.5px 6px;border-radius:6px;font-size:12px;color:var(--secondary-foreground);min-width:0}
      .pt-task>:first-child{flex:none}
      .pt-task[data-status=running]{background:var(--secondary);color:var(--foreground);font-weight:var(--agy-fw-medium,500)}
      .pt-task[data-status=running][data-paused=true]{background:color-mix(in srgb,var(--secondary) 55%,transparent)}
      .pt-task[data-status=complete]{color:var(--muted-foreground)}
      .pt-task[data-status=failed]{color:var(--pt-error-text,var(--error))}
      .pt-task[data-status=skipped]{color:var(--muted-foreground);opacity:.72;text-decoration:line-through}
      .pt-task-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-progress-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted-foreground)}
      .pt-progress-tools-btn{display:inline-flex;align-items:center;gap:3px;padding:2px 6px;margin-left:-6px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:11.5px;line-height:1.35;cursor:pointer;transition:background 120ms ease,color 120ms ease}
      .pt-progress-tools-btn:hover,.pt-progress-tools-btn:focus-visible{background:color-mix(in srgb,var(--secondary) 75%,transparent);color:var(--foreground)}
      .pt-progress-tools-btn:focus-visible{outline:none;box-shadow:0 0 0 1px var(--ring,var(--primary))}
      .pt-progress-tools-btn[aria-expanded=true]{color:var(--foreground)}
      .pt-progress-tools-chev{flex-shrink:0;opacity:.75;transform:rotate(0deg);transition:transform 150ms ease,opacity 150ms ease}
      .pt-progress-tools-btn[aria-expanded=true] .pt-progress-tools-chev{transform:rotate(90deg);opacity:1}
      .pt-trail{position:relative;display:flex;flex-direction:column;gap:2px}
      .pt-trail::before{content:'';position:absolute;left:9.5px;top:11px;bottom:11px;width:1px;background:color-mix(in srgb,var(--border) 100%,var(--foreground) 8%);pointer-events:none}
      .pt-trail-node{position:relative;display:flex;align-items:center;gap:8px;min-height:24px;padding:2px 6px 2px 4px;border-radius:7px;font-size:12px;min-width:0;transition:background 120ms ease}
      .pt-trail-node:hover{background:color-mix(in srgb,var(--secondary) 68%,transparent)}
      .pt-trail-dot-wrap{position:relative;z-index:1;width:12px;height:12px;flex:none;display:inline-flex;align-items:center;justify-content:center}
      .pt-trail-dot{width:6px;height:6px;border-radius:50%;background:var(--muted-foreground);box-shadow:0 0 0 2.5px var(--background)}
      .pt-trail-node[data-status=complete] .pt-trail-dot{background:var(--success)}
      .pt-trail-node[data-status=running] .pt-trail-dot{background:var(--primary);box-shadow:0 0 0 2.5px var(--background),0 0 0 5px color-mix(in srgb,var(--primary) 22%,transparent);animation:pt-beacon 1.6s ease-out infinite}
      .pt-trail-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--secondary-foreground)}
      .pt-trail-node[data-status=running] .pt-trail-label{color:var(--foreground);font-weight:var(--agy-fw-medium,500)}
      .pt-trail-dur{flex:none;font-size:11px;font-variant-numeric:tabular-nums;color:var(--muted-foreground)}
      .pt-trail-node[data-status=running] .pt-trail-dur{color:var(--primary)}
      .pt-ov-quota-body{padding:2px 0 4px;display:flex;flex-direction:column;gap:2px}
      .pt-ov-quota-row{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:5px 8px;border:0;border-radius:8px;background:transparent;color:var(--foreground);font:inherit;font-size:12px;cursor:pointer;text-align:left;transition:background 120ms ease}
      .pt-ov-codex-quota{cursor:default}
      button.pt-ov-quota-row:hover{background:color-mix(in srgb,var(--secondary) 80%,transparent)}
      .pt-ov-quota-pills{display:grid;grid-auto-flow:column;grid-auto-columns:72px;gap:6px;flex:none;font-variant-numeric:tabular-nums}
      .pt-ov-qpill{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:space-between;gap:4px;width:72px;height:21px;padding:0 6px;border-radius:6px;font-size:11px;white-space:nowrap;box-sizing:border-box;background:color-mix(in srgb,var(--secondary) 85%,transparent);color:var(--foreground)}
      .pt-ov-qpill-bar{position:absolute;left:0;bottom:0;height:2px;background:var(--primary)}
      .pt-ov-qpill[data-tone=warning] .pt-ov-qpill-bar{background:var(--warning)}.pt-ov-qpill[data-tone=warning]{color:var(--warning)}
      .pt-ov-qpill[data-tone=critical] .pt-ov-qpill-bar{background:var(--error)}.pt-ov-qpill[data-tone=critical]{color:var(--pt-error-text,var(--error))}
      @keyframes pt-beacon{0%{box-shadow:0 0 0 2.5px var(--background),0 0 0 2.5px color-mix(in srgb,var(--primary) 45%,transparent)}75%{box-shadow:0 0 0 2.5px var(--background),0 0 0 7px transparent}100%{box-shadow:0 0 0 2.5px var(--background),0 0 0 7px transparent}}
      @media(prefers-reduced-motion:reduce){.pt-trail-dot{animation:none!important}.pt-dot-progress-fill{transition:none!important}}
      .pt-outline{position:absolute;left:0;top:50%;transform:translateY(-50%);z-index:20;display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:28px;max-height:min(300px,46%);padding:8px 0;overflow-y:auto;scrollbar-width:none;box-sizing:border-box;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 10px,#000 calc(100% - 10px),transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 10px,#000 calc(100% - 10px),transparent 100%)}.pt-outline::-webkit-scrollbar{display:none}.pt-outline-item{width:24px;height:10px;padding:0 0 0 7px;flex:none;display:flex;align-items:center;justify-content:flex-start;cursor:pointer;border:0;border-radius:4px;background:transparent;color:var(--muted-foreground)}.pt-outline-item:focus-visible{outline:none}.pt-outline-bar{display:block;width:10px;height:2px;border-radius:999px;background:color-mix(in srgb,var(--foreground) 22%,transparent);transition:width 140ms ease,background-color 140ms ease,opacity 140ms ease}.pt-outline:hover .pt-outline-bar{background:color-mix(in srgb,var(--foreground) 34%,transparent)}.pt-outline-item[data-active=true] .pt-outline-bar{width:14px;background:color-mix(in srgb,var(--foreground) 68%,transparent)}.pt-outline-item:hover .pt-outline-bar,.pt-outline-item:focus-visible .pt-outline-bar{width:16px;background:var(--foreground)}
      .pt-calendar{padding:12px;color:var(--foreground);font-size:13px;--pt-cell:34px}.pt-calendar-months,.pt-calendar-month{position:relative;width:calc(var(--pt-cell)*7)}.pt-calendar-caption{height:36px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;padding-inline:28px}.pt-calendar-dropdowns{display:flex;align-items:center;justify-content:center;gap:4px}.pt-calendar-dropdowns .pt-field{height:28px;padding-inline:8px;border-radius:6px;font-size:12px;gap:4px}.pt-calendar-caption-label{display:none}.pt-calendar-nav{position:absolute;inset-inline:0;top:0;pointer-events:none;z-index:1}.pt-calendar-nav-button{width:28px;height:34px;display:flex;align-items:center;justify-content:center;background:transparent;border:0;border-radius:6px;color:var(--foreground);cursor:pointer;pointer-events:auto}.pt-calendar-prev{position:absolute;top:0;inset-inline-start:0}.pt-calendar-next{position:absolute;top:0;inset-inline-end:0}.pt-calendar-nav-button:hover,.pt-calendar-day-button:hover{background:var(--secondary)}.pt-calendar-grid{width:100%;border-collapse:collapse;table-layout:fixed}.pt-calendar-weekday{height:28px;font-size:11px;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground);text-align:center}.pt-calendar-day{width:var(--pt-cell);height:var(--pt-cell);padding:0;text-align:center;position:relative}.pt-calendar-day-button{width:100%;height:var(--pt-cell);border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer}.pt-calendar-nav-button:focus-visible,.pt-calendar-day-button:focus-visible{outline:2px solid var(--primary);outline-offset:-2px}.pt-calendar-today:not(.pt-calendar-selected) .pt-calendar-day-button{box-shadow:inset 0 0 0 1px var(--border)}.pt-calendar-range-middle{background:var(--secondary)}.pt-calendar-range-start .pt-calendar-day-button,.pt-calendar-range-end .pt-calendar-day-button{background:var(--primary);color:var(--primary-foreground,#fff)}.pt-calendar-range-start{border-start-start-radius:6px;border-end-start-radius:6px}.pt-calendar-range-end{border-start-end-radius:6px;border-end-end-radius:6px}.pt-calendar-outside{color:var(--muted-foreground);opacity:.55}.pt-calendar-disabled{opacity:.35}.pt-calendar-hidden{visibility:hidden}
      .pt-quota-reset-badge{display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:9999px;font-size:10.5px;line-height:15px;font-weight:var(--agy-fw-medium,500);white-space:nowrap;border:1px solid color-mix(in srgb,var(--border) 88%,transparent);background:color-mix(in srgb,var(--muted-foreground) 12%,transparent);color:var(--muted-foreground)}
      .pt-quota-obs-tag{display:inline-flex;align-items:center;gap:4px;font-size:11px;line-height:1.4;color:var(--muted-foreground)}
      .pt-bar[data-likely-reset=true]{background:color-mix(in srgb,var(--muted-foreground) 14%,transparent)}
      .pt-bar[data-likely-reset=true] .pt-fill{background:color-mix(in srgb,var(--muted-foreground) 42%,transparent)!important}
      .pt-acct-bucket-item{display:flex;flex-direction:column;gap:4px}
      .pt-burn-anchor{position:relative;display:inline-flex;align-items:center}
      .pt-burn-trigger{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:9999px;background:transparent;color:var(--muted-foreground);cursor:pointer;flex-shrink:0;overflow:hidden;opacity:.72;transition:opacity 120ms ease,background-color 120ms ease,color 120ms ease}
      .pt-burn-trigger:hover,.pt-burn-trigger:focus-visible,.pt-burn-trigger[aria-expanded=true]{opacity:1;color:var(--foreground);background:color-mix(in srgb,var(--foreground) 8%,transparent);outline:none}
      .pt-burn-trigger:focus-visible{box-shadow:0 0 0 1.5px var(--primary)}
      .pt-burn-trigger-sm{width:18px;height:18px}
      .pt-burn-pop{width:248px!important;max-width:calc(100vw - 24px)!important;padding:11px 12px!important;border-radius:10px;border:1px solid color-mix(in srgb,var(--border) 95%,transparent);background:var(--popover,var(--card));color:var(--popover-foreground,var(--foreground));box-shadow:0 12px 30px rgba(0,0,0,.16),0 1px 4px rgba(0,0,0,.08);pointer-events:auto;box-sizing:border-box;display:flex;flex-direction:column;gap:8px;font-size:11.5px;line-height:1.4}
      .dark .pt-burn-pop{box-shadow:0 14px 34px rgba(0,0,0,.44),0 1px 4px rgba(0,0,0,.28)}
      .pt-burn-card{display:flex;flex-direction:column;gap:8px}
      .pt-burn-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .pt-burn-pop-title{display:inline-flex;align-items:center;gap:5px;min-width:0;font-size:12px;font-weight:var(--agy-fw-semibold,600);color:var(--foreground)}
      .pt-burn-pop-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-burn-pop-pct{font-size:13px;font-weight:var(--agy-fw-semibold,600);font-variant-numeric:tabular-nums;flex-shrink:0}
      .pt-burn-pop-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:10.5px;color:var(--muted-foreground)}
      .pt-burn-chart-box{padding:6px 8px 5px;border-radius:7px;border:1px solid color-mix(in srgb,var(--border) 68%,transparent);background:color-mix(in srgb,var(--secondary) 46%,transparent);display:flex;flex-direction:column;gap:4px}
      .pt-burn-svg{width:100%;height:56px;display:block;overflow:visible}
      .pt-burn-axis{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10px;line-height:1.2;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-burn-empty{padding:12px 6px;text-align:center;font-size:11px;line-height:1.45;color:var(--muted-foreground)}
      .pt-burn-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-burn-delta{font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-offline-snaps{display:flex;flex-direction:column;gap:10px}
      @media(prefers-reduced-motion:reduce){.pt-burn-trigger{transition:none}}
      .pt-acct-win-tag{display:inline-flex;align-items:center;font-size:10px;line-height:14px;padding:0 4px;border-radius:4px;font-weight:var(--agy-fw-medium,500);background:color-mix(in srgb,var(--foreground) 7%,transparent);color:var(--muted-foreground);flex-shrink:0}
      .pt-acct-cards{display:flex;flex-direction:column;gap:12px}.pt-acct-card{transition:border-color 140ms ease,box-shadow 140ms ease}.pt-acct-card[data-active=true]{border-color:color-mix(in srgb,var(--primary) 45%,var(--border));box-shadow:0 0 0 1px color-mix(in srgb,var(--primary) 16%,transparent)}.pt-acct-card[data-disabled=true]{opacity:.72}.pt-acct-card[data-drag-over=true]{box-shadow:inset 0 2px 0 var(--primary)}
      .pt-acct-card-body{padding:14px 18px;display:flex;flex-direction:column;gap:12px}
      .pt-acct-card-head-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;flex-wrap:nowrap}
      .pt-acct-card-quotas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .pt-acct-card-quotas[data-cols="1"]{grid-template-columns:minmax(0,1fr)}
      .pt-acct-bucket-box{padding:10px 12px;border-radius:8px;background:color-mix(in srgb,var(--secondary) 55%,transparent);display:flex;flex-direction:column;gap:8px;min-width:0}
      .pt-acct-bucket-items{display:flex;flex-direction:column;gap:8px;min-width:0}
      .pt-acct-card-quotas[data-cols="1"] .pt-acct-bucket-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .pt-acct-input{display:block;width:100%;height:36px;padding:0 12px;border-radius:8px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font:inherit;font-size:13px;line-height:1.4;box-sizing:border-box;outline:none!important;transition:border-color 120ms ease,box-shadow 120ms ease}
      .pt-acct-input[data-inline=true]{flex:1;min-width:0;width:auto;height:30px;padding:0 10px}
      .pt-acct-input:focus,.pt-acct-input:focus-visible{outline:none!important;border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 20%,transparent)}
      .pt-font-popup{width:360px!important;max-width:calc(100vw - 32px)!important;padding:10px!important}
      .pt-font-options{max-height:240px;overflow-y:auto;margin-top:6px;display:flex;flex-direction:column;gap:2px}
      .pt-font-option{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none;width:100%;padding:7px 9px;border:0;border-radius:6px;background:transparent;color:var(--foreground);font:inherit;font-size:13px;font-weight:var(--agy-fw-normal,400);line-height:1.4;text-align:left;cursor:pointer}
      .pt-font-option:hover,.pt-font-option:focus-visible{background:var(--secondary);outline:1px solid var(--primary);outline-offset:-1px}.pt-font-option[aria-selected=true]{background:var(--secondary)}
      .pt-proxy-fields{padding:12px 12px 14px;display:flex;flex-direction:column;gap:12px;background:color-mix(in srgb,var(--secondary) 22%,transparent)}
      .pt-proxy-field{display:flex;flex-direction:column;gap:6px}
      .pt-proxy-field-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .pt-proxy-field-label{font-size:13px;font-weight:var(--agy-fw-normal,400);color:var(--foreground);line-height:1.45}
      .pt-proxy-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:2px}
      .pt-proxy-feedback{font-size:12px;line-height:1.5;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 45%,transparent);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .pt-proxy-feedback[data-tone=ok]{border-color:color-mix(in srgb,var(--success) 40%,var(--border));background:color-mix(in srgb,var(--success) 10%,transparent);color:var(--pt-success-text)}
      .pt-proxy-feedback[data-tone=error]{border-color:color-mix(in srgb,var(--error) 40%,var(--border));background:color-mix(in srgb,var(--error) 10%,transparent);color:var(--pt-error-text)}
      .pt-proxy-feedback[data-tone=warning]{border-color:color-mix(in srgb,var(--warning) 45%,var(--border));background:color-mix(in srgb,var(--warning) 10%,transparent);color:var(--foreground)}
      .pt-proxy-cand-tag{font-size:11px;line-height:16px;padding:0 5px;border-radius:4px;background:var(--secondary);color:var(--muted-foreground)}
      .pt-proxy-cand-tag[data-tone=ok]{background:color-mix(in srgb,var(--success) 14%,transparent);color:var(--pt-success-text)}
      .pt-proxy-cand-tag[data-tone=warning]{background:color-mix(in srgb,var(--warning) 16%,transparent);color:var(--warning)}
      .pt-bubble-panel{padding:12px 12px 14px;display:flex;flex-direction:column;gap:12px;background:color-mix(in srgb,var(--secondary) 22%,transparent)}
      .pt-bubble-head{display:flex;align-items:center;justify-content:space-between;gap:10px 14px;flex-wrap:wrap}
      .pt-bubble-meta{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 220px}
      .pt-bubble-title{font-size:13px;font-weight:var(--agy-fw-normal,400);color:var(--foreground);line-height:1.45}
      .pt-bubble-panel .pt-muted,.pt-bubble-meta .pt-muted,.pt-proxy-fields .pt-muted{font-size:12px;font-weight:var(--agy-fw-normal,400);line-height:1.5;color:var(--muted-foreground)}
      .pt-bubble-controls{display:inline-flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;margin-inline-start:auto}
      .pt-bubble-divider{width:1px;height:16px;background:var(--border);flex:none}
      .pt-bubble-pill{position:relative;height:26px;padding:0 9px;border-radius:9999px;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);background:var(--card);color:var(--secondary-foreground);font:inherit;font-size:12px;font-weight:var(--agy-fw-normal,400);line-height:1;display:inline-flex;align-items:center;gap:5.5px;cursor:pointer;white-space:nowrap;box-sizing:border-box;transition:border-color 120ms ease,background-color 120ms ease,color 120ms ease,box-shadow 120ms ease}
      .pt-bubble-pill:hover{background:var(--secondary);border-color:var(--border);color:var(--foreground)}
      .pt-bubble-pill[aria-pressed=true]{border-color:color-mix(in srgb,var(--primary) 68%,var(--border));background:color-mix(in srgb,var(--primary) 12%,var(--card));color:var(--foreground);box-shadow:0 0 0 1px color-mix(in srgb,var(--primary) 16%,transparent)}
      .pt-bubble-pill:focus-visible{outline:2px solid var(--primary);outline-offset:1px}
      .pt-bubble-pill input[type=color]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0}
      .pt-bubble-dot{width:10px;height:10px;border-radius:9999px;flex:none;background:var(--pt-dot,var(--primary));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--foreground) 18%,transparent)}
      .pt-settings-foot{display:flex;flex-direction:column;align-items:flex-end;gap:6px;margin-top:-4px}
      .pt-settings-nav{display:flex;align-items:center;justify-content:space-between;gap:8px 10px;flex-wrap:wrap;flex:none}
      .pt-page .pt-settings>:is(.pt-settings-nav,[role=alert]){
        box-sizing:border-box;width:100%;max-width:calc(var(--pt-page-width) + 2 * var(--pt-content-gutter));
        margin-inline:auto;padding-inline:var(--pt-content-gutter)
      }
      .pt-settings-tabs{flex:0 1 auto;max-width:100%}
      .pt-settings-search{min-width:150px;max-width:220px;flex:0 1 200px;padding-right:8px}
      .pt-settings-search-clear{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:9999px;background:transparent;color:var(--muted-foreground);cursor:pointer;flex:none;line-height:1;font-size:14px}
      .pt-settings-search-clear:hover{background:color-mix(in srgb,var(--foreground) 10%,transparent);color:var(--foreground)}
      .pt-settings-search-clear:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-sub-toggle-row{align-items:center}
      .pt-beam-subrow{padding-top:10px;border-top:1px solid color-mix(in srgb,var(--border) 68%,transparent)}
      .pt-enhance-field{display:flex;flex-direction:column;gap:8px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--border) 68%,transparent)}
      .pt-enhance-meta{width:100%;max-width:none;min-width:0;flex:none}
      .pt-enhance-textarea{display:block;width:100%;min-height:76px;max-height:180px;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font:inherit;font-size:12.5px;line-height:1.45;resize:vertical;box-sizing:border-box;outline:none!important;transition:border-color 120ms ease,box-shadow 120ms ease}
      .pt-enhance-textarea:focus,.pt-enhance-textarea:focus-visible{border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 20%,transparent)}
      .pt-enhance-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .pt-enhance-count{font-size:11.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-enhance-hotkey-wrap{display:flex;flex-direction:column;gap:6px}
      .pt-enhance-hotkey-controls{gap:6px}
      .pt-enhance-hotkey-btn{height:28px;min-width:124px;padding:0 10px;border-radius:7px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:12px;font-weight:var(--agy-fw-medium,500);line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;white-space:nowrap;box-sizing:border-box;outline:none;transition:border-color 120ms ease,background-color 120ms ease,box-shadow 120ms ease,color 120ms ease}
      .pt-enhance-hotkey-btn:hover{border-color:color-mix(in srgb,var(--primary) 55%,var(--border));background:var(--card)}
      .pt-enhance-hotkey-btn:focus-visible{border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 20%,transparent)}
      .pt-enhance-hotkey-btn[data-recording=true]{border-color:var(--primary);background:color-mix(in srgb,var(--primary) 12%,var(--card));color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 20%,transparent);font-family:inherit}
      .pt-enhance-hotkey-btn[data-disabled=true]{color:var(--muted-foreground);font-family:inherit}
      .pt-enhance-hotkey-error{font-size:12px;line-height:1.45;color:var(--pt-error-text)}
      .pt-settings,.pt-settings-panel{flex:1;min-width:0;min-height:0}
      .pt-settings-panel{overflow:auto;scrollbar-gutter:stable;scroll-padding-top:12px;background:var(--background)}
      .pt-settings-panel>*{box-sizing:border-box;flex:none;width:100%}
      .pt-page .pt-settings-panel{padding:0 var(--pt-content-gutter) var(--pt-content-bottom)}
      .pt-page .pt-settings-panel>*{max-width:var(--pt-page-width);margin-inline:auto}
      .pt-title-with-beta{display:inline-flex;align-items:center;gap:5px}
      .pt-inline-beta{font-size:12px;font-weight:var(--agy-fw-normal,400);line-height:1.4;color:var(--muted-foreground)}
      .pt-beta-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .pt-beta-row .pt-acct-input{flex:1 1 200px;min-width:0}
      .pt-provider-empty{padding:20px 16px;text-align:center;color:var(--muted-foreground);font-size:13px;font-weight:var(--agy-fw-normal,400);line-height:1.55}
      .pt-provider-list{display:flex;flex-direction:column}
      .pt-provider-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid var(--border);min-width:0}
      .pt-provider-row:last-child{border-bottom:0}
      .pt-provider-info{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
      .pt-provider-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}
      .pt-provider-name{font-size:14px;font-weight:var(--agy-fw-medium,500);line-height:1.4;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
      .pt-provider-proto-tag{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:5px;font-size:10.5px;line-height:1;font-weight:var(--agy-fw-medium,500);white-space:nowrap;background:color-mix(in srgb,var(--secondary) 82%,transparent);color:var(--secondary-foreground);border:1px solid color-mix(in srgb,var(--border) 85%,transparent)}
      .pt-provider-sub{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:1.45;color:var(--muted-foreground);min-width:0}
      .pt-provider-host{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px}
      .pt-provider-count-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:9999px;font-size:11px;line-height:1;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums;background:color-mix(in srgb,var(--primary) 11%,transparent);color:var(--primary);white-space:nowrap}
      .pt-provider-actions{display:inline-flex;align-items:center;gap:4px;flex:none}
      .pt-provider-modal{max-width:520px;max-height:calc(100vh - 32px);overflow-y:auto}
      .pt-provider-modal-title{display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:var(--agy-fw-semibold,600);line-height:1.35;color:var(--foreground)}
      .pt-provider-form{display:flex;flex-direction:column;gap:12px}
      .pt-provider-proto-bar{display:flex;width:100%}
      .pt-provider-proto-bar .pt-price-mode-btn{flex:1;height:28px;padding:0 6px;font-size:12px;font-weight:var(--agy-fw-normal,400);text-align:center}
      .pt-key-input-wrap{position:relative;display:flex;align-items:center;width:100%}
      .pt-key-input-wrap .pt-acct-input{padding-right:36px}
      .pt-key-eye-btn{position:absolute;right:5px;top:50%;transform:translateY(-50%);width:26px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}
      .pt-key-eye-btn:hover{background:var(--secondary);color:var(--foreground)}
      .pt-key-eye-btn:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-fetched-panel{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:10px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 32%,var(--card))}
      .pt-fetched-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .pt-fetched-bar .pt-acct-input{flex:1 1 150px;height:30px;padding:0 10px;font-size:12px}
      .pt-fetched-list{max-height:164px;overflow-y:auto;display:flex;flex-direction:column;gap:2px}
      .pt-provider-modal-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:4px}
      .pt-provider-modal-foot-right{display:inline-flex;align-items:center;gap:8px;margin-left:auto}
      [data-agy-powertools-root="overview-external-workers"]:empty{display:none}
      .pt-ext-ov-list{padding:2px 4px 4px;display:flex;flex-direction:column;gap:1px}
      .pt-ext-ov-row{display:flex;align-items:center;gap:7px;width:100%;height:32px;min-height:32px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--foreground);font:inherit;text-align:left;cursor:pointer;transition:background-color 120ms ease;min-width:0;box-sizing:border-box}
      .pt-ext-ov-row:hover{background:color-mix(in srgb,var(--foreground) 5%,transparent)}
      .pt-ext-ov-row[data-active=true]{background:var(--secondary)}
      .pt-ext-ov-row:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-ext-ov-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;line-height:1.3;font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-ext-ov-right{display:inline-flex;align-items:center;gap:6px;flex:none;margin-left:auto}
      .pt-ext-ov-tok{font-size:11px;line-height:1;color:var(--muted-foreground);font-variant-numeric:tabular-nums;white-space:nowrap}
      .pt-ext-ctx-ring{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;line-height:1;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums;white-space:nowrap;flex:none}
      .pt-ext-ctx-svg{display:block;flex:none}
      .pt-ext-model-pill{display:inline-flex;align-items:center;max-width:112px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;height:20px;padding:0 6px;border-radius:5px;font-size:11px;line-height:1;font-weight:var(--agy-fw-medium,500);background:color-mix(in srgb,var(--secondary) 88%,transparent);color:var(--secondary-foreground);border:1px solid color-mix(in srgb,var(--border) 82%,transparent)}
      .pt-ext-picker-head-actions{display:inline-flex;align-items:center;gap:4px;flex:none}
      .pt-ext-picker-section{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px 3px;margin-top:4px;font-size:11px;line-height:1.3;font-weight:var(--agy-fw-medium,500);color:var(--muted-foreground)}
      .pt-ext-picker-section:first-child{margin-top:0}
      .pt-ext-picker-section-meta{font-size:10.5px;font-weight:var(--agy-fw-normal,400);opacity:.85;white-space:nowrap}
      .pt-ext-picker-claude-note{margin:6px 4px 2px;padding:7px 9px;border-radius:7px;border:1px solid color-mix(in srgb,var(--border) 78%,transparent);background:color-mix(in srgb,var(--secondary) 46%,transparent);font-size:11.5px;line-height:1.45;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground)}
      .pt-ext-picker-claude-empty{padding:8px 8px 4px;display:flex;flex-direction:column;gap:4px;font-size:12px;line-height:1.45;color:var(--muted-foreground)}
      .pt-ext-picker-claude-empty-title{font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-sec-reset,.pt-sec-reset-slot{display:flex;align-items:center;justify-content:center;width:22px;height:22px;margin:0;padding:0;border:0;box-sizing:border-box;flex:none;line-height:1}
      .pt-sec-reset{border-radius:9999px;background:transparent;color:var(--muted-foreground);cursor:pointer;opacity:.68;transition:opacity 120ms ease,background-color 120ms ease,color 120ms ease}
      .pt-sec-reset-slot{visibility:hidden;pointer-events:none}
      .pt-sec-reset:hover,.pt-sec-reset:focus-visible{opacity:1;color:var(--foreground);background:color-mix(in srgb,var(--foreground) 8%,transparent);outline:none}
      .pt-sec-reset:focus-visible{box-shadow:0 0 0 1.5px var(--primary)}
      .pt-mod-row{display:flex;align-items:center;gap:12px;padding:10px 8px;margin:0 -8px;border-radius:10px;min-width:0;transition:background-color 120ms ease}
      .pt-mod-row:hover{background:color-mix(in srgb,var(--secondary) 58%,transparent)}
      .pt-mod-icon{width:36px;height:36px;flex:none;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--secondary) 88%,transparent);color:var(--foreground);border:1px solid color-mix(in srgb,var(--border) 72%,transparent)}
      .pt-mod-icon[data-kind=models]{background:color-mix(in srgb,var(--primary) 12%,var(--card));color:var(--primary);border-color:color-mix(in srgb,var(--primary) 24%,var(--border))}
      .pt-mod-icon[data-kind=compute]{background:color-mix(in srgb,var(--warning,#d97706) 13%,var(--card));color:var(--warning,#d97706);border-color:color-mix(in srgb,var(--warning,#d97706) 24%,var(--border))}
      .pt-mod-icon[data-kind=theme]{background:color-mix(in srgb,var(--warning,#d97706) 13%,var(--card));color:var(--warning,#d97706);border-color:color-mix(in srgb,var(--warning,#d97706) 24%,var(--border))}
      .pt-mod-icon[data-kind=terminal]{background:color-mix(in srgb,var(--success) 13%,var(--card));color:var(--pt-success-text);border-color:color-mix(in srgb,var(--success) 24%,var(--border))}
      .pt-mod-body{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
      .pt-mod-title-row{display:flex;align-items:center;gap:6px;min-width:0}
      .pt-mod-name{font-size:13.5px;font-weight:var(--agy-fw-semibold,600);line-height:1.3;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-mod-inst{display:inline-flex;align-items:center;gap:4px;font-size:11px;line-height:1;color:var(--muted-foreground);white-space:nowrap;flex:none}
      .pt-mod-inst-dot{width:6px;height:6px;border-radius:9999px;background:var(--success);flex:none}
      .pt-mod-inst[data-tone=local] .pt-mod-inst-dot{background:var(--primary)}
      .pt-mod-adapter-tag{display:inline-flex;align-items:center;font-size:10px;line-height:1;padding:2px 6px;border-radius:9999px;border:1px solid var(--border);color:var(--muted-foreground);background:color-mix(in srgb,var(--secondary) 55%,transparent);white-space:nowrap;flex:none}
      .pt-mod-adapter-tag[data-trusted=true]{border-color:color-mix(in srgb,var(--primary) 42%,var(--border));color:var(--primary);background:color-mix(in srgb,var(--primary) 10%,transparent)}
      .pt-mod-pop-trust{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 45%,transparent)}
      .pt-mod-pop-trust-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .pt-mod-pop-trust-copy{display:flex;flex-direction:column;gap:2px;min-width:0}
      .pt-mod-pop-trust-title{font-size:12px;font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-mod-pop-trust-id{font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-mod-pop-trust-note{font-size:11px;line-height:1.4;color:var(--muted-foreground)}
      .pt-mod-summary{font-size:12px;line-height:1.35;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-mod-act-anchor{position:relative;display:inline-flex;align-items:center;flex:none}
      .pt-mod-act-btn{width:28px;height:28px;padding:0;border:0;border-radius:9999px;background:transparent;color:var(--muted-foreground);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;transition:background-color 120ms ease,color 120ms ease}
      .pt-mod-act-btn:hover,.pt-mod-act-btn:focus-visible,.pt-mod-act-btn[aria-expanded=true]{background:color-mix(in srgb,var(--foreground) 8%,transparent);color:var(--foreground);outline:none}
      .pt-mod-act-btn:focus-visible{box-shadow:0 0 0 1.5px var(--primary)}
      .pt-mod-pop{width:280px!important;max-width:calc(100vw - 24px)!important;padding:12px!important;display:flex;flex-direction:column;gap:10px;font-size:12px;line-height:1.45;color:var(--foreground)}
      .pt-mod-pop-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}
      .pt-mod-pop-title{display:inline-flex;align-items:baseline;gap:6px;min-width:0}
      .pt-mod-author{font-size:11.5px;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground);white-space:nowrap}
      .pt-mod-pop-status{font-size:11px;color:var(--muted-foreground);white-space:nowrap;flex:none}
      .pt-mod-pop-status[data-tone=installed]{color:var(--pt-success-text)}
      .pt-mod-pop-status[data-tone=local]{color:var(--primary)}
      .pt-mod-pop-summary{font-size:12px;line-height:1.5;color:var(--foreground)}
      .pt-mod-pop-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .pt-mod-pop-note{font-size:11px;line-height:1.4;color:var(--muted-foreground)}
      .pt-mod-link{display:inline-flex;align-items:center;gap:4px;text-decoration:none}
      .pt-ext-model-trigger{max-width:280px;gap:6px}
      .pt-ext-model-trigger-main{display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1;overflow:hidden}
      .pt-ext-model-trigger-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .pt-ext-trigger-effort-pill{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:5px;font-size:10.5px;line-height:1;font-weight:var(--agy-fw-medium,500);white-space:nowrap;flex:none;background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary);border:1px solid color-mix(in srgb,var(--primary) 26%,transparent)}
      .pt-ext-trigger-tier-pill{gap:3px;background:color-mix(in srgb,var(--foreground) 6%,transparent);color:var(--foreground);border-color:color-mix(in srgb,var(--foreground) 13%,transparent)}
      .pt-ext-picker-pop{width:496px!important;max-width:calc(100vw - 24px)!important;padding:0!important;overflow:hidden!important}
      .pt-model-picker-control{min-width:0}
      .pt-model-picker-warning{color:var(--warning,#d97706);font-size:11.5px;margin-top:2px}
      .pt-ext-picker-pop.pt-model-picker-compact{width:348px!important}
      .pt-model-picker-compact .pt-ext-picker-shell{grid-template-columns:44px minmax(0,1fr);grid-template-rows:minmax(0,1fr);height:348px}
      .pt-ext-picker-shell{display:grid;grid-template-columns:44px minmax(0,1fr) 196px;height:348px;max-height:min(368px,calc(100vh - 96px));min-width:0;box-sizing:border-box;color:var(--foreground)}
      .pt-ext-picker-rail{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 6px;border-right:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 32%,transparent);overflow-y:auto;scrollbar-width:none;box-sizing:border-box}
      .pt-ext-picker-rail::-webkit-scrollbar{display:none}
      .pt-ext-rail-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:11px;font-weight:var(--agy-fw-semibold,600);cursor:pointer;flex:none;transition:background-color 120ms ease,color 120ms ease;box-sizing:border-box}
      .pt-ext-rail-btn:hover{background:color-mix(in srgb,var(--foreground) 7%,transparent);color:var(--foreground)}
      .pt-ext-rail-btn:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-ext-rail-btn[aria-selected=true]{background:var(--secondary);color:var(--foreground)}
      .pt-ext-rail-btn[aria-selected=true]::after{content:'';position:absolute;right:-5px;top:6px;bottom:6px;width:2.5px;border-radius:2px;background:var(--primary)}
      .pt-ext-rail-mono{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;font-size:10.5px;line-height:1;letter-spacing:-.02em;font-weight:var(--agy-fw-semibold,600);background:color-mix(in srgb,var(--foreground) 7%,transparent);color:inherit}
      .pt-ext-rail-btn[aria-selected=true] .pt-ext-rail-mono{background:color-mix(in srgb,var(--primary) 16%,transparent);color:var(--primary)}
      .pt-ext-picker-models{display:flex;flex-direction:column;min-width:0;min-height:0;padding:8px;box-sizing:border-box}
      .pt-ext-picker-toolbar{display:flex;align-items:center;gap:4px;flex:none}
      .pt-ext-picker-search{height:30px!important;padding:0 9px!important;font-size:12.5px!important;flex:1;min-width:0}
      .pt-ext-picker-list{flex:1;min-height:0;overflow-y:auto;margin-top:6px;display:flex;flex-direction:column;gap:2px}
      .pt-ext-picker-list .pt-font-option{padding:6px 8px;font-size:12.5px}
      .pt-ext-picker-effort{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--border);padding:8px;background:color-mix(in srgb,var(--secondary) 16%,transparent);box-sizing:border-box}
      .pt-ext-picker-effort-head{display:flex;align-items:baseline;justify-content:space-between;gap:6px;padding:3px 6px 8px;flex:none;min-width:0}
      .pt-ext-picker-effort-title{font-size:11.5px;line-height:1.3;font-weight:var(--agy-fw-medium,500);color:var(--muted-foreground);white-space:nowrap;flex:none}
      .pt-ext-picker-effort-model{font-size:11px;line-height:1.3;color:var(--muted-foreground);opacity:.82;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;text-align:right}
      .pt-ext-picker-effort-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:2px}
      .pt-ext-effort-opt{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;min-height:30px;padding:5px 8px;border:0;border-radius:6px;background:transparent;color:var(--foreground);font:inherit;font-size:12.5px;text-align:left;cursor:pointer;transition:background-color 120ms ease;box-sizing:border-box}
      .pt-ext-effort-opt:hover,.pt-ext-effort-opt:focus-visible{background:var(--secondary);outline:none}
      .pt-ext-effort-opt:focus-visible{box-shadow:inset 0 0 0 1.5px var(--primary)}
      .pt-ext-effort-opt[aria-selected=true]{background:var(--secondary);font-weight:var(--agy-fw-medium,500)}
      .pt-ext-effort-opt-main{display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1;overflow:hidden}
      .pt-ext-effort-opt-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-ext-effort-opt-hint{font-size:10.5px;color:var(--muted-foreground);font-weight:var(--agy-fw-normal,400);white-space:nowrap;flex:none}
      .pt-ext-effort-check{color:var(--primary);flex:none;display:inline-flex;align-items:center}
      .pt-ext-picker-effort-empty{padding:10px 6px;font-size:12px;line-height:1.5;color:var(--muted-foreground)}
      .pt-ext-picker-speed{flex:none;margin-top:6px;padding-top:8px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px}
      .pt-ext-picker-speed-head{display:flex;align-items:baseline;justify-content:space-between;gap:6px;padding:0 6px;min-width:0}
      .pt-ext-picker-speed-seg{display:flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:color-mix(in srgb,var(--foreground) 5%,var(--secondary));border:1px solid color-mix(in srgb,var(--border) 75%,transparent);box-sizing:border-box;width:100%}
      .pt-ext-picker-speed-seg[data-wrap=true]{flex-wrap:wrap}
      .pt-ext-speed-pill{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;gap:3px;min-width:0;height:26px;padding:0 6px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:11.5px;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,color 120ms ease,box-shadow 120ms ease,border-color 120ms ease;box-sizing:border-box}
      .pt-ext-picker-speed-seg[data-dense=true] .pt-ext-speed-pill{padding:0 4px;font-size:11px;gap:2.5px}
      .pt-ext-speed-pill:hover,.pt-ext-speed-pill:focus-visible{color:var(--foreground);outline:none}
      .pt-ext-speed-pill:focus-visible{box-shadow:inset 0 0 0 1.5px var(--primary)}
      .pt-ext-speed-pill[aria-selected=true]{background:var(--card);color:var(--foreground);border-color:color-mix(in srgb,var(--border) 85%,transparent);font-weight:var(--agy-fw-medium,500);box-shadow:0 1px 2px rgba(0,0,0,.07)}
      .pt-ext-speed-bolt{display:inline-flex;align-items:center;flex:none;color:currentColor;opacity:.75;transition:color 120ms ease,opacity 120ms ease}
      .pt-ext-speed-pill[aria-selected=true] .pt-ext-speed-bolt[data-tier-kind=fast],.pt-ext-trigger-tier-pill .pt-ext-speed-bolt[data-tier-kind=fast]{color:var(--warning,#d97706);opacity:1}
      .pt-ext-speed-pill[aria-selected=true] .pt-ext-speed-bolt[data-tier-kind=ultrafast],.pt-ext-trigger-tier-pill .pt-ext-speed-bolt[data-tier-kind=ultrafast]{color:var(--primary);opacity:1}
      @media(max-width:500px){
        .pt-ext-picker-shell{grid-template-columns:42px minmax(0,1fr);grid-template-rows:minmax(180px,1fr) auto;height:auto;max-height:min(440px,calc(100vh - 80px))}
        .pt-ext-picker-effort{grid-column:1/-1;border-left:0;border-top:1px solid var(--border);padding:8px 10px}
        .pt-ext-picker-effort-list{flex-direction:row;flex-wrap:wrap;gap:4px}
        .pt-ext-effort-opt{width:auto;min-height:26px;padding:4px 8px;font-size:12px}
        .pt-dist-card{grid-template-columns:1fr;justify-items:center}
        .pt-dist-card-legend{width:100%}
      }
      .pt-ext-ov-more{display:inline-flex;align-items:center;justify-content:flex-start;width:100%;height:28px;padding:0 8px;margin-top:2px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:12px;font-weight:var(--agy-fw-normal,400);cursor:pointer;text-align:left;transition:color 120ms ease,background-color 120ms ease}
      .pt-ext-ov-more:hover{color:var(--foreground);background:color-mix(in srgb,var(--foreground) 4%,transparent)}
      .pt-ext-ov-more:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-ext-aux-shell{position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;background:var(--background);color:var(--foreground);box-sizing:border-box}
      .pt-ext-aux-sash{position:absolute;top:0;left:-3px;bottom:0;width:6px;z-index:30;cursor:col-resize;background:transparent;transition:background-color 140ms ease;touch-action:none}
      .pt-ext-aux-sash:hover,.pt-ext-aux-sash[data-dragging=true],.pt-ext-aux-sash:focus-visible{background:color-mix(in srgb,var(--primary) 55%,transparent);outline:none}
      .pt-aux-tab{display:inline-flex;align-items:center;gap:6px;height:28px;max-width:210px;min-width:0;padding:0 6px 0 9px;border:0;border-radius:7px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:12px;line-height:1;font-weight:var(--agy-fw-medium,500);cursor:pointer;user-select:none;transition:background-color 120ms ease,color 120ms ease;box-sizing:border-box}
      .pt-aux-tab:hover{background:color-mix(in srgb,var(--foreground) 6%,transparent);color:var(--foreground)}
      .pt-aux-tab[data-active=true]{background:color-mix(in srgb,var(--foreground) 9%,transparent);color:var(--foreground)}
      .pt-aux-tab-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-aux-tab-close{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--muted-foreground);cursor:pointer;flex:none;transition:background-color 120ms ease,color 120ms ease}
      .pt-aux-tab-close:hover{background:color-mix(in srgb,var(--foreground) 12%,transparent);color:var(--foreground)}
      .pt-aux-tab-close:focus-visible{outline:1.5px solid var(--primary);outline-offset:-1px}
      .pt-subws-page{position:relative;display:flex;flex-direction:column;height:100%;width:100%;overflow:hidden;background:var(--background);color:var(--foreground);font-size:13.5px;box-sizing:border-box;container:agy-subws/inline-size}
      .pt-subws-header{display:flex;align-items:center;justify-content:space-between;gap:10px;height:44px;padding:0 14px;border-bottom:1px solid var(--border);background:var(--background);flex:none;min-width:0}
      .pt-subws-page[data-mode=docked] .pt-subws-header{height:40px;padding:0 10px 0 14px;gap:8px}
      .pt-subws-head-left{display:flex;align-items:center;gap:6px;min-width:0;flex:1}
      .pt-subws-head-right{display:flex;align-items:center;gap:4px;flex:none}
      .pt-subws-page[data-mode=docked] .pt-subws-head-right{gap:2px}
      .pt-subws-icon-btn{width:28px!important;height:28px!important;padding:0!important;border-radius:7px!important;display:inline-flex;align-items:center;justify-content:center;flex:none}
      .pt-subws-view-btn{display:inline-flex;align-items:center;gap:4px;height:26px!important;padding:0 8px!important;border-radius:7px!important;font-size:12px!important;white-space:nowrap}
      .pt-subws-effort-pill{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:5px;font-size:10.5px;line-height:1;font-weight:var(--agy-fw-medium,500);white-space:nowrap;background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary);border:1px solid color-mix(in srgb,var(--primary) 26%,transparent)}
      .pt-subws-perm-btn{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;border:1px solid color-mix(in srgb,var(--border) 82%,transparent);border-radius:5px;background:color-mix(in srgb,var(--secondary) 72%,transparent);color:var(--secondary-foreground);font:inherit;font-size:11px;line-height:1;font-weight:var(--agy-fw-medium,500);white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}
      .pt-subws-perm-btn:hover{background:var(--secondary);border-color:var(--border);color:var(--foreground)}
      .pt-subws-perm-btn:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-subws-backend-tag{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;font-size:11px;line-height:1;font-weight:var(--agy-fw-medium,500);white-space:nowrap;color:var(--muted-foreground);background:color-mix(in srgb,var(--foreground) 5%,transparent)}
      .pt-subws-metric-btn{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 7px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:12px;line-height:1;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}
      .pt-subws-metric-btn:hover{background:color-mix(in srgb,var(--foreground) 6%,transparent)}
      .pt-subws-metric-btn:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-subws-popover{width:308px!important;max-width:calc(100vw - 32px)!important;padding:8px 10px!important;display:flex;flex-direction:column;gap:0;font-size:12px;color:var(--foreground)}
      .pt-subws-pop-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
      .pt-subws-pop-title{font-size:12px;font-weight:var(--agy-fw-medium,500);color:var(--muted-foreground)}
      .pt-subws-pop-val{font-size:13px;font-weight:var(--agy-fw-semibold,600);font-variant-numeric:tabular-nums;white-space:nowrap}
      .pt-subws-pop-sub{font-size:11.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;white-space:nowrap}
      .pt-subws-pop-bar{display:flex;width:100%;height:6px;gap:2px;border-radius:9999px;overflow:hidden;background:var(--secondary)}
      .pt-subws-pop-bar-fill{display:block;height:100%;border-radius:9999px;transition:width 200ms ease}
      .pt-subws-pop-rows{display:flex;flex-direction:column;gap:5px}
      .pt-subws-pop-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;line-height:1.35;font-variant-numeric:tabular-nums}
      .pt-subws-pop-row-label{display:inline-flex;align-items:center;gap:6px;min-width:0;color:var(--muted-foreground)}
      .pt-subws-pop-dot{width:7px;height:7px;border-radius:9999px;flex:none}
      .pt-subws-pop-row-val{color:var(--foreground);font-weight:var(--agy-fw-medium,500);white-space:nowrap}
      .pt-subws-pop-sep{height:1px;background:var(--border);margin:2px 0}
      .pt-subws-title{margin:0;font-size:13.5px;font-weight:var(--agy-fw-semibold,600);color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .pt-subws-page[data-mode=docked] .pt-subws-title{font-size:13px}
      .pt-subws-body{display:flex;flex:1;min-width:0;min-height:0;overflow:hidden}
      .pt-subws-main{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;overflow:hidden}
      .pt-subws-scroll{flex:1;min-height:0;min-width:0;width:100%;overflow-y:auto;overflow-x:hidden;padding:16px 20px;box-sizing:border-box}
      .pt-subws-page[data-mode=docked] .pt-subws-scroll{padding:12px 16px}
      .pt-subws-col,.pt-subws-feed-inner{max-width:680px;max-width:min(680px,100%);width:100%;min-width:0;margin:0 auto;display:flex;flex-direction:column;gap:12px;box-sizing:border-box}
      .pt-subws-page[data-mode=docked] .pt-subws-col,.pt-subws-page[data-mode=docked] .pt-subws-feed-inner{max-width:min(680px,100%);gap:10px}
      .pt-subws-summary{display:flex;align-items:center;flex-wrap:wrap;gap:12px;font-size:12px;line-height:1.4;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-subws-turn{display:flex;flex-direction:column;gap:12px;width:100%;min-width:0;box-sizing:border-box;max-width:100%}
      .pt-ext-user-bubble-row{display:flex;justify-content:flex-end;width:100%;min-width:0;max-width:100%;padding:1px 2px;box-sizing:border-box}
      .pt-ext-user-bubble-frame{position:relative;max-width:88%;min-width:0;flex:0 1 auto;border-radius:12px;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);padding:0;background:color-mix(in srgb,var(--secondary) 72%,var(--card));background-clip:padding-box;overflow:hidden;box-sizing:border-box}
      .pt-ext-user-bubble-inner{padding:8px 13px;border-radius:inherit;background:transparent;color:var(--foreground);font-size:13.5px;line-height:1.5;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-ext-prompt-clamped{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
      .pt-ext-prompt-toggle{display:inline-flex;align-items:center;gap:3px;margin-top:5px;padding:0;border:0;background:transparent;color:color-mix(in srgb,var(--foreground) 68%,transparent);font:inherit;font-size:11.5px;font-weight:var(--agy-fw-medium,500);cursor:pointer}
      .pt-ext-prompt-toggle:hover{color:var(--foreground);text-decoration:underline}
      html[data-agy-user-bubble] .pt-ext-user-bubble-frame{border-color:color-mix(in srgb,var(--agy-bubble-tint,var(--primary)) var(--agy-bubble-border,36%),var(--border))!important;background:color-mix(in srgb,var(--agy-bubble-tint,var(--primary)) var(--agy-bubble-bg,20%),var(--card))!important}
      html[data-agy-user-bubble] .pt-ext-user-bubble-inner{background:transparent!important}
      html[data-agy-user-bubble][data-agy-bubble-fg] .pt-ext-user-bubble-inner{color:var(--agy-bubble-fg)!important}
      .pt-subws-step{display:flex;flex-direction:column;gap:4px;width:100%;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-k0-wrap{min-width:0;max-width:100%;width:100%;box-sizing:border-box}
      .pt-subws-k0-row{display:inline-flex;align-items:center;gap:7px;min-width:0;width:100%;font-size:12px;color:var(--foreground)}
      .pt-subws-k0-think{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground)}
      .pt-subws-k0-think[data-expanded=true]{color:var(--foreground)}
      .pt-subws-k0-files{display:inline-flex;align-items:center;gap:8px;min-width:0;width:100%;font-size:12.5px;font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-subws-group-list{display:flex;flex-direction:column;gap:2px;padding:2px 0 4px;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-group-err{margin-left:6px;padding:1px 6px;border-radius:9999px;font-size:11px;font-weight:var(--agy-fw-medium,500);background:color-mix(in srgb,var(--error) 14%,transparent);color:var(--error);flex:none}
      .pt-subws-group-btn{display:flex;align-items:center;gap:4px;width:100%;min-height:32px;padding:4px 8px;border:0;border-radius:8px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:13.5px;text-align:left;cursor:pointer;transition:color 120ms ease,background-color 120ms ease;box-sizing:border-box}
      .pt-subws-group-btn:hover{color:var(--foreground);background:color-mix(in srgb,var(--foreground) 5%,transparent)}
      .pt-subws-group-btn[aria-expanded=true] .pt-subws-think-chev{transform:rotate(90deg)}
      .pt-subws-details{display:flex;flex-direction:column;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-details>summary{list-style:none}
      .pt-subws-details>summary::-webkit-details-marker{display:none}
      .pt-subws-think-btn{display:inline-flex;align-items:center;gap:5px;align-self:flex-start;padding:4px 8px;margin-left:-8px;border:0;border-radius:8px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:13px;font-weight:var(--agy-fw-normal,400);cursor:pointer;transition:color 120ms ease,background-color 120ms ease}
      .pt-subws-think-btn:hover{color:var(--foreground);background:color-mix(in srgb,var(--foreground) 5%,transparent)}
      .pt-subws-think-chev{transition:transform 160ms ease;flex:none}
      .pt-subws-think-btn[aria-expanded=true] .pt-subws-think-chev,.pt-subws-tool-btn[aria-expanded=true] .pt-subws-think-chev,.pt-subws-files-btn[aria-expanded=true] .pt-subws-think-chev{transform:rotate(90deg)}
      .pt-subws-think-body{padding:4px 0 6px 10px;border-left:2px solid color-mix(in srgb,var(--border) 80%,transparent);color:var(--muted-foreground);font-size:12.5px;line-height:1.55;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-tool{display:flex;flex-direction:column;border-radius:7px;background:transparent;overflow:hidden;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-tool[data-ok=false]{background:color-mix(in srgb,var(--error) 6%,transparent)}
      .pt-subws-tool-btn{display:flex;align-items:center;gap:7px;width:100%;min-height:28px;padding:3px 8px;border:0;border-radius:7px;background:transparent;color:var(--foreground);font:inherit;font-size:12px;text-align:left;cursor:pointer;transition:background-color 120ms ease;min-width:0;box-sizing:border-box}
      .pt-subws-tool-btn:hover{background:color-mix(in srgb,var(--foreground) 5%,transparent)}
      .pt-subws-tool-name{font-family:var(--font-mono,monospace);font-size:11.5px;font-weight:var(--agy-fw-medium,500);color:var(--foreground);flex:none}
      .pt-subws-tool-summary{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted-foreground);font-size:12px}
      .pt-subws-tool-meta{display:inline-flex;align-items:center;gap:6px;flex:none;margin-left:auto;font-size:11px;font-variant-numeric:tabular-nums;color:var(--muted-foreground)}
      .pt-subws-tool-detail{display:flex;flex-direction:column;gap:6px;margin:2px 0 4px 12px;padding:7px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--border) 72%,transparent);background:color-mix(in srgb,var(--secondary) 24%,var(--card));min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-group-list .pt-subws-tool-detail{border:none}
      .pt-subws-tool-label{font-size:11px;font-weight:var(--agy-fw-medium,500);color:var(--muted-foreground)}
      .pt-subws-pre{margin:0;padding:7px 9px;border-radius:6px;background:color-mix(in srgb,var(--secondary) 52%,var(--card));font-family:var(--font-mono,monospace);font-size:11.5px;line-height:1.45;color:var(--foreground);white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;max-height:240px;overflow-y:auto;overflow-x:auto;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-ext-native-md-host,.pt-ext-native-md,.pt-subws-md{width:100%;min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word;box-sizing:border-box}
      .pt-ext-native-md{font-size:13.5px;line-height:1.55;color:var(--foreground)}
      .pt-ext-native-md>*,.pt-subws-md>*{min-width:0;max-width:100%}
      .pt-ext-native-md pre,.pt-ext-native-md table,.pt-subws-md pre{max-width:100%;overflow-x:auto;box-sizing:border-box}
      .pt-ext-native-md a,.pt-ext-native-md code,.pt-subws-md a,.pt-subws-md code{overflow-wrap:anywhere;word-break:break-word}
      .pt-ext-native-md pre code,.pt-subws-md pre code{white-space:pre;overflow-wrap:normal;word-break:normal}
      .pt-subws-md{display:flex;flex-direction:column;gap:8px;font-size:13.5px;line-height:1.6;color:var(--foreground)}
      .pt-subws-md p{margin:0}
      .pt-subws-md h3,.pt-subws-md h4,.pt-subws-md h5{margin:4px 0 0;font-weight:var(--agy-fw-semibold,600);line-height:1.35}
      .pt-subws-md strong{font-weight:var(--agy-fw-semibold,600)}
      .pt-subws-md ul,.pt-subws-md ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:3px;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-md li,.pt-ext-native-md li{min-width:0;max-width:100%;overflow-wrap:anywhere}
      .pt-subws-md code{padding:1px 5px;border-radius:4px;font-family:var(--font-mono,monospace);font-size:12px;background:color-mix(in srgb,var(--secondary) 75%,transparent)}
      .pt-subws-md pre{margin:0;padding:10px 12px;border-radius:8px;border:1px solid color-mix(in srgb,var(--border) 82%,transparent);background:color-mix(in srgb,var(--secondary) 48%,var(--card));overflow-x:auto}
      .pt-subws-md pre code{padding:0;background:transparent;font-size:12px;line-height:1.5;white-space:pre;overflow-wrap:normal;word-break:normal}
      .pt-subws-md a{color:var(--primary);text-decoration:underline}
      .pt-subws-md hr{border:0;border-top:1px solid var(--border);margin:4px 0}
      .pt-subws-files-card{border-radius:10px;border:1px solid color-mix(in srgb,var(--border) 88%,transparent);background:color-mix(in srgb,var(--secondary) 24%,var(--card));overflow:hidden;min-width:0;max-width:100%;box-sizing:border-box}
      .pt-subws-files-btn{display:flex;align-items:center;gap:8px;width:100%;height:36px;padding:0 12px;border:0;background:transparent;color:var(--foreground);font:inherit;font-size:12.5px;font-weight:var(--agy-fw-medium,500);cursor:pointer;text-align:left;transition:background-color 120ms ease;box-sizing:border-box}
      .pt-subws-files-btn:hover{background:color-mix(in srgb,var(--foreground) 4%,transparent)}
      .pt-diff-add{color:var(--success,#16a34a);font-variant-numeric:tabular-nums;font-weight:var(--agy-fw-medium,500)}
      .pt-diff-del{color:var(--error,#dc2626);font-variant-numeric:tabular-nums;font-weight:var(--agy-fw-medium,500)}
      .pt-subws-files-list{display:flex;flex-direction:column;border-top:1px solid color-mix(in srgb,var(--border) 78%,transparent);padding:4px 0}
      .pt-subws-file-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 12px;font-size:12px;min-width:0}
      .pt-subws-file-path{font-family:var(--font-mono,monospace);font-size:11.5px;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .pt-subws-file-diff{display:inline-flex;align-items:center;gap:6px;flex:none;font-size:11.5px}
      .pt-subws-live{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:var(--muted-foreground)}
      .pt-subws-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:64px 20px;text-align:center;color:var(--muted-foreground)}
      .pt-subws-composer-wrap,.pt-subws-composer-inner{max-width:680px;width:100%;margin:0 auto 12px;padding:0 20px;flex:none;box-sizing:border-box}
      .pt-subws-page[data-mode=docked] .pt-subws-composer-wrap,.pt-subws-page[data-mode=docked] .pt-subws-composer-inner{max-width:680px;padding:0 14px;margin-bottom:10px}
      .pt-subws-composer{display:flex;flex-direction:column;gap:6px;padding:9px 12px;border-radius:14px;border:1px solid var(--border);background:var(--card);box-shadow:0 2px 10px rgba(0,0,0,.04);transition:border-color 140ms ease,box-shadow 140ms ease}
      .pt-subws-composer:focus-within{border-color:color-mix(in srgb,var(--foreground) 18%,var(--border));box-shadow:0 2px 12px rgba(0,0,0,.06)}
      .pt-subws-quote-pop{position:absolute;z-index:40;transform:translateX(-50%);display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 10px 0 8px;border:1px solid color-mix(in srgb,var(--foreground) 12%,var(--border));border-radius:9999px;background:var(--card);color:var(--foreground);font:inherit;font-size:12px;line-height:1;font-weight:var(--agy-fw-medium,500);white-space:nowrap;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.16),0 1px 4px rgba(0,0,0,.08);transition:background-color 120ms ease,border-color 120ms ease}
      .pt-subws-quote-pop:hover{background:var(--secondary);border-color:color-mix(in srgb,var(--foreground) 20%,var(--border))}
      .pt-subws-quote-pop:focus-visible{outline:2px solid var(--primary);outline-offset:1px}
      .pt-subws-quotes{display:flex;flex-direction:column;gap:4px;min-width:0}
      .pt-subws-quote-chip{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%;padding:4px 6px 4px 8px;border-radius:8px;border:1px solid color-mix(in srgb,var(--border) 82%,transparent);border-left:2.5px solid color-mix(in srgb,var(--primary) 65%,var(--border));background:color-mix(in srgb,var(--secondary) 52%,transparent);color:var(--foreground);font-size:12px;line-height:1.35;box-sizing:border-box}
      .pt-subws-quote-chip-ico{display:inline-flex;align-items:center;justify-content:center;color:var(--muted-foreground);flex:none}
      .pt-subws-quote-chip-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted-foreground)}
      .pt-subws-quote-chip-rm{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--muted-foreground);cursor:pointer;flex:none;transition:background-color 120ms ease,color 120ms ease}
      .pt-subws-quote-chip-rm:hover{background:color-mix(in srgb,var(--foreground) 10%,transparent);color:var(--foreground)}
      .pt-subws-quote-chip-rm:focus-visible{outline:1.5px solid var(--primary);outline-offset:-1px}
      .pt-subws-input,.pt-subws-input:focus,.pt-subws-input:focus-visible{width:100%;min-height:24px;max-height:160px;padding:2px 0;border:0!important;outline:none!important;box-shadow:none!important;--tw-ring-shadow:0 0 #0000!important;--tw-ring-offset-shadow:0 0 #0000!important;resize:none;background:transparent!important;color:var(--foreground);font:inherit;font-size:13.5px;line-height:1.5;box-sizing:border-box}
      .pt-subws-input::placeholder{color:var(--muted-foreground)}
      .pt-subws-input:disabled{opacity:.65;cursor:not-allowed}
      .pt-subws-composer-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0}
      .pt-subws-composer-meta{display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap}
      .pt-subws-composer-actions{display:inline-flex;align-items:center;gap:4px;flex:none}
      .pt-subws-send-btn{width:28px!important;height:28px!important;min-width:28px;padding:0!important;border-radius:9999px!important;display:inline-flex;align-items:center;justify-content:center;flex:none}
      .pt-subws-stop-btn{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;flex:none}
      .pt-subws-side{width:280px;flex:none;border-left:1px solid var(--border);padding:12px 10px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;background:var(--background);box-sizing:border-box}
      .pt-subws-side-group{display:flex;flex-direction:column;gap:2px}
      .pt-subws-side-heading{padding:2px 8px 4px;font-size:11.5px;font-weight:var(--agy-fw-medium,500);color:var(--muted-foreground)}
      .pt-subws-side-heading-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 4px 4px 8px}
      .pt-subws-side-heading-row .pt-subws-side-heading{padding:0}
      .pt-subws-side-clear{border:0;background:transparent;padding:1px 6px;border-radius:5px;color:var(--muted-foreground);font:inherit;font-size:11px;line-height:1.3;cursor:pointer;white-space:nowrap;transition:background-color 120ms ease,color 120ms ease}
      .pt-subws-side-clear:hover:not(:disabled){background:color-mix(in srgb,var(--foreground) 6%,transparent);color:var(--foreground)}
      .pt-subws-side-clear:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-subws-side-clear:disabled{opacity:.5;cursor:default}
      .pt-subws-scope{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:color-mix(in srgb,var(--foreground) 4%,transparent);align-self:stretch;box-sizing:border-box}
      .pt-subws-scope-btn{flex:1;min-width:0;border:0;border-radius:6px;padding:4px 8px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:11.5px;line-height:1.25;font-weight:var(--agy-fw-medium,500);cursor:pointer;white-space:nowrap;transition:background-color 120ms ease,color 120ms ease}
      .pt-subws-scope-btn:hover{color:var(--foreground)}
      .pt-subws-scope-btn[aria-pressed=true]{background:var(--secondary);color:var(--foreground)}
      .pt-subws-scope-btn:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      @container agy-subws (max-width:720px){.pt-subws-side{display:none}}
      @media(max-width:760px){.pt-subws-side{display:none}.pt-subws-scroll{padding:12px 16px}.pt-subws-composer-wrap,.pt-subws-composer-inner{padding:0 16px}}
      .pt-perm-trigger{display:inline-flex;align-items:center;gap:7px;max-width:220px}
      .pt-perm-trigger-main{display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden}
      .pt-perm-trigger-main>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-perm-popover{width:304px!important;max-width:calc(100vw - 24px)!important;padding:6px!important;display:flex;flex-direction:column;gap:2px}
      .pt-perm-head{padding:5px 10px 4px;font-size:12px;line-height:1.35;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground)}
      .pt-perm-list{display:flex;flex-direction:column;gap:2px}
      .pt-perm-item{display:flex;align-items:flex-start;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:var(--foreground);font:inherit;text-align:left;cursor:pointer;transition:background-color 120ms ease;box-sizing:border-box}
      .pt-perm-item:hover,.pt-perm-item:focus-visible{background:var(--secondary);outline:none}
      .pt-perm-item:focus-visible{box-shadow:inset 0 0 0 1.5px var(--primary)}
      .pt-perm-item[aria-selected=true]{background:color-mix(in srgb,var(--secondary) 78%,transparent)}
      .pt-perm-ico{display:inline-flex;align-items:center;justify-content:center;margin-top:2px;color:var(--muted-foreground);flex:none}
      .pt-perm-item[aria-selected=true] .pt-perm-ico{color:var(--foreground)}
      .pt-perm-copy{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
      .pt-perm-title{font-size:13px;line-height:1.4;font-weight:var(--agy-fw-medium,500);color:var(--foreground)}
      .pt-perm-sub{font-size:12px;line-height:1.45;font-weight:var(--agy-fw-normal,400);color:var(--muted-foreground)}
      .pt-perm-check{margin-top:2px;color:var(--primary);flex:none}
      .pt-model-assign-trigger{max-width:240px}
      .pt-model-option-main{display:inline-flex;align-items:center;gap:7px;min-width:0;flex:1}
      .pt-model-option-id{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-bubble-range{flex:1;min-width:120px;height:6px;appearance:none;-webkit-appearance:none;border-radius:9999px;outline:none;cursor:pointer;background:var(--secondary)}
      .pt-bubble-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:15px;height:15px;border-radius:9999px;background:var(--background);border:2px solid var(--primary);box-shadow:0 1px 3px rgba(0,0,0,.22);cursor:pointer;transition:transform 120ms ease}
      .pt-bubble-range::-webkit-slider-thumb:hover{transform:scale(1.12)}
      .pt-bubble-range:focus-visible{outline:2px solid var(--primary);outline-offset:3px}
      .pt-bubble-stage{display:flex;align-items:center;justify-content:center;padding:12px 14px;border-radius:10px;border:1px solid color-mix(in srgb,var(--border) 85%,transparent);background:color-mix(in srgb,var(--background) 78%,var(--card))}
      .pt-bubble-preview{display:inline-flex;align-items:center;justify-content:center;padding:7px 14px;border-radius:18px;font-size:13px;line-height:1.4;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;color:var(--pt-preview-fg,var(--foreground));border:1px solid color-mix(in srgb,var(--pt-preview-tint,var(--primary)) var(--pt-preview-border,36%),var(--border));background:color-mix(in srgb,var(--pt-preview-tint,var(--primary)) var(--pt-preview-bg,20%),var(--card));transition:background 140ms ease,border-color 140ms ease,color 140ms ease}
      .pt-qp-trigger{position:relative}
      @keyframes pt-qp-dot-in{from{opacity:0;transform:scale(.72)}to{opacity:1;transform:none}}
      @keyframes pt-qp-alert-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
      @keyframes pt-qp-alert-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-3px)}}
      .pt-qp-trigger-dot{position:absolute;top:4px;right:4px;width:6px;height:6px;border-radius:50%;pointer-events:none;background:var(--primary);box-shadow:0 0 0 1.5px var(--background);animation:pt-qp-dot-in 150ms cubic-bezier(.22,1,.36,1)}
      .pt-qp-trigger-dot[data-tone=warning]{background:var(--warning);box-shadow:0 0 0 1.5px var(--background),0 0 0 3px color-mix(in srgb,var(--warning) 37%,transparent)}
      .pt-qp-trigger-dot[data-tone=critical]{background:var(--error);box-shadow:0 0 0 1.5px var(--background),0 0 0 3px color-mix(in srgb,var(--error) 42%,transparent)}
      .pt-qp-trigger-dot[data-state=exiting]{animation:none;opacity:0;transition:opacity 150ms ease}
      .pt-qp-tip{display:flex;flex-direction:column;gap:3px;text-align:left;line-height:1.35}
      .pt-qp-tip-title{font-weight:var(--agy-fw-semibold,600)}
      .pt-qp-tip-row{display:flex;align-items:center;gap:6px;white-space:nowrap}
      .pt-qp-tip-dot{width:6px;height:6px;border-radius:50%;flex:none}
      .pt-qp-tip-dot[data-tone=info]{background:var(--primary)}
      .pt-qp-tip-dot[data-tone=warning]{background:var(--warning)}
      .pt-qp-tip-dot[data-tone=critical]{background:var(--error)}
      .pt-qp-alert-callout{position:fixed;z-index:60;width:276px;max-width:calc(100vw - 24px);padding:11px 13px;border-radius:12px;border:1px solid color-mix(in srgb,var(--warning) 42%,var(--border));background:var(--card);color:var(--foreground);box-shadow:0 12px 30px rgba(0,0,0,.24),0 2px 8px rgba(0,0,0,.12),inset 0 1px 0 color-mix(in srgb,var(--foreground) 6%,transparent);display:flex;flex-direction:column;gap:8px;font-size:12.5px;line-height:1.45;animation:pt-qp-alert-in 180ms cubic-bezier(.22,1,.36,1)}
      .pt-qp-alert-callout[data-tone=critical]{border-color:color-mix(in srgb,var(--error) 46%,var(--border));box-shadow:0 12px 30px rgba(0,0,0,.26),0 0 0 1px color-mix(in srgb,var(--error) 10%,transparent),inset 0 1px 0 color-mix(in srgb,var(--foreground) 6%,transparent)}
      .pt-qp-alert-callout[data-ready=true]{transition:right 200ms cubic-bezier(.2,1,.3,1),top 160ms cubic-bezier(.2,1,.3,1),border-color 180ms ease,box-shadow 180ms ease}
      .pt-qp-alert-callout:hover{border-color:color-mix(in srgb,var(--warning) 58%,var(--border))}
      .pt-qp-alert-callout[data-tone=critical]:hover{border-color:color-mix(in srgb,var(--error) 62%,var(--border))}
      .pt-qp-alert-callout[data-state=exiting]{pointer-events:none;animation:pt-qp-alert-out 150ms cubic-bezier(.5,0,.82,.25) forwards}
      .pt-qp-alert-caret{position:absolute;top:-5px;width:9px;height:9px;transform:translateX(50%) rotate(45deg);background:var(--card);border-top:1px solid color-mix(in srgb,var(--warning) 42%,var(--border));border-left:1px solid color-mix(in srgb,var(--warning) 42%,var(--border));pointer-events:none}
      .pt-qp-alert-callout[data-ready=true] .pt-qp-alert-caret{transition:right 200ms cubic-bezier(.2,1,.3,1),border-color 180ms ease}
      .pt-qp-alert-callout:hover .pt-qp-alert-caret{border-top-color:color-mix(in srgb,var(--warning) 58%,var(--border));border-left-color:color-mix(in srgb,var(--warning) 58%,var(--border))}
      .pt-qp-alert-callout[data-tone=critical] .pt-qp-alert-caret{border-top-color:color-mix(in srgb,var(--error) 46%,var(--border));border-left-color:color-mix(in srgb,var(--error) 46%,var(--border))}
      .pt-qp-alert-callout[data-tone=critical]:hover .pt-qp-alert-caret{border-top-color:color-mix(in srgb,var(--error) 62%,var(--border));border-left-color:color-mix(in srgb,var(--error) 62%,var(--border))}
      .pt-qp-alert-head{display:flex;align-items:center;gap:7px;font-weight:var(--agy-fw-semibold,600);font-size:13px;color:var(--foreground)}
      .pt-qp-alert-list{display:flex;flex-direction:column;gap:4px;color:var(--secondary-foreground);font-size:12px}
      .pt-qp-alert-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;padding-top:2px}
      @media(prefers-reduced-motion:reduce){.pt-qp-trigger-dot,.pt-qp-alert-callout,.pt-qp-alert-caret{animation:none!important;transition:none!important}}
      .pt-qp-pop{display:flex!important;flex-direction:column!important;width:min(940px,var(--pt-qp-max-w,calc(100vw - 24px)))!important;max-width:calc(100vw - 24px)!important;height:clamp(420px,76vh,760px)!important;max-height:calc(100vh - 84px)!important;padding:0!important;overflow:hidden!important}
      .pt-qp-pop>*{display:flex;flex-direction:column;flex:1;min-height:0;width:100%;height:100%}
      .pt-qp{--pt-success-text:color-mix(in srgb,var(--success) 78%,var(--foreground));--pt-error-text:color-mix(in srgb,var(--error) 78%,var(--foreground));container-type:inline-size;container-name:agy-qp;display:flex;flex-direction:column;flex:1;min-height:0;width:100%;height:100%;max-height:100%;color:var(--foreground);font-size:13px;box-sizing:border-box;min-width:0}
      .pt-qp h3,.pt-qp .pt-section-title{margin:0;font-size:14px;font-weight:var(--agy-fw-semibold,600)!important;line-height:1.35;color:var(--foreground);letter-spacing:-.01em}
      .pt-qp .pt-stack{gap:14px}
      .pt-qp .pt-quota{padding:14px 16px;gap:10px}
      .pt-qp-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 10px;padding:10px 14px;border-bottom:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 24%,var(--card));flex:none;min-width:0}
      .pt-qp-brand{display:inline-flex;align-items:center;gap:6px;flex:none}
      .pt-qp-title{font-size:14px;font-weight:var(--agy-fw-semibold,600);line-height:1.3;letter-spacing:-.01em;white-space:nowrap}
      .pt-qp-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:9999px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 48%,var(--card));max-width:100%;overflow-x:auto;scrollbar-width:none;--pt-tab-active-bg:var(--card);--pt-tab-active-shadow:0 1px 2px rgba(0,0,0,.14);--pt-tab-radius:9999px}
      .pt-qp-tabs::-webkit-scrollbar{display:none}
      .pt-qp-tab{border:0;background:transparent;color:var(--muted-foreground);font:inherit;font-size:12px;font-weight:var(--agy-fw-medium,500);line-height:1;padding:6px 10px;border-radius:9999px;cursor:pointer;white-space:nowrap;transition:background 120ms ease,color 120ms ease}
      .pt-qp-tab:hover{color:var(--foreground)}
      .pt-qp-tab:focus-visible{outline:2px solid var(--primary);outline-offset:-1px}
      .pt-qp-actions{display:inline-flex;align-items:center;gap:3px;flex:none}
      .pt-qp-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:14px 16px;display:flex;flex-direction:column;gap:14px;scrollbar-gutter:stable}
      .pt-qp-scroll>*:not(.pt-settings){flex:none}
      .pt-qp-scroll,.pt-qp .pt-settings-panel{background:var(--card)}
      .pt-qp-scroll:has(>.pt-settings){padding:14px 0 0;overflow:hidden;scrollbar-gutter:auto}
      .pt-qp .pt-settings>:is(.pt-settings-nav,[role=alert]){padding-inline:16px}
      .pt-qp .pt-settings-panel{padding:0 16px 16px}
      @container agy-qp (max-width:620px){
        .pt-qp .pt-grid2,.pt-qp .pt-metrics,.pt-qp .pt-acct-card-quotas,.pt-qp .pt-projects{grid-template-columns:1fr}
        .pt-qp .pt-health-row{grid-template-columns:108px minmax(0,1fr) 38px}
        .pt-qp .pt-distribution-charts{gap:12px}
        .pt-qp .pt-distribution-legend-row-4{column-gap:8px;grid-template-columns:minmax(0,1fr) repeat(3,max-content)}
        .pt-qp .pt-settings-search{flex:1 1 100%;max-width:none}
      }
      @container agy-page (max-width:720px){
        .pt-header-wrap{padding:12px 16px 8px}
        .pt-content{--pt-content-gutter:16px;--pt-content-bottom:20px}
        .pt-header{gap:8px}
        .pt-header>.pt-toolbar{display:contents}
        .pt-header>.pt-toolbar>.pt-tabs{grid-column:1/-1;grid-row:2;justify-self:start}
        .pt-header>.pt-toolbar>button{grid-column:2;grid-row:1;justify-self:end}
        .pt-grid2,.pt-projects{grid-template-columns:1fr}
      }
      @container agy-page (max-width:560px){
        .pt-distribution-charts{gap:12px}
        .pt-distribution-legend-row{column-gap:12px;grid-template-columns:minmax(0,1fr) max-content max-content}
        .pt-distribution-legend-row-4{column-gap:8px;grid-template-columns:minmax(0,1fr) repeat(3,max-content)}
        .pt-metrics,.pt-acct-card-quotas{grid-template-columns:1fr}
        .pt-metric{display:grid;grid-template-columns:minmax(0,1fr) minmax(40px,28%);gap:4px 10px}
        .pt-metric-label{grid-column:1/-1}
        .pt-metric .pt-spark{grid-column:2;grid-row:2/4;align-self:center;margin:0}
        .pt-health-row{grid-template-columns:100px minmax(0,1fr) 36px}
        .pt-settings-search{flex:1 1 100%;max-width:none}
        .pt-filter-bar .pt-search{flex-basis:100%}
      }
      @container (max-width:520px){
        .pt-header>.pt-toolbar>.pt-tabs,.pt-tabs.pt-settings-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:1fr;align-items:stretch;width:100%;gap:3px;overflow:visible;border-radius:12px;--pt-tab-radius:9px}
        .pt-header>.pt-toolbar>.pt-tabs>.pt-tab,.pt-tabs.pt-settings-tabs>.pt-tab{min-width:0;min-height:32px;padding:4px 6px;border-radius:9px;line-height:1.25;white-space:normal;overflow-wrap:anywhere;text-wrap:balance}
      }
      @container (max-width:260px){
        .pt-header>.pt-toolbar>.pt-tabs,.pt-tabs.pt-settings-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}
      }
      @media(max-height:480px){
        .pt-page .pt-filter-bar{position:static}
        .pt-content:has(>.pt-body>.pt-settings),.pt-qp-scroll:has(>.pt-settings){overflow:auto;scrollbar-gutter:stable}
        .pt-settings,.pt-settings-panel,.pt-body:has(>.pt-settings){flex:none}
        .pt-settings-panel{overflow:visible}
      }
      @keyframes pt-content-in{from{opacity:.65}to{opacity:1}}
      @keyframes pt-tab-content-out{from{translate:0 0}to{translate:var(--pt-tab-slide-out,-100%) 0}}
      @keyframes pt-tab-content-in{from{translate:var(--pt-tab-slide-in,100%) 0}to{translate:0 0}}
      @keyframes pt-surface-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
      .pt-popover-card{--pt-card-x:0px;--pt-card-y:-4px}
      .pt-popover-card[data-side=top]{--pt-card-y:4px}
      .pt-popover-card[data-side=left]{--pt-card-x:4px;--pt-card-y:0px}
      .pt-popover-card[data-side=right]{--pt-card-x:-4px;--pt-card-y:0px}
      .pt-popover-card[data-popover-popup]{transform:none;transition:none;opacity:1}
      .pt-popover-card[data-popover-popup]:is([data-starting-style],[data-ending-style]){transform:none;opacity:0}
      @keyframes pt-popover-in{
        from{opacity:0;translate:var(--pt-card-x) var(--pt-card-y);scale:.985}
        to{opacity:1;translate:0 0;scale:1}
      }
      @media(prefers-reduced-motion:no-preference){
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)[data-tab-slide-back]{--pt-tab-slide-in:-100%;--pt-tab-slide-out:100%}
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition{pointer-events:none}
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-group(root){animation-duration:240ms;animation-timing-function:var(--pt-ease-out)}
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-image-pair(root){overflow:clip}
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-old(root){mix-blend-mode:normal;animation:pt-tab-content-out 240ms var(--pt-ease-out) both}
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-new(root){
          mix-blend-mode:normal;animation:pt-tab-content-in 240ms var(--pt-ease-out) both;
          box-shadow:0 0 0 1px color-mix(in srgb,var(--foreground) 8%,transparent),0 0 16px rgb(0 0 0 / .16)
        }
        :is(.pt-tabs,.pt-qp-tabs)[data-tab-moving]::before{
          transition:transform var(--pt-motion-enter,180ms) var(--pt-ease-out,ease-out),width var(--pt-motion-enter,180ms) var(--pt-ease-out,ease-out),height var(--pt-motion-enter,180ms) var(--pt-ease-out,ease-out)
        }
        /* The host disables transitions for click and dismiss states. These cards use the same motion for every trigger. */
        .pt-popover-card[data-popover-popup]{
          --pt-popover-duration:180ms;--pt-popover-ease:cubic-bezier(.22,1,.36,1);
          translate:none;scale:none;
          transition:opacity var(--pt-popover-duration) var(--pt-popover-ease),translate var(--pt-popover-duration) var(--pt-popover-ease),scale var(--pt-popover-duration) var(--pt-popover-ease)!important
        }
        .pt-popover-card[data-popover-popup]:is([data-starting-style],[data-ending-style]){
          translate:var(--pt-card-x) var(--pt-card-y);scale:.985
        }
        .pt-popover-card[data-popover-popup][data-ending-style]{
          --pt-popover-duration:130ms;--pt-popover-ease:cubic-bezier(.4,0,.6,1);pointer-events:none
        }
        .pt-popover-card:not([data-popover-popup]){animation:pt-popover-in 180ms cubic-bezier(.22,1,.36,1)}
      }
      @media(prefers-reduced-motion:reduce){
        .pt-tab,.pt-field,.pt-search,.pt-header-wrap,.pt-page .pt-filter-bar,.pt-ov-chev,.pt-qp-tab,.pt-donut-segment,.pt-filter-chip-clear,.pt-filter-chip-action,.pt-drill-link,.pt-drill-btn,.pt-model-row{transition:none}
        .pt-refresh-icon{animation:none!important}
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-group(root),
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-old(root),
        :is(.pt-content,.pt-settings-panel,.pt-qp-scroll)::view-transition-new(root){animation:none}
      }
    `;document.head.append(style);
    const activeTabTransitions=new WeakMap();
    const tabDirection=(tabs,current,next)=>Math.sign(tabs.indexOf(next)-tabs.indexOf(current));
    function switchTabContent(pane,change,direction=0){
      const previous=pane&&activeTabTransitions.get(pane);
      previous?.skipTransition();
      if(pane){
        activeTabTransitions.delete(pane);
        pane.removeAttribute('data-tab-slide-back');
      }
      const flushSync=globalThis.ReactDOM?.flushSync;
      if(!pane?.isConnected||!direction||document.hidden||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||typeof flushSync!=='function'){
        change();
        return;
      }
      if(typeof pane.startViewTransition!=='function'){
        flushSync(change);
        pane.animate?.([{translate:`${direction*24}px 0`},{translate:'none'}],{duration:180,easing:'cubic-bezier(.22,1,.36,1)'});
        return;
      }
      pane.toggleAttribute('data-tab-slide-back',direction<0);
      const transition=pane.startViewTransition(()=>{
        if(activeTabTransitions.get(pane)===transition&&pane.isConnected)flushSync(change);
      });
      activeTabTransitions.set(pane,transition);
      const clear=()=>{
        if(activeTabTransitions.get(pane)!==transition)return;
        activeTabTransitions.delete(pane);
        pane.removeAttribute('data-tab-slide-back');
      };
      void transition.ready.catch(()=>{});
      void transition.finished.then(clear,clear);
    }
    function positionTabIndicator(nav,animate=false){
      const selected=nav?.querySelector('[aria-current="page"]');
      if(!selected?.offsetWidth)return;
      nav.toggleAttribute('data-tab-moving',animate&&nav.hasAttribute('data-tab-indicator'));
      nav.style.setProperty('--pt-tab-x',`${selected.offsetLeft}px`);
      nav.style.setProperty('--pt-tab-y',`${selected.offsetTop}px`);
      nav.style.setProperty('--pt-tab-w',`${selected.offsetWidth}px`);
      nav.style.setProperty('--pt-tab-h',`${selected.offsetHeight}px`);
      nav.setAttribute('data-tab-indicator','');
    }
    function useTabIndicator(value){
      const [nav,setNav]=R.useState(null);
      const useLayout=R.useLayoutEffect||R.useEffect;
      useLayout?.(()=>{positionTabIndicator(nav,true);},[nav,value]);
      useLayout?.(()=>{
        if(!nav||typeof ResizeObserver!=='function')return;
        const observer=new ResizeObserver(()=>positionTabIndicator(nav));
        observer.observe(nav);
        for(const tab of nav.children)observer.observe(tab);
        return()=>observer.disconnect();
      },[nav]);
      return setNav;
    }
    const PAGE_LAYOUT_BREAKPOINTS=[720,560,520,260];
    const QUICK_LAYOUT_BREAKPOINTS=[620,520,260];
    const RESPONSIVE_PARTS='.pt-header > h1, .pt-header .pt-tabs, .pt-settings-tabs, .pt-settings-search, .pt-metric, .pt-qp-tabs';
    function observeResponsiveMotion(pane,breakpoints){
      if(typeof pane?.animate!=='function'||typeof ResizeObserver!=='function')return;
      const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
      const animations=new Map();
      const stop=()=>{
        for(const animation of animations.values())animation.cancel();
        animations.clear();
      };
      const clamp=delta=>Math.max(-24,Math.min(24,delta));
      let previous=new Map(),lastWidth,lastLayout;
      const observer=new ResizeObserver(([entry])=>{
        const width=entry.contentRect.width;
        if(width===lastWidth)return;
        const layout=breakpoints.filter(limit=>width<=limit).length;
        const changed=lastLayout!==undefined&&lastLayout!==layout&&!motion?.matches;
        if(changed)stop();
        const origin=pane.getBoundingClientRect();
        const next=new Map();
        for(const element of pane.querySelectorAll(RESPONSIVE_PARTS)){
          const rect=element.getBoundingClientRect();
          const box={x:rect.left-origin.left,y:rect.top-origin.top,width:rect.width};
          next.set(element,box);
          if(!changed)continue;
          const before=previous.get(element);
          const x=before?clamp(before.x-box.x):0;
          const y=before?clamp(before.y-box.y):4;
          if(before&&Math.abs(x)<1&&Math.abs(y)<1&&Math.abs(before.width-box.width)<1)continue;
          const animation=element.animate(
            [{translate:`${x}px ${y}px`,opacity:.72},{translate:'none',opacity:1}],
            {duration:180,easing:'cubic-bezier(.22,1,.36,1)'}
          );
          animations.set(element,animation);
          animation.onfinish=()=>{if(animations.get(element)===animation)animations.delete(element);};
        }
        previous=next;
        lastWidth=width;
        lastLayout=layout;
      });
      observer.observe(pane);
      motion?.addEventListener?.('change',stop);
      return()=>{
        observer.disconnect();
        motion?.removeEventListener?.('change',stop);
        stop();
      };
    }
    function navigateTabs(event,index,items,onChange){
      const {key,currentTarget}=event;
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
      event.preventDefault();
      const next=key==='Home'?0:key==='End'?items.length-1:(index+(key==='ArrowRight'?1:-1)+items.length)%items.length;
      onChange(items[next][0]);
      currentTarget.parentElement?.children?.[next]?.focus?.();
    }
    function Tabs({value,onChange,items,testId}){
      const indicatorRef=useTabIndicator(value);
      return h('nav',{ref:indicatorRef,className:'agy-pill pt-tabs','aria-label':'Powertools','data-testid':testId},
        ...items.map(([key,label],index)=>h('button',{
          key,type:'button',className:'agy-pill pt-tab',
          'aria-current':value===key?'page':undefined,
          'data-testid':testId==='agy-page-tabs'?`agy-tab-${key}`:undefined,
          onClick:()=>onChange(key),onKeyDown:event=>navigateTabs(event,index,items,onChange)
        },t(label))));
    }
    function Select({value,onChange,label,items,testId,disabled=false,preserveValueText=false}){const selected=items.find(([key])=>String(key)===String(value));const display=name=>typeof name!=='string'||preserveValueText||Object.values(globalThis.__agyLanguages || {}).includes(name)?name:t(name);if(disabled)return h('button',{type:'button',disabled:true,'aria-label':t(label),'data-testid':testId,className:'agy-field pt-field'},h('span',null,display(selected?.[1]||label)),icon('expand_more'));return h(kT,null,h(lT,{asChild:true},h('button',{type:'button','aria-label':t(label),'data-testid':testId,className:'agy-field pt-field'},h('span',{translate:preserveValueText&&selected?.[0]?'no':undefined},display(selected?.[1]||label)),icon('expand_more'))),h(mT,{align:'end',className:'min-w-44 max-h-80 overflow-y-auto'},...items.map(([key,name,tip])=>h(nT,{key,selected:String(key)===String(value),onClick:()=>onChange(key),'data-testid':testId?`${testId}-${key}`:undefined,'data-pt-tip':tip||undefined,translate:preserveValueText&&key?'no':undefined},display(name)))));}
    function CalendarDropdown({value,onChange,options:choices,...props}){const year=String(props['aria-label']||'').toLowerCase().includes('year')||Number(value)>31;return h(Select,{value,onChange:next=>onChange?.({target:{value:String(next)}}),label:year?text('选择年份','Choose year'):text('选择月份','Choose month'),items:choices.filter(option=>!option.disabled).map(option=>[option.value,option.label]),testId:year?'agy-calendar-year':'agy-calendar-month'});}
    function DateRangePicker({start,end,onChange}){const [open,setOpen]=R.useState(false),Calendar=globalThis.__agyLoadCalendar?.().DateRangeCalendar,from=start?new Date(start+'T00:00:00'):undefined,to=end?new Date(end+'T00:00:00'):undefined,label=from&&to?`${from.toLocaleDateString(env.options().language)} - ${to.toLocaleDateString(env.options().language)}`:text('选择日期范围','Select date range'),key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;return h(HC,{open,onOpenChange:setOpen,placement:'bottom-start'},h(IC,{asChild:true},h('button',{type:'button',className:'agy-field pt-field','data-testid':'agy-date-range','aria-label':text('选择日期范围','Select date range')},icon('schedule'),h('span',null,label))),h(JC,{className:'!w-auto p-0 max-w-[calc(100vw-32px)] pt-popover-card','data-testid':'agy-date-range-popup','aria-label':text('日期范围','Date range'),role:'dialog'},Calendar&&h(Calendar,{value:from&&to?{from,to}:undefined,language:env.options().language,Dropdown:CalendarDropdown,Chevron:({orientation})=>icon(orientation==='left'?'chevron_left':'chevron_right'),onComplete:range=>{onChange(key(range.from),key(range.to));setOpen(false);}})));}
    function Tip({label,children}){const id=R.useId();return h(R.Fragment,null,h('span',{'data-tooltip-id':id,tabIndex:0},children),h(Sy,{id},label));}
    function Refresh({onClick,busy,label='刷新数据',testId}){return h(Uy,{variant:'ghost',size:'icon-lg',onClick,disabled:busy,'aria-busy':busy||undefined,tooltip:t(label),'aria-label':t(label),'data-testid':testId,className:'rounded-full border border-border'},icon('refresh',18,{className:busy?'pt-refresh-icon animate-spin':'pt-refresh-icon'}));}
    function Spark({values}){
      const points=values.length>1?values:[values[0]??0,values[0]??0];
      const rawMax=Math.max(0,...points),max=rawMax>0?rawMax:1,line=points.map((value,index)=>`${index/(points.length-1)*300},${34-Math.max(0,value)/max*30}`).join(' ');
      return h('svg',{viewBox:'0 0 300 36',className:'pt-spark',preserveAspectRatio:'none','aria-hidden':true},
        h('polygon',{points:`0,36 ${line} 300,36`,fill:'currentColor',opacity:.08}),
        h('polyline',{points:line,fill:'none',stroke:'currentColor',strokeWidth:1.5,vectorEffect:'non-scaling-stroke'}));
    }
    function formatStepDur(ms){if(!Number.isFinite(ms)||ms<0)return '';if(ms<1000)return `${(Math.max(100,Math.round(ms/100)*100)/1000).toFixed(1)}s`;if(ms<60000)return `${(ms/1000).toFixed(1)}s`;const sec=Math.floor(ms/1000),h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;return h>0?`${h}h ${m}m ${s}s`:`${m}m ${s}s`;}
    function formatClock(ms){if(!Number.isFinite(ms)||ms<0)return '';const sec=Math.floor(ms/1000),h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;return h>0?`${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${m}:${String(s).padStart(2,'0')}`;}
    const DOT_PROGRESS_COUNT=20;
    const renderDotProgress=(percent,barState)=>{
      const p=Math.max(0,Math.min(100,Number(percent)||0));
      const dots=[];
      for(let i=0;i<DOT_PROGRESS_COUNT;i++){
        const filled=p===100||(p>0&&((i+0.5)/DOT_PROGRESS_COUNT)*100<=p);
        dots.push(h('span',{key:i,className:'pt-dot-progress-pip','data-filled':filled?'true':'false','aria-hidden':true}));
      }
      return h('div',{
        className:'pt-dot-progress',
        'data-testid':'agy-progress-bar',
        'data-state':barState,
        role:'progressbar',
        'aria-label':`${t('任务进度')} ${p}%`,
        'aria-valuenow':p,
        'aria-valuemin':0,
        'aria-valuemax':100
      },
        p>0&&h('span',{className:'pt-dot-progress-fill','data-full':p===100?'true':undefined,style:{width:`${p}%`},'aria-hidden':true},
          p<100&&h('span',{className:'pt-dot-progress-edge','aria-hidden':true})),
        h('span',{className:'pt-dot-progress-dots','aria-hidden':true},...dots));
    };
    const QUICK_TABS=['overview','requests','errors','quota','settings'];
    const SETTINGS_CATS=['general','layout','features','system'];
    const savedUiKeys=new Map();
    const readSavedUiKey=(key,validList,fallback)=>{
      if(savedUiKeys.has(key)){
        const mem=savedUiKeys.get(key);
        if(validList.includes(mem))return mem;
      }
      try{
        const stored=globalThis.localStorage?.getItem?.(key);
        if(stored&&validList.includes(stored)){
          savedUiKeys.set(key,stored);
          return stored;
        }
      }catch{}
      return fallback;
    };
    const writeSavedUiKey=(key,val)=>{
      const clean=String(val||'');
      savedUiKeys.set(key,clean);
      try{globalThis.localStorage?.setItem?.(key,clean);}catch{}
    };
    const readOvOpen=(id,fallback=true)=>{try{const v=globalThis.localStorage?.getItem?.(`agy-powertools:ov-open:${id}`);return v==null?fallback:v!=='0';}catch{return fallback;}};
    const writeOvOpen=(id,open)=>{try{globalThis.localStorage?.setItem?.(`agy-powertools:ov-open:${id}`,open?'1':'0');}catch{}};
    const QUICK_BADGE_MUTE_KEY='agy-powertools:qp-badge-muted';
    const QUICK_BADGE_ACK_KEY='agy-powertools:qp-badge-ack';
    const readQuickBadgeStore=(k,fallback='')=>{try{const v=globalThis.localStorage?.getItem?.(k);return v==null?fallback:v;}catch{return fallback;}};
    const writeQuickBadgeStore=(k,v)=>{try{if(v)globalThis.localStorage?.setItem?.(k,v);else globalThis.localStorage?.removeItem?.(k);}catch{}};
    let quickBadgeRev=0,quickBadgeMuted=readQuickBadgeStore(QUICK_BADGE_MUTE_KEY)==='1',quickBadgeAck=readQuickBadgeStore(QUICK_BADGE_ACK_KEY,'');
    const quickBadgeSubs=new Set();
    const emitQuickBadge=()=>{quickBadgeRev++;for(const fn of quickBadgeSubs)fn();};
    const useQuickBadgePrefs=()=>R.useSyncExternalStore(fn=>{quickBadgeSubs.add(fn);return()=>quickBadgeSubs.delete(fn);},()=>quickBadgeRev);
    const setQuickBadgeMuted=muted=>{quickBadgeMuted=Boolean(muted);writeQuickBadgeStore(QUICK_BADGE_MUTE_KEY,quickBadgeMuted?'1':'');emitQuickBadge();};
    const setQuickBadgeAck=key=>{quickBadgeAck=String(key||'');writeQuickBadgeStore(QUICK_BADGE_ACK_KEY,quickBadgeAck);emitQuickBadge();};
    const renderOverviewSection=({testId,toggleTestId,title,badge,badgeTone,open,onToggle,action,feedback,extraProps={},bodyClass='pt-ov-body',children})=>{
      const toggle=h('button',{type:'button',className:'pt-ov-toggle','aria-expanded':open,'data-testid':toggleTestId,onClick:onToggle},
        h('span',{className:'pt-ov-title'},title),
        badge!=null&&badge!==''&&h('span',{className:'pt-ov-badge','data-tone':badgeTone||undefined},badge),
        icon('chevron_right',16,{className:'pt-ov-chev','aria-hidden':true}));
      return h('section',{'data-testid':testId,className:'pt-ov-sec',...extraProps},
        action?h('div',{className:'pt-ov-header'},toggle,action):toggle,
        feedback,open&&h('div',{className:bodyClass},...children));
    };
    function Progress(){
      useData();
      const data=env.currentState?env.currentState():env.state();
      const opts=env.options?.()||{};
      const [nowMs,setNowMs]=R.useState?R.useState(()=>Date.now()):[Date.now(),()=>{}];
      const [open,setOpen]=R.useState?R.useState(()=>readOvOpen('progress',true)):[true,()=>{}];
      const [trailOpen,setTrailOpen]=R.useState?R.useState(false):[false,()=>{}];
      const p=data?.progress||{};
      const tasks=p.stale?[]:p.tasks||[];
      const done=tasks.filter(task=>task.status==='complete').length;
      const status=p.status||(tasks.length&&done===tasks.length?'complete':'idle');
      const isLive=status==='running'||status==='canceling';
      if(R.useEffect){
        R.useEffect(()=>{if(!isLive)return;const timer=setInterval(()=>setNowMs(Date.now()),1000);return()=>clearInterval(timer);},[isLive]);
      }
      if(!data||!opts.progress)return null;
      const percent=tasks.length?Math.round(done/tasks.length*100):null;
      const liveElapsedMs=isLive&&Number.isFinite(p.startedAtMs)?Math.max(p.elapsedMs||0,nowMs-p.startedAtMs):p.elapsedMs;
      const elapsedText=formatClock(liveElapsedMs);
      const phaseElapsedMs=isLive&&Number.isFinite(p.phaseStartedAtMs)
        ?Math.max(p.phaseElapsedMs||0,nowMs-p.phaseStartedAtMs):p.phaseElapsedMs;
      const waitSec=Number.isFinite(phaseElapsedMs)?Math.floor(phaseElapsedMs/1000):0;
      const retryReason=p.retrySummary?text(p.retrySummary.zh,p.retrySummary.en):'';
      const stateLabel=status==='stopped'?text('已停止','Stopped'):status==='canceling'?text('正在停止','Stopping'):t(status==='running'?'进行中':status==='error'?'错误':status==='complete'?'已完成':'等待任务');
      const phaseText=status==='running'&&p.phase?(
        p.phase==='subagent'?(p.activeSubagentCount>1?text(`子智能体运行中（${p.activeSubagentCount} 个）`,`Subagents running (${p.activeSubagentCount})`):text(`子智能体运行中${p.phaseDetail?`：${p.phaseDetail}`:''}`,`Subagent running${p.phaseDetail?`: ${p.phaseDetail}`:''}`))
          :p.phase==='background'?text('等待后台任务完成','Waiting for background tasks')
          :p.phase==='waiting'?text(`等待操作确认${p.phaseDetail?`：${p.phaseDetail}`:''}`,`Waiting for approval${p.phaseDetail?`: ${p.phaseDetail}`:''}`)
          :p.phase==='retrying'?text(`正在重试${p.retryCount>0?`（第 ${p.retryCount} 次）`:''}`,`Retrying${p.retryCount>0?` (#${p.retryCount})`:''}`)
          :p.phase==='tool'?text(`正在执行：${p.phaseDetail||'工具'}`,`Running: ${p.phaseDetail||'tool'}`)
          :p.phase==='streaming'?text('正在生成回复','Generating response')
          :p.phaseDetail==='thinking'?text(`正在思考${waitSec>=3?` (${waitSec}s)`:''}`,`Thinking${waitSec>=3?` (${waitSec}s)`:''}`)
          :p.phaseDetail==='waiting-model'?text(`等待模型响应${waitSec>=3?` (${waitSec}s)`:''}`,`Waiting for model${waitSec>=3?` (${waitSec}s)`:''}`)
          :text(`思考与响应中${waitSec>=3?` (${waitSec}s)`:''}`,`Thinking${waitSec>=3?` (${waitSec}s)`:''}`)
      ):'';
      const liveSilentMs=isLive&&(p.phase==='streaming'||p.phase==='thinking')&&Number.isFinite(p.silentSinceMs)
        ?Math.max(p.silentMs||0,nowMs-p.silentSinceMs)
        :(isLive&&(p.phase==='streaming'||p.phase==='thinking')&&Number.isFinite(p.silentMs)?p.silentMs:null);
      const isStallSuspected=status==='running'&&p.phase!=='retrying'&&Number.isFinite(liveSilentMs)&&liveSilentMs>=90000;
      const isWarning=status==='running'&&(p.phase==='waiting'||p.phase==='retrying'||isStallSuspected);
      const current=(!p.stale&&(p.current||p.title))||tasks.find(task=>task.status==='running')?.title||tasks.find(task=>task.status!=='complete')?.title;
      const headline=phaseText||current||stateLabel;
      const retryTip=typeof p.retryError==='string'?p.retryError.trim():'';
      const titleTip=retryTip&&retryTip!==String(headline||'').trim()?retryTip:undefined;
      const stallSubText=isStallSuspected?`${text('疑似静默断流','Possible stream stall')} (${formatClock(liveSilentMs)})`:'';
      const stallTip=isStallSuspected?text('超过 90 秒未检测到新输出或步骤推进，可能是长思考或上游代理静默断流；插件不会自动中断原生请求，可按需手动停止重试。','No new output or step progress detected for over 90s; may be long thinking or an upstream stream drop. Powertools never auto-cancels native requests; stop and retry manually if needed.'):'';
      const subText=status==='running'&&p.phase==='retrying'&&retryReason?retryReason:stallSubText;
      const subTip=status==='running'&&p.phase==='retrying'&&retryReason?(p.retryError||subText):(stallTip||subText);
      const shortLive=p.phase==='waiting'?text('等待确认','Approval'):p.phase==='retrying'?text('重试中','Retrying'):isStallSuspected?text('疑似断流','Possible stall'):p.phase==='subagent'?text('子智能体','Subagent'):p.phase==='background'?text('后台任务','Background'):stateLabel;
      const badgeTone=isWarning?'warning':isLive?'active':status==='error'?'critical':undefined;
      const badge=open
        ?(tasks.length>0?`${done}/${tasks.length}`:p.toolCount>0?String(p.toolCount):'')
        :(tasks.length>0?`${done}/${tasks.length}`:(elapsedText?`${shortLive} ${elapsedText}`:shortLive));
      const barState=isWarning?'warning':isLive?'running':status==='error'?'error':status==='stopped'?'stopped':(status==='complete'&&percent===100?'complete':'running');
      const hasTrail=Boolean(p.recentActivity?.length>0);
      const collapseTrail=hasTrail;
      const showTrail=hasTrail&&(!collapseTrail||trailOpen);
      const toolCountDisplay=p.toolCount>0?p.toolCount:(collapseTrail?p.recentActivity.length:0);
      const renderTrail=()=>h('div',{'data-testid':'agy-progress-activity',className:'pt-trail'},...p.recentActivity.map(call=>{
        const dur=call.status==='running'?text('执行中','Running'):(formatStepDur(call.durationMs)||'');
        return h('div',{key:call.id,className:'pt-trail-node','data-status':call.status,'data-pt-tip':call.detail||call.label,'data-pt-tip-mono':call.detail?'true':undefined,'data-pt-tip-place':'left'},
          h('span',{className:'pt-trail-dot-wrap','aria-hidden':true},h('span',{className:'pt-trail-dot'})),
          h('span',{className:'pt-trail-label'},call.label),
          dur&&h('span',{className:'pt-trail-dur'},dur));
      }));
      return renderOverviewSection({
        testId:'agy-progress-panel',
        toggleTestId:'agy-progress-toggle',
        title:t('任务进度'),
        badge,
        badgeTone,
        open,
        onToggle:()=>{setOpen(prev=>{const next=!prev;writeOvOpen('progress',next);return next;});},
        extraProps:{'data-conversation-id':data.conversationId},
        children:[
          h('div',{className:'pt-progress-top'},
            h('div',{className:'pt-progress-header','data-no-orb':'true'},
              h('div',{className:'pt-progress-heading'},
                h('div',{className:'pt-progress-title','data-phase':phaseText?p.phase:undefined,'data-testid':phaseText?'agy-progress-phase':undefined,'data-pt-tip':titleTip,'data-pt-tip-place':titleTip?'left':undefined},headline),
                subText&&h('div',{className:'pt-progress-sub','data-testid':isStallSuspected?'agy-progress-stall-hint':undefined,style:isStallSuspected?{color:'var(--warning)'}:undefined,'data-pt-tip':subTip,'data-pt-tip-place':'left'},subText)),
              percent!=null&&h('span',{className:'pt-progress-pct','data-testid':'agy-progress-pct'},`${percent}%`)),
            percent!=null&&renderDotProgress(percent,barState)),
          tasks.length>0&&h('div',{className:'pt-task-list'},...tasks.map((task,index)=>{
            const isPausedTask=task.status==='running'&&!isLive;
            const taskIcon=task.status==='complete'
              ?icon('check_circle',14,{style:{color:'var(--muted-foreground)'}})
              :task.status==='running'
                ?(isLive
                  ?icon('progress_activity',14,{className:'animate-spin',style:{color:'var(--foreground)'}})
                  :icon('pause',14,{style:{color:'var(--muted-foreground)'}}))
                :task.status==='failed'
                  ?icon('error',14,{style:{color:'var(--error)'}})
                  :task.status==='skipped'
                    ?icon('block',14,{style:{color:'var(--muted-foreground)',opacity:0.65}})
                    :icon('circle',14,{style:{color:'var(--muted-foreground)',opacity:0.72}});
            return h('div',{key:index,className:'pt-task','data-status':task.status,'data-paused':isPausedTask?'true':undefined},taskIcon,h('span',{className:'pt-task-label','data-pt-tip':task.title,'data-pt-tip-place':'left'},task.title));
          })),
          !collapseTrail&&showTrail&&renderTrail(),
          (toolCountDisplay>0||elapsedText)&&h('div',{className:'pt-progress-foot'},
            collapseTrail
              ?h('button',{type:'button',className:'pt-progress-tools-btn','data-testid':'agy-progress-tools-toggle','aria-expanded':trailOpen,onClick:()=>setTrailOpen(v=>!v)},
                h('span',null,`${t('工具调用')} ${toolCountDisplay}`),
                icon('chevron_right',14,{className:'pt-progress-tools-chev','aria-hidden':true}))
              :(toolCountDisplay>0&&h('span',null,`${t('工具调用')} ${toolCountDisplay}`)),
            elapsedText&&h('span',{'data-testid':'agy-progress-elapsed',className:'tabular-nums',style:{marginLeft:'auto'}},text('用时 ','Elapsed ')+elapsedText)),
          collapseTrail&&showTrail&&renderTrail()
        ]
      });
    }
    const readBucketFraction=b=>{const raw=b?.remaining?.case==='remainingFraction'?b.remaining.value:b?.remainingFraction;return typeof raw==='number'&&Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):null;};
    const readBucketResetMs=(b,frac=readBucketFraction(b))=>{if(frac!=null&&frac>=1&&b?.description==='')return null;return D?.timestampToMs?D.timestampToMs(b?.resetTime??b?.resetTimeMs):(Number.isFinite(b?.resetTimeMs)?b.resetTimeMs:(b?.resetTime?.seconds!=null?Number(b.resetTime.seconds)*1000+Math.floor((Number(b.resetTime.nanos)||0)/1e6):null));};
    const readWeeklyPace=(b,now=Date.now())=>{
      const fn=globalThis.__agyQuota?.weeklyPaceSummary||globalThis.__agyAccounts?.weeklyPaceSummary;
      return typeof fn==='function'?fn(b,now):null;
    };
    const normalizeLiveGroups=rawGroups=>(Array.isArray(rawGroups)?rawGroups:[]).filter(g=>g&&typeof g==='object').map(g=>({
      displayName:typeof g.displayName==='string'?g.displayName:'',
      buckets:(Array.isArray(g.buckets)?g.buckets:[]).filter(b=>b&&b.disabled!==true).map(b=>{
        const remainingFraction=readBucketFraction(b);
        return{bucketId:String(b.bucketId||''),window:b.window==='weekly'||/weekly/i.test(b.bucketId||'')?'weekly':'5h',remainingFraction,resetTimeMs:readBucketResetMs(b,remainingFraction)};
      })
    }));
    const fuseActiveAccount=(acct,isActive,liveGroups,capEmail,capTier=null)=>{
      if(!acct||!isActive)return acct;
      const acctEmail=String(acct.email||'').trim().toLowerCase(),liveEmail=String(capEmail||'').trim().toLowerCase();
      if(liveEmail&&acctEmail&&liveEmail!==acctEmail)return acct;
      const hasLiveGroups=Array.isArray(liveGroups)&&liveGroups.length>0;
      const prevTier=acct.tier||{};
      const capHasIdOrName=Boolean(capTier&&(capTier.id||capTier.name));
      const capHasEnrichment=Boolean(capTier&&(capTier.upgradeSubscriptionText||capTier.upgradeSubscriptionUri||capTier.multiplier));
      const prevHasIdOrName=Boolean(prevTier.id||prevTier.name);
      const tierIdentityChanged=capHasIdOrName&&(
        !prevHasIdOrName
        ||(Boolean(capTier.id)&&Boolean(prevTier.id)&&capTier.id!==prevTier.id)
        ||(Boolean(capTier.name)&&Boolean(prevTier.name)&&capTier.name!==prevTier.name)
      );
      const useCapTier=Boolean(capTier&&(capHasEnrichment||tierIdentityChanged));
      const nextTier=useCapTier
        ?{
            ...capTier,
            ...(!capTier.id&&prevTier.id&&!tierIdentityChanged?{id:prevTier.id}:{}),
            ...(!capTier.name&&prevTier.name&&!tierIdentityChanged?{name:prevTier.name}:{})
          }
        :acct.tier;
      if(!hasLiveGroups&&nextTier===acct.tier)return acct;
      return{...acct,...(hasLiveGroups?{groups:liveGroups}:{}),...(nextTier!==acct.tier?{tier:nextTier}:{})};
    };
    const isClaudeQuotaGroup=(group,H)=>{
      const key=group?.key||H?.quotaGroupMeta?.(group)?.key;
      if(key)return key==='claude';
      const name=String(group?.displayName||group?.shortName||'');
      return /claude|gpt|openai|\b3p\b/i.test(name);
    };
    const filterVisibleQuotaGroups=(groups,hideClaude,H)=>{
      if(!hideClaude||!Array.isArray(groups))return Array.isArray(groups)?groups:[];
      const filtered=groups.filter(g=>!isClaudeQuotaGroup(g,H));
      return filtered.length>0?filtered:groups;
    };
    const buildQuotaGroupRows=(groups,lang,now,H)=>{
      const shortLabel=g=>{const m=H?.quotaGroupMeta?.(g);if(m?.compactName)return m.compactName;const name=g?.displayName||'';return /argon/i.test(name)?'Argon':/claude|gpt/i.test(name)?'Claude/GPT':/gemini/i.test(name)?'Gemini':name||'-';};
      const fmtReset=ms=>ms?(H?.formatResetCountdown?H.formatResetCountdown(ms,now,lang):new Date(ms).toLocaleString(lang,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})):'';
      let minBucket=null;
      const rows=groups.map((group,idx)=>{
        const buckets=(Array.isArray(group?.buckets)?group.buckets:[]).filter(b=>b&&b.disabled!==true).map(b=>{
          const frac=readBucketFraction(b),resetMs=readBucketResetMs(b,frac),win=b?.window==='weekly'||/weekly/i.test(b?.bucketId||'')?'weekly':'5h';
          const pct=frac==null?null:Math.round(frac*100);
          const tone=pct==null?'ok':pct<10?'critical':pct<25?'warning':'ok';
          const item={win,pct,tone,resetMs,id:b?.bucketId||`${idx}-${win}`};
          if(pct!=null&&(!minBucket||pct<minBucket.pct))minBucket=item;
          return item;
        }).filter(b=>b.pct!=null);
        const ordered=[...buckets.filter(b=>b.win==='5h'),...buckets.filter(b=>b.win==='weekly')];
        return ordered.length?{group,idx,ordered}:null;
      }).filter(Boolean);
      return{rows,minBucket,shortLabel,fmtReset};
    };
    function OverviewQuota(){
      useData();
      const opts=env.options?.()||{};
      const groups=env.account?.()?.groups||[];
      const [open,setOpen]=R.useState?R.useState(()=>readOvOpen('quota',true)):[true,()=>{}];
      const now=Date.now();
      if(!opts.overviewQuota)return null;
      const lang=opts.language||'zh-CN',H=helpers();
      const visibleGroups=filterVisibleQuotaGroups(groups,Boolean(opts.hideClaudeQuota),H);
      const {rows,minBucket,shortLabel,fmtReset}=buildQuotaGroupRows(visibleGroups,lang,now,H);
      if(!rows.length)return null;
      const badge=rows.length?(open?String(rows.length):(minBucket?`${minBucket.pct}%`:String(rows.length))):undefined;
      const badgeTone=!open&&minBucket&&minBucket.tone!=='ok'?minBucket.tone:undefined;
      const renderPills=buckets=>h('span',{className:'pt-ov-quota-pills'},...buckets.map(b=>{
        const winLbl=b.win==='weekly'?text('周','7d'):'5h';
        const resetTip=fmtReset(b.resetMs);
        return h('span',{key:b.id,className:'pt-ov-qpill','data-tone':b.tone,'data-pt-tip':resetTip?`${winLbl} ${b.pct}% (${resetTip})`:`${winLbl} ${b.pct}%`,'data-pt-tip-place':'left'},
          h('span',{className:'pt-muted',style:{fontSize:10.5}},winLbl),
          h('span',null,`${b.pct}%`),
          h('span',{className:'pt-ov-qpill-bar',style:{width:`${b.pct}%`}}));
      }));
      const children=rows.map(({group,idx,ordered})=>h('button',{
        key:group.displayName||idx,type:'button',className:'pt-ov-quota-row',
        'data-testid':`agy-overview-quota-row-${idx}`,
        onClick:()=>{env.openManagementTab?.('quota');}
      },
        h('span',{className:'pt-label',style:{fontWeight:'var(--agy-fw-medium,500)'}},shortLabel(group)),
        renderPills(ordered)));
      return renderOverviewSection({
        testId:'agy-overview-quota',
        toggleTestId:'agy-overview-quota-toggle',
        title:text('当前额度','Quota'),
        badge,
        badgeTone,
        open,
        onToggle:()=>{setOpen(prev=>{const next=!prev;writeOvOpen('quota',next);return next;});},
        bodyClass:'pt-ov-quota-body',
        children
      });
    }
    function Outline(){useData();const data=env.currentState?env.currentState():env.state();if(!data||!env.options().keepTurnOutline)return null;const turns=Array.isArray(data.turns)?data.turns:[];const lastIdx=turns.length-1;return h('nav',{'aria-label':text('会话目录','Conversation outline'),'data-testid':'agy-turn-outline',className:'pt-outline'},...turns.map((turn,idx)=>h('button',{key:turn.turnNumber,type:'button',className:'pt-outline-item','data-active':idx===lastIdx?'true':undefined,'data-pt-tip':`${turn.turnNumber}. ${turn.promptTitle}`,'data-pt-tip-place':'right','aria-label':`${turn.turnNumber}. ${turn.promptTitle}`,onClick:()=>env.navigateTurn(turn)},h('span',{className:'pt-outline-bar','aria-hidden':true}))));}
    function Metric({label,value,detail,values,iconName,tip}){
      return h('div',{className:'pt-card pt-metric','data-pt-tip':tip},
        h('div',{className:'pt-metric-label pt-muted'},h('span',null,t(label)),
          h('span',{className:'pt-metric-icon','aria-hidden':true},icon(iconName,16))),
        h('div',{className:'pt-value'},value),detail&&h('div',{className:'pt-muted'},detail),h(Spark,{values}));
    }
    function Heatmap({requests,range,metric:controlledMetric,onMetricChange}){
      const [localMetric,setLocalMetric]=R.useState('tokens');
      const rawMetric=controlledMetric||localMetric,metric=rawMetric==='requests'?'requests':'tokens';
      const setMetric=next=>{if(typeof onMetricChange==='function')onMetricChange(next);else setLocalMetric(next);};
      const totalCells=371;
      const fmtVal=v=>n(v);
      const cellStyle=(v,max)=>v?{background:'var(--primary)',opacity:.2+.8*Math.ceil(v/max*4)/4}:undefined;
      const metricOf=r=>metric==='tokens'?(r.inputTokens||0)+(r.cacheReadTokens||0)+(r.outputTokens||0):1;
      const rangeEnd=Number.isFinite(range?.end)?range.end:Date.now();
      const rangeStart=Number.isFinite(range?.start)&&range.start<rangeEnd?range.start:rangeEnd-864e5;
      const spanMs=Math.max(60000,rangeEnd-rangeStart);
      const spanDays=spanMs/864e5;
      const pad2=v=>String(v).padStart(2,'0');
      const fmtDate=d=>`${pad2(d.getMonth()+1)}/${pad2(d.getDate())}`;
      const fmtTime=d=>`${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      const dayKey=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;

      const opts=env.options?.()||{};
      const {cells,ticks}=useMemo(()=>{
        let cells=[],ticks=[];
        if(spanDays>=365){
        const days=new Map();
        for(const r of requests){
          if(!Number.isFinite(r.timestampMs))continue;
          const k=dayKey(new Date(r.timestampMs));
          days.set(k,(days.get(k)||0)+metricOf(r));
        }
        const endDay=new Date(rangeEnd);endDay.setHours(12,0,0,0);
        const start=new Date(endDay);start.setDate(start.getDate()-364-start.getDay());
        const visibleCells=365+endDay.getDay();
        const visibleDays=[];
        let max=1e-9;
        for(let i=0;i<visibleCells;i++){
          const d=new Date(start);d.setDate(start.getDate()+i);
          const key=dayKey(d),v=days.get(key)||0;
          if(v>max)max=v;
          visibleDays.push({key,v});
        }
        for(const {key,v} of visibleDays){
          const tip=`${key}: ${fmtVal(v)}`;
          cells.push(h('span',{key,className:'pt-heat-cell','data-pt-tip':tip,'aria-label':tip,role:'img',style:cellStyle(v,max)}));
        }
        const lastIdx=visibleCells-1;
        ticks=[0,Math.round(lastIdx*0.25),Math.round(lastIdx*0.5),Math.round(lastIdx*0.75),lastIdx].map(i=>{const d=new Date(start);d.setDate(start.getDate()+i);return fmtDate(d);});
      }else{
        const stepMs=spanMs/totalCells;
        const values=Array(totalCells).fill(0);
        for(const r of requests){
          if(!Number.isFinite(r.timestampMs))continue;
          const idx=Math.min(totalCells-1,Math.max(0,Math.floor((r.timestampMs-rangeStart)/stepMs)));
          values[idx]+=metricOf(r);
        }
        const max=Math.max(1e-9,...values);
        const showTime=spanDays<=2;
        for(let i=0;i<totalCells;i++){
          const s=new Date(rangeStart+i*stepMs),e=new Date(rangeStart+(i+1)*stepMs);
          const label=stepMs>=864e5?dayKey(s):showTime?`${fmtDate(s)} ${fmtTime(s)} - ${fmtTime(e)}`:`${fmtDate(s)} ${fmtTime(s)} - ${fmtDate(e)} ${fmtTime(e)}`;
          const tip=`${label}: ${fmtVal(values[i])}`;
          cells.push(h('span',{key:i,className:'pt-heat-cell','data-pt-tip':tip,'aria-label':tip,role:'img',style:cellStyle(values[i],max)}));
        }
        ticks=[0,92,185,278,370].map(i=>{
          const d=new Date(rangeStart+i*stepMs);
          return showTime?fmtTime(d):fmtDate(d);
        });
      }
      return {cells,ticks};
      },[requests,rangeStart,rangeEnd,metric,opts.tokenUnit,opts.language]);
      return card('用量热力图',h('div',{className:'pt-heat'},
        h('div',{className:'pt-heat-grid','data-testid':'agy-usage-heatmap'},...cells),
        h('div',{className:'pt-heat-axis'},...ticks.map((lbl,i)=>h('span',{key:i},lbl)))),
        h(Tabs,{value:metric,onChange:setMetric,items:[['tokens','Token'],['requests',text('请求','Requests')]]}));
    }
    const retryErrorsLabel=()=>text('重试错误','Retry errors');
    function Health({summary}){
      const entries=summary.models.filter(m=>m.requests).slice(0,8);
      const successRate=({success,errors})=>success+errors?`${Math.round(success/(success+errors)*100)}%`:null;
      const overallRate=successRate(summary);
      const renderBucket=(bucket,index)=>{
        const {good=0,errors=0,recorded=0,retryErrorCount=0}=bucket||{};
        const completed=good+errors;
        const counts=[completed?`${good}/${completed} ${t('成功')}`:'',recorded?`${recorded} ${t('已记录')}`:''].filter(Boolean).join(' + ');
        const retryCount=retryErrorCount?`${retryErrorCount} ${retryErrorsLabel()}`:'';
        const tip=[counts,retryCount].filter(Boolean).join(' / ')||text('无请求','No requests');
        const background=errors?'var(--error)':good?'var(--success)':recorded?'color-mix(in srgb,var(--primary) 22%,var(--secondary))':undefined;
        return h('span',{key:index,className:'pt-health-cell','data-pt-tip':tip,style:background?{background,opacity:good&&!errors ? .75 : 1}:undefined});
      };
      return card(text('模型健康时间线','Model health timeline'),h('div',{className:'pt-health'},
        ...entries.map(model=>{
          const modelLabel=model.id||t('未知模型');
          return h('div',{key:model.id||'__unknown__',className:'pt-health-row'},
            h('span',{className:'pt-label','data-pt-tip':modelLabel},modelLabel),
            h('div',{className:'pt-health-rail'},...Array.from({length:32},(_,index)=>renderBucket(model.healthBuckets[index],index))),
            h('span',null,successRate(model)||'-'));
        }),
        !entries.length&&h('div',{className:'pt-distribution-empty pt-muted'},text('此时间范围内暂无请求','No requests in this time range'))),
      h('span',{className:'pt-muted'},overallRate?`${overallRate} ${t('成功')}`:'-'));
    }
    function DistributionRing({metric,total,entries,testIdPrefix='',ariaLabels=null,nameOf=null,dataAttr='data-model',onSelect=null}){
      const label='Token';
      const ariaLabel=ariaLabels?.tokens||text('各模型 Token 占比','Token share by model');
      const ring={cx:100,cy:100,r:78,fill:'none',strokeWidth:12};
      const circumference=2*Math.PI*ring.r;
      const slices=total>0?entries.map((model,index)=>({model,index,value:model.tokens})).filter(slice=>slice.value>0):[];
      let offset=0;
      return h('figure',{className:'pt-distribution-chart'},h('div',{className:'pt-donut'},
        h('svg',{viewBox:'0 0 200 200',role:'img','aria-label':ariaLabel,'data-testid':`agy-${testIdPrefix}usage-donut`},
          h('circle',{...ring,className:'pt-donut-track'}),
          ...slices.map(({model,index,value})=>{
            const share=value/total,length=share*circumference;
            const gap=slices.length>1?Math.min(3,length*.25):0;
            const dash=length-gap,start=offset+gap/2;
            offset+=length;
            const name=nameOf?nameOf(model):(model.id==='__other__'?text('其他','Other'):(model.id||t('未知模型')));
            const segTip=`${name}: ${n(value)} (${(share*100).toFixed(1)}%)`;
            const clickable=model.id!=='__other__'&&typeof onSelect==='function';
            return h('circle',{...ring,key:model.id||'__unknown__',className:`pt-donut-segment pt-chart-${index}`,strokeDasharray:`${dash} ${Math.max(0,circumference-dash)}`,strokeDashoffset:-start,transform:'rotate(-90 100 100)',[dataAttr]:model.id,'data-share':share,'data-clickable':clickable?'true':undefined,'data-pt-tip':segTip,'aria-label':segTip,onClick:clickable?()=>onSelect(model.id||'__unknown__'):undefined});
          })),
        h('div',{className:'pt-donut-total'},h('strong',{'data-testid':`agy-${testIdPrefix}distribution-${metric}-total`,'data-pt-tip':total==null?undefined:String(total)},n(total)),h('span',{className:'pt-muted'},label))));
    }
    function Distribution({summary,selectedModelId=null,onSelectModel=null}) {
      const entries=D.distributionModels(summary.models),empty=!entries.length;
      const fmtShare=(val,tot)=>(tot>0&&Number.isFinite(val)&&val>0)?`${(val/tot*100).toFixed(1)}%`:'-';
      const renderCard=(metric,title,legendTestId)=>{
        const total=summary.tokens;
        const rows=entries.map((model,index)=>{
          const modelLabel=model.id==='__other__'?text('其他','Other'):(model.id||t('未知模型'));
          const mKey=model.id||'__unknown__';
          const clickable=model.id!=='__other__'&&typeof onSelectModel==='function';
          const selected=Boolean(clickable&&selectedModelId===mKey);
          const val=model.tokens;
          return h('div',{
            key:mKey,
            className:`pt-dist-card-row pt-chart-${index}${clickable?' pt-distribution-legend-clickable':''}`,
            'data-selected':selected?'true':undefined,
            role:clickable?'button':undefined,
            tabIndex:clickable?0:undefined,
            onClick:clickable?()=>onSelectModel(mKey):undefined,
            onKeyDown:clickable?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectModel(mKey);}}:undefined
          },
            h('span',{className:'pt-distribution-model'},h('span',{className:'pt-donut-dot','aria-hidden':true}),h('span',{className:'pt-label','data-pt-tip':modelLabel},modelLabel)),
            h('span',{className:'tabular-nums','data-pt-tip':String(model.tokens)},n(val)),
            h('span',{className:'pt-dist-card-share tabular-nums'},fmtShare(val,total)));
        });
        return card(title,h('div',{className:'pt-dist-card'},
          h(DistributionRing,{metric,total,entries,onSelect:onSelectModel}),
          empty
            ?h('div',{className:'pt-dist-card-empty','data-testid':'agy-distribution-empty'},text('此时间范围内暂无请求','No requests in this time range'))
            :h('div',{className:'pt-dist-card-legend','data-testid':legendTestId},...rows)));
      };
      return h('div',{className:'pt-distribution-split','data-testid':'agy-usage-distribution'},
        renderCard('tokens',text('Token 分布','Token distribution'),'agy-distribution-legend'));
    }
    function ProjectUsage({summary,range,selectedProjectId,onSelectProject,metric:controlledMetric,onMetricChange,expanded:controlledExpanded,onExpandedChange,onDrillDown}){
      const [localMetric,setLocalMetric]=R.useState('tokens');
      const [localSelectedId,setLocalSelectedId]=R.useState(null);
      const [localExpanded,setLocalExpanded]=R.useState(false);
      if(typeof D.summarizeProjects!=='function')return null;
      const rawMetric=controlledMetric||localMetric,metric=rawMetric==='requests'?'requests':'tokens';
      const setMetric=next=>{if(typeof onMetricChange==='function')onMetricChange(next);else setLocalMetric(next);};
      const isControlledSelect=typeof onSelectProject==='function';
      const selectedId=isControlledSelect?(selectedProjectId??null):localSelectedId;
      const toggleSelectedId=id=>{
        if(isControlledSelect)onSelectProject(prev=>prev===id?null:id);
        else setLocalSelectedId(prev=>prev===id?null:id);
      };
      const clearSelectedId=()=>{
        if(isControlledSelect)onSelectProject(null);
        else setLocalSelectedId(null);
      };
      const expanded=typeof onExpandedChange==='function'?Boolean(controlledExpanded):localExpanded;
      const toggleExpanded=()=>{
        if(typeof onExpandedChange==='function')onExpandedChange(!expanded);
        else setLocalExpanded(v=>!v);
      };
      const rawProjects=D.summarizeProjects(summary.requests||[]);
      const metricVal=p=>metric==='requests'?(p?.requests||0):(p?.tokens||0);
      const projects=[...rawProjects].sort((a,b)=>metricVal(b)-metricVal(a)||b.tokens-a.tokens||b.requests-a.requests||a.displayName.localeCompare(b.displayName));
      const labelOf=p=>p.isOther?text('其他','Other'):p.unassigned?text('未归属项目','Unassigned'):(p.displayName||p.name);
      const fmtVal=v=>n(v);
      const totalMetric=projects.reduce((sum,p)=>sum+metricVal(p),0);
      const selectedProject=selectedId?projects.find(p=>p.id===selectedId)||null:null;

      const body=(()=>{
        if(!projects.length){
          return h('div',{className:'pt-distribution-empty pt-muted','data-testid':'agy-project-usage-empty'},text('此时间范围内暂无请求','No requests in this time range'));
        }
        const metricLabel=metric==='requests'?text('请求','Requests'):'Token';
        const topEntries=typeof D.distributionProjects==='function'
          ?D.distributionProjects(projects,{metric,limit:5}).map(entry=>({...entry,name:labelOf(entry)}))
          :[
              ...projects.slice(0,5).map(p=>({id:p.id,name:labelOf(p),value:metricVal(p),unassigned:p.unassigned,isOther:false})),
              ...(projects.length>5?[{id:'__other__',name:text('其他','Other'),value:projects.slice(5).reduce((sum,p)=>sum+metricVal(p),0),isOther:true}]:[])
            ];
        const ring={cx:100,cy:100,r:78,fill:'none',strokeWidth:12};
        const circumference=2*Math.PI*ring.r;
        const slices=totalMetric>0?topEntries.map((entry,index)=>({entry,index})).filter(({entry})=>entry.value>0):[];
        const selectedInTop=Boolean(selectedProject&&topEntries.some(e=>!e.isOther&&e.id===selectedProject.id));
        let offset=0;
        const centerVal=selectedProject?fmtVal(metricVal(selectedProject)):fmtVal(totalMetric);
        const centerLabel=selectedProject?labelOf(selectedProject):metricLabel;
        const donutEl=h('div',{className:'pt-project-donut-wrap'},
          h('div',{className:'pt-donut'},
            h('svg',{viewBox:'0 0 200 200',role:'img','aria-label':text('项目用量统计','Project usage'),'data-testid':'agy-project-donut'},
              h('circle',{...ring,className:'pt-donut-track'}),
              ...slices.map(({entry,index})=>{
                const share=entry.value/totalMetric,length=share*circumference;
                const gap=slices.length>1?Math.min(3,length*.25):0;
                const dash=length-gap,start=offset+gap/2;
                offset+=length;
                const segTip=`${entry.name}: ${fmtVal(entry.value)} (${(share*100).toFixed(1)}%)`;
                const clickable=!entry.isOther;
                const dimmed=Boolean(selectedProject&&(selectedInTop?selectedProject.id!==entry.id:!entry.isOther));
                return h('circle',{
                  ...ring,
                  key:entry.id,
                  className:`pt-donut-segment pt-chart-${index}`,
                  strokeDasharray:`${dash} ${Math.max(0,circumference-dash)}`,
                  strokeDashoffset:-start,
                  transform:'rotate(-90 100 100)',
                  'data-project':entry.id,
                  'data-share':share,
                  'data-dim':dimmed?'true':undefined,
                  'data-clickable':clickable?'true':undefined,
                  'data-pt-tip':segTip,
                  'aria-label':segTip,
                  onClick:clickable?()=>toggleSelectedId(entry.id):undefined
                });
              })),
            h('div',{className:'pt-donut-total'},
              h('strong',{'data-testid':'agy-project-donut-total'},centerVal),
              h('span',{className:'pt-muted pt-label',style:{maxWidth:'74%'}},centerLabel))),
          selectedProject&&h('div',{className:'pt-project-donut-chip','data-testid':'agy-project-donut-chip'},
            h('span',{className:'pt-label','data-pt-tip':selectedProject.path||labelOf(selectedProject)},labelOf(selectedProject)),
            h('button',{type:'button',className:'pt-project-donut-clear','aria-label':text('返回全部项目','Back to all projects'),onClick:clearSelectedId},'×')));

        const bucketsCount=28;
        const rangeEnd=Number.isFinite(range?.end)?range.end:Date.now();
        const rangeStart=Number.isFinite(range?.start)&&range.start<rangeEnd?range.start:rangeEnd-864e5;
        const spanMs=Math.max(60000,rangeEnd-rangeStart);
        const stepMs=spanMs/bucketsCount;
        const showTime=spanMs/864e5<=2;
        const pad2=v=>String(v).padStart(2,'0');
        const fmtDate=d=>`${pad2(d.getMonth()+1)}/${pad2(d.getDate())}`;
        const fmtTime=d=>`${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
        const bucketMap=new Map();
        for(const p of projects)bucketMap.set(p.id,Array(bucketsCount).fill(0));
        const reqMetric=r=>metric==='requests'?1:(r.inputTokens||0)+(r.cacheReadTokens||0)+(r.outputTokens||0);
        for(const r of summary.requests||[]){
          if(!Number.isFinite(r.timestampMs))continue;
          const pid=typeof D.projectIdentity==='function'?D.projectIdentity(r).id:(r.projectPath||r.projectName||'__unassigned__');
          const arr=bucketMap.get(pid);
          if(!arr)continue;
          const idx=Math.min(bucketsCount-1,Math.max(0,Math.floor((r.timestampMs-rangeStart)/stepMs)));
          arr[idx]+=reqMetric(r);
        }
        const bucketLabels=Array.from({length:bucketsCount},(_,i)=>{
          const s=new Date(rangeStart+i*stepMs),e=new Date(rangeStart+(i+1)*stepMs);
          return stepMs>=864e5?`${fmtDate(s)} - ${fmtDate(e)}`:showTime?`${fmtDate(s)} ${fmtTime(s)} - ${fmtTime(e)}`:`${fmtDate(s)} ${fmtTime(s)} - ${fmtDate(e)} ${fmtTime(e)}`;
        });
        const visibleProjects=expanded?projects:projects.slice(0,6);
        const listEl=h('div',{className:'pt-project-list','data-testid':'agy-project-heatmap-list'},
          ...visibleProjects.map((p,idx)=>{
            const label=labelOf(p),val=metricVal(p);
            const displayVal=fmtVal(val);
            const shareText=(totalMetric>0?`${(val/totalMetric*100).toFixed(1)}%`:'0.0%');
            const arr=bucketMap.get(p.id)||Array(bucketsCount).fill(0);
            const pMax=Math.max(1e-9,...arr);
            const isSelected=selectedProject?.id===p.id;
            const rowTipParts=[p.path||label,`${t('请求次数')}: ${n(p.requests)} / ${text('会话','Sessions')}: ${n(p.conversations)}`];
            if(p.cacheHitPercent!=null)rowTipParts.push(`${text('缓存命中','Cache hit')}: ${p.cacheHitPercent.toFixed(1)}%`);
            const secondary=metric==='requests'?`${n(p.tokens)} Token`:`${n(p.requests)} ${text('次','req')}`;
            return h('div',{
              key:p.id,
              role:'button',
              tabIndex:0,
              'aria-pressed':isSelected,
              className:'pt-project-row',
              'data-testid':`agy-project-row-${idx}`,
              'data-project-id':p.id,
              'data-selected':isSelected?'true':undefined,
              onClick:()=>toggleSelectedId(p.id),
              onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleSelectedId(p.id);}}
            },
              h('div',{className:'pt-project-row-head'},
                h('span',{className:`pt-project-row-name pt-chart-${idx<5?idx:5}`,'data-pt-tip':rowTipParts.join('\n')},
                  h('span',{className:'pt-donut-dot','aria-hidden':true}),
                  h('span',{className:'pt-label'},label),
                  h('span',{className:'pt-project-row-share'},shareText)),
                h('span',{className:'pt-project-row-stats'},
                  h('span',null,displayVal),
                  h('span',{className:'pt-muted'},secondary),
                  typeof onDrillDown==='function'&&h('button',{
                    type:'button',
                    className:'pt-drill-btn',
                    'data-testid':`agy-project-drill-${idx}`,
                    'aria-label':text('在请求事件中查看','View in Requests'),
                    'data-pt-tip':text('在请求事件中查看','View in Requests'),
                    onClick:e=>{e?.stopPropagation?.();onDrillDown(p.id,label);}
                  },icon('open_in_new',12)))),
              h('div',{className:'pt-project-heat'},
                ...arr.map((v,bi)=>h('span',{
                  key:bi,
                  className:'pt-project-heat-cell',
                  'data-pt-tip':`${label}\n${bucketLabels[bi]}: ${fmtVal(v)}`,
                  style:v>0?{background:'var(--primary)',opacity:(.22+.78*Math.ceil(v/pMax*4)/4).toFixed(2)}:undefined
                }))));
          }),
          h('div',{className:'pt-project-axis'},
            h('span',null,showTime?fmtTime(new Date(rangeStart)):fmtDate(new Date(rangeStart))),
            h('span',null,showTime?fmtTime(new Date(rangeStart+spanMs/2)):fmtDate(new Date(rangeStart+spanMs/2))),
            h('span',null,showTime?fmtTime(new Date(rangeEnd)):fmtDate(new Date(rangeEnd)))),
          projects.length>6&&h('button',{type:'button',className:'pt-project-more','data-testid':'agy-project-toggle-all',onClick:toggleExpanded},
            expanded?text('收起','Collapse'):text(`展开全部 ${projects.length} 个项目`,`Show all ${projects.length} projects`)));

        return h('div',{className:'pt-projects'},donutEl,listEl);
      })();

      return card(text('项目用量统计','Project usage'),body,h(Tabs,{value:metric,onChange:setMetric,items:[['tokens','Token'],['requests',text('请求','Requests')]]}));
    }
    function Status({value}){return h('span',{className:'pt-status','data-state':value},h('span',{className:'pt-status-dot','aria-hidden':true}),t(value==='success'?'成功':value==='error'?'错误':'已记录'));}
    const cacheTone=(pct,anomaly)=>anomaly?'drop':pct==null?'neutral':pct>=75?'high':pct>0&&pct<40?'low':'neutral';
    const overviewRangeItems=(includeCustom=true)=>[['weeklyQuota',text('本轮周限额内用量','Current weekly quota')],['today',text('今天','Today')],['24h',text('最近 24 小时','Last 24 hours')],['yesterday',text('昨天','Yesterday')],['week',text('本周','This week')],['month',text('本月','This month')],['30d',text('最近 30 天','Last 30 days')],['all',text('全部时间','All time')],...(includeCustom?[['custom',text('自定义','Custom')]]:[])];
    const formatAccountLabel=(email,compact=false)=>{const key=String(email||'').trim().toLowerCase();if(!key)return text('未归属','Unattributed');return compact?(key.split('@')[0]||key):key;};
    const collectAccountEmails=(dashboard,rows,activeEmail,rowsAreEmails=false)=>{const seen=new Set(),list=[];const add=value=>{const key=String(value||'').trim().toLowerCase();if(key&&!seen.has(key)){seen.add(key);list.push(key);}};add(activeEmail);for(const e of dashboard?.accountEmails||[])add(e);for(const r of rows||[])add(rowsAreEmails?r:r?.accountEmail);return list;};
    function OverviewSkeleton(){
      const bar=(w,hPx=12,cls='')=>h('span',{className:`pt-skel ${cls}`.trim(),style:{width:typeof w==='number'?`${w}px`:w,height:`${hPx}px`},'aria-hidden':true});
      return h('div',{className:'pt-stack','data-testid':'agy-overview-skeleton','aria-busy':'true','aria-label':text('正在加载概览数据','Loading overview data')},
        h('div',{className:'pt-toolbar'},
          bar(156,32,'pt-skel-pill'),
          bar(210,14)),
        h('div',{className:'pt-metrics'},
          ...[0,1].map(i=>h('div',{key:i,className:'pt-card pt-metric'},
            h('div',{className:'pt-metric-label'},bar(68,12),bar(28,28)),
            bar(i===1?112:88,28),
            bar(i===0?124:142,12),
            bar('100%',34,'pt-spark')))),
        h('section',{className:'pt-card'},
          h('div',{className:'pt-card-head'},bar(88,14),bar(124,26,'pt-skel-pill')),
          h('div',{className:'pt-heat'},bar('100%',118),h('div',{className:'pt-row'},bar(42,10),bar(42,10),bar(42,10)))),
        h('section',{className:'pt-card'},
          h('div',{className:'pt-card-head'},bar(96,14),bar(64,12)),
          h('div',{className:'pt-health'},
            ...[0,1,2].map(i=>h('div',{key:i,className:'pt-health-row'},bar(104,12),bar('100%',16),bar(32,12))))),
        h('div',null,
          ...[0].map(cardIdx=>h('section',{key:cardIdx,className:'pt-card'},
            h('div',{className:'pt-card-head'},bar(88,14)),
            h('div',{className:'pt-dist-card'},
              h('div',{className:'pt-distribution-chart'},h('div',{className:'pt-skel-ring pt-skel-ring-sm','aria-hidden':true})),
              h('div',{className:'pt-dist-card-legend'},
                ...[0,1,2].map(i=>h('div',{key:i,className:'pt-dist-card-row'},bar(112,12),bar(48,12),bar(32,12)))))))));
    }
    function EventTableSkeleton({errors=false}){
      const bar=(w,hPx=12,cls='')=>h('span',{className:`pt-skel ${cls}`.trim(),style:{width:typeof w==='number'?`${w}px`:w,height:`${hPx}px`},'aria-hidden':true});
      return h('div',{className:'pt-stack','data-testid':'agy-events-skeleton','aria-busy':'true','aria-label':text('正在加载事件记录','Loading event log')},
        h('div',{className:'pt-toolbar'},
          h('span',{className:'pt-skel pt-skel-pill',style:{flex:1,minWidth:'160px',height:'32px'},'aria-hidden':true}),
          bar(112,32,'pt-skel-pill'),
          !errors&&bar(96,32,'pt-skel-pill')),
        h('div',{className:'pt-card pt-skel-table'},
          ...[0,1,2,3,4,5].map(i=>h('div',{key:i,className:'pt-skel-tr'},
            bar(112,12),
            bar(i%2===0?'78%':'64%',12),
            bar(52,12,'pt-skel-pill'),
            bar(66,12),
            bar(56,12)))));
    }
    const eventSourceOf=r=>r?.source==='cli'||r?.source==='t3'||r?.source==='orca'||r?.source==='acp'?r.source:'app';
    const usageSourceItems=rowsOrSet=>{
      let sources;
      if(rowsOrSet instanceof Set){
        sources=rowsOrSet;
      }else{
        sources=new Set();
        for(const r of rowsOrSet||[])sources.add(eventSourceOf(r));
      }
      const o=env.options();
      const hasCli=sources.has('cli');
      const hasT3=Boolean(o.includeT3Acp||o.includeExternalAcp)||sources.has('t3');
      const hasOrca=Boolean(o.includeOrcaAcp||o.includeExternalAcp)||sources.has('orca');
      const hasAcp=Boolean(o.includeExternalAcp||(Array.isArray(o.extraAcpDirs)&&o.extraAcpDirs.length>0))||sources.has('acp');
      return hasCli||hasT3||hasOrca||hasAcp?[
        ['all',text('全部来源','All sources')],['app','App'],
        ...(hasCli?[['cli','CLI']]:[]),...(hasT3?[['t3','T3 Code']]:[]),...(hasOrca?[['orca','Orca']]:[]),...(hasAcp?[['acp',text('外部 ACP','External ACP')]]:[])
      ]:[];
    };
    const formatLocalYmd=ms=>{const d=new Date(ms);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
    const createOverviewViewState=defaultPreset=>({
      preset:defaultPreset||'weeklyQuota',
      lastDefaultPreset:defaultPreset||'weeklyQuota',
      start:formatLocalYmd(Date.now()-864e5),
      end:formatLocalYmd(Date.now()),
      accountFilter:null,
      userPickedAccount:false,
      sourceFilter:'all',
      projectFilter:null,
      modelFilter:null,
      heatmapMetric:'tokens',
      projectMetric:'tokens',
      projectExpanded:false
    });
    const modelFilterKey=id=>(id?String(id):'__unknown__');
    const requestModelKey=r=>modelFilterKey(typeof D.modelIdentity==='function'?D.modelIdentity(r?.model).id:String(r?.model||'').trim().toLowerCase());
    const requestProjectId=r=>typeof D.projectIdentity==='function'?D.projectIdentity(r).id:(r?.projectPath||r?.projectName||'__unassigned__');
    const fmtTtft=ms=>(!Number.isFinite(ms)||ms<=0)?'-':(ms<1000?`${Math.round(ms)}ms`:`${(ms/1000).toFixed(2)}s`);
    function Overview({dashboard,viewState:externalViewState=null,onViewStateChange=null,onDrillDown=null}){
      const opts=env.options?.()||{},lang=opts.language||'zh-CN',defaultPreset=opts.overviewRange||'weeklyQuota';
      const [localViewState,setLocalViewState]=R.useState(()=>createOverviewViewState(defaultPreset));
      const [expandedModelVariants,setExpandedModelVariants]=R.useState(()=>({}));
      const viewState=externalViewState||localViewState;
      const updateViewState=patch=>{
        const apply=prev=>{
          const base=prev||createOverviewViewState(defaultPreset);
          const nextPatch=typeof patch==='function'?patch(base):patch;
          return{...base,...nextPatch};
        };
        if(typeof onViewStateChange==='function')onViewStateChange(apply);
        else setLocalViewState(apply);
      };
      const preset=viewState.preset||defaultPreset;
      const start=viewState.start||formatLocalYmd(Date.now()-864e5);
      const end=viewState.end||formatLocalYmd(Date.now());
      const sourceFilter=viewState.sourceFilter||'all';
      const rawProjectFilter=viewState.projectFilter??null;
      const rawModelFilter=viewState.modelFilter??null;
      const activeEmail=String(dashboard?.activeAccountEmail||env.capabilities?.()?.email||'').trim().toLowerCase();
      const allRequests=dashboard?.requests||emptyRows;
      const reqIndex=useMemo(()=>{
        const sources=new Set();
        const rowEmailSet=new Set();
        const rowEmails=[];
        let hasUnattributed=false;
        for(let i=0;i<allRequests.length;i++){
          const r=allRequests[i];
          sources.add(eventSourceOf(r));
          const email=String(r?.accountEmail||'').trim().toLowerCase();
          if(!email)hasUnattributed=true;
          else if(!rowEmailSet.has(email)){rowEmailSet.add(email);rowEmails.push(email);}
        }
        return {sources,rowEmailSet,rowEmails,hasUnattributed};
      },[allRequests]);
      const sourceItems=useMemo(()=>usageSourceItems(reqIndex.sources),[reqIndex,opts.includeT3Acp,opts.includeOrcaAcp,opts.includeExternalAcp,opts.extraAcpDirs,opts.language]);
      const accountEmails=collectAccountEmails(dashboard,reqIndex.rowEmails,activeEmail,true);
      const hasUnattributed=reqIndex.hasUnattributed;
      const showAccountFilter=accountEmails.length>1;
      const hasActiveRows=Boolean(activeEmail&&reqIndex.rowEmailSet.has(activeEmail));
      const autoAccountFilter=(showAccountFilter&&hasActiveRows&&activeEmail)?activeEmail:'all';
      const accountFilter=viewState.userPickedAccount?(viewState.accountFilter??'all'):autoAccountFilter;
      const validAccountFilter=accountFilter==='all'||(accountFilter==='__unattributed__'&&hasUnattributed)||accountEmails.includes(accountFilter);
      const effectiveAccountFilter=showAccountFilter&&validAccountFilter?accountFilter:'all';
      const effectiveSourceFilter=sourceItems.some(([key])=>key===sourceFilter)?sourceFilter:'all';
      const baseScopedRequests=useMemo(()=>!dashboard||effectiveAccountFilter==='all'?allRequests:allRequests.filter(r=>{
        const reqEmail=String(r?.accountEmail||'').trim().toLowerCase();
        const accountOk=effectiveAccountFilter==='all'||(effectiveAccountFilter==='__unattributed__'?!reqEmail:reqEmail===effectiveAccountFilter);
        return accountOk;
      }),[allRequests,effectiveAccountFilter]);
      const now=Date.now();
      const oldestRequestTimestamp=useMemo(()=>{
        let oldest=Infinity;
        for(const r of baseScopedRequests){if((effectiveSourceFilter==='all'||eventSourceOf(r)===effectiveSourceFilter)&&Number.isFinite(r.timestampMs)&&r.timestampMs<oldest)oldest=r.timestampMs;}
        return oldest;
      },[baseScopedRequests,effectiveSourceFilter]);
      const oldestTimestamp=Math.min(now,oldestRequestTimestamp);
      const rangeEmail=effectiveAccountFilter==='all'?(preset==='weeklyQuota'?activeEmail:''):(effectiveAccountFilter==='__unattributed__'?'':effectiveAccountFilter);
      const range=dashboard?D.dateRange(preset,now,{start,end,oldestTimestamp,account:env.account?.(),estimates:env.estimates?.(),quotaSamples:dashboard?.quotaSamples,email:rangeEmail,filterByEmail:effectiveAccountFilter!=='all',activeEmail,fetchedAtMs:env.accountFetchedAt?.()}):null;
      const catalog=env.capabilities?.()?.models||emptyCapabilities;
      const rangeKey=range&&(D.overviewSummaryRangeKey?.(baseScopedRequests,range)??JSON.stringify(range));
      const rangeSummary=useMemo(()=>range?D.summarizeRequests(baseScopedRequests,range,catalog,{source:effectiveSourceFilter}):null,[baseScopedRequests,rangeKey,catalog,effectiveSourceFilter]);
      const rangeReqs=rangeSummary?.requests||[];
      const effectiveProjectFilter=dashboard&&rawProjectFilter!=null&&rangeReqs.some(r=>requestProjectId(r)===rawProjectFilter)?rawProjectFilter:null;
      const projectCheckedReqs=effectiveProjectFilter?rangeReqs.filter(r=>requestProjectId(r)===effectiveProjectFilter):rangeReqs;
      const effectiveModelFilter=dashboard&&rawModelFilter!=null&&projectCheckedReqs.some(r=>requestModelKey(r)===rawModelFilter)?rawModelFilter:null;
      const staleProject=Boolean(dashboard&&rawProjectFilter!=null&&effectiveProjectFilter==null);
      const staleModel=Boolean(dashboard&&rawModelFilter!=null&&effectiveModelFilter==null);
      R.useEffect(()=>{
        if(viewState.lastDefaultPreset!==defaultPreset){
          updateViewState({preset:defaultPreset,lastDefaultPreset:defaultPreset});
        }
      },[defaultPreset,viewState.lastDefaultPreset]);
      R.useEffect(()=>{
        if(!staleProject&&!staleModel)return;
        updateViewState({
          ...(staleProject?{projectFilter:null}:{}),
          ...(staleModel?{modelFilter:null}:{})
        });
      },[staleProject,staleModel]);
      const {summary,projectSummary,modelSummary}=useMemo(()=>{
        if(!rangeSummary)return {};
        const hasCrossFilter=Boolean(effectiveProjectFilter||effectiveModelFilter);
        const crossFilteredReqs=hasCrossFilter
          ?rangeReqs.filter(r=>(!effectiveProjectFilter||requestProjectId(r)===effectiveProjectFilter)&&(!effectiveModelFilter||requestModelKey(r)===effectiveModelFilter))
          :rangeReqs;
        const summary=hasCrossFilter
          ?D.summarizeRequests(crossFilteredReqs,range,catalog,{source:effectiveSourceFilter})
          :rangeSummary;
        const projectSummary=effectiveProjectFilter
          ?(effectiveModelFilter
            ?D.summarizeRequests(rangeReqs.filter(r=>requestModelKey(r)===effectiveModelFilter),range,[],{source:effectiveSourceFilter})
            :rangeSummary)
          :summary;
        const modelSummary=effectiveModelFilter
          ?(effectiveProjectFilter
            ?D.summarizeRequests(rangeReqs.filter(r=>requestProjectId(r)===effectiveProjectFilter),range,catalog,{source:effectiveSourceFilter})
            :rangeSummary)
          :summary;
        return {summary,projectSummary,modelSummary};
      },[rangeSummary,rangeKey,catalog,effectiveSourceFilter,effectiveProjectFilter,effectiveModelFilter]);
      const modelVariantsById=useMemo(()=>modelSummary?.requests&&typeof D.summarizeModelVariants==='function'?D.summarizeModelVariants(modelSummary.requests):new Map(),[modelSummary?.requests]);
      if(!dashboard)return h(OverviewSkeleton);
      const setPreset=next=>updateViewState({preset:next});
      const setStart=next=>updateViewState({start:next});
      const setEnd=next=>updateViewState({end:next});
      const setAccountFilter=next=>updateViewState({accountFilter:next,userPickedAccount:true});
      const setSourceFilter=next=>updateViewState({sourceFilter:next});
      const setProjectFilter=next=>updateViewState(prev=>({projectFilter:typeof next==='function'?next(prev.projectFilter??null):next}));
      const toggleModelFilter=key=>updateViewState(prev=>({modelFilter:(prev.modelFilter??null)===key?null:key}));
      const accountItems=[['all',text('全部账号','All accounts')],...accountEmails.map(email=>[email,formatAccountLabel(email,false)]),...(hasUnattributed?[['__unattributed__',text('历史未归属','Unattributed history')]]:[])];
      const activeModels=modelSummary.models.filter(m=>m.requests>0),distEntries=D.distributionModels(modelSummary.models);
      const totalIn=(summary.inputTokens||0)+(summary.cacheReadTokens||0);
      const fmtCycleFull=ms=>new Date(ms).toLocaleString(lang,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
      const fmtCycleShort=ms=>new Date(ms).toLocaleString(lang,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
      const activePools=range.activePools||[];
      const singleReset=activePools.length<=1||activePools.every(p=>Math.abs(p.resetTimeMs-activePools[0].resetTimeMs)<60000);
      const weeklyLabel=range.status==='active'
        ?(singleReset
          ?text(`${fmtCycleFull(range.start)} - 现在（${fmtCycleShort(range.resetTimeMs)} 重置）`,`${fmtCycleFull(range.start)} - Now (resets ${fmtCycleShort(range.resetTimeMs)})`)
          :text(`${fmtCycleFull(range.start)} - 现在（${activePools.map(p=>`${p.label} ${fmtCycleShort(p.resetTimeMs)}`).join(' / ')} 重置）`,`${fmtCycleFull(range.start)} - Now (resets ${activePools.map(p=>`${p.label} ${fmtCycleShort(p.resetTimeMs)}`).join(' / ')})`))
        :range.status==='unstarted'
          ?text('本轮周限额尚未开始消耗（剩余 100%）','Current weekly quota untouched (100% remaining)')
          :range.status==='expired'
            ?text('本轮周限额已过重置时间，待刷新最新周期','Weekly reset time passed; awaiting latest quota refresh')
            :!env.account?.()
              ?text('最近 7 天（正在同步周限额重置时间…）','Last 7 days (syncing weekly reset time…)')
              :text('最近 7 天（暂未读取到周限额周期）','Last 7 days (weekly quota window unavailable)');
      const weeklyTitle=range.status==='active'&&activePools.length>0?activePools.map(p=>`${p.label}: ${fmtCycleFull(p.startMs)} - ${fmtCycleFull(p.resetTimeMs)}`).join('\n'):undefined;
      const rangeSummaryText=preset==='weeklyQuota'
        ?weeklyLabel
        :preset==='all'
          ?text('全部时间','All time')
          :preset==='today'
            ?`${new Date(range.start).toLocaleDateString(lang)} 00:00 - ${text('现在','Now')}`
            :preset==='yesterday'
              ?`${new Date(range.start).toLocaleDateString(lang)} 00:00 - 24:00`
              :preset==='24h'
                ?`${fmtCycleShort(range.start)} - ${text('现在','Now')}`
                :`${new Date(range.start).toLocaleDateString(lang)} - ${new Date(range.end).toLocaleDateString(lang)}`;
      const showWeeklySourceNote=Boolean(showAccountFilter&&accountEmails.length>1&&effectiveAccountFilter==='all'&&preset==='weeklyQuota');
      const weeklySourceTip=`${text('未开启共享额度池，全部账号按当前主账号的周限额重置周期统计','Shared quota pool is off; all accounts use the active account weekly reset cycle')}${activeEmail?` (${activeEmail})`:''}`;
      const activeProjectObj=effectiveProjectFilter&&typeof D.summarizeProjects==='function'?D.summarizeProjects(rangeReqs).find(p=>p.id===effectiveProjectFilter)||null:null;
      const activeProjectLabel=effectiveProjectFilter?(effectiveProjectFilter==='__unassigned__'?text('未归属项目','Unassigned'):(activeProjectObj?.displayName||activeProjectObj?.name||effectiveProjectFilter)):'';
      const activeModelLabel=effectiveModelFilter?(effectiveModelFilter==='__unknown__'?t('未知模型'):effectiveModelFilter):'';
      const buildDrillPayload=(extra={})=>({
        account:showAccountFilter?effectiveAccountFilter:undefined,
        source:sourceItems.length?effectiveSourceFilter:undefined,
        projectId:effectiveProjectFilter||undefined,
        projectLabel:activeProjectLabel||undefined,
        modelId:effectiveModelFilter||undefined,
        ...extra
      });
      const requestCount=(state,count,label)=>h('span',{className:'pt-status','data-state':state},h('span',{className:'pt-status-dot','aria-hidden':true}),`${count} ${t(label)}`);
      const errorCountEl=(typeof onDrillDown==='function'&&summary.errors>0)
        ?h('button',{
          type:'button',
          className:'pt-status pt-drill-link',
          'data-state':'error',
          'data-testid':'agy-overview-errors-drill',
          'data-pt-tip':text('查看错误事件','View error events'),
          onClick:()=>onDrillDown(buildDrillPayload({tab:'errors'}))
        },h('span',{className:'pt-status-dot','aria-hidden':true}),`${summary.errors} ${t('错误')}`)
        :requestCount('error',summary.errors,'错误');
      const requestDetail=h('div',null,
        h('div',{className:'pt-metric-counts'},
          requestCount('success',summary.success,'成功'),errorCountEl,
          summary.recorded>0&&requestCount('recorded',summary.recorded,'已记录')),
        summary.retryErrorCount>0&&h('div',null,`${summary.retryErrorCount} ${retryErrorsLabel()}`));
      const ttftTip=model=>{
        if(!(Number.isFinite(model.avgTtftMs)&&model.avgTtftMs>0))return undefined;
        const lines=[`${text('平均','Avg')}: ${fmtTtft(model.avgTtftMs)}`];
        const qParts=[];
        if(Number.isFinite(model.p50TtftMs)&&model.p50TtftMs>0)qParts.push(`P50: ${fmtTtft(model.p50TtftMs)}`);
        if(Number.isFinite(model.p90TtftMs)&&model.p90TtftMs>0)qParts.push(`P90: ${fmtTtft(model.p90TtftMs)}`);
        if(qParts.length)lines.push(qParts.join(' / '));
        const sampleCount=Number.isFinite(model.ttftCount)&&model.ttftCount>0?model.ttftCount:null;
        const bufferedCount=Number.isFinite(model.bufferedTtftCount)&&model.bufferedTtftCount>0?model.bufferedTtftCount:0;
        const genuineCount=Number.isFinite(model.genuineTtftCount)?model.genuineTtftCount:(sampleCount!=null?Math.max(0,sampleCount-bufferedCount):null);
        if(sampleCount!=null){
          if(genuineCount===0&&bufferedCount>0)lines.push(`${text('样本','Samples')}: ${sampleCount} (${text('仅短尾缓冲','buffered only')})`);
          else if(bufferedCount>0)lines.push(`${text('样本','Samples')}: ${sampleCount} (${text('已排除短尾缓冲','buffered excluded')}: ${bufferedCount})`);
          else lines.push(`${text('样本','Samples')}: ${sampleCount}`);
        }else if(bufferedCount>0){
          lines.push(`${text('短尾缓冲样本','Buffered samples')}: ${bufferedCount}`);
        }
        return lines.join('\n');
      };
      const tokensTip=model=>{
        if(!(model.tokens>0))return undefined;
        const lines=[
          `${text('未缓存输入','Uncached input')}: ${n(model.inputTokens||0)}`,
          `${t('缓存读取')}: ${n(model.cacheReadTokens||0)}`,
          `${t('输出')}: ${n(model.outputTokens||0)}`
        ];
        if(model.thinkingTokens>0)lines.push(`${t('思考 Token')}: ${n(model.thinkingTokens)}`);
        return lines.join('\n');
      };
      const activeChips=[];
      if(effectiveProjectFilter){
        activeChips.push(h('span',{key:'project',className:'pt-filter-chip','data-testid':'agy-overview-chip-project'},
          h('span',{'data-pt-tip':activeProjectObj?.path||activeProjectLabel},`${text('项目','Project')}: ${activeProjectLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-overview-chip-project-clear','aria-label':text('清除项目筛选','Clear project filter'),onClick:()=>setProjectFilter(null)},'×')));
      }
      if(effectiveModelFilter){
        activeChips.push(h('span',{key:'model',className:'pt-filter-chip','data-testid':'agy-overview-chip-model'},
          h('span',{'data-pt-tip':activeModelLabel},`${t('模型')}: ${activeModelLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-overview-chip-model-clear','aria-label':text('清除模型筛选','Clear model filter'),onClick:()=>updateViewState({modelFilter:null})},'×')));
      }
      return h('div',{className:'pt-stack'},
        h('div',{className:'pt-toolbar pt-filter-bar','data-testid':'agy-overview-filter-bar'},
          h(Select,{value:preset,onChange:next=>{setPreset(next);if(next!=='custom'&&next!==opts.overviewRange)void env.change?.({overviewRange:next});},label:text('时间范围','Time range'),testId:'agy-range',items:overviewRangeItems(true)}),
          showAccountFilter&&h(Select,{value:effectiveAccountFilter,onChange:setAccountFilter,label:text('账号','Account'),testId:'agy-overview-account-filter',items:accountItems,preserveValueText:true}),
          sourceItems.length>0&&h(Select,{value:effectiveSourceFilter,onChange:setSourceFilter,label:text('来源','Source'),testId:'agy-overview-source-filter',items:sourceItems,preserveValueText:true}),
          preset==='custom'&&h(DateRangePicker,{start,end,onChange:(a,b)=>{setStart(a);setEnd(b);}}),
          preset!=='custom'&&h('span',{className:'pt-muted','data-testid':'agy-range-summary','data-pt-tip':preset==='weeklyQuota'?weeklyTitle:undefined},rangeSummaryText),
          showWeeklySourceNote&&h('span',{className:'pt-range-note','data-testid':'agy-weekly-source-note','data-pt-tip':weeklySourceTip},text('周周期按当前主账号计算','Weekly window follows active account')),
          activeChips.length>0&&h('div',{className:'pt-active-filters','data-testid':'agy-overview-active-filters'},
            ...activeChips,
            typeof onDrillDown==='function'&&h('button',{
              type:'button',
              className:'pt-filter-chip-action',
              'data-testid':'agy-overview-drill-requests',
              onClick:()=>onDrillDown(buildDrillPayload({tab:'requests'}))
            },icon('open_in_new',12),text('查看筛选请求','View filtered requests')),
            activeChips.length>1&&h('button',{
              type:'button',
              className:'pt-filter-chip-action',
              'data-testid':'agy-overview-chips-clear-all',
              onClick:()=>updateViewState({projectFilter:null,modelFilter:null})
            },t('清除筛选')))),
        h('div',{className:'pt-metrics'},
          h(Metric,{label:'请求次数',value:n(summary.requests.length),detail:requestDetail,values:summary.points.map(p=>p.requests),iconName:'swap_horiz'}),
          h(Metric,{label:'累计 Token',value:h(R.Fragment,null,n(summary.tokens)),detail:h('div',{style:{display:'flex',flexDirection:'column',gap:2}},h('span',null,`${n(totalIn)} ${t('输入')} / ${n(summary.outputTokens)} ${t('输出')}`),summary.cacheHitPercent!=null&&h('span',{'data-pt-tip':text(`缓存读取 ${n(summary.cacheReadTokens)} / 总输入 ${n(totalIn)}`,`Cache read ${n(summary.cacheReadTokens)} / Total input ${n(totalIn)}`)},text('缓存命中 ','Cache hit '),h('span',{className:'pt-cache-hit','data-tone':cacheTone(summary.cacheHitPercent,false),'data-testid':'agy-overview-cache-hit'},`${summary.cacheHitPercent.toFixed(1)}%`),` (${n(summary.cacheReadTokens)})`)),values:summary.points.map(p=>p.tokens),iconName:'token'})),
        h(Heatmap,{requests:summary.requests,range,metric:viewState.heatmapMetric||'tokens',onMetricChange:next=>updateViewState({heatmapMetric:next})}),
        h(Health,{summary}),
        h(Distribution,{summary,selectedModelId:effectiveModelFilter,onSelectModel:toggleModelFilter}),
        h(ProjectUsage,{
          summary:projectSummary,
          range,
          selectedProjectId:effectiveProjectFilter,
          onSelectProject:setProjectFilter,
          metric:viewState.projectMetric||'tokens',
          onMetricChange:next=>updateViewState({projectMetric:next}),
          expanded:Boolean(viewState.projectExpanded),
          onExpandedChange:next=>updateViewState({projectExpanded:next}),
          onDrillDown:typeof onDrillDown==='function'?(pid,plabel)=>onDrillDown(buildDrillPayload({tab:'requests',projectId:pid,projectLabel:plabel})):null
        }),
        card(text('模型数据','Model statistics'),activeModels.length?h('div',{className:'pt-table-wrap'},h('table',{className:'pt-table','data-testid':'agy-model-statistics'},h('thead',null,h('tr',null,...[['模型',t('模型')],['请求次数',t('请求次数')],['Token',t('Token')],['缓存命中',t('缓存命中')],['平均首字',text('平均首字','Avg TTFT')],['平均速度',t('平均速度')],['峰值速度',t('峰值速度')]].map(([key,label])=>h('th',{key,className:key==='模型'?'':'numeric'},label)))),h('tbody',null,...activeModels.flatMap(model=>{
          const mKey=modelFilterKey(model.id);
          const colorIdx=distEntries.findIndex(e=>e.id===model.id),chartClass=`pt-chart-${colorIdx>=0?colorIdx:5}`,mTotalIn=(model.inputTokens||0)+(model.cacheReadTokens||0),modelLabel=model.id||t('未知模型');
          const isSelected=effectiveModelFilter===mKey;
          const variantGroup=modelVariantsById.get(model.id||'')||null;
          const isVariantsExpanded=Boolean(variantGroup&&expandedModelVariants[mKey]);
          const parentRow=h('tr',{
            key:mKey,
            className:'pt-model-row',
            'data-testid':`agy-model-row-${mKey}`,
            'data-model-id':mKey,
            'data-selected':isSelected?'true':undefined,
            'data-dim':(effectiveModelFilter&&!isSelected)?'true':undefined,
            role:'button',
            tabIndex:0,
            'aria-pressed':isSelected,
            onClick:()=>toggleModelFilter(mKey),
            onKeyDown:e=>{if(e.target!==e.currentTarget)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleModelFilter(mKey);}}
          },
            h('td',null,h('span',{className:`pt-distribution-model ${chartClass}`},
              h('span',{className:'pt-donut-dot','aria-hidden':true}),
              h('span',{className:'pt-label','data-pt-tip':`${modelLabel}\n${text('点击按此模型筛选概览','Click to filter overview by this model')}`},modelLabel),
              variantGroup&&h('button',{
                type:'button',
                className:'pt-variant-toggle',
                'data-testid':`agy-model-variants-toggle-${mKey}`,
                'aria-expanded':isVariantsExpanded,
                'aria-label':isVariantsExpanded?text('收起路由变体对照','Collapse routing variants'):text('展开路由变体对照','Expand routing variants'),
                'data-pt-tip':`${isVariantsExpanded?text('收起路由变体对照','Collapse routing variants'):text('展开路由变体对照','Expand routing variants')} (${variantGroup.variantCount})`,
                onKeyDown:e=>e?.stopPropagation?.(),
                onClick:e=>{e?.stopPropagation?.();setExpandedModelVariants(prev=>({...prev,[mKey]:!prev[mKey]}));}
              },h('span',{className:'pt-variant-chevron','aria-hidden':true},icon('chevron_right',12)),String(variantGroup.variantCount)),
              typeof onDrillDown==='function'&&h('button',{
                type:'button',
                className:'pt-drill-btn',
                'data-testid':`agy-model-drill-${mKey}`,
                'aria-label':text('在请求事件中查看','View in Requests'),
                'data-pt-tip':text('在请求事件中查看','View in Requests'),
                onKeyDown:e=>e?.stopPropagation?.(),
                onClick:e=>{e?.stopPropagation?.();onDrillDown(buildDrillPayload({tab:'requests',modelId:mKey}));}
              },icon('open_in_new',12)))),
            h('td',{className:'numeric'},n(model.requests)),
            h('td',{className:'numeric','data-testid':'agy-model-tokens','data-pt-tip':tokensTip(model)},n(model.tokens)),
            h('td',{className:'numeric','data-testid':'agy-model-cache-hit','data-pt-tip':mTotalIn>0?text(`缓存读取 ${n(model.cacheReadTokens)} / 总输入 ${n(mTotalIn)}`,`Cache read ${n(model.cacheReadTokens)} / Total input ${n(mTotalIn)}`):undefined},h('span',{className:'pt-cache-hit','data-tone':cacheTone(model.cacheHitPercent,false)},model.cacheHitPercent==null?'-':`${model.cacheHitPercent.toFixed(1)}%`)),
            h('td',{className:'numeric','data-testid':'agy-model-avg-ttft','data-pt-tip':ttftTip(model)},Number.isFinite(model.avgTtftMs)&&model.avgTtftMs>0?`${(model.avgTtftMs/1000).toFixed(1)}s`:'-'),
            h('td',{className:'numeric'},model.avgTps==null?'-':`${model.avgTps.toFixed(1)} tok/s`),
            h('td',{className:'numeric'},model.peakTps==null?'-':`${model.peakTps.toFixed(1)} tok/s`));
          if(!isVariantsExpanded)return[parentRow];
          const variantRows=variantGroup.variants.map((v,vIdx)=>{
            const vTotalIn=(v.inputTokens||0)+(v.cacheReadTokens||0);
            const vLabel=v.unrecorded?text('未记录','Unrecorded'):v.label;
            const vRoutingDesc=v.routingKind==='mismatch'?text('异族返回','Cross-family model')
              :v.routingKind==='variant'?text('同族路由变体（多为灰度或分档）','Same-family routing variant (often rollout or tiering)')
              :v.routingKind==='matched'?text('一致','Matched'):'';
            const vNameTip=v.unrecorded
              ?text('历史缓存或空流请求未记录实际返回模型','Historical cache or empty-stream requests without recorded response model')
              :[`${text('实际返回','Actual response')}: ${v.responseModel}`,vRoutingDesc].filter(Boolean).join('\n');
            const vSpeedTip=v.avgTps==null
              ?undefined
              :(v.avgTpsMode==='stream'
                ?[
                  `${text('流式均速（已隔离短尾缓冲）','Streaming avg (excl. buffered)')}: ${v.streamAvgTps.toFixed(1)} tok/s (${v.streamCount})`,
                  v.wholeCount>0?`${text('另含端到端样本未混算','Whole-request samples excluded')}: ${v.wholeCount}`:''
                ].filter(Boolean).join('\n')
                :`${text('仅端到端样本（未混入流式均速）','Whole-request samples only')}: ${v.wholeAvgTps.toFixed(1)} tok/s (${v.wholeCount})`);
            const vReqTip=`${v.sharePercent.toFixed(1)}% (${v.success} ${t('成功')} / ${v.errors} ${t('错误')}${v.recorded>0?` / ${v.recorded} ${t('已记录')}`:''})`;
            return h('tr',{
              key:`${mKey}::var::${v.key}`,
              className:'pt-model-variant-row',
              'data-testid':`agy-model-variant-row-${mKey}-${vIdx}`,
              'data-routing':v.routingKind,
              'data-unrecorded':v.unrecorded?'true':undefined,
              'data-dim':(effectiveModelFilter&&!isSelected)?'true':undefined
            },
              h('td',null,h('span',{className:'pt-model-variant-label'},
                h('span',{className:'pt-model-variant-name','data-pt-tip':vNameTip},vLabel),
                v.routingKind==='mismatch'&&h('span',{className:'pt-routing-tag','data-routing':'mismatch'},text('异族返回','Cross-family model')),
                !v.unrecorded&&typeof onDrillDown==='function'&&h('button',{
                  type:'button',
                  className:'pt-drill-btn',
                  'data-testid':`agy-model-variant-drill-${mKey}-${vIdx}`,
                  'aria-label':text('在请求事件中查看此变体','View variant in Requests'),
                  'data-pt-tip':text('在请求事件中查看此变体','View variant in Requests'),
                  onKeyDown:e=>e?.stopPropagation?.(),
                  onClick:e=>{e?.stopPropagation?.();onDrillDown(buildDrillPayload({tab:'requests',modelId:mKey,variantResponseModel:v.responseModel,variantModelEnum:v.modelEnum??null}));}
                },icon('open_in_new',11)))),
              h('td',{className:'numeric','data-pt-tip':vReqTip},n(v.requests)),
              h('td',{className:'numeric','data-pt-tip':tokensTip(v)},n(v.tokens)),
              h('td',{className:'numeric','data-pt-tip':vTotalIn>0?text(`缓存读取 ${n(v.cacheReadTokens)} / 总输入 ${n(vTotalIn)}`,`Cache read ${n(v.cacheReadTokens)} / Total input ${n(vTotalIn)}`):undefined},h('span',{className:'pt-cache-hit','data-tone':cacheTone(v.cacheHitPercent,false)},v.cacheHitPercent==null?'-':`${v.cacheHitPercent.toFixed(1)}%`)),
              h('td',{className:'numeric','data-pt-tip':ttftTip(v)},Number.isFinite(v.avgTtftMs)&&v.avgTtftMs>0?`${(v.avgTtftMs/1000).toFixed(1)}s`:'-'),
              h('td',{className:'numeric','data-testid':`agy-model-variant-tps-${mKey}-${vIdx}`,'data-pt-tip':vSpeedTip},v.avgTps==null?'-':`${v.avgTps.toFixed(1)} tok/s`),
              h('td',{className:'numeric'},v.peakTps==null?'-':`${v.peakTps.toFixed(1)} tok/s`));
          });
          return[parentRow,...variantRows];
        })))):h('div',{className:'p-6 text-center pt-muted'},text('此时间范围内暂无请求','No requests in this time range'))));
    }
    const eventIndexes=new WeakMap();
    function EventTable({dashboard,errors=false,initialFilter=null}) {
      const data=env.state();
      const raw=useMemo(()=>errors?[...(dashboard?.errors||[]).filter(e=>e?.error&&String(e.error).trim()),...(data?.errors||[]).filter(e=>e?.message&&String(e.message).trim()).map(e=>({...e,error:e.message,status:'error',model:data.modelName,conversationId:data.conversationId,accountEmail:dashboard?.activeAccountEmail||env.capabilities?.()?.email||''}))].sort((a,b)=>(b.timestampMs||0)-(a.timestampMs||0)):dashboard?.requests||emptyRows,[errors,dashboard?.errors,dashboard?.requests,dashboard?.activeAccountEmail,errors?data?.errors:null,errors?data?.modelName:null,errors?data?.conversationId:null,errors?env.capabilities?.()?.email:null]);
      let index=eventIndexes.get(raw);
      if(!index){
        const modelSet=new Set();
        const routingCache=new Map();
        const classify=typeof D.classifyModelRouting==='function'?D.classifyModelRouting:null;
        const unknownRouting={kind:'unknown',badge:''};
        const rowsMeta=new Array(raw.length);
        for(let i=0;i<raw.length;i++){
          const r=raw[i];
          if(r?.model)modelSet.add(r.model);
          const email=String(r?.accountEmail||'').trim().toLowerCase();
          const source=eventSourceOf(r);
          const compaction=r?.kind==='compaction'||r?.role==='compaction';
          let routing=unknownRouting;
          if(!compaction&&classify&&r?.responseModel){
            const rk=`${r.model||''}\0${r.responseModel}\0${r.modelEnum||''}`;
            routing=routingCache.get(rk);
            if(!routing){routing=classify(r);routingCache.set(rk,routing);}
          }
          rowsMeta[i]={email,source,routing,compaction};
        }
        index={models:[...modelSet],rows:rowsMeta,searches:null,anomalies:!errors&&typeof D.annotateCacheAnomalies==='function'?D.annotateCacheAnomalies(raw):new Map()};
        eventIndexes.set(raw,index);
      }
      const {models,anomalies}=index;
      const routingSwitches=useMemo(()=>!errors&&typeof D.annotateModelRoutingSwitches==='function'?D.annotateModelRoutingSwitches(raw,{accountTimeline:dashboard?.accountSwitchTimestamps||[]}):new Map(),[errors,raw,dashboard?.accountSwitchTimestamps]);

      const resolveModelDrill=(targetModelId,targetExact)=>{
        if(targetExact&&targetExact!=='all')return{exact:targetExact,group:null};
        if(!targetModelId)return{exact:'all',group:null};
        const matched=[...new Set(raw.filter(r=>requestModelKey(r)===targetModelId).map(r=>r.model).filter(Boolean))];
        if(matched.length===1)return{exact:matched[0],group:null};
        return{exact:'all',group:targetModelId};
      };
      const initModel=useMemo(()=>resolveModelDrill(initialFilter?.modelId,initialFilter?.model),[raw,initialFilter?.modelId,initialFilter?.model]);
      const [query,setQuery]=R.useState(()=>initialFilter?.query||''),[model,setModel]=R.useState(()=>initModel.exact),[modelGroup,setModelGroup]=R.useState(()=>initModel.group),[variantFilter,setVariantFilter]=R.useState(()=>initialFilter?.variantResponseModel?{responseModel:initialFilter.variantResponseModel,modelEnum:initialFilter.variantModelEnum??null}:null),[projectFilter,setProjectFilter]=R.useState(()=>initialFilter?.projectId||null),[projectLabelHint,setProjectLabelHint]=R.useState(()=>initialFilter?.projectLabel||''),[scope,setScope]=R.useState('all'),[status,setStatus]=R.useState(()=>(!errors&&initialFilter?.status)?initialFilter.status:'all'),[limit,setLimit]=R.useState(50),[copied,setCopied]=R.useState(''),[copyError,setCopyError]=R.useState('');
      const searchRef=R.useRef?.(null);
      const activeEmail=String(dashboard?.activeAccountEmail||env.capabilities?.()?.email||'').trim().toLowerCase();
      const accountEmails=collectAccountEmails(dashboard,raw,activeEmail);
      const hasUnattributed=raw.some(r=>!String(r?.accountEmail||'').trim());
      const showAccountFilter=accountEmails.length>1;
      const hasActiveRows=Boolean(activeEmail&&raw.some(r=>String(r?.accountEmail||'').trim().toLowerCase()===activeEmail));
      const hasInitAccount=typeof initialFilter?.account==='string'&&initialFilter.account.length>0;
      const [accountFilter,setAccountFilter]=R.useState(()=>hasInitAccount?initialFilter.account:(showAccountFilter&&hasActiveRows&&activeEmail?activeEmail:'all'));
      const [userPickedAccount,setUserPickedAccount]=R.useState(()=>hasInitAccount);
      const eventOptions=env.options();
      const sourceItems=useMemo(()=>usageSourceItems(errors?[...raw,...(dashboard?.requests||[])]:raw),
        [raw,dashboard?.requests,eventOptions.includeT3Acp,eventOptions.includeOrcaAcp,eventOptions.includeExternalAcp,eventOptions.extraAcpDirs,eventOptions.language,errors]);
      const [sourceFilter,setSourceFilter]=R.useState(()=>initialFilter?.source||'all');
      const [appliedFilterSeq,setAppliedFilterSeq]=R.useState(()=>initialFilter?.seq??null);
      R.useEffect(()=>{
        if(initialFilter?.seq==null||initialFilter.seq===appliedFilterSeq)return;
        setAppliedFilterSeq(initialFilter.seq);
        const resolved=resolveModelDrill(initialFilter.modelId,initialFilter.model);
        setQuery(initialFilter.query||'');
        setModel(resolved.exact);
        setModelGroup(resolved.group);
        setVariantFilter(initialFilter.variantResponseModel?{responseModel:initialFilter.variantResponseModel,modelEnum:initialFilter.variantModelEnum??null}:null);
        setProjectFilter(initialFilter.projectId||null);
        setProjectLabelHint(initialFilter.projectLabel||'');
        if(typeof initialFilter.account==='string'&&initialFilter.account.length>0){
          setAccountFilter(initialFilter.account);
          setUserPickedAccount(true);
        }
        if(typeof initialFilter.source==='string'&&initialFilter.source.length>0)setSourceFilter(initialFilter.source);
        if(!errors&&typeof initialFilter.status==='string'&&initialFilter.status.length>0)setStatus(initialFilter.status);
        setScope('all');
        setLimit(50);
      },[initialFilter?.seq]);
      R.useEffect(()=>{
        if(userPickedAccount)return;
        if(showAccountFilter&&hasActiveRows&&activeEmail)setAccountFilter(activeEmail);
        else if(!showAccountFilter||!hasActiveRows)setAccountFilter('all');
      },[showAccountFilter,hasActiveRows,activeEmail,userPickedAccount]);
      if(!dashboard)return h(EventTableSkeleton,{errors});
      const validAccountFilter=accountFilter==='all'||(accountFilter==='__unattributed__'&&hasUnattributed)||accountEmails.includes(accountFilter);
      const effectiveAccountFilter=showAccountFilter&&validAccountFilter?accountFilter:'all';
      const effectiveSourceFilter=sourceItems.some(([key])=>key===sourceFilter)?sourceFilter:'all';
      const accountItems=[['all',text('全部账号','All accounts')],...accountEmails.map(email=>[email,formatAccountLabel(email,false)]),...(hasUnattributed?[['__unattributed__',text('历史未归属','Unattributed history')]]:[])];
      const isCompaction=r=>r?.kind==='compaction'||r?.role==='compaction';
      const normalizedQuery=query.toLowerCase();
      if(normalizedQuery&&!index.searches){
        index.searches=raw.map((r,i)=>{
          const {email,source,routing,compaction}=index.rows[i];
          return `${r.model} ${r.responseModel||''} ${r.responseModelFull||''} ${r.serviceTier||''} ${routing.kind==='variant'||routing.kind==='mismatch'?routing.kind:''} ${r.id} ${r.error||''} ${email} ${source} ${compaction?'compact compaction 压缩 checkpoint':''}`.toLowerCase();
        });
      }
      const rows=raw.filter((r,i)=>{
        const {email:reqEmail,source:reqSource,routing}=index.rows[i];
        const accountOk=effectiveAccountFilter==='all'||(effectiveAccountFilter==='__unattributed__'?!reqEmail:reqEmail===effectiveAccountFilter);
        const sourceOk=effectiveSourceFilter==='all'||reqSource===effectiveSourceFilter;
        const projectOk=!projectFilter||requestProjectId(r)===projectFilter;
        const modelOk=modelGroup?requestModelKey(r)===modelGroup:(model==='all'||r.model===model);
        const variantOk=!variantFilter||(String(r?.responseModel||'').trim()===variantFilter.responseModel&&(variantFilter.modelEnum==null||r?.modelEnum===variantFilter.modelEnum));
        const statusOk=errors||status==='all'||(status==='cache-drop'?anomalies.has(r.id):(status==='routing-diff'?(routing.kind==='variant'||routing.kind==='mismatch'||routingSwitches.has(r.id)):r.status===status));
        return accountOk&&sourceOk&&projectOk&&modelOk&&variantOk&&(scope==='all'||r.conversationId===data?.conversationId)&&statusOk&&(!normalizedQuery||index.searches[i].includes(normalizedQuery));
      });
      const resetFilters=()=>{
        setQuery('');
        setModel('all');
        setModelGroup(null);
        setVariantFilter(null);
        setProjectFilter(null);
        setProjectLabelHint('');
        setScope('all');
        setStatus('all');
        setAccountFilter('all');
        setSourceFilter('all');
        setUserPickedAccount(true);
        setLimit(50);
        searchRef?.current?.focus?.();
      };
      const activeProjectObj=projectFilter&&typeof D.summarizeProjects==='function'?D.summarizeProjects(raw).find(p=>p.id===projectFilter)||null:null;
      const activeProjectLabel=projectFilter?(projectFilter==='__unassigned__'?text('未归属项目','Unassigned'):(activeProjectObj?.displayName||activeProjectObj?.name||projectLabelHint||projectFilter)):'';
      const activeModelGroupLabel=modelGroup?(modelGroup==='__unknown__'?t('未知模型'):modelGroup):'';
      const eventChips=[];
      if(projectFilter){
        eventChips.push(h('span',{key:'project',className:'pt-filter-chip','data-testid':'agy-events-chip-project'},
          h('span',{'data-pt-tip':activeProjectObj?.path||activeProjectLabel},`${text('项目','Project')}: ${activeProjectLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-events-chip-project-clear','aria-label':text('清除项目筛选','Clear project filter'),onClick:()=>{setProjectFilter(null);setProjectLabelHint('');}},'×')));
      }
      if(modelGroup){
        eventChips.push(h('span',{key:'model',className:'pt-filter-chip','data-testid':'agy-events-chip-model'},
          h('span',{'data-pt-tip':activeModelGroupLabel},`${t('模型')}: ${activeModelGroupLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-events-chip-model-clear','aria-label':text('清除模型筛选','Clear model filter'),onClick:()=>setModelGroup(null)},'×')));
      }
      if(variantFilter){
        const variantChipLabel=variantFilter.modelEnum!=null?`${variantFilter.responseModel} (#${variantFilter.modelEnum})`:variantFilter.responseModel;
        eventChips.push(h('span',{key:'variant',className:'pt-filter-chip','data-testid':'agy-events-chip-variant'},
          h('span',{'data-pt-tip':variantChipLabel},`${text('实际返回','Actual response')}: ${variantChipLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-events-chip-variant-clear','aria-label':text('清除变体筛选','Clear variant filter'),onClick:()=>setVariantFilter(null)},'×')));
      }
      const columns=errors?['时间','模型','错误','']:['时间','模型','结果','速度 / 延迟','输入','缓存读取',text('缓存命中率','Cache hit rate'),'输出'];
      const copy=async r=>{try{await navigator.clipboard.writeText(r.error);setCopied(r.id);setCopyError('');}catch{setCopyError(text('复制失败，请重试','Copy failed. Try again.'));}};
      const speedTip=r=>{
        const parts=[];
        const compact=isCompaction(r);
        if(compact){
          if(r.tps!=null&&r.tps>0)parts.push(text(`压缩总吞吐（含预填充）：${r.tps} tok/s`,`Compaction throughput (incl. prefill): ${r.tps} tok/s`));
          if(r.durationMs!=null)parts.push(text(`压缩总耗时：${(r.durationMs/1000).toFixed(1)}s`,`Compaction duration: ${(r.durationMs/1000).toFixed(1)}s`));
          return parts.length?parts.join('\n'):undefined;
        }
        if(r.tps!=null)parts.push(r.tpsMode==='whole'?text(`端到端吞吐（短尾缓冲）：${r.tps} tok/s`,`Whole-request throughput (buffered): ${r.tps} tok/s`):text(`流式生成速度：${r.tps} tok/s`,`Streaming decode speed: ${r.tps} tok/s`));
        if(r.wholeTps!=null&&r.tpsMode==='stream')parts.push(text(`含首字端到端吞吐：${r.wholeTps} tok/s`,`End-to-end (incl. TTFT): ${r.wholeTps} tok/s`));
        if(r.ttftMs!=null)parts.push(text(`首字延迟 (TTFT)：${(r.ttftMs/1000).toFixed(1)}s`,`TTFT: ${(r.ttftMs/1000).toFixed(1)}s`));
        if(r.streamingMs!=null)parts.push(text(`流式输出耗时：${(r.streamingMs/1000).toFixed(1)}s`,`Streaming duration: ${(r.streamingMs/1000).toFixed(1)}s`));
        return parts.length?parts.join('\n'):undefined;
      };
      const anomalyTip=a=>{
        if(!a)return undefined;
        const sec=Math.round(a.gapMs/1000);
        if(a.kind==='missed')return text(`短间隔连续未命中：距上次同模型请求（输入 ${n(a.prevTotalIn)}）仅 ${sec} 秒，缓存读取仍为 0`,`Repeated cache miss ${sec}s after previous same-model request (${n(a.prevTotalIn)} input): 0 cache read`);
        return text(`短间隔${a.kind==='cleared'?'缓存清空':'缓存骤降'}：距上次同模型请求 ${sec} 秒，缓存命中率由 ${a.prevHit.toFixed(1)}% (${n(a.prevCache)}) 降至 ${a.curHit.toFixed(1)}% (${n(a.curCache)})`,`Cache ${a.kind==='cleared'?'wiped':'dropped'} ${sec}s after previous same-model request: ${a.prevHit.toFixed(1)}% (${n(a.prevCache)}) -> ${a.curHit.toFixed(1)}% (${n(a.curCache)})`);
      };
      return h('div',{className:'pt-stack'},
        h('div',{className:'pt-toolbar pt-filter-bar','data-testid':errors?'agy-errors-filter-bar':'agy-requests-filter-bar'},
          h('div',{className:'pt-search'},icon('search',15,{'aria-hidden':true}),h('input',{ref:searchRef,type:'search',value:query,style:{outline:'none',boxShadow:'none',border:0,background:'transparent'},'aria-label':t('搜索事件'),placeholder:t('搜索事件'),onChange:e=>setQuery(e.target.value)})),
          showAccountFilter&&h(Select,{value:effectiveAccountFilter,onChange:next=>{setUserPickedAccount(true);setAccountFilter(next);},label:text('账号','Account'),testId:'agy-account-filter',items:accountItems,preserveValueText:true}),
          sourceItems.length>0&&h(Select,{value:effectiveSourceFilter,onChange:setSourceFilter,label:text('来源','Source'),testId:'agy-source-filter',items:sourceItems,preserveValueText:true}),
          h(Select,{value:model,onChange:next=>{setModel(next);setModelGroup(null);},label:'模型',testId:'agy-model-filter',items:[['all','全部模型'],...models.map(m=>[m,m])]}),
          h(Select,{value:scope,onChange:setScope,label:text('会话','Conversation'),testId:'agy-scope-filter',items:[['all','全部会话'],['current','当前会话']]}),
          !errors&&h(Select,{value:status,onChange:setStatus,label:'结果',testId:'agy-result-filter',items:[['all','全部结果'],['success','成功'],['error','错误'],['recorded','已记录'],['cache-drop',text('缓存异常','Cache anomaly')],['routing-diff',text('路由变体/差异','Routing variant/diff')]]}),
          eventChips.length>0&&h('div',{className:'pt-active-filters','data-testid':'agy-events-active-filters'},...eventChips)),
        copyError&&h('div',{role:'alert'},copyError),
        h('div',{className:'pt-card pt-table-wrap',role:rows.length?'region':undefined,tabIndex:rows.length?0:undefined,'aria-label':rows.length?t(errors?'错误事件':'请求事件'):undefined},
          h('table',{key:errors?'errors':'requests',className:`pt-table ${errors?'pt-errors':'pt-requests'}`,'data-testid':errors?'agy-errors-table':'agy-requests-table'},
            h('colgroup',null,...(errors?[164,190,null,48]:[164,null,74,98,78,86,88,76]).map((width,index)=>h('col',{key:index,style:width?{width}:undefined}))),
            h('thead',null,h('tr',null,...columns.map((label,index)=>h('th',{key:index,className:!errors&&index>=3?'numeric':''},t(label))))),
            h('tbody',null,...rows.slice(0,limit).map((r,index)=>{
              const anomaly=!errors?anomalies.get(r.id):null;
              const compact=isCompaction(r);
              const reqSource=eventSourceOf(r);
              const showSourceBadge=sourceItems.length>0;
              const hitTone=cacheTone(r.cacheHitPercent,Boolean(anomaly));
              const reqEmail=String(r?.accountEmail||'').trim().toLowerCase();
              const routing=!compact&&typeof D.classifyModelRouting==='function'?D.classifyModelRouting(r):{kind:'unknown',badge:''};
              const routingSwitch=!errors?routingSwitches.get(r.id):null;
              const switchTip=routingSwitch?`${routingSwitch.from} → ${routingSwitch.to} (${routingSwitch.nearAccountSwitch?text('与切号同步','Synced with account switch'):text('同账号内切换','Switched within same account')})`:'';
              const modelTip=[
                r.model||'',
                r.responseModel?`${text('实际返回','Actual response')}: ${r.responseModel}`:'',
                r.responseModelFull&&r.responseModelFull!==r.responseModel?`${text('完整模型','Full model')}: ${r.responseModelFull}`:'',
                r.serviceTier?`${text('服务档位','Service tier')}: ${r.serviceTier}`:'',
                routing.kind==='mismatch'?text('异族返回','Cross-family model'):routing.kind==='variant'?text('同族路由变体（多为灰度或分档）','Same-family routing variant (often rollout or tiering)'):'',
                switchTip
              ].filter(Boolean).join('\n')||undefined;
              const showRoutingSubline=Boolean(!compact&&r.responseModel&&(routing.kind==='variant'||routing.kind==='mismatch'||routingSwitch));
              const sourceBadgeEl=showSourceBadge&&h('span',{className:'pt-source-tag','data-source':reqSource,'data-testid':'agy-request-source-badge',translate:'no','data-pt-tip':reqSource==='cli'?text('Antigravity CLI 终端','Antigravity CLI'):reqSource==='t3'?'T3 Code Antigravity ACP':reqSource==='orca'?'Orca Antigravity ACP':reqSource==='acp'?`${r.acpLabel||'ACP'} Antigravity ACP`:text('Antigravity 桌面端','Antigravity Desktop App')},reqSource==='cli'?'CLI':reqSource==='t3'?'T3 Code':reqSource==='orca'?'Orca':reqSource==='acp'?(r.acpLabel||'ACP'):'App');
              const mismatchBadgeEl=routing.kind==='mismatch'&&h('span',{className:'pt-routing-tag','data-routing':'mismatch','data-testid':'agy-request-routing-badge','data-pt-tip':modelTip},text('异族返回','Cross-family model'));
              const switchBadgeEl=routingSwitch&&h('span',{className:'pt-routing-tag','data-routing':'switched','data-testid':'agy-request-routing-switch-badge','data-pt-tip':switchTip},'⇄');
              const inlineSubMeta=showRoutingSubline&&!errors;
              return h('tr',{key:`${errors?'err':'req'}:${r.id}:${index}`,className:anomaly?'pt-cache-drop-row':undefined,'data-cache-anomaly':anomaly?anomaly.kind:undefined},
                h('td',{className:'pt-muted pt-date'},h(errors?'div':R.Fragment,errors?{className:'pt-error-cell-content'}:null,time(r.timestampMs),(showAccountFilter&&effectiveAccountFilter==='all')&&h('div',{className:'pt-label','data-testid':'agy-request-account',style:{fontSize:11,opacity:.85},'data-pt-tip':reqEmail?reqEmail:text('升级前或未记录账号时间线的历史请求','Historical request recorded before account timeline tracking')},formatAccountLabel(reqEmail,true)))),
                h('td',{'data-pt-tip':modelTip},h(errors?'div':R.Fragment,errors?{className:'pt-error-cell-content'}:null,
                  h('div',{className:'pt-model-cell'},
                    h('span',{className:'pt-error-text'},r.model||t('未知模型')),
                    !inlineSubMeta&&mismatchBadgeEl,
                    !inlineSubMeta&&switchBadgeEl,
                    !inlineSubMeta&&sourceBadgeEl,
                    compact&&h('span',{className:'pt-compaction-tag','data-testid':'agy-request-compaction-badge','data-pt-tip':text('上下文压缩','Context compaction')},text('压缩','Compact'))),
                  showRoutingSubline&&h('div',{className:'pt-routing-meta'},
                    inlineSubMeta&&sourceBadgeEl,
                    inlineSubMeta&&mismatchBadgeEl,
                    inlineSubMeta&&switchBadgeEl,
                    h('span',{className:'pt-routing-subline','data-routing':routing.kind,'data-testid':'agy-request-routing-subline','data-pt-tip':modelTip},r.responseModel))
                )),
                errors?h(R.Fragment,null,h('td',null,
                  /stream\s+idle\s+timeout|stream\s+reading\s+error\b.*(?:unexpected\s+eof|context\s+deadline\s+exceeded|idle\s+timeout)/i.test(String(r.error||''))
                    ?h('span',{className:'pt-model-cell'},
                        h('span',{className:'pt-cache-drop-tag','data-testid':'agy-error-stream-stall-badge','data-pt-tip':text('上游流式连接意外中断或触发内核 10 分钟空闲超时','Upstream stream connection dropped or hit the 10m idle timeout')},text('断流超时','Stream stall')),
                        h('span',{className:'pt-error-text',title:r.error||undefined,'data-pt-tip':r.error||undefined,'data-pt-tip-mono':'true'},r.error))
                    :h('span',{className:'pt-error-text',title:r.error||undefined,'data-pt-tip':r.error||undefined,'data-pt-tip-mono':'true'},r.error)),
                  h('td',{className:'pt-error-copy'},h(Uy,{variant:'ghost',size:'icon',tooltip:t(copied===r.id?'已复制':'复制'),'aria-label':text('复制错误','Copy error'),'data-testid':'agy-copy-error',onClick:()=>{void copy(r);}},icon(copied===r.id?'check':'content_copy',15)))):
                h(R.Fragment,null,
                  h('td',null,h(Status,{value:r.status})),
                  h('td',{className:'numeric','data-pt-tip':speedTip(r)},r.tps==null?'-':`${r.tps} tok/s`,h('div',{className:'pt-muted'},r.ttftMs!=null?`${(r.ttftMs/1000).toFixed(1)}s`:(compact&&r.durationMs!=null?`${(r.durationMs/1000).toFixed(1)}s`:'-'))),
                  h('td',{className:'numeric'},n(r.inputTokens)),
                  h('td',{className:'numeric'},n(r.cacheReadTokens)),
                  h('td',{className:'numeric','data-testid':'agy-request-cache-hit','data-pt-tip':anomalyTip(anomaly)},
                    h('span',{className:'pt-cache-hit','data-tone':hitTone},r.cacheHitPercent==null?'-':`${r.cacheHitPercent.toFixed(1)}%`),
                    anomaly&&h('div',null,h('span',{className:'pt-cache-drop-tag','data-testid':'agy-cache-drop-badge'},text(anomaly.kind==='cleared'?'缓存异常':anomaly.kind==='missed'?'未命中':'骤降',anomaly.kind==='cleared'?'Anomaly':anomaly.kind==='missed'?'Missed':'Drop')))),
                  h('td',{className:'numeric'},n(r.outputTokens))));
            }))),
          !rows.length&&h('div',{className:'pt-empty-state','data-testid':'agy-events-empty'},
            h('span',{className:'pt-empty-icon','aria-hidden':true},icon(raw.length?'search':'receipt_long',18)),
            h('strong',{role:'status'},raw.length?text('无匹配结果','No matching results'):t(errors?'暂无错误记录':'暂无请求记录')),
            raw.length>0&&h(Uy,{variant:'secondary',size:'sm',type:'button',onClick:resetFilters,'data-testid':'agy-events-clear-filter'},text('清除筛选','Clear filter')))),
        h('div',{className:'pt-row pt-muted'},`${Math.min(limit,rows.length)} / ${rows.length}`,rows.length>limit&&button('显示更多',()=>setLimit(limit+100))));
    }
    function PlanBadge({tier}){const cap=env.capabilities()||{},plan=tier?D.subscriptionIdentity(tier):(cap.subscription||D.subscriptionIdentity(cap.tier||{id:cap.planId,name:cap.plan}));return h('span',{className:'pt-plan-badge','data-plan':plan.style,'data-testid':'agy-subscription-badge','data-pt-tip':plan.family==='ultra'&&!plan.multiplier?text('客户端未提供 Ultra 倍率','The client does not report the Ultra multiplier'):undefined},h('span',{className:'pt-plan-symbol'},icon(plan.family==='ultra'?'auto_awesome':'verified',20)),plan.label);}
    function planInfoOf(tier){if(D?.subscriptionIdentity)return D.subscriptionIdentity(tier||{});const name=tier?.name||'';const id=tier?.id||'';const v=`${name} ${id}`;const family=/ultra/i.test(v)?'ultra':/\bpro\b/i.test(v)?'pro':/plus/i.test(v)?'plus':/team/i.test(v)?'team':/free/i.test(v)?'free':'unknown';return{family,multiplier:null,style:family,label:name||'-',id};}
    const BurnChartIcon=({size=13})=>h('svg',{width:size,height:size,viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:'1.55',strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:'M2.25 11.5L5.75 8L8.75 10.25L13.75 4.75'}),h('path',{d:'M10.75 4.75H13.75V7.75'}));
    function buildSparklineFallback(rawPoints,{width=200,height=56,padX=6,padY=6}={}){
      const H=helpers();
      if(typeof H?.buildBurnCurveSparkline==='function')return H.buildBurnCurveSparkline(rawPoints,{width,height,padX,padY});
      const plotW=Math.max(1,width-padX*2),plotH=Math.max(1,height-padY*2);
      const yFor=f=>Number((padY+(1-f)*plotH).toFixed(2));
      const refLines=[{pct:100,y:yFor(1)},{pct:50,y:yFor(0.5)},{pct:0,y:yFor(0)}];
      const valid=(Array.isArray(rawPoints)?rawPoints:[]).map(p=>({atMs:Number(p?.atMs),fraction:typeof p?.fraction==='number'?Math.max(0,Math.min(1,p.fraction)):NaN})).filter(p=>Number.isFinite(p.atMs)&&p.atMs>0&&Number.isFinite(p.fraction)).sort((a,b)=>a.atMs-b.atMs);
      let sliceStart=0;
      for(let i=1;i<valid.length;i++){if(valid[i].fraction-valid[i-1].fraction>=0.15)sliceStart=i;}
      const series=sliceStart>0?valid.slice(sliceStart):valid;
      if(series.length<2)return {width,height,sampleCount:series.length,hasCurve:false,points:[],polylinePoints:'',linePath:'',areaPath:'',refLines,latestPoint:series[0]?{x:width-padX,y:yFor(series[0].fraction),...series[0]}:null,firstAtMs:series[0]?.atMs??null,lastAtMs:series.at(-1)?.atMs??null,startFraction:series[0]?.fraction??null,endFraction:series.at(-1)?.fraction??null,deltaPercent:0,consumedPercent:0,spanMs:0,tone:'ok'};
      const firstAtMs=series[0].atMs,lastAtMs=series.at(-1).atMs,spanMs=Math.max(0,lastAtMs-firstAtMs);
      const pts=series.map((p,i)=>({...p,x:Number((padX+(spanMs>0?(p.atMs-firstAtMs)/spanMs:i/(series.length-1))*plotW).toFixed(2)),y:yFor(p.fraction)}));
      let linePath=`M ${pts[0].x} ${pts[0].y}`;
      for(let i=1;i<pts.length;i++){const mx=Number(((pts[i-1].x+pts[i].x)/2).toFixed(2));linePath+=` C ${mx} ${pts[i-1].y}, ${mx} ${pts[i].y}, ${pts[i].x} ${pts[i].y}`;}
      const latestPoint=pts.at(-1),baseY=yFor(0),areaPath=`${linePath} L ${latestPoint.x} ${baseY} L ${pts[0].x} ${baseY} Z`;
      const endF=latestPoint.fraction,startF=pts[0].fraction;
      return {width,height,sampleCount:pts.length,hasCurve:true,points:pts,polylinePoints:pts.map(p=>`${p.x},${p.y}`).join(' '),linePath,areaPath,refLines,latestPoint,firstAtMs,lastAtMs,startFraction:startF,endFraction:endF,deltaPercent:Number(((endF-startF)*100).toFixed(1)),consumedPercent:Number(Math.max(0,(startF-endF)*100).toFixed(1)),spanMs,tone:endF<0.1?'critical':endF<0.25?'warning':'ok'};
    }
    function QuotaBurnCard({info}){
      if(!info)return null;
      const H=helpers(),opts=env.options?.()||{},lang=opts.language||'zh-CN',now=Date.now();
      const chart=buildSparklineFallback(info.points,{width:200,height:56});
      const tone=info.likelyReset?'muted':(info.tone||chart.tone||'ok');
      const strokeColor=tone==='critical'?'var(--error)':tone==='warning'?'var(--warning)':tone==='muted'?'var(--muted-foreground)':'var(--primary)';
      const fmtAxis=ms=>{
        if(!Number.isFinite(ms))return '';
        try{
          return info.window==='weekly'
            ?new Date(ms).toLocaleString(lang,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
            :new Date(ms).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',hour12:false});
        }catch{return '';}
      };
      const fmtReset=ms=>{
        if(!Number.isFinite(ms))return '';
        if(ms<=now)return text('预计已重置','Likely reset');
        const cd=H?.formatResetCountdown?H.formatResetCountdown(ms,now,lang):'';
        return cd||fmtAxis(ms);
      };
      const observedLabel=Number.isFinite(info.observedAtMs)
        ?(H?.formatRelativeTime?`${text('观测于 ','Observed ')}${H.formatRelativeTime(info.observedAtMs,now,lang)}`:fmtAxis(info.observedAtMs))
        :'';
      const resetLabel=info.likelyReset?text('预计已重置','Likely reset'):fmtReset(info.resetTimeMs);
      const pctText=info.observedFraction==null?'-':`${(info.observedFraction*100).toFixed(1)}%`;
      const spanLabel=chart.hasCurve&&chart.spanMs>0?(H?.formatBurnSpan?H.formatBurnSpan(chart.spanMs,lang):`${Math.max(1,Math.round(chart.spanMs/60000))}m`):'';
      const deltaSummary=chart.hasCurve
        ?(chart.consumedPercent>=0.1
          ?`${text('净消耗 ','Net burn ')}${chart.consumedPercent.toFixed(1)}%`
          :chart.deltaPercent>=0.1
            ?`${text('回升 ','Recovered ')}+${chart.deltaPercent.toFixed(1)}%`
            :text('区间内无变化','No change'))
        :'';
      const cleanGradId=`pt-burn-g-${String(info.key||'curve').replace(/[^a-zA-Z0-9_-]/g,'')}`;
      return h('div',{className:'pt-burn-card','data-agy-powertools-root':'burn-popover'},
        h('div',{className:'pt-burn-pop-head'},
          h('div',{className:'pt-burn-pop-title'},
            h('span',null,info.groupLabel||'-'),
            h('span',{className:'pt-acct-win-tag'},info.window==='weekly'?text('周','7d'):'5H')),
          info.likelyReset
            ?h('span',{className:'pt-quota-reset-badge','data-testid':'agy-burn-likely-reset'},text('预计已重置','Likely reset'))
            :h('span',{className:'pt-burn-pop-pct',style:{color:strokeColor}},pctText)),
        (observedLabel||resetLabel)&&h('div',{className:'pt-burn-pop-meta'},
          observedLabel&&h('span',{'data-testid':'agy-burn-observed-at'},observedLabel),
          resetLabel&&!info.likelyReset&&h('span',{'data-testid':'agy-burn-reset-at'},resetLabel),
          info.likelyReset&&info.observedFraction!=null&&h('span',null,`${text('上次观测 ','Last observed ')}${pctText}`)),
        h('div',{className:'pt-burn-chart-box'},
          chart.hasCurve
            ?h(R.Fragment,null,
                h('svg',{className:'pt-burn-svg',width:chart.width,height:chart.height,viewBox:`0 0 ${chart.width} ${chart.height}`,'aria-hidden':true,'data-testid':'agy-quota-burn-svg'},
                  h('defs',null,
                    h('linearGradient',{id:cleanGradId,x1:'0',y1:'0',x2:'0',y2:'1'},
                      h('stop',{offset:'0%',stopColor:strokeColor,stopOpacity:'0.26'}),
                      h('stop',{offset:'100%',stopColor:strokeColor,stopOpacity:'0.02'}))),
                  ...chart.refLines.map(rl=>h('line',{key:rl.pct,x1:4,y1:rl.y,x2:chart.width-4,y2:rl.y,stroke:'var(--border)',strokeOpacity:'0.68',strokeWidth:'1',strokeDasharray:rl.pct===50?'2 3':undefined})),
                  h('path',{d:chart.areaPath,fill:`url(#${cleanGradId})`,'data-testid':'agy-quota-burn-area'}),
                  h('path',{d:chart.linePath,fill:'none',stroke:strokeColor,strokeWidth:'1.8',strokeLinecap:'round',strokeLinejoin:'round','data-testid':'agy-quota-burn-line'}),
                  chart.latestPoint&&h('circle',{cx:chart.latestPoint.x,cy:chart.latestPoint.y,r:'4.8',fill:strokeColor,fillOpacity:'0.22'}),
                  chart.latestPoint&&h('circle',{cx:chart.latestPoint.x,cy:chart.latestPoint.y,r:'2.5',fill:strokeColor,stroke:'var(--popover,var(--card))',strokeWidth:'1.2','data-testid':'agy-quota-burn-dot'})),
                h('div',{className:'pt-burn-axis'},
                  h('span',null,fmtAxis(chart.firstAtMs)),
                  h('span',null,fmtAxis(chart.lastAtMs))))
            :h('div',{className:'pt-burn-empty','data-testid':'agy-quota-burn-empty'},text('采样积累中，至少需要 2 次观测以绘制消耗曲线','Collecting samples; at least 2 observations needed for burn curve'))),
        chart.hasCurve&&h('div',{className:'pt-burn-foot','data-testid':'agy-quota-burn-footer'},
          h('span',{className:'pt-burn-delta'},deltaSummary),
          h('span',null,spanLabel?`${chart.sampleCount} ${text('次采样','samples')} | ${spanLabel}`:`${chart.sampleCount} ${text('次采样','samples')}`)));
    }
    function bucketToneColor(tone){return tone==='critical'?'var(--error)':tone==='warning'?'var(--warning)':'var(--primary)';}
    function shortGroupName(group){return group?.shortName||helpers()?.quotaGroupMeta?.(group)?.shortName||(group?.key==='gemini'?'Gemini':'Claude / GPT');}
    function compactGroupName(group){return group?.compactName||group?.shortName||helpers()?.quotaGroupMeta?.(group)?.compactName||(group?.key==='gemini'?'Gemini':'Claude/GPT');}
    function Quotas(){
      useScopedData(()=>[env.options(),env.account?.(),env.accountFetchedAt?.(),env.quotaHistory?.(),env.quotaSnapshots?.(),
        env.capabilities?.()?.email]);
      const H=helpers(),opts=env.options(),lang=opts.language,now=Date.now();
      const [openBurnKey,setOpenBurnKey]=R.useState('');
      R.useEffect?.(()=>{void env.loadQuotaHistory?.();},[]);
      const hideClaude=Boolean(opts.hideClaudeQuota);
      const cap=env.capabilities?.()||{};
      const quotaHistory=env.quotaHistory?.()||{};
      const quotaSnapshots=env.quotaSnapshots?.()||{};
      const capEmail=String(cap.email||'').trim().toLowerCase();
      const activeAcct=H?.resolveCurrentAccount?H.resolveCurrentAccount(null,cap):null;
      const groups=env.account()?.groups||[];
      const liveGroups=normalizeLiveGroups(groups);
      const BURN_CYCLE_TOLERANCE_MS=15*60_000;
      const resolveBurnPoints=(email,bucketId,observedFraction,observedAtMs,currentResetTimeMs=null,likelyReset=false)=>{
        const key=String(email||'').trim().toLowerCase();
        const map=quotaHistory&&typeof quotaHistory==='object'?quotaHistory:{};
        const entry=(key&&map[key]?.[bucketId])||((!key||Object.keys(map).every(k=>k==='__default__'))?map.__default__?.[bucketId]:null)||null;
        let out=[];
        if(entry&&Array.isArray(entry.points)&&entry.points.length){
          const entryReset=Number(entry.resetTimeMs);
          const hasEntryReset=Number.isFinite(entryReset)&&entryReset>0;
          const hasCurrentReset=Number.isFinite(currentResetTimeMs)&&currentResetTimeMs>0;
          let sameCycle=true;
          if(hasCurrentReset&&hasEntryReset){
            sameCycle=Math.abs(entryReset-currentResetTimeMs)<=BURN_CYCLE_TOLERANCE_MS;
          }else if(!hasCurrentReset&&!likelyReset){
            if(hasEntryReset&&Number.isFinite(observedAtMs)&&entryReset<=observedAtMs)sameCycle=false;
            else if(typeof observedFraction==='number'&&observedFraction>=0.999){
              const lastHist=entry.points[entry.points.length-1];
              if(lastHist&&typeof lastHist.fraction==='number'&&observedFraction-lastHist.fraction>=0.15)sameCycle=false;
            }
          }
          if(sameCycle)out=entry.points.slice();
        }
        if(typeof observedFraction==='number'&&Number.isFinite(observedFraction)&&Number.isFinite(observedAtMs)&&observedAtMs>0){
          const last=out[out.length-1];
          if(!last||observedAtMs>last.atMs)out.push({atMs:observedAtMs,fraction:observedFraction});
        }
        return out;
      };
      const renderBurnTrigger=(key,payload,testId,compact=false)=>{
        if(!payload)return null;
        const isOpen=openBurnKey===key;
        const tipLabel=text('查看额度消耗曲线','View quota burn curve');
        const infoWithKey={...payload,key};
        const btn=h('button',{
          type:'button',
          className:compact?'pt-burn-trigger pt-burn-trigger-sm':'pt-burn-trigger',
          'aria-label':tipLabel,
          'aria-expanded':isOpen,
          'data-pt-tip':isOpen?undefined:tipLabel,
          'data-testid':testId,
          onClick:e=>{
            e?.stopPropagation?.();
            if(typeof HC!=='function')setOpenBurnKey(prev=>prev===key?'':key);
          }
        },h(BurnChartIcon,{size:compact?12:13}));
        if(typeof HC==='function'){
          return h(HC,{open:isOpen,onOpenChange:next=>setOpenBurnKey(prev=>next?key:(prev===key?'':prev)),placement:'bottom-end',disableMobileSheet:true},
            h(IC,{asChild:true},btn),
            isOpen&&h(JC,{className:'pt-burn-pop pt-popover-card',role:'dialog','aria-label':tipLabel,'data-testid':'agy-quota-burn-popover'},h(QuotaBurnCard,{info:infoWithKey})));
        }
        return h('span',{className:'pt-burn-anchor'},btn,isOpen&&h('div',{className:'pt-burn-pop pt-popover-card',role:'dialog','aria-label':tipLabel,'data-testid':'agy-quota-burn-popover'},h(QuotaBurnCard,{info:infoWithKey})));
      };
      const standaloneOfflineSnapshots=useMemo(()=>{
        if(!quotaSnapshots||typeof quotaSnapshots!=='object')return [];
        return Object.values(quotaSnapshots)
          .filter(snap=>snap&&snap.email&&snap.email!==capEmail&&Array.isArray(snap.groups)&&snap.groups.length>0)
          .sort((a,b)=>(b.observedAt||0)-(a.observedAt||0));
      },[quotaSnapshots,capEmail]);
      const activeEffective=activeAcct?fuseActiveAccount(activeAcct,true,liveGroups,capEmail,cap.tier):null;
      const activeBadgeTier=(activeEffective?.tier?.upgradeSubscriptionText||activeEffective?.tier?.upgradeSubscriptionUri||activeEffective?.tier?.multiplier)?activeEffective.tier:undefined;
      const visibleTopGroups=filterVisibleQuotaGroups(groups,hideClaude,H);
      return h('div',{className:'pt-stack'},
        section(text('订阅','Subscription'),h(TP,null,h(UP,{label:text('订阅方案','Plan'),'data-testid':'agy-setting-row-current-plan',rightElement:h(PlanBadge,{tier:activeBadgeTier})}))),
        ...visibleTopGroups.map((group,gIdx)=>{const visibleBuckets=(Array.isArray(group?.buckets)?group.buckets:[]).filter(b=>b&&b.disabled!==true);if(!visibleBuckets.length)return null;return card(group.displayName,h('div',{className:'pt-grid2'},...visibleBuckets.map((bucket,bIdx)=>{const fraction=readBucketFraction(bucket),reset=readBucketResetMs(bucket,fraction),isWeekly=bucket.window==='weekly'||/weekly/i.test(bucket.bucketId||''),estimate=env.estimates()?.find(e=>e.bucketId===bucket.bucketId);const pace=isWeekly?readWeeklyPace({bucketId:bucket.bucketId,window:'weekly',remainingFraction:fraction,resetTimeMs:reset,cycleStartMs:estimate&&estimate.resetTimeMs===reset?estimate.cycleStartMs:undefined,description:bucket.description},now):null;const activePace=pace&&pace.status!=='untouched'?pace:null;const expectedPctRaw=activePace?activePace.expectedRemainingFraction*100:null;const expectedPct=activePace?Math.round(expectedPctRaw):null;const tickPos=activePace?Number(Math.min(98,Math.max(2,expectedPctRaw)).toFixed(2)):null;const tickTip=activePace?text(`${activePace.totalCycleDays} 天匀速参考剩余 ${expectedPct}%`,`${activePace.totalCycleDays}-day linear pace target: ${expectedPct}% remaining`):undefined;let paceBucketTip;if(activePace){const dayText=text(`第 ${activePace.dayIndex} / ${activePace.totalCycleDays} 天`,`Day ${activePace.dayIndex} / ${activePace.totalCycleDays}`);const deltaPct=Math.round(Math.abs(activePace.deltaFraction)*100);const statusText=activePace.status==='early'?text('周期刚开始','Cycle started'):activePace.status==='surplus'?text(`结余 +${deltaPct}%`,`+${deltaPct}% surplus`):activePace.status==='fast'?text(`超前 ${deltaPct}%`,`${deltaPct}% ahead`):text('节奏平稳','Steady pace');const tipLines=[`${dayText} | ${statusText}`,tickTip];if(activePace.status!=='early'){const remPct=Math.round(activePace.remainingFraction*100);const dailyP=activePace.dailyBudgetFraction*100;const dailyText=dailyP>0&&dailyP<1?'<1':String(Math.round(dailyP));const budgetLine=activePace.isFinalDay?text(`最后一天剩余 ${remPct}%`,`Final day: ${remPct}% left`):text(`后续日均 ${dailyText}%/天`,`Avg ${dailyText}%/day left`);const projLine=activePace.projectedDaysLeft!=null?(activePace.willLastUntilReset?text('预计可撑至重置','Lasts until reset'):text(`预计可撑 ${activePace.projectedDaysLeft.toFixed(1)} 天`,`Est. ${activePace.projectedDaysLeft.toFixed(1)}d left`)):'';tipLines.push(projLine?`${budgetLine} | ${projLine}`:budgetLine);}paceBucketTip=tipLines.join('\n');}const activeObsMs=env.accountFetchedAt?.()||now;const burnKey=`active:${bucket.bucketId||`${gIdx}-${bIdx}`}`;const activeBurnPayload={groupLabel:shortGroupName(group),window:isWeekly?'weekly':'5h',observedFraction:fraction,observedAtMs:activeObsMs,resetTimeMs:reset,likelyReset:false,tone:fraction!=null&&fraction<.1?'critical':fraction!=null&&fraction<.25?'warning':'ok',points:resolveBurnPoints(capEmail||activeAcct?.email||'',bucket.bucketId||'',fraction,activeObsMs,reset,false)};const barNode=h('div',{className:'pt-bar'},h('div',{className:'pt-fill',style:{width:`${Math.max(0,Math.min(1,fraction||0))*100}%`,background:fraction!=null&&fraction<.1?'var(--error)':fraction!=null&&fraction<.25?'var(--warning)':undefined}}));return h('div',{key:bucket.bucketId||`${gIdx}-${bIdx}`,className:'pt-quota'},h('div',{className:'pt-row','data-pt-tip':paceBucketTip,'data-testid':isWeekly?`agy-quota-panel-weekly-row-${gIdx}`:undefined},h('span',null,t(isWeekly?'周限额':'5 小时限额')),h('span',{style:{display:'inline-flex',alignItems:'center',gap:4}},h('span',{className:'font-medium tabular-nums'},fraction==null?'-':`${(fraction*100).toFixed(1)}%`),renderBurnTrigger(burnKey,activeBurnPayload,`agy-quota-burn-trigger-active-${gIdx}-${bIdx}`))),activePace?h('div',{className:'pt-bar-wrap','data-pt-tip':tickTip},barNode,h('span',{className:'pt-bar-tick','data-testid':'agy-quota-pace-tick','data-expected-percent':String(expectedPct),'data-pt-tip':tickTip,'aria-hidden':true,style:{left:`${tickPos}%`}})):barNode,h('div',{className:'pt-row'},h('span',{className:'pt-estimate'},h(Tip,{label:estimate?.estimateTokens==null?text('按本周期消耗推算100%的额度（消耗满 1% 后显示）','Estimated 100% quota from current cycle usage (shown after 1% use)'):text(`按本周期消耗推算100%的额度：${n(estimate.estimateTokens)} Token`,`Estimated 100% quota from current cycle usage: ${n(estimate.estimateTokens)} tokens`)},h('span',{className:'inline-flex items-center gap-1'},icon('token',14),n(estimate?.estimateTokens)))),h('span',{className:'pt-muted'},reset?new Date(reset).toLocaleString(env.options().language,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'')));})));}),
        standaloneOfflineSnapshots.length>0&&h('section',{className:'pt-stack pt-offline-snaps',style:{gap:10},'data-testid':'agy-offline-quota-snapshots'},
          h('div',{className:'pt-row'},
            h('h2',{className:'pt-section-title'},text('本地离线额度记录','Local offline quota snapshots')),
            h('span',{className:'pt-muted'},text('仅本机被动观测，不发起联网请求','Passive local observations only; zero extra requests'))),
          h('div',{className:'pt-acct-cards'},...standaloneOfflineSnapshots.map(snap=>{
            const summary=H?H.summarizeAccountQuota({email:snap.email,groups:snap.groups,syncedAtMs:snap.observedAt},now,{isActive:false,syncedAtMs:snap.observedAt}):{groups:[]};
            const visibleSnapGroups=filterVisibleQuotaGroups(summary.groups,hideClaude,H);
            return h('article',{key:snap.email,className:'pt-card pt-acct-card','data-testid':`agy-offline-snapshot-${snap.email}`},
              h('div',{className:'pt-acct-card-body'},
                h('div',{className:'pt-acct-card-head-row'},
                  h('div',{style:{minWidth:0,flex:1}},
                    h('strong',{style:{fontSize:13.5,fontWeight:'var(--agy-fw-medium,500)'}},snap.email.split('@')[0]),
                    h('div',{className:'pt-muted pt-label',style:{marginTop:2}},snap.email)),
                  snap.observedAt&&h('span',{className:'pt-quota-obs-tag','data-testid':`agy-offline-observed-${snap.email}`},
                    H?.formatRelativeTime?`${text('观测于 ','Observed ')}${H.formatRelativeTime(snap.observedAt,now,lang)}`:'')),
                visibleSnapGroups.length>0&&h('div',{className:'pt-acct-card-quotas','data-cols':visibleSnapGroups.length===1?'1':undefined},...visibleSnapGroups.map(group=>h('div',{key:group.key,className:'pt-acct-bucket-box'},
                  h('div',{style:{fontSize:13,fontWeight:'var(--agy-fw-medium,500)',lineHeight:1.4}},shortGroupName(group)),
                  h('div',{className:'pt-acct-bucket-items'},...group.buckets.map(b=>{
                    const rawPct=b.rawFraction==null?null:`${(b.rawFraction*100).toFixed(1)}%`;
                    const resetLabel=b.isReset?'':H.formatResetCountdown(b.resetTimeMs,now,lang);
                    const burnKey=`offline:${snap.email}:${b.bucketId}`;
                    const burnPayload={groupLabel:shortGroupName(group),window:b.window,observedFraction:b.rawFraction,observedAtMs:snap.observedAt,resetTimeMs:b.resetTimeMs,likelyReset:Boolean(b.isReset),tone:b.tone,points:resolveBurnPoints(snap.email,b.bucketId,b.rawFraction,snap.observedAt,b.resetTimeMs,Boolean(b.isReset))};
                    return h('div',{key:b.bucketId,className:'pt-acct-bucket-item','data-estimated':b.isReset?'true':undefined},
                      h('div',{className:'pt-row',style:{fontSize:12}},
                        h('span',{className:'pt-muted'},t(b.window==='weekly'?'周限额':'5 小时限额')),
                        h('span',{style:{display:'inline-flex',alignItems:'center',gap:4}},
                          b.isReset
                            ?h(R.Fragment,null,
                                rawPct&&h('span',{className:'pt-muted tabular-nums'},rawPct),
                                h('span',{className:'pt-quota-reset-badge','data-testid':'agy-quota-likely-reset'},text('预计已重置','Likely reset')))
                            :h('span',{className:'tabular-nums font-medium'},rawPct??'-'),
                          renderBurnTrigger(burnKey,burnPayload,`agy-quota-burn-trigger-offline-${snap.email}-${b.bucketId}`,true))),
                      h('div',{className:'pt-bar','data-likely-reset':b.isReset?'true':undefined,style:{height:5}},h('div',{className:'pt-fill',style:{width:`${Math.max(0,Math.min(1,b.rawFraction??0))*100}%`,background:bucketToneColor(b.tone)}})),
                      resetLabel&&h('div',{className:'pt-muted'},resetLabel));
                  })))))));
          }))));
    }
    function CustomFontSetting(){
      const value=env.options().customFont||'';
      const [saving,setSaving]=R.useState(false);
      const weight=env.options().customFontWeight||0;
      const info=name=>env.fontInfo?.(name)||{};
      const label=name=>{
        const {cn,tw,hk}=info(name),lang=env.options().language;
        return (lang==='zh-TW'?tw||hk||cn:lang==='zh-CN'?cn||tw||hk:name)||name;
      };
      const [fontMenuOpen,setFontMenuOpen]=R.useState(false),[fonts,setFonts]=R.useState(null),[fontSearch,setFontSearch]=R.useState(''),[loadingFonts,setLoadingFonts]=R.useState(false),[fontListError,setFontListError]=R.useState('');

      const loadFonts=async(reuse=false)=>{
        setLoadingFonts(true);setFontListError('');
        try{
          const families=await env.loadLocalFonts({reuse,localize:true});
          setFonts(families);
        }catch(error){setFonts(null);setFontListError(text('读取字体失败，请检查字体访问权限后重试。','Could not read fonts. Check font access and retry.'));}
        finally{setLoadingFonts(false);}
      };
      const openFonts=open=>{setFontMenuOpen(open);if(open){setFontSearch('');if(!fonts&&!loadingFonts)void loadFonts(true);}};
      const filteredFonts=(fonts||[]).filter(name=>[name,info(name).cn,info(name).tw,info(name).hk].some(alias=>alias?.toLocaleLowerCase().includes(fontSearch.trim().toLocaleLowerCase())));
      const moveFontFocus=event=>{
        if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
        event.preventDefault();
        const items=[...event.currentTarget.parentElement.querySelectorAll('[role="option"]')],index=items.indexOf(event.currentTarget);
        const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;
        items[next]?.focus();
      };
      const save=async patch=>{
        setSaving(true);
        try{await env.change(patch);}
        finally{setSaving(false);}
      };
      const ALL_WEIGHTS=[[300,'细体','Light'],[400,'常规','Regular'],[500,'中等','Medium'],[600,'半粗','SemiBold'],[700,'粗体','Bold']];
      const detectedWeights=value&&Array.isArray(info(value).weights)?info(value).weights:null;
      const availableWeights=detectedWeights
        ?ALL_WEIGHTS.filter(([w])=>detectedWeights.includes(w))
        :(value?ALL_WEIGHTS:[]);
      const weightDisabled=saving||!value||availableWeights.length<=1;
      const weightItems=[[0,text('默认字重','Default weight')],...availableWeights.map(([w,zh,en])=>[w,`${text(zh,en)} (${w})`])];
      if(weight&&!weightItems.some(([w])=>w===weight)){
        const found=ALL_WEIGHTS.find(([w])=>w===weight);
        if(found)weightItems.push([found[0],`${text(found[1],found[2])} (${found[0]})`]);
      }
      const selectFont=name=>{
        setFontMenuOpen(false);
        const nextWeights=name&&Array.isArray(info(name).weights)?info(name).weights:null;
        const keepWeight=Boolean(name&&weight&&(!nextWeights||(nextWeights.filter(w=>ALL_WEIGHTS.some(([sw])=>sw===w)).length>1&&nextWeights.includes(weight))));
        void save(keepWeight?{customFont:name}:{customFont:name,customFontWeight:0});
      };
      const feedbackEl=(env.customFontError?.()||env.customFontNotice?.())?h('div',{style:{display:'flex',flexDirection:'column',gap:4,paddingTop:4}},
        env.customFontNotice?.()&&h('div',{role:'status',className:'pt-muted','data-testid':'agy-custom-font-notice'},env.customFontNotice()),
        env.customFontError?.()&&h('div',{role:'alert',style:{color:'var(--error)',fontSize:12},'data-testid':'agy-custom-font-error'},env.customFontError())):null;
      return h(UP,{
        label:text('本地字体','Local font'),
        description:text('替换界面、代码块与代码预览字体及字重。','Set the font family and weight for UI, code blocks, and previews.'),
        'data-testid':'agy-setting-row-customFont',
        extraContent:feedbackEl,
        rightElement:h('div',{style:{display:'inline-flex',alignItems:'center',gap:8,flexWrap:'wrap',justifyContent:'flex-end'}},
          h(HC,{open:fontMenuOpen,onOpenChange:openFonts,placement:'bottom-end',disableMobileSheet:true},
            h(IC,{asChild:true},h('button',{type:'button',disabled:saving,className:'agy-field pt-field',style:{maxWidth:184},'aria-label':text('本地字体','Local font'),'data-testid':'agy-font-picker-trigger'},
              h('span',{translate:value?'no':undefined},value?label(value):text('默认','Default')),
              icon('expand_more'))),
            h(JC,{className:'pt-font-popup pt-popover-card',role:'dialog','aria-label':text('选择本地字体','Choose local font'),'data-testid':'agy-font-picker'},h('div',{'data-agy-powertools-root':'font-picker'},
              h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:8}},
                h('span',{className:'pt-muted',role:'status'},loadingFonts?text('正在读取字体…','Reading fonts…'):fonts?text(`${filteredFonts.length} / ${fonts.length} 个字体族`,`${filteredFonts.length} / ${fonts.length} font families`):text('已安装字体','Installed fonts')),
                h('div',{style:{display:'inline-flex',alignItems:'center',gap:4}},
                  (value||weight||env.customFontError?.())&&h(Uy,{variant:'ghost',size:'sm',type:'button',disabled:saving,onClick:()=>{setFontMenuOpen(false);void save({customFont:'',customFontWeight:0});},'data-testid':'agy-custom-font-reset'},text('恢复默认','Reset')),
                  h(Uy,{variant:'ghost',size:'sm',type:'button',disabled:loadingFonts,onClick:()=>{void loadFonts();},'data-testid':'agy-font-picker-refresh'},text('重新读取','Reload')))),
              h('input',{className:'pt-acct-input',type:'search',autoFocus:true,value:fontSearch,placeholder:text('搜索字体名称','Search font families'),'aria-label':text('搜索已安装字体','Search installed fonts'),'data-testid':'agy-font-picker-search',onChange:e=>setFontSearch(e.target.value),onKeyDown:e=>{if(e.key==='ArrowDown'){e.preventDefault();e.currentTarget.nextElementSibling?.querySelector('[role="option"]')?.focus();}}}),
              h('div',{className:'pt-font-options',role:'listbox','aria-label':text('已安装字体','Installed fonts')},
                !loadingFonts&&!fontListError&&!filteredFonts.length&&h('div',{className:'pt-muted',style:{padding:8}},text('没有匹配的字体','No matching fonts')),
                ...filteredFonts.map(name=>h('button',{key:name,type:'button',className:'pt-font-option',role:'option','aria-selected':name===value,'data-testid':'agy-font-picker-option','data-font-family':name,onKeyDown:moveFontFocus,onClick:()=>selectFont(name)},h('span',{translate:'no',style:{fontFamily:JSON.stringify(name),overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label(name)),label(name)!==name&&h('small',{translate:'no',className:'pt-muted'},name),name===value&&icon('check',14)))),
              fontListError&&h('div',{role:'alert',style:{color:'var(--error)',padding:'8px 2px 0',fontSize:12},'data-testid':'agy-font-picker-error'},fontListError)))),
          h(Select,{
            value:weightDisabled?0:weight,
            onChange:next=>{void save({customFontWeight:Number(next)});},
            label:text('字重','Weight'),
            testId:'agy-custom-font-weight',
            disabled:weightDisabled,
            items:weightItems
          }))
      });
    }
    function MacDirectLauncherSetting(){
      useData();
      const status=env.macDirectLauncher?.()||null;
      const exists=Boolean(status?.exists);
      const cliCommand=status?.cliCommand||'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"';
      const [busy,setBusy]=R.useState('');
      const [feedback,setFeedback]=R.useState(null);
      const [copied,setCopied]=R.useState(false);
      R.useEffect(()=>{void env.refreshMacDirectLauncher?.().catch(()=>{});},[]);
      const handleCreate=async()=>{
        if(busy||typeof env.createMacDirectLauncher!=='function')return;
        setBusy('create');setFeedback(null);
        try{
          await env.createMacDirectLauncher();
          setFeedback({tone:'ok',text:text('已创建 ~/Applications/Antigravity (Powertools).app，现在可从 Spotlight 或 Launchpad 一次直启。','Created ~/Applications/Antigravity (Powertools).app. Launch directly from Spotlight or Launchpad.')});
        }catch(error){
          setFeedback({tone:'error',text:error?.message||text('创建启动图标失败，请确认已安装 Antigravity.app。','Failed to create launcher app. Ensure Antigravity.app is installed.')});
        }finally{setBusy('');}
      };
      const handleRemove=async()=>{
        if(busy||typeof env.removeMacDirectLauncher!=='function')return;
        setBusy('remove');setFeedback(null);
        try{
          await env.removeMacDirectLauncher();
          setFeedback({tone:'ok',text:text('已删除 ~/Applications/Antigravity (Powertools).app。','Deleted ~/Applications/Antigravity (Powertools).app.')});
        }catch(error){
          setFeedback({tone:'error',text:error?.message||text('删除启动图标失败。','Failed to delete launcher app.')});
        }finally{setBusy('');}
      };
      const handleReveal=async()=>{
        if(busy||typeof env.revealMacDirectLauncher!=='function')return;
        setBusy('reveal');
        try{
          const res=await env.revealMacDirectLauncher();
          if(res&&res.ok===false){
            setFeedback({tone:'error',text:res.reason||text('无法在 Finder 中打开启动图标。','Could not reveal launcher app in Finder.')});
          }
        }catch(error){
          setFeedback({tone:'error',text:error?.message||text('无法在 Finder 中打开启动图标。','Could not reveal launcher app in Finder.')});
        }finally{setBusy('');}
      };
      const handleCopyCli=async()=>{
        try{
          if(typeof navigator?.clipboard?.writeText!=='function')throw new Error('clipboard-unavailable');
          await navigator.clipboard.writeText(cliCommand);
          setCopied(true);
          setFeedback({tone:'ok',text:text('已复制直启命令，可用于终端、Raycast 或 Alfred。','Launch command copied for Terminal, Raycast, or Alfred.')});
          setTimeout(()=>{setCopied(false);},1800);
        }catch{
          setFeedback({tone:'error',text:text('复制直启命令失败。','Failed to copy launch command.')});
        }
      };
      const feedbackEl=feedback?h('div',{
        className:'pt-about-sub',
        'data-tone':feedback.tone==='error'?'error':'ok',
        role:feedback.tone==='error'?'alert':'status',
        'data-testid':'agy-mac-launcher-feedback',
        style:{paddingTop:4}
      },feedback.text):null;
      return h(UP,{
        label:text('macOS 一次直启图标','macOS direct-launch app'),
        description:text('在 ~/Applications 生成直启图标，从 Spotlight/Launchpad 一次直启（固定到 Dock 运行时会出现第二个原版图标，删除即可移除）。','Create ~/Applications/Antigravity (Powertools).app to launch from Spotlight or Launchpad in one step (Dock pinning shows a second running icon; delete to remove cleanly).'),
        'data-testid':'agy-setting-row-macDirectLauncher',
        extraContent:feedbackEl,
        rightElement:h('div',{style:{display:'inline-flex',alignItems:'center',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}},
          !exists
            ?h(Uy,{
                variant:'primary',size:'sm',type:'button',disabled:Boolean(busy),
                'data-testid':'agy-mac-launcher-create',
                onClick:()=>{void handleCreate();}
              },busy==='create'?text('创建中…','Creating…'):text('创建启动图标','Create launcher app'))
            :h(R.Fragment,null,
                h(Uy,{
                  variant:'secondary',size:'sm',type:'button',disabled:Boolean(busy),
                  'data-testid':'agy-mac-launcher-reveal',
                  onClick:()=>{void handleReveal();}
                },text('在 Finder 中显示','Reveal in Finder')),
                h(Uy,{
                  variant:'ghost',size:'sm',type:'button',disabled:Boolean(busy),
                  'data-testid':'agy-mac-launcher-remove',
                  onClick:()=>{void handleRemove();}
                },busy==='remove'?text('删除中…','Deleting…'):text('删除启动图标','Delete launcher app'))),
          h(Uy,{
            variant:'ghost',size:'sm',type:'button',
            'data-testid':'agy-mac-launcher-copy-cli',
            'data-pt-tip':cliCommand,
            'data-pt-tip-mono':'true',
            onClick:()=>{void handleCopyCli();}
          },copied?text('已复制命令','Command copied'):text('复制直启命令','Copy launch command')))
      });
    }
    const ResetSectionIcon=()=>h('svg',{width:13,height:13,viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:'1.55',strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:'M3.25 6.25A5.25 5.25 0 1 1 3.7 11'}),h('path',{d:'M2.75 3.25v3h3'}));
    function Settings(){
      useData();
      useQuickBadgePrefs();
      const options=env.options();
      const [configBusy,setConfigBusy]=R.useState(false),[configStatus,setConfigStatus]=R.useState(null);
      const [clearCacheBusy,setClearCacheBusy]=R.useState(false),[clearCacheFeedback,setClearCacheFeedback]=R.useState(null);
      const [activeCat,setActiveCatState]=R.useState(readSavedUiKey('agy_powertools_settings_cat',SETTINGS_CATS,'general')),[searchQuery,setSearchQuery]=R.useState('');
      const categoryIndicator=useTabIndicator(options.enabled?activeCat:'');
      const selectCat=nextCat=>{setActiveCatState(nextCat);writeSavedUiKey('agy_powertools_settings_cat',nextCat);};
      const searchRef=R.useRef?.(null);
      const settingsPane=R.useRef?.(null);
      const settingsId=R.useId?.()||'agy-settings';
      const changeSearch=query=>{
        setSearchQuery(query);
        const pane=settingsPane?.current;
        if(pane)pane.scrollTop=0;
        const outerPane=pane?.closest('.pt-content,.pt-qp-scroll');
        if(outerPane)outerPane.scrollTop=0;
      };
      const clearSearch=()=>{changeSearch('');searchRef?.current?.focus?.();};
      const activateCategory=id=>switchTabContent(settingsPane?.current,()=>{
        selectCat(id);changeSearch('');
      },tabDirection(SETTINGS_CATS,activeCat,id));
      const importInputRef=R.useRef?R.useRef(null):R.useState(()=>({current:null}))[0];
      const handleExport=async()=>{
        if(configBusy||typeof env.exportSettings!=='function')return;
        setConfigBusy(true);
        try{
          const res=await env.exportSettings();
          setConfigStatus({kind:'exported'});
        }catch(error){
          setConfigStatus({kind:'error',action:'export',detail:error?.message||''});
        }finally{
          setConfigBusy(false);
        }
      };
      const handleImportFile=async e=>{
        const input=e?.target||importInputRef.current;
        const file=input?.files?.[0];
        if(input&&'value'in input)try{input.value='';}catch{}
        if(!file||configBusy||typeof env.importSettings!=='function')return;
        if(typeof file.size==='number'&&file.size>128*1024){
          setConfigStatus({kind:'error',action:'import',detailCode:'too-large'});
          return;
        }
        setConfigBusy(true);
        try{
          const rawText=typeof file.text==='function'
            ?await file.text()
            :await new Promise((resolve,reject)=>{
              const reader=new FileReader();
              reader.onload=()=>resolve(String(reader.result||''));
              reader.onerror=()=>reject(reader.error||new Error('Read failed'));
              reader.readAsText(file);
            });
          const res=await env.importSettings(rawText);
          setConfigStatus({
            kind:'imported',
            appliedCount:Number(res?.appliedCount)||0,
            missingFont:typeof res?.missingFont==='string'?res.missingFont:''
          });
        }catch(error){
          setConfigStatus({kind:'error',action:'import',detailCode:typeof error?.code==='string'?error.code:'',detail:error?.message||''});
        }finally{
          setConfigBusy(false);
        }
      };
      const importErrorText=code=>{
        switch(code){
          case 'empty-file':return text('配置文件内容为空','Settings file is empty');
          case 'too-large':return text('配置文件过大，最大支持 128 KB','Settings file is too large (max 128 KB)');
          case 'invalid-json':return text('配置文件 JSON 格式无效','Invalid JSON in settings file');
          case 'invalid-data':return text('配置数据格式无效','Invalid settings data format');
          case 'invalid-format':return text('不支持的配置文件格式','Unsupported settings file format');
          case 'unsupported-version':return text('不支持的配置文件版本','Unsupported settings file version');
          case 'missing-settings':return text('配置文件缺少有效的设置项','Settings file is missing a valid settings object');
          case 'no-applicable-settings':return text('未找到可应用的有效设置项','No applicable settings found in file');
          default:return '';
        }
      };
      const renderConfigStatus=()=>{
        if(!configStatus)return null;
        const sep=options.language?.startsWith('zh-')?'；':'; ';
        let message='';
        if(configStatus.kind==='exported'){
          const parts=[text('已导出配置','Settings exported')];
          message=parts.join(sep);
        }else if(configStatus.kind==='imported'){
          const parts=[`${text('已导入配置','Settings imported')} (${text('已应用','Applied')}: ${configStatus.appliedCount})`];
          if(configStatus.missingFont)parts.push(`${text('本机未安装字体已重置为默认','Unavailable font reset to default')}: ${configStatus.missingFont}`);
          message=parts.join(sep);
        }else if(configStatus.kind==='error'){
          const prefix=configStatus.action==='export'?text('导出失败','Export failed'):text('导入失败','Import failed');
          const detail=importErrorText(configStatus.detailCode)||(options.language==='zh-TW'?toTw(configStatus.detail||''):(configStatus.detail||''));
          message=detail?`${prefix}: ${detail}`:prefix;
        }
        if(!message)return null;
        const isErr=configStatus.kind==='error';
        return h('div',{
          className:isErr?'pt-about-sub':'pt-muted',
          'data-tone':isErr?'error':undefined,
          role:isErr?'alert':'status',
          'data-testid':'agy-settings-transfer-status',
          style:{paddingTop:4}
        },message);
      };
      const withBetaBadge=titleText=>h('span',{className:'pt-title-with-beta'},titleText,h('span',{className:'pt-inline-beta','data-testid':'agy-inline-beta-tag'},'(Beta)'));
      const toggle=(key,label,description,labelNode)=>{
        const lbl=t(label);
        return h(UP,{key,label:labelNode||lbl,description,descriptionId:description?`agy-setting-description-${key}`:undefined,'data-testid':`agy-setting-row-${key}`,rightElement:h(XP,{checked:options[key],onCheckedChange:value=>{void env.change({[key]:value});},'aria-label':lbl,'aria-describedby':description?`agy-setting-description-${key}`:undefined,'data-testid':`agy-setting-${key}`})});
      };
      const subToggle=(key,label,description,divided=false)=>{
        const lbl=t(label),descId=description?`agy-setting-description-${key}`:undefined;
        return h('div',{key,className:divided?'pt-bubble-head pt-beam-subrow pt-sub-toggle-row':'pt-bubble-head pt-sub-toggle-row','data-testid':`agy-setting-row-${key}`},
          h('div',{className:'pt-bubble-meta'},
            h('div',{className:'pt-bubble-title'},lbl),
            description&&h('div',{className:'pt-muted',id:descId},description)),
          h(XP,{checked:Boolean(options[key]),onCheckedChange:value=>{void env.change({[key]:value});},'aria-label':lbl,'aria-describedby':descId,'data-testid':`agy-setting-${key}`}));
      };
      const subDrawer=(key,testId,label,description,rightEl)=>h('div',{key,className:'pt-bubble-panel','data-testid':testId},
        h('div',{className:'pt-bubble-head pt-sub-toggle-row'},
          h('div',{className:'pt-bubble-meta'},
            h('div',{className:'pt-bubble-title'},label),
            description&&h('div',{className:'pt-muted'},description)),
          rightEl));
      const enabledRow=toggle('enabled',text('启用 Powertools','Enable Powertools'),text('关闭后暂停所有增强，保留当前设置。','Turn off enhancements and keep your settings.'));
      if(!options.enabled){
        return h('div',{className:'pt-stack'},
          env.settingsError()&&h('div',{role:'alert'},env.settingsError()),
          h(TP,null,enabledRow));
      }
      const isMac=env.platform?env.platform==='darwin':(typeof navigator==='object'&&/Mac/i.test(navigator.platform||navigator.userAgent||''));
      const settingsCategories=[
        ['general',text('常规与外观','General')],
        ['layout',text('侧栏与布局','Sidebar & layout')],
        ['features',text('统计与增强','Stats & Chat')],
        ['system',text('系统与维护','System')]
      ];
      const sections=[
        {
          id:'general-main',
          category:'general',
          title:text('常规与外观','General'),
          bareInTab:true,
          items:[
            {
              id:'enabled',
              search:[text('启用 Powertools','Enable Powertools'),text('关闭后暂停所有增强，保留当前设置。','Turn off enhancements and keep your settings.'),'Enable Powertools','powertools','enable','disable','启用','开关'],
              render:()=>[enabledRow]
            },
            {
              id:'language',
              search:[t('语言'),text('切换插件面板与客户端常用原生菜单的显示语言。','Switch display language for Powertools and common native UI menus.'),'Language','language','locale','i18n','语言','中文','英文'],
              render:()=>[h(UP,{key:'language',label:t('语言'),description:text('切换插件面板与客户端常用原生菜单的显示语言。','Switch display language for Powertools and common native UI menus.'),'data-testid':'agy-setting-row-language',rightElement:h(Select,{value:options.language,onChange:language=>{void env.change({language});},label:'语言',testId:'agy-language-select',items:Object.entries(globalThis.__agyLanguages || {'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English'})})})]
            },
            {
              id:'localizeHostUi',
              search:[text('翻译 Antigravity 原生界面','Localize Antigravity native UI'),text('默认开启。关闭后保持 Antigravity 原生界面为英文，仅将所选语言应用于 Powertools 自身界面。','On by default. Turn off to keep Antigravity native UI in English and apply the selected language only to Powertools itself.'),'Localize Antigravity native UI','localizeHostUi','host','native','language','i18n','english','翻译','翻譯','汉化','漢化','原生界面','原生介面','英文','界面语言'],
              render:()=>[toggle('localizeHostUi',text('翻译 Antigravity 原生界面','Localize Antigravity native UI'),text('默认开启。关闭后保持 Antigravity 原生界面为英文，仅将所选语言应用于 Powertools 自身界面。','On by default. Turn off to keep Antigravity native UI in English and apply the selected language only to Powertools itself.'))]
            },
            {
              id:'customFont',
              search:[text('本地字体','Local font'),text('替换界面、代码块与代码预览字体及字重。','Set the font family and weight for UI, code blocks, and previews.'),'Local font','font','weight','typeface','自定义字体','字体','字重'],
              render:()=>[h(CustomFontSetting,{key:'customFont'})]
            },
            {
              id:'compact',
              search:[t('紧凑排版'),text('收紧聊天行高、段落留白与工具行高，字号跟随客户端设置。','Tighten chat line height and block spacing while following client font size.'),'Compact layout','compact','spacing','紧凑','排版','行高'],
              render:()=>[toggle('compact','紧凑排版',text('收紧聊天行高、段落留白与工具行高，字号跟随客户端设置。','Tighten chat line height and block spacing while following client font size.'))]
            },
            {
              id:'titlebarQuickPanel',
              search:[text('标题栏快捷概览','Titlebar quick overview'),text('在右上角标题栏显示 Powertools 快捷入口，无需离开当前会话即可查看与管理。','Show a Powertools quick-overview button in the top-right titlebar without leaving your chat.'),text('快捷入口状态圆点提醒','Titlebar status dot alerts'),text('恢复提醒','Restore alerts'),'Titlebar quick overview','titlebar','quick','popover','alert','标题栏','快捷概览','浮窗','提醒'],
              render:()=>[
                toggle('titlebarQuickPanel',text('标题栏快捷概览','Titlebar quick overview'),text('在右上角标题栏显示 Powertools 快捷入口，无需离开当前会话即可查看与管理。','Show a Powertools quick-overview button in the top-right titlebar without leaving your chat.')),
                options.titlebarQuickPanel&&quickBadgeMuted&&subDrawer('quickBadgeMuted','agy-setting-row-quickBadgeMuted',text('快捷入口状态圆点提醒','Titlebar status dot alerts'),text('已设为不再提醒，低额度时不再显示圆点与浮卡提示。','Muted. Status dot and first-time alert callout are hidden for low quota.'),h(Uy,{variant:'secondary',size:'sm',type:'button','data-testid':'agy-quick-badge-unmute',onClick:()=>{setQuickBadgeMuted(false);setQuickBadgeAck('');}},text('恢复提醒','Restore alerts')))
              ]
            }
          ]
        },
        {
          id:'beams-sidebar',
          category:'layout',
          title:text('侧栏与布局','Sidebar & layout'),
          resetKeys:['sidebarProjectLimit','keepTurnOutline','keepOverviewOpen','pinOverview','composerHideVoiceButton'],
          items:[
            {
              id:'sidebarProjectLimit',
              search:[text('项目默认显示会话数','Conversations per project'),text('控制侧栏每个项目默认展示的会话数量，超出部分收起至“查看全部”。','Number of conversations shown per project in the sidebar before collapsing into "See all".'),'Conversations per project','sidebar','project','limit','侧栏','项目','会话数'],
              render:()=>[h(UP,{key:'sidebarProjectLimit',label:text('项目默认显示会话数','Conversations per project'),description:text('控制侧栏每个项目默认展示的会话数量，超出部分收起至“查看全部”。','Number of conversations shown per project in the sidebar before collapsing into "See all".'),'data-testid':'agy-setting-row-sidebarProjectLimit',rightElement:h(Select,{value:options.sidebarProjectLimit,onChange:limit=>{void env.change({sidebarProjectLimit:Number(limit)});},label:text('项目默认显示会话数','Conversations per project'),testId:'agy-sidebar-project-limit',items:[[0,text('默认 (6)','Default (6)')],[1,text('1 条','1')],[2,text('2 条','2')],[3,text('3 条','3')],[4,text('4 条','4')],[5,text('5 条','5')],[10,text('10 条','10')],[-1,text('全部展开','Show all')]]})})]
            },
            {
              id:'keepTurnOutline',
              search:[text('始终显示会话目录','Always show conversation outline'),text('在多轮对话左侧常驻显示轮次快速跳转目录。','Keep the turn navigation rail visible in multi-turn chats.'),'Always show conversation outline','outline','toc','目录','会话目录','轮次'],
              render:()=>[toggle('keepTurnOutline',text('始终显示会话目录','Always show conversation outline'),text('在多轮对话左侧常驻显示轮次快速跳转目录。','Keep the turn navigation rail visible in multi-turn chats.'))]
            },
            {
              id:'keepOverviewOpen',
              search:[text('切换会话时保持概览','Keep Overview open when switching chats'),text('切换不同会话时保留右侧概览面板的展开状态。','Preserve the right Overview panel state across chats.'),'Keep Overview open when switching chats','overview','panel','概览','切换会话'],
              render:()=>[toggle('keepOverviewOpen',text('切换会话时保持概览','Keep Overview open when switching chats'),text('切换不同会话时保留右侧概览面板的展开状态。','Preserve the right Overview panel state across chats.'))]
            },
            {
              id:'pinOverview',
              search:[text('窄窗口固定概览面板','Pin Overview in narrow windows'),text('默认关闭。开启后在窗口缩窄时保持右侧概览侧停不自动隐藏，也可点概览右上角图钉快速切换。','Disabled by default. Keeps the right Overview panel docked when the window narrows; also toggleable via the pin icon in Overview.'),'Pin Overview in narrow windows','pin','overview','narrow','dock','固定','概览','窄窗口','图钉'],
              render:()=>[toggle('pinOverview',text('窄窗口固定概览面板','Pin Overview in narrow windows'),text('默认关闭。开启后在窗口缩窄时保持右侧概览侧停不自动隐藏，也可点概览右上角图钉快速切换。','Disabled by default. Keeps the right Overview panel docked when the window narrows; also toggleable via the pin icon in Overview.'))]
            },
            {
              id:'composerHideVoiceButton',
              search:[text('隐藏输入框语音模式按钮','Hide composer voice mode button'),text('默认关闭。隐藏对话输入框右下角的黑色语音模式按钮（语音通话进行中不受影响）。','Off by default. Hide the dark Voice mode pill button in the composer (active voice sessions remain visible).'),'Hide composer voice mode button','composerHideVoiceButton','voice','live','pill','composer','语音','语音模式','隐藏','输入框','按钮'],
              render:()=>[toggle('composerHideVoiceButton',text('隐藏输入框语音模式按钮','Hide composer voice mode button'),text('默认关闭。隐藏对话输入框右下角的黑色语音模式按钮（语音通话进行中不受影响）。','Off by default. Hide the dark Voice mode pill button in the composer (active voice sessions remain visible).'))]
            }
          ]
        },
        {
          id:'features-telemetry',
          category:'features',
          title:text('统计与进度','Telemetry & progress'),
          resetKeys:['hideClaudeQuota','includeCliUsage','includeExternalAcp','includeT3Acp','includeOrcaAcp','extraAcpDirs','disabledAcpSourceIds','tokenUnit','contextRing','speedStats','composerIndicatorTone','composerIndicatorCompact','progress','overviewQuota','overviewCodexQuota','composerQuota','composerQuotaWindow','timing','toolDetails','turnMeta'],
          items:[
            {
              id:'hideClaudeQuota',
              search:[text('隐藏 Claude / GPT 额度条','Hide Claude / GPT quota'),text('隐藏额度面板与概览中的 Claude / GPT 额度条，仅保留 Gemini 额度。','Hide Claude / GPT quota bars across quota panels and Overview, keeping only Gemini quota.'),'Hide Claude / GPT quota','Gemini only','claude','gpt','gemini','quota','5h','weekly','仅 Gemini','隐藏','额度','额度条','周额度'],
              render:()=>[toggle('hideClaudeQuota',text('隐藏 Claude / GPT 额度条','Hide Claude / GPT quota'),text('隐藏额度面板与概览中的 Claude / GPT 额度条，仅保留 Gemini 额度。','Hide Claude / GPT quota bars across quota panels and Overview, keeping only Gemini quota.'))]
            },
            {
              id:'extraUsageSources',
              search:[
                text('合并统计其他来源用量','Merge extra usage sources'),
                text('统一管理桌面端之外的本机用量来源，按需并入用量统计与请求事件。','Manage extra local usage sources outside the desktop app and merge them into Usage and Request Events.'),
                text('合并统计 Antigravity CLI 用量','Merge Antigravity CLI usage'),
                text('默认开启。桌面端与 agy CLI 默认共用同一 Google 账号配额，建议仅在两端登录不同账号时关闭。','Enabled by default. Desktop and agy CLI share the same Google account quota; turn off only if they use different accounts.'),
                'Merge extra usage sources','Merge Antigravity CLI usage','Merge external Antigravity ACP usage',
                'agy','cli','agy-cli','terminal','t3','t3 code','orca','orca acp','acp','antigravity-acp','zed','opencode','auto-discovery','自动发现','usage','quota','source','来源','其他来源','合并','终端','命令行','用量','配额','额度'
              ],
              render:()=>{
                const enabledCount=options.includeCliUsage!==false?1:0;
                return [
                  h(UP,{
                    key:'extraUsageSources-head',
                    label:text('合并统计其他来源用量','Merge extra usage sources'),
                    description:text('统一管理桌面端之外的本机用量来源，按需并入用量统计与请求事件。','Manage extra local usage sources outside the desktop app and merge them into Usage and Request Events.'),
                    'data-testid':'agy-setting-row-extraUsageSources',
                    rightElement:h('span',{className:'pt-extra-src-badge','data-testid':'agy-extra-sources-count'},`${enabledCount} / 1`)
                  }),
                  h('div',{key:'extraUsageSources-panel',className:'pt-bubble-panel','data-testid':'agy-extra-usage-sources-panel'},
                    subToggle(
                      'includeCliUsage',
                      text('合并统计 Antigravity CLI 用量','Merge Antigravity CLI usage'),
                      text('默认开启。桌面端与 agy CLI 默认共用同一 Google 账号配额，建议仅在两端登录不同账号时关闭。','Enabled by default. Desktop and agy CLI share the same Google account quota; turn off only if they use different accounts.')
                    )
                  )
                ];
              }
            },
            {
              id:'tokenUnit',
              search:[text('Token 计数单位','Token unit'),text('切换 Token 与请求计数的缩写单位，支持国际 K / M / B 或中文万 / 亿。','Choose abbreviated units for token and request counts: international K / M / B or Chinese Wan / Yi.'),text('K / M / B（国际通用）','K / M / B (International)'),text('万 / 亿（中文计数）','Wan / Yi (Chinese)'),'Token unit','token','unit','compact','wan','yi','单位','计数','万','亿'],
              render:()=>[h(UP,{key:'tokenUnit',label:text('Token 计数单位','Token unit'),description:text('切换 Token 与请求计数的缩写单位，支持国际 K / M / B 或中文万 / 亿。','Choose abbreviated units for token and request counts: international K / M / B or Chinese Wan / Yi.'),'data-testid':'agy-setting-row-tokenUnit',rightElement:h(Select,{value:options.tokenUnit==='zh'?'zh':'compact',onChange:tokenUnit=>{void env.change({tokenUnit});},label:text('Token 计数单位','Token unit'),testId:'agy-token-unit-select',items:[['compact',text('K / M / B（国际通用）','K / M / B (International)')],['zh',text('万 / 亿（中文计数）','Wan / Yi (Chinese)')]]})})]
            },
            {
              id:'contextRing',
              search:[t('上下文圆环'),text('在输入框模型选择器旁显示上下文占用圆环与拆解浮窗。','Show the context usage ring and breakdown popover in the composer.'),'Context ring','context','ring','token','上下文','圆环'],
              render:()=>[toggle('contextRing','上下文圆环',text('在输入框模型选择器旁显示上下文占用圆环与拆解浮窗。','Show the context usage ring and breakdown popover in the composer.'))]
            },
            {
              id:'speedStats',
              search:[text('速度与统计','Speed & statistics'),text('在输入框旁显示生成速度码表，点击查看会话统计详情。','Show the generation speed dial in the composer and click for session telemetry.'),'Speed & statistics','speed','tps','stats','telemetry','速度','码表','统计'],
              render:()=>[toggle('speedStats',text('速度与统计','Speed & statistics'),text('在输入框旁显示生成速度码表，点击查看会话统计详情。','Show the generation speed dial in the composer and click for session telemetry.'))]
            },
            ...((options.contextRing||options.speedStats||options.composerQuota)?[{
              id:'composerIndicatorTone',
              search:[text('底栏指标样式','Composer indicator style'),text('切换上下文圆环、速度码表与额度指示器的配色风格；可开启仅显示图标隐藏内联数字。','Choose semantic colors or muted gray for composer indicators; enable Icon only to hide inline numbers.'),text('语义彩色','Semantic'),text('静谧灰','Muted gray'),text('仅显示图标','Icon only'),text('隐藏输入框底栏圆环、码表与额度的内联数字，仅保留极简图标，点击弹出完整明细。','Hide inline percentages and tok/s labels on composer indicators for a minimal icon-only footer; click to inspect details.'),'Composer indicator style','Semantic','Muted gray','Icon only','codex','muted','monochrome','gray','grey','icon','compact','composer','灰色','单色','静谧','图标','底栏','指标'],
              render:()=>{
                const curTone=options.composerIndicatorTone==='muted'?'muted':'semantic';
                return [h('div',{key:'composerIndicatorTone',className:'pt-bubble-panel','data-testid':'agy-setting-row-composerIndicatorTone'},
                  h('div',{className:'pt-bubble-head pt-sub-toggle-row'},
                    h('div',{className:'pt-bubble-meta'},
                      h('div',{className:'pt-bubble-title'},text('底栏指标样式','Composer indicator style')),
                      h('div',{className:'pt-muted'},text('切换上下文圆环、速度码表与额度指示器的配色风格；可开启仅显示图标隐藏内联数字。','Choose semantic colors or muted gray for composer indicators; enable Icon only to hide inline numbers.'))),
                    h(Select,{
                      value:curTone,
                      onChange:composerIndicatorTone=>{void env.change({composerIndicatorTone});},
                      label:text('底栏指标样式','Composer indicator style'),
                      testId:'agy-composer-tone-select',
                      items:[
                        ['semantic',text('语义彩色','Semantic')],
                        ['muted',text('静谧灰','Muted gray')]
                      ]
                    })),
                  subToggle('composerIndicatorCompact',text('仅显示图标','Icon only'),text('隐藏输入框底栏圆环、码表与额度的内联数字，仅保留极简图标，点击弹出完整明细。','Hide inline percentages and tok/s labels on composer indicators for a minimal icon-only footer; click to inspect details.'),true))];
              }
            }]:[]),
            {
              id:'progress',
              search:[t('任务进度'),text('在右侧概览面板展示任务清单、实时阶段与执行轨迹。','Show checklist progress, live phase, and activity trail in Overview.'),'Task progress','Show 3D status orb','progress','orb','3d','particle','canvas','gpu','checklist','trail','任务','进度','轨迹','状态球','粒子'],
              render:()=>[
                toggle('progress','任务进度',text('在右侧概览面板展示任务清单、实时阶段与执行轨迹。','Show checklist progress, live phase, and activity trail in Overview.')),
              ]
            },
            {
              id:'overviewQuota',
              search:[text('概览显示账号额度','Show quota in Overview'),text('默认关闭。开启后在右侧概览面板底部显示当前账号各模型组的 5 小时与周剩余额度。','Disabled by default. Shows active account 5-hour and weekly remaining quota in the Overview panel.'),'Show quota in Overview','overview','quota','概览','额度','5h','weekly'],
              render:()=>[toggle('overviewQuota',text('概览显示账号额度','Show quota in Overview'),text('默认关闭。开启后在右侧概览面板底部显示当前账号各模型组的 5 小时与周剩余额度。','Disabled by default. Shows active account 5-hour and weekly remaining quota in the Overview panel.'))
              ]
            },
            {
              id:'composerQuota',
              search:[text('输入框额度指示器','Composer quota indicator'),text('默认关闭。在输入框底栏上下文圆环旁显示当前模型剩余额度，点击展开完整限额。','Disabled by default. Shows active model remaining quota beside the context ring; click for full limits.'),text('额度周期','Quota window'),text('选择输入框底栏额度指示器追踪的周期；自动模式取 5 小时与周限额中较低一项。','Choose which quota window the composer indicator tracks; Auto uses the lower of 5-hour and weekly limits.'),text('5 小时 + 周限额','5h + Weekly'),'Composer quota indicator','Quota window','composer','quota','window','ring','5h','weekly','both','同时','额度','输入框','指示器','底栏','周期'],
              render:()=>[
                toggle('composerQuota',text('输入框额度指示器','Composer quota indicator'),text('默认关闭。在输入框底栏上下文圆环旁显示当前模型剩余额度，点击展开完整限额。','Disabled by default. Shows active model remaining quota beside the context ring; click for full limits.')),
                options.composerQuota&&h('div',{key:'composerQuotaWindow',className:'pt-bubble-panel','data-testid':'agy-setting-row-composerQuotaWindow'},
                  h('div',{className:'pt-bubble-head pt-sub-toggle-row'},
                    h('div',{className:'pt-bubble-meta'},
                      h('div',{className:'pt-bubble-title'},text('额度周期','Quota window')),
                      h('div',{className:'pt-muted'},text('选择输入框底栏额度指示器追踪的周期；自动模式取 5 小时与周限额中较低一项。','Choose which quota window the composer indicator tracks; Auto uses the lower of 5-hour and weekly limits.'))),
                    h(Select,{value:options.composerQuotaWindow||'auto',onChange:composerQuotaWindow=>{void env.change({composerQuotaWindow});},label:text('额度周期','Quota window'),testId:'agy-composer-quota-window',items:[['auto',text('自动（较低项）','Auto (lower)')],['5h',text('5 小时限额','5-hour limit')],['weekly',text('周限额','Weekly limit')],['both',text('5 小时 + 周限额','5h + Weekly')]]})))
              ]
            },
            {
              id:'timing',
              search:[t('每轮用时'),text('在每轮已完成的回复顶部展示总耗时。','Display completion duration at the top of each finished turn.'),t('点击用时展开工具'),text('点击每轮用时标签展开或收起工具调用详情。','Click the turn duration label to expand or collapse tool details.'),'Turn duration','Expand tools from duration','timing','duration','tool','用时','耗时','工具','展开工具'],
              render:()=>[
                toggle('timing','每轮用时',text('在每轮已完成的回复顶部展示总耗时。','Display completion duration at the top of each finished turn.')),
                options.timing&&h('div',{key:'toolDetails-drawer',className:'pt-bubble-panel'},subToggle('toolDetails','点击用时展开工具',text('点击每轮用时标签展开或收起工具调用详情。','Click the turn duration label to expand or collapse tool details.')))
              ]
            },
            {
              id:'turnMeta',
              search:[text('每轮底栏统计','Turn footer telemetry'),text('在每条回复底部显示所用模型、缓存命中率与 Token，悬停查看明细。','Show per-turn model, cache hit rate, and tokens in each reply footer with hover breakdown.'),'Turn footer telemetry','turn','footer','cache','cost','底栏','统计','缓存','费用'],
              render:()=>[toggle('turnMeta',text('每轮底栏统计','Turn footer telemetry'),text('在每条回复底部显示所用模型、缓存命中率与 Token，悬停查看明细。','Show per-turn model, cache hit rate, and tokens in each reply footer with hover breakdown.'))]
            }
          ]
        },
        {
          id:'features-chat',
          category:'features',
          title:text('会话增强','Conversation enhancements'),
          resetKeys:['stageUpdates','efficientIO','autoExpandThinking','autoCollapseMcpTools','autoCollapseMcpMode','responseBranch','messageEdit','fileContextMenu','officePreview','localHtmlPreview','pasteCollapse','pasteCollapseThreshold'],
          items:[
            {
              id:'stageUpdates',
              search:[text('阶段汇报','Stage updates'),text('类 Codex，Agent 在工作时会实时汇报当前进度。','Codex-style live progress updates while the agent is working.'),'Stage updates','stage','codex','progress','阶段','汇报'],
              render:()=>[toggle('stageUpdates',text('阶段汇报','Stage updates'),text('类 Codex，Agent 在工作时会实时汇报当前进度。','Codex-style live progress updates while the agent is working.'))]
            },
            {
              id:'efficientIO',
              search:[text('并行检索与读取','Parallel search & read'),text('引导 Agent 在同一轮合并搜索与读取相关文件，减少来回调用轮次、加快响应速度。','Guide the agent to batch file searches and reads in one turn to reduce round trips.'),'Parallel search & read','parallel','batch','io','并行','检索','读取'],
              render:()=>[toggle('efficientIO',text('并行检索与读取','Parallel search & read'),text('引导 Agent 在同一轮合并搜索与读取相关文件，减少来回调用轮次、加快响应速度。','Guide the agent to batch file searches and reads in one turn to reduce round trips.'))]
            },
            {
              id:'autoExpandThinking',
              search:[text('主对话思考块默认展开','Auto-expand thinking blocks'),text('默认关闭。开启后在主对话中保持思考块展开，思考完成后也不自动收起；手动收起后保持你的选择。','Disabled by default. Keeps thinking blocks expanded in the main conversation during and after generation unless you manually collapse them.'),'Auto-expand thinking blocks','thinking','expand','collapse','reasoning','思考','思考块','展开','默认展开'],
              render:()=>[toggle('autoExpandThinking',text('主对话思考块默认展开','Auto-expand thinking blocks'),text('默认关闭。开启后在主对话中保持思考块展开，思考完成后也不自动收起；手动收起后保持你的选择。','Disabled by default. Keeps thinking blocks expanded in the main conversation during and after generation unless you manually collapse them.'))]
            },
            {
              id:'autoCollapseMcpTools',
              search:[
                text('MCP 工具卡片完成后自动收起','Auto-collapse finished MCP tool cards'),
                text('默认关闭。开启后在所有 MCP 工具卡片（含第三方 MCP 与 Powertools 子智能体 MCP）执行完成后自动收起；运行中、等待确认、出错或手动展开的卡片不会收起。','Disabled by default. Automatically collapses all MCP tool cards (including third-party MCP and Powertools subagent MCP) after completion without collapsing running, waiting, errored, or manually expanded cards.'),
                text('收起时机','Collapse timing'),
                text('选择何时自动收起 MCP 工具卡片（等待确认、出错或手动展开的卡片始终不收起）。','Choose when to auto-collapse MCP tool cards (waiting, errored, or manually expanded cards are never collapsed).'),
                text('完成后自动收起','Collapse when finished'),
                text('默认立即收起','Collapse immediately'),
                'Auto-collapse finished MCP tool cards','mcp','tool','card','collapse','subagent','immediate','always','done','工具','卡片','收起','自动收起','立即收起','收起时机'
              ],
              render:()=>[
                toggle('autoCollapseMcpTools',text('MCP 工具卡片完成后自动收起','Auto-collapse finished MCP tool cards'),text('默认关闭。开启后在所有 MCP 工具卡片（含第三方 MCP 与 Powertools 子智能体 MCP）执行完成后自动收起；运行中、等待确认、出错或手动展开的卡片不会收起。','Disabled by default. Automatically collapses all MCP tool cards (including third-party MCP and Powertools subagent MCP) after completion without collapsing running, waiting, errored, or manually expanded cards.')),
                options.autoCollapseMcpTools&&subDrawer(
                  'autoCollapseMcpMode',
                  'agy-setting-row-autoCollapseMcpMode',
                  text('收起时机','Collapse timing'),
                  text('选择何时自动收起 MCP 工具卡片（等待确认、出错或手动展开的卡片始终不收起）。','Choose when to auto-collapse MCP tool cards (waiting, errored, or manually expanded cards are never collapsed).'),
                  h(Select,{
                    value:options.autoCollapseMcpMode==='always'?'always':'done',
                    onChange:autoCollapseMcpMode=>{void env.change({autoCollapseMcpMode});},
                    label:text('收起时机','Collapse timing'),
                    testId:'agy-setting-autoCollapseMcpMode',
                    items:[
                      ['done',text('完成后自动收起','Collapse when finished')],
                      ['always',text('默认立即收起','Collapse immediately')]
                    ]
                  })
                )
              ]
            },
            {
              id:'responseBranch',
              search:[text('分支会话功能','Conversation branching'),text('在侧栏菜单与每条回复底部提供「分支会话 (Powertools)」入口；兼容调用过子智能体的会话，并自动按序号重命名分支。','Adds "Fork conversation (Powertools)" to sidebar menus and reply footers; supports conversations with subagents and auto-numbers forked titles.'),'Conversation branching','branch','fork','分支','会话'],
              render:()=>[toggle('responseBranch',text('分支会话功能','Conversation branching'),text('在侧栏菜单与每条回复底部提供「分支会话 (Powertools)」入口；兼容调用过子智能体的会话，并自动按序号重命名分支。','Adds "Fork conversation (Powertools)" to sidebar menus and reply footers; supports conversations with subagents and auto-numbers forked titles.'))]
            },
            {
              id:'messageEdit',
              search:[text('消息编辑功能','Message editing'),text('在已发消息原位打开原生输入框，修改并重新生成回答。','Edit sent messages in place using the native composer and regenerate replies.'),'Message editing','edit','message','消息','编辑'],
              render:()=>[toggle('messageEdit',text('消息编辑功能','Message editing'),text('在已发消息原位打开原生输入框，修改并重新生成回答。','Edit sent messages in place using the native composer and regenerate replies.'))]
            },
            {
              id:'fileContextMenu',
              search:[text('文件右键菜单','File context menu'),text('右键文件链接或文件树可按本机应用打开（含行号）、引用、定位或复制路径。','Right-click file links or the Files tree to open in local apps (with line jump), attach, reveal, or copy path.'),'File context menu','file','context','menu','path','文件','右键','菜单','路径'],
              render:()=>[toggle('fileContextMenu',text('文件右键菜单','File context menu'),text('右键文件链接或文件树可按本机应用打开（含行号）、引用、定位或复制路径。','Right-click file links or the Files tree to open in local apps (with line jump), attach, reveal, or copy path.'))]
            },
            {
              id:'officePreview',
              search:[text('Office 文档预览','Office preview'),text('在 Antigravity 文件标签页中预览表格（.xlsx、.csv、.tsv）和 Word 文档（.docx）。','Preview spreadsheets (.xlsx, .csv, .tsv) and Word documents (.docx) in Antigravity file tabs.'),'Office preview','excel','word','xlsx','csv','tsv','docx','beta','Beta','Advanced','表格','文档','预览'],
              render:()=>[toggle('officePreview',text('Office 文档预览','Office preview'),text('在 Antigravity 文件标签页中预览表格（.xlsx、.csv、.tsv）和 Word 文档（.docx）。','Preview spreadsheets (.xlsx, .csv, .tsv) and Word documents (.docx) in Antigravity file tabs.'),withBetaBadge(text('Office 文档预览','Office preview')))]
            },
            {
              id:'localHtmlPreview',
              search:[text('内置浏览器本地 HTML 预览','Local HTML preview in built-in browser'),'Local HTML preview in built-in browser','htm','内置浏览器','本地','预览'],
              render:()=>[toggle('localHtmlPreview',text('内置浏览器本地 HTML 预览','Local HTML preview in built-in browser'),text('默认关闭。开启后在内置浏览器地址栏旁与 .html 文件右键菜单新增按钮，通过带随机令牌的本地回环地址安全预览本机 HTML（支持任意路径及同目录资源）。','Disabled by default. Adds a button beside the built-in browser address bar and in .html file context menus to preview local HTML files over a token-scoped loopback URL.'),withBetaBadge(text('内置浏览器本地 HTML 预览','Local HTML preview in built-in browser')))]
            },
            {
              id:'pasteCollapse',
              search:[text('粘贴长文本自动转为附件','Auto-attach long pasted text'),text('默认关闭。长纯文本会转为 .txt 附件。超过 1 MiB 的文本保存在 PowerTools 本地数据目录，并以文件引用插入（上限 32 MiB）。','Disabled by default. Long plain text is converted to a .txt attachment. Text larger than 1 MiB is saved in the local PowerTools data directory and inserted as a file reference (up to 32 MiB).'),text('触发阈值','Threshold'),text('粘贴纯文本达到该字符数时自动转为 .txt 附件。','Convert pasted plain text to a .txt attachment at or above this character count.'),'Auto-attach long pasted text','paste','collapse','attach','txt','threshold','长文本','粘贴','附件','阈值'],
              render:()=>{
                const curThreshold=Number.isFinite(Number(options.pasteCollapseThreshold))?Math.min(100000,Math.max(200,Math.round(Number(options.pasteCollapseThreshold)))):2000;
                const presetItems=[
                  ['1000',text('1000 字符','1,000 chars')],
                  ['2000',text('2000 字符','2,000 chars')],
                  ['4000',text('4000 字符','4,000 chars')],
                  ['8000',text('8000 字符','8,000 chars')]
                ];
                if(!presetItems.some(([k])=>Number(k)===curThreshold)){
                  presetItems.push([String(curThreshold),String(curThreshold)]);
                }
                return [
                  toggle('pasteCollapse',text('粘贴长文本自动转为附件','Auto-attach long pasted text'),text('默认关闭。长纯文本会转为 .txt 附件。超过 1 MiB 的文本保存在 PowerTools 本地数据目录，并以文件引用插入（上限 32 MiB）。','Disabled by default. Long plain text is converted to a .txt attachment. Text larger than 1 MiB is saved in the local PowerTools data directory and inserted as a file reference (up to 32 MiB).')),
                  options.pasteCollapse&&subDrawer(
                    'pasteCollapseThreshold',
                    'agy-setting-row-pasteCollapseThreshold',
                    text('触发阈值','Threshold'),
                    text('粘贴纯文本达到该字符数时自动转为 .txt 附件。','Convert pasted plain text to a .txt attachment at or above this character count.'),
                    h(Select,{
                      value:String(curThreshold),
                      onChange:val=>{void env.change({pasteCollapseThreshold:Number(val)});},
                      label:text('触发阈值','Threshold'),
                      testId:'agy-setting-pasteCollapseThreshold',
                      items:presetItems
                    })
                  )
                ];
              }
            },
          ]
        },
        ...(isMac?[{
          id:'system-macos',
          category:'system',
          title:text('macOS 启动','macOS launch'),
          resetKeys:['macAutoRelaunch'],
          items:[
            {
              id:'macAutoRelaunch',
              search:[text('冷启动自动重启启用（macOS）','Auto-relaunch on cold start (macOS)'),text('无调试端口冷启动时自动带参数重启一次以启用插件（含防循环保护）；关闭后可在插件面板手动重启。','Automatically relaunch once with the debug flag on cold start (with loop protection); turn off to relaunch manually.'),'Auto-relaunch on cold start (macOS)','mac','macos','relaunch','cold start','重启','冷启动'],
              render:()=>[toggle('macAutoRelaunch',text('冷启动自动重启启用（macOS）','Auto-relaunch on cold start (macOS)'),text('无调试端口冷启动时自动带参数重启一次以启用插件（含防循环保护）；关闭后可在插件面板手动重启。','Automatically relaunch once with the debug flag on cold start (with loop protection); turn off to relaunch manually.'))]
            },
            {
              id:'macDirectLauncher',
              search:[text('macOS 一次直启图标','macOS direct-launch app'),text('在 ~/Applications 生成直启图标，从 Spotlight/Launchpad 一次直启（固定到 Dock 运行时会出现第二个原版图标，删除即可移除）。','Create ~/Applications/Antigravity (Powertools).app to launch from Spotlight or Launchpad in one step (Dock pinning shows a second running icon; delete to remove cleanly).'),'macOS direct-launch app','mac','macos','launcher','spotlight','launchpad','dock','icon','直启','图标','启动器'],
              render:()=>[h(MacDirectLauncherSetting,{key:'macDirectLauncher'})]
            }
          ]
        }]:[]),
        {
          id:'system-context',
          category:'system',
          title:text('上下文（实验性）','Context (Experimental)'),
          resetKeys:['contextLimit','sessionContextLimit'],
          items:[
            {
              id:'contextLimit',
              search:[text('上下文目标','Context target'),text('选择“默认”时不改动客户端原生配置；其余档位从下次请求起生效。','Default leaves native client settings untouched; other targets apply on the next request.'),'Context target','context','limit','256k','500k','1m','experimental','上下文','目标','上限'],
              render:()=>[h(UP,{key:'contextLimit',label:text('上下文目标','Context target'),description:text('选择“默认”时不改动客户端原生配置；其余档位从下次请求起生效。','Default leaves native client settings untouched; other targets apply on the next request.'),'data-testid':'agy-setting-row-contextLimit',rightElement:h(Select,{value:options.contextLimit,onChange:limit=>{void env.change({contextLimit:Number(limit)});},label:text('上下文目标','Context target'),testId:'agy-context-limit',items:[[0,text('默认','Default')],[256000,'256K'],[500000,'500K'],[1000000,'1M']]})})]
            },
            {
              id:'sessionContextLimit',
              search:[text('单会话上下文切换','Per-session context target'),text('在输入框上下文圆环浮窗中显示当前会话上限切换器，可单独覆盖全局目标且不影响后台任务。','Show a per-session context target switcher inside the composer context ring popover without affecting background tasks.'),'Per-session context target','session','context','limit','override','256k','500k','1m','单会话','上下文','切换','上限'],
              render:()=>[toggle('sessionContextLimit',text('单会话上下文切换','Per-session context target'),text('在输入框上下文圆环浮窗中显示当前会话上限切换器，可单独覆盖全局目标且不影响后台任务。','Show a per-session context target switcher inside the composer context ring popover without affecting background tasks.'))]
            },
            {
              id:'actualMaxTokens',
              search:[t('实际记录上限'),'Observed limit','context','max','tokens','实际记录上限','上下文'],
              render:()=>[h(UP,{key:'actualMaxTokens',label:t('实际记录上限'),'data-testid':'agy-setting-row-actualMaxTokens',rightElement:h('span',{className:'tabular-nums'},n(env.state()?.contextWindow.maxTokens))})]
            }
          ]
        },
        {
          id:'system-config',
          category:'system',
          title:text('配置与重置','Config & reset'),
          items:[
            {
              id:'configTransfer',
              search:[text('配置迁移与重置','Settings backup & reset'),text('导出或导入 JSON 配置文件，或将所有设置恢复默认值。','Export or import a JSON settings file, or restore all defaults.'),text('导出配置','Export settings'),text('导入配置','Import settings'),t('恢复默认设置'),'Settings backup & reset','export','import','reset','backup','json','导出','导入','重置','备份','恢复默认'],
              render:()=>[h(UP,{
                key:'configTransfer',
                label:text('配置迁移与重置','Settings backup & reset'),
                description:text('导出或导入 JSON 配置文件，或将所有设置恢复默认值。','Export or import a JSON settings file, or restore all defaults.'),
                'data-testid':'agy-setting-row-configTransfer',
                extraContent:renderConfigStatus(),
                rightElement:h('div',{className:'flex items-center justify-end gap-2 flex-wrap'},
                  h('input',{
                    ref:importInputRef,
                    type:'file',
                    accept:'.json,application/json',
                    'data-testid':'agy-import-settings-input',
                    style:{display:'none'},
                    onChange:handleImportFile
                  }),
                  h(Uy,{
                    variant:'secondary',
                    size:'sm',
                    type:'button',
                    disabled:configBusy,
                    'data-testid':'agy-export-settings-btn',
                    onClick:()=>{void handleExport();}
                  },text('导出配置','Export settings')),
                  h(Uy,{
                    variant:'secondary',
                    size:'sm',
                    type:'button',
                    disabled:configBusy,
                    'data-testid':'agy-import-settings-btn',
                    onClick:()=>{importInputRef.current?.click?.();}
                  },text('导入配置','Import settings')),
                  button('恢复默认设置',()=>{setConfigStatus(null);void (env.resetSettings ? env.resetSettings() : env.change(env.defaults));}))
              })]
            }
          ]
        }
      ];
      const trimmedQuery=searchQuery.trim();
      const queryTokens=trimmedQuery?trimmedQuery.toLowerCase().split(/\s+/).filter(Boolean):[];
      const matchesSearch=terms=>{
        const hay=terms.filter(Boolean).map(v=>{
          const s=String(v);
          return /[\u4e00-\u9fff]/.test(s)?`${s} ${toTw(s)}`:s;
        }).join(' ').toLowerCase();
        return queryTokens.every(tok=>hay.includes(tok));
      };
      const defaultsObj=env.defaults&&typeof env.defaults==='object'?env.defaults:{};
      const resetSectionTip=text('恢复该组默认设置','Reset section to defaults');
      const renderedSections=[];
      for(const sec of sections){
        if(!trimmedQuery&&sec.category!==activeCat)continue;
        if(sec.custom){
          if(!trimmedQuery||matchesSearch(sec.search))renderedSections.push(sec.render());
          continue;
        }
        const matched=trimmedQuery?sec.items.filter(it=>matchesSearch(it.search)):sec.items;
        if(!matched.length)continue;
        const rows=matched.flatMap(it=>it.render()).filter(Boolean);
        if(!rows.length)continue;
        if(!trimmedQuery&&sec.bareInTab){
          renderedSections.push(h(TP,{key:sec.id},...rows));
          continue;
        }
        const resetKeys=Array.isArray(sec.resetKeys)?sec.resetKeys.filter(k=>Object.hasOwn(defaultsObj,k)):[];
        const sameResetVal=(a,b)=>a===b||(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]));
        const sectionDirty=resetKeys.some(k=>!sameResetVal(options[k],defaultsObj[k]));
        const headerRight=resetKeys.length
          ?(sectionDirty?h('button',{
            type:'button',
            className:'pt-sec-reset',
            'aria-label':resetSectionTip,
            'data-pt-tip':resetSectionTip,
            'data-testid':`agy-section-reset-${sec.id}`,
            onClick:()=>{
              const patch={};
              for(const k of resetKeys)if(!sameResetVal(options[k],defaultsObj[k]))patch[k]=defaultsObj[k];
              if(Object.keys(patch).length)void env.change(patch);
            }
          },h(ResetSectionIcon)):h('span',{className:'pt-sec-reset-slot','aria-hidden':true}))
          :undefined;
        renderedSections.push(h(VP,{key:sec.id,title:t(sec.title),headerRight},h(TP,null,...rows)));
      }
      const navBar=h('div',{className:'pt-settings-nav','data-testid':'agy-settings-nav'},
        h('nav',{
          ref:categoryIndicator,
          className:'agy-pill pt-tabs pt-settings-tabs',
          role:'tablist',
          'aria-label':text('设置分类','Settings categories'),
          'data-testid':'agy-settings-categories'
        },...settingsCategories.map(([id,label],idx)=>h('button',{
          key:id,
          id:`${settingsId}-${id}`,
          type:'button',
          className:'agy-pill pt-tab',
          role:'tab',
          tabIndex:activeCat===id?0:-1,
          'aria-selected':activeCat===id,
          'aria-current':activeCat===id?'page':undefined,
          'aria-controls':`${settingsId}-panel`,
          'data-testid':`agy-settings-cat-${id}`,
          onClick:()=>activateCategory(id),
          onKeyDown:event=>navigateTabs(event,idx,settingsCategories,activateCategory)
        },label))),
        h('div',{className:'pt-search pt-settings-search'},
          icon('search',15,{'aria-hidden':true}),
          h('input',{
            ref:searchRef,
            type:'search',
            value:searchQuery,
            style:{outline:'none',boxShadow:'none',border:0,background:'transparent'},
            placeholder:text('搜索设置…','Search settings…'),
            'aria-label':text('搜索设置…','Search settings…'),
            'data-testid':'agy-settings-search',
            onChange:e=>changeSearch(e?.target?.value??''),
            onKeyDown:e=>{if(e.key==='Escape'&&searchQuery&&!e.nativeEvent?.isComposing){e.preventDefault();e.stopPropagation?.();clearSearch();}}
          }),
          searchQuery&&h('button',{
            type:'button',
            className:'pt-settings-search-clear',
            'aria-label':text('清除搜索','Clear search'),
            'data-testid':'agy-settings-search-clear',
            onClick:clearSearch
          },icon('close',14,{'aria-hidden':true}))));
      return h('div',{className:'pt-stack pt-settings'},
        env.settingsError()&&h('div',{role:'alert'},env.settingsError()),
        navBar,
        h('div',{
          ref:settingsPane,id:`${settingsId}-panel`,className:'pt-stack pt-settings-panel',
          role:trimmedQuery?undefined:'tabpanel','aria-labelledby':trimmedQuery?undefined:`${settingsId}-${activeCat}`
        },renderedSections.length?renderedSections:(h('div',{className:'pt-card pt-empty-state','data-testid':'agy-settings-search-empty'},
          h('span',{className:'pt-empty-icon','aria-hidden':true},icon('search',18)),
          h('strong',{role:'status'},text('未找到匹配的设置项','No matching settings')),
          h(Uy,{variant:'secondary',size:'sm',type:'button',
            'data-testid':'agy-settings-search-empty-clear',onClick:clearSearch
          },text('清除搜索','Clear search'))))));
    }
    function Page(){
      const opts=env.options(),enabled=opts.enabled;
      const [tab,setTab]=R.useState(()=>{
        const req=env.consumeRequestedTab?.()||'';
        return QUICK_TABS.includes(req)?req:readSavedUiKey('agy_powertools_page_tab',QUICK_TABS,'overview');
      }),[busy,setBusy]=R.useState(false),[error,setError]=R.useState('');
      const [viewMode,setViewMode]=R.useState('main');
      const [overviewState,setOverviewState]=R.useState(()=>createOverviewViewState(opts.overviewRange||'weeklyQuota'));
      const [drillFilter,setDrillFilter]=R.useState(null);
      const tracksDashboard=enabled&&viewMode==='main'&&['overview','requests','errors'].includes(tab);
      useScopedData(()=>{
        const options=env.options();
        const data=tab==='errors'?env.state():null;
        const caps=tracksDashboard?env.capabilities?.():null;
        const modelKey=Array.isArray(caps?.models)?caps.models.map(m=>`${m?.modelId||''}:${m?.label||''}`).join('|'):'';
        return [options.enabled,options.language,
          tracksDashboard?options:null,tracksDashboard?env.dashboard():null,
          tab==='overview'?env.account?.():null,tab==='overview'?env.accountFetchedAt?.():null,
          modelKey,caps?.email||'',
          data?.errors,data?.conversationId,data?.modelName];
      },[tab,tracksDashboard]);
      const navigation=typeof env.subscribe==='function'?R.useSyncExternalStore?.(env.subscribe,env.managementNavigationRevision||env.revision):0;
      const hasStickyFilter=Boolean(enabled&&viewMode!=='subagents'&&(tab==='overview'||tab==='requests'||tab==='errors'));
      const pageRef=R.useRef?R.useRef(null):R.useState(()=>({current:null}))[0];
      const headerWrapRef=R.useRef?R.useRef(null):R.useState(()=>({current:null}))[0];
      const contentRef=R.useRef?.(null);
      const applyTab=next=>{
        const resolved=QUICK_TABS.includes(next)?next:'overview';
        setViewMode('main');
        setTab(resolved);
        writeSavedUiKey('agy_powertools_page_tab',resolved);
        if(contentRef?.current)contentRef.current.scrollTop=0;
        pageRef.current?.toggleAttribute?.('data-scrolled',false);
        headerWrapRef.current?.toggleAttribute?.('data-scrolled',false);
      };
      const useLayout=R.useLayoutEffect||R.useEffect;
      useLayout(()=>observeResponsiveMotion(pageRef.current,PAGE_LAYOUT_BREAKPOINTS),[viewMode]);
      R.useEffect(()=>{
        const next=env.consumeRequestedTab?.();
        if(next)switchTabContent(contentRef?.current,()=>applyTab(next));
      },[navigation]);
      R.useEffect(()=>{
        const pageEl=pageRef.current,content=contentRef?.current;
        if(!pageEl||!content)return;
        const syncScrolled=()=>{
          const scrolled=content.scrollTop>4;
          pageEl.toggleAttribute?.('data-scrolled',scrolled);
          headerWrapRef.current?.toggleAttribute?.('data-scrolled',scrolled);
        };
        syncScrolled();
        content.addEventListener('scroll',syncScrolled,{passive:true});
        return()=>content.removeEventListener('scroll',syncScrolled);
      },[viewMode]);
      const pageTabs=[
        ['overview','概览'],
        ['requests','请求事件'],
        ['errors','错误事件'],
        ['quota','额度'],
        ['settings','设置']
      ];
      const pageTabIds=pageTabs.map(([id])=>id);
      const handleTabChange=nextTab=>{
        setDrillFilter(null);
        switchTabContent(contentRef?.current,()=>applyTab(nextTab),tabDirection(pageTabIds,tab,nextTab));
      };
      const handleDrillDown=next=>{
        const targetTab=next?.tab==='errors'?'errors':'requests';
        setDrillFilter({...next,tab:targetTab,seq:Date.now()+Math.random()});
        switchTabContent(contentRef?.current,()=>applyTab(targetTab),tabDirection(pageTabIds,tab,targetTab));
      };
      const load=async(force=false)=>{
        if(!enabled)return;
        if(force)setBusy(true);
        try{await env.loadDashboard(force);setError('');}
        catch(e){setError(e.message);}
        finally{if(force)setBusy(false);}
      };
      R.useEffect(()=>{
        const needsDashboard=tab==='overview'||tab==='requests'||tab==='errors';
        if(!enabled||!needsDashboard||viewMode==='subagents')return;
        let timer;
        const stop=()=>{
          if(timer===undefined)return;
          clearInterval(timer);
          timer=undefined;
        };
        const syncVisibility=()=>{
          if(document.hidden){stop();return;}
          if(timer!==undefined)return;
          void load();
          timer=setInterval(()=>{if(!document.hidden)void load();},15000);
        };
        document.addEventListener?.('visibilitychange',syncVisibility);
        syncVisibility();
        return()=>{
          document.removeEventListener?.('visibilitychange',syncVisibility);
          stop();
        };
      },[enabled,tab,viewMode]);
      const dashboard=env.dashboard();
      return h('div',{ref:pageRef,className:'pt-page','data-agy-management-page':'','data-testid':'agy-management-page','data-page-tab':enabled?tab:'settings','data-sticky-filter':hasStickyFilter?'true':undefined},
        h('div',{ref:headerWrapRef,className:'pt-header-wrap','data-testid':'agy-management-header'},
          h('header',{className:'pt-header'},h('h1',null,h('span',{className:'pt-heading-icon','aria-hidden':true},icon('tune',18)),'Powertools'),enabled&&h('div',{className:'pt-toolbar'},
            h(Tabs,{value:tab,onChange:handleTabChange,testId:'agy-page-tabs',items:pageTabs}),
            h(Refresh,{onClick:()=>{void load(true);},busy,testId:'agy-refresh-dashboard'})))),
        h('div',{ref:contentRef,className:'pt-content'},
          enabled&&error&&h('div',{role:'alert',className:'pt-alert text-error text-sm'},error),
          h('div',{className:'pt-body','data-wide':enabled&&(tab==='requests'||tab==='errors')?tab:undefined},
            !enabled?h(Settings)
              :tab==='overview'?h(Overview,{dashboard,viewState:overviewState,onViewStateChange:setOverviewState,onDrillDown:handleDrillDown})
              :tab==='requests'?h(EventTable,{key:drillFilter?.tab==='requests'&&drillFilter?.seq?`requests:${drillFilter.seq}`:'requests',dashboard,initialFilter:drillFilter?.tab==='requests'?drillFilter:null})
              :tab==='errors'?h(EventTable,{key:drillFilter?.tab==='errors'&&drillFilter?.seq?`errors:${drillFilter.seq}`:'errors',dashboard,errors:true,initialFilter:drillFilter?.tab==='errors'?drillFilter:null})
              :tab==='quota'?h(Quotas)
              :h(Settings))));
    }
    function QuickPopover(){
      useData();
      useQuickBadgePrefs();
      const opts=env.options?.()||{};
      const [open,setOpen]=R.useState(false);
      const [tab,setTabState]=R.useState(readSavedUiKey('agy_powertools_quick_tab',QUICK_TABS,'overview'));
      const [overviewState,setOverviewState]=R.useState(()=>createOverviewViewState(opts.overviewRange||'weeklyQuota'));
      const [drillFilter,setDrillFilter]=R.useState(null);
      const quickBody=R.useRef?.(null);
      const quickIndicator=useTabIndicator(open?tab:'');
      const [responsivePane,setResponsivePane]=R.useState(null);
      const useLayout=R.useLayoutEffect||R.useEffect;
      useLayout(()=>open?observeResponsiveMotion(responsivePane,QUICK_LAYOUT_BREAKPOINTS):undefined,[open,responsivePane]);
      const setTab=next=>switchTabContent(quickBody?.current,()=>{
        if(next===tab)return;
        setDrillFilter(null);
        if(quickBody?.current)quickBody.current.scrollTop=0;
        setTabState(next);
        writeSavedUiKey('agy_powertools_quick_tab',next);
      },tabDirection(QUICK_TABS,tab,next));
      const handleQuickDrillDown=next=>{
        const targetTab=next?.tab==='errors'?'errors':'requests';
        setDrillFilter({...next,tab:targetTab,seq:Date.now()+Math.random()});
        switchTabContent(quickBody?.current,()=>{
          if(quickBody?.current)quickBody.current.scrollTop=0;
          setTabState(targetTab);
          writeSavedUiKey('agy_powertools_quick_tab',targetTab);
        },tabDirection(QUICK_TABS,tab,targetTab));
      };
      const [refreshing,setRefreshing]=R.useState(false);
      const [loadMeta]=R.useState(()=>({at:0}));
      const [anchorBox]=R.useState(()=>({el:null}));
      const [popoverWidth,setPopoverWidth]=R.useState('');
      const [calloutPos,setCalloutPos]=R.useState(null);
      const [exitingAlert,setExitingAlert]=R.useState('');
      const [contentMounted,setContentMounted]=R.useState(false);
      const [exitTimerBox]=R.useState(()=>({id:0,kind:'',closeId:0}));
      const triggerTipId=R.useId();
      R.useEffect(()=>()=>{if(exitTimerBox.id){clearTimeout(exitTimerBox.id);exitTimerBox.id=0;}if(exitTimerBox.closeId){clearTimeout(exitTimerBox.closeId);exitTimerBox.closeId=0;}},[]);
      R.useEffect(()=>{
        if(!open)return;
        const timer=setInterval(()=>{
          loadMeta.at=Date.now();
          void Promise.resolve(env.loadDashboard?.(false)).catch(()=>{});
        },15000);
        return()=>clearInterval(timer);
      },[open]);
      const triggerLabel=text('Powertools 快捷概览','Powertools quick overview');
      const H=helpers();
      const readFrac=b=>{const raw=b?.remaining?.case==='remainingFraction'?b.remaining.value:b?.remainingFraction;return typeof raw==='number'&&Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):null;};
      const groupShort=g=>H?.quotaGroupMeta?.(g)?.compactName||(/argon/i.test(g?.displayName||'')?'Argon':/claude|gpt/i.test(g?.displayName||'')?'Claude/GPT':/gemini/i.test(g?.displayName||'')?'Gemini':(g?.displayName||'-'));
      const cap=env.capabilities?.()||{};
      const capEmail=String(cap.email||'').trim().toLowerCase();
      const activeAcct=H?.resolveCurrentAccount?H.resolveCurrentAccount(null,cap):null;
      const liveGroups=env.account?.()?.groups||[];
      const quotaGroups=liveGroups.length?liveGroups:(activeAcct?.groups||[]);
      let minQuotaPct=null;
      const lowQuotaItems=[];
      const alertParts=[];
      for(const group of quotaGroups){
        const gLabel=groupShort(group);
        const gKey=H?.quotaGroupMeta?.(group)?.key||gLabel.toLowerCase();
        for(const b of group?.buckets||[]){
          if(b?.disabled)continue;
          const frac=readFrac(b);
          if(frac!=null){
            const pct=Math.round(frac*100);
            if(minQuotaPct==null||pct<minQuotaPct)minQuotaPct=pct;
            if(pct<25){
              const isWeekly=b?.window==='weekly'||/weekly/i.test(b?.bucketId||'');
              const winLbl=isWeekly?text('周','Weekly'):'5h';
              const tier=pct<10?'critical':'warning';
              lowQuotaItems.push({pct,text:`${gLabel} ${winLbl} ${pct}%`});
              alertParts.push(`${gKey}:${isWeekly?'weekly':'5h'}:${tier}`);
            }
          }
        }
      }
      lowQuotaItems.sort((a,b)=>a.pct-b.pct);
      const alertTone=(minQuotaPct!=null&&minQuotaPct<10)?'critical':(minQuotaPct!=null&&minQuotaPct<25)?'warning':'';
      const triggerBadgeTone=alertTone;
      const acctScope=activeAcct?.id==='live-current'?activeAcct.email.trim().toLowerCase():(activeAcct?.id||capEmail||'active');
      const alertKey=alertParts.length?`${acctScope}|${[...new Set(alertParts)].sort().join('|')}`:'';
      R.useEffect(()=>{if(!alertKey&&quickBadgeAck)setQuickBadgeAck('');},[alertKey]);
      const badgeSuppressed=quickBadgeMuted||Boolean(alertKey&&quickBadgeAck===alertKey);
      const quickActive=Boolean(opts.enabled&&opts.titlebarQuickPanel);
      const showBadgeDot=Boolean(quickActive&&(alertTone&&!badgeSuppressed));
      const showAlertCallout=Boolean(quickActive&&alertTone&&!badgeSuppressed&&!open);
      const syncPopoverWidth=(rectArg,vwArg)=>{
        let rect=rectArg,vw=vwArg;
        if(!rect){
          const el=anchorBox.el;
          if(!el||el.isConnected===false)return;
          rect=el.getBoundingClientRect?.();
          if(!rect||(!rect.width&&!rect.height))return;
          vw=globalThis.innerWidth||document?.documentElement?.clientWidth||1280;
        }
        const leftAvail=Math.round(rect.right-12);
        const rightAvail=Math.round(vw-rect.left-12);
        const sideAvail=rect.right>=vw*0.5?leftAvail:Math.max(leftAvail,rightAvail);
        const maxPopW=Math.max(180,Math.min(Math.max(180,vw-24),sideAvail));
        setPopoverWidth(`${maxPopW}px`);
      };
      const usePositionEffect=typeof R.useLayoutEffect==='function'?R.useLayoutEffect:R.useEffect;
      usePositionEffect(()=>{
        const measurePopover=Boolean(quickActive&&open);
        if(!showAlertCallout)setCalloutPos(null);
        if(!showAlertCallout&&!measurePopover)return;
        let ro=null;
        let observedAnchor=null;
        let observedBar=null;
        let settleRaf1=0;
        let settleRaf2=0;
        function bindObservers(){
          if(typeof globalThis.ResizeObserver!=='function')return;
          const el=anchorBox.el;
          const bar=el?.closest?.('[class*="justify-between"]')||el?.closest?.('[data-testid="pane-titlebar-toolbar"]')||el?.parentElement?.parentElement||null;
          if(ro&&el===observedAnchor&&bar===observedBar)return;
          ro?.disconnect?.();
          ro=new globalThis.ResizeObserver(measure);
          observedAnchor=el;
          observedBar=bar;
          if(el)ro.observe(el);
          if(bar&&bar!==el)ro.observe(bar);
          if(document?.body)ro.observe(document.body);
        }
        function measure(){
          if(document?.hidden)return;
          bindObservers();
          const el=anchorBox.el;
          if(!el||el.isConnected===false)return;
          const rect=el.getBoundingClientRect?.();
          if(!rect||(!rect.width&&!rect.height))return;
          const vw=globalThis.innerWidth||document?.documentElement?.clientWidth||1280;
          if(measurePopover)syncPopoverWidth(rect,vw);
          if(!showAlertCallout)return;
          const cardW=Math.min(276,Math.max(180,vw-24));
          const toolbarEl=el.closest?.('[data-testid="pane-titlebar-toolbar"]')||null;
          let groupRight=rect.right;
          if(toolbarEl&&typeof toolbarEl.querySelectorAll==='function'){
            for(const b of toolbarEl.querySelectorAll('button')){
              const br=b?.getBoundingClientRect?.();
              if(br&&br.width>0&&br.right>groupRight&&br.right-rect.left<360)groupRight=br.right;
            }
          }else{
            const groupEl=el.parentElement?.parentElement||el.parentElement;
            const groupRect=groupEl?.getBoundingClientRect?.();
            if(groupRect&&groupRect.width>0&&groupRect.width<320&&groupRect.right>groupRight)groupRight=groupRect.right;
          }
          const cardRight=Math.min(vw-12,Math.max(rect.right,groupRight));
          const right=Math.max(12,Math.round(vw-cardRight));
          const btnCenter=rect.left+rect.width/2;
          const caretRight=Math.max(16,Math.min(cardW-16,Math.round(cardRight-btnCenter)));
          const top=Math.round(rect.bottom+10);
          setCalloutPos(prev=>prev&&prev.top===top&&prev.right===right&&prev.caretRight===caretRight?prev:{top,right,caretRight,settled:Boolean(prev?.settled)});
        }
        measure();
        const rafId=typeof globalThis.requestAnimationFrame==='function'?globalThis.requestAnimationFrame(measure):0;
        if(showAlertCallout&&typeof globalThis.requestAnimationFrame==='function'){
          settleRaf1=globalThis.requestAnimationFrame(()=>{
            settleRaf2=globalThis.requestAnimationFrame(()=>{
              setCalloutPos(prev=>prev&&!prev.settled?{...prev,settled:true}:prev);
            });
          });
        }
        const timerId=setTimeout(measure,180);
        timerId?.unref?.();
        let pollId=0;
        const syncPoll=()=>{
          const wantPoll=Boolean(showAlertCallout&&!document?.hidden&&typeof globalThis.window?.addEventListener==='function');
          if(wantPoll&&!pollId){
            pollId=setInterval(measure,250);
            pollId?.unref?.();
          }else if(!wantPoll&&pollId){
            clearInterval(pollId);
            pollId=0;
          }
        };
        const onVisibility=()=>{
          syncPoll();
          if(!document?.hidden)measure();
        };
        syncPoll();
        document?.addEventListener?.('visibilitychange',onVisibility);
        globalThis.window?.addEventListener?.('resize',measure);
        return()=>{
          if(rafId&&typeof globalThis.cancelAnimationFrame==='function')globalThis.cancelAnimationFrame(rafId);
          if(settleRaf1&&typeof globalThis.cancelAnimationFrame==='function')globalThis.cancelAnimationFrame(settleRaf1);
          if(settleRaf2&&typeof globalThis.cancelAnimationFrame==='function')globalThis.cancelAnimationFrame(settleRaf2);
          clearTimeout(timerId);
          if(pollId)clearInterval(pollId);
          ro?.disconnect?.();
          document?.removeEventListener?.('visibilitychange',onVisibility);
          globalThis.window?.removeEventListener?.('resize',measure);
        };
      },[showAlertCallout,quickActive,open]);
      if(!opts.enabled||!opts.titlebarQuickPanel)return null;
      const badgeReasons=[];
      for(const item of lowQuotaItems){
        const tone=item.pct<10?'critical':'warning';
        const prefix=item.pct<10?text('额度告急：','Critical quota: '):text('低额度：','Low quota: ');
        badgeReasons.push({tone,text:`${prefix}${item.text}`});
      }
      const triggerAriaLabel=badgeReasons.length
        ?(String(opts.language||'').startsWith('zh-')?`${triggerLabel}（${badgeReasons.map(r=>r.text).join('；')}）`:`${triggerLabel} (${badgeReasons.map(r=>r.text).join('; ')})`)
        :triggerLabel;
      const triggerTooltipContent=badgeReasons.length
        ?h('div',{className:'pt-qp-tip','data-testid':'agy-quick-trigger-tooltip'},
          h('div',{className:'pt-qp-tip-title'},triggerLabel),
          ...badgeReasons.map((r,idx)=>h('div',{key:idx,className:'pt-qp-tip-row','data-tone':r.tone},
            h('span',{className:'pt-qp-tip-dot','data-tone':r.tone,'aria-hidden':true}),
            h('span',null,r.text))))
        :triggerLabel;
      const commitDismiss=kind=>{
        setExitingAlert('');
        if(kind==='mute')setQuickBadgeMuted(true);
        else setQuickBadgeAck(alertKey);
      };
      const flushExit=()=>{
        if(!exitTimerBox.id)return;
        clearTimeout(exitTimerBox.id);
        exitTimerBox.id=0;
        const pendingKind=exitTimerBox.kind;
        exitTimerBox.kind='';
        if(pendingKind)commitDismiss(pendingKind);
      };
      const dismissAlert=kind=>{
        if(exitingAlert)return;
        const reduced=typeof globalThis.window?.matchMedia==='function'&&globalThis.window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if(!reduced&&anchorBox.el?.isConnected&&typeof globalThis.requestAnimationFrame==='function'){
          setExitingAlert(kind);
          exitTimerBox.kind=kind;
          exitTimerBox.id=setTimeout(()=>{
            exitTimerBox.id=0;
            exitTimerBox.kind='';
            commitDismiss(kind);
          },150);
          exitTimerBox.id?.unref?.();
        }else{
          commitDismiss(kind);
        }
      };
      const handleOpenChange=(next,details)=>{
        if(!next){
          const target=details?.event?.target;
          const insideMenu=Boolean(target?.closest?.('[role="menu"],[role="menuitem"],[role="menuitemradio"],[role="listbox"],[role="option"]'));
          const hasNestedOverlay=insideMenu||Boolean(typeof document?.querySelector==='function'&&document.querySelector('[data-testid="agy-date-range-popup"],[data-testid="agy-font-picker"]'));
          if(hasNestedOverlay){details?.cancel?.();return;}
        }
        if(next){
          if(exitTimerBox.closeId){clearTimeout(exitTimerBox.closeId);exitTimerBox.closeId=0;}
          if(exitTimerBox.id)flushExit();
          syncPopoverWidth();
          setContentMounted(true);
        }else if(open||contentMounted){
          if(exitTimerBox.closeId)clearTimeout(exitTimerBox.closeId);
          exitTimerBox.closeId=setTimeout(()=>{exitTimerBox.closeId=0;setContentMounted(false);},220);
          exitTimerBox.closeId?.unref?.();
        }
        setOpen(next);
        if(next){
          const nowMs=Date.now();
          if(!env.dashboard?.()||nowMs-loadMeta.at>30000){
            loadMeta.at=nowMs;
            void Promise.resolve(env.loadDashboard?.(false)).catch(()=>{});
          }
        }
      };
      const doRefresh=async()=>{
        if(refreshing)return;
        setRefreshing(true);
        loadMeta.at=Date.now();
        try{
          await Promise.resolve(env.loadDashboard?.(true)).catch(()=>{});
        }finally{setRefreshing(false);}
      };
      const openFull=()=>{if(exitTimerBox.closeId){clearTimeout(exitTimerBox.closeId);exitTimerBox.closeId=0;}setContentMounted(false);setOpen(false);env.openManagementTab?.(tab);};
      const tabItems=[
        ['overview',text('概览','Overview')],
        ['requests',text('请求事件','Requests')],
        ['errors',text('错误事件','Errors')],
        ['quota',text('额度','Quota')],
        ['settings',text('设置','Settings')]
      ];
      const renderContent=()=>{
        const dashboard=env.dashboard?.()||null;
        const body=tab==='overview'?h(Overview,{dashboard,viewState:overviewState,onViewStateChange:setOverviewState,onDrillDown:handleQuickDrillDown})
          :tab==='requests'?h(EventTable,{key:drillFilter?.tab==='requests'&&drillFilter?.seq?`qp-requests:${drillFilter.seq}`:'qp-requests',dashboard,initialFilter:drillFilter?.tab==='requests'?drillFilter:null})
          :tab==='errors'?h(EventTable,{key:drillFilter?.tab==='errors'&&drillFilter?.seq?`qp-errors:${drillFilter.seq}`:'qp-errors',dashboard,errors:true,initialFilter:drillFilter?.tab==='errors'?drillFilter:null})
          :tab==='quota'?h(Quotas)
          :h(Settings);
        return h('div',{ref:setResponsivePane,className:'pt-qp','data-agy-powertools-root':'quick-popover'},
          h('div',{className:'pt-qp-head'},
            h('div',{className:'pt-qp-brand'},
              icon('tune',16,{style:{flexShrink:0,color:'var(--primary)'}}),
              h('span',{className:'pt-qp-title'},'Powertools')),
            h('nav',{ref:quickIndicator,className:'pt-qp-tabs','aria-label':triggerLabel,'data-testid':'agy-quick-tabs'},
              ...tabItems.map(([key,label],index)=>h('button',{
                key,type:'button',className:'pt-qp-tab','aria-current':tab===key?'page':undefined,'data-testid':`agy-quick-tab-${key}`,
                onClick:()=>setTab(key),
                onKeyDown:event=>navigateTabs(event,index,tabItems,setTab)
              },label))),
            h('div',{className:'pt-qp-actions'},
              h(Uy,{variant:'ghost',size:'icon',type:'button',className:'h-7 w-7 rounded-md',disabled:refreshing,tooltip:t('刷新数据'),'aria-label':t('刷新数据'),'data-testid':'agy-quick-refresh',onClick:()=>{void doRefresh();}},
                icon('refresh',15,{className:refreshing?'pt-refresh-icon animate-spin':'pt-refresh-icon'})),
              h(Uy,{variant:'ghost',size:'icon',type:'button',className:'h-7 w-7 rounded-md',tooltip:text('打开完整页','Open full page'),'aria-label':text('打开完整页','Open full page'),'data-testid':'agy-quick-open-full',onClick:openFull},
                icon('open_in_new',14)))),
          h('div',{ref:quickBody,className:'pt-qp-scroll','data-testid':'agy-quick-body'},body));
      };
      const triggerButton=h(Uy,{
        variant:'ghost',size:'icon',type:'button',className:'h-7 w-7 rounded-lg pt-qp-trigger',
        'data-tooltip-id':triggerTipId,'aria-label':triggerAriaLabel,'aria-expanded':open,
        'data-testid':'agy-titlebar-quick-trigger',
        onClick:typeof HC==='function'?undefined:()=>handleOpenChange(!open)
      },icon('tune',16),showBadgeDot&&h('span',{className:'pt-qp-trigger-dot','data-tone':triggerBadgeTone,'data-state':exitingAlert?'exiting':undefined,'data-testid':'agy-quick-trigger-badge','aria-hidden':true}));
      const alertCalloutNode=showAlertCallout&&h('div',{
        role:'status',
        className:'pt-qp-alert-callout',
        'data-tone':triggerBadgeTone,
        'data-state':exitingAlert?'exiting':'open',
        'data-ready':calloutPos?.settled?'true':undefined,
        'data-testid':'agy-quick-alert-callout',
        style:{top:calloutPos?.top??72,right:calloutPos?.right??12,'--pt-caret-r':`${calloutPos?.caretRight??24}px`}
      },
        calloutPos?.caretRight!=null&&h('span',{className:'pt-qp-alert-caret','aria-hidden':true,style:{right:calloutPos.caretRight}}),
        h('div',{className:'pt-qp-alert-head'},
          h('span',{className:'pt-qp-tip-dot','data-tone':triggerBadgeTone,'aria-hidden':true}),
          h('span',null,text('Powertools 状态提醒','Powertools status alert'))),
        h('div',{className:'pt-qp-alert-list'},
          ...badgeReasons.map((r,idx)=>h('div',{key:idx,className:'pt-qp-tip-row','data-tone':r.tone},
            h('span',{className:'pt-qp-tip-dot','data-tone':r.tone,'aria-hidden':true}),
            h('span',null,r.text)))),
        h('div',{className:'pt-qp-alert-actions'},
          h(Uy,{variant:'ghost',size:'sm',type:'button',disabled:Boolean(exitingAlert),'data-testid':'agy-quick-alert-mute',onClick:()=>{dismissAlert('mute');}},text('不再提醒','Don\'t remind')),
          h(Uy,{variant:'secondary',size:'sm',type:'button',disabled:Boolean(exitingAlert),'data-testid':'agy-quick-alert-ack',onClick:()=>{dismissAlert('ack');}},text('我知道了','Got it'))));
      const alertCallout=alertCalloutNode&&(typeof globalThis.ReactDOM?.createPortal==='function'&&document?.body?globalThis.ReactDOM.createPortal(alertCalloutNode,document.body):alertCalloutNode);
      const popoverStyle={'--pt-qp-max-w':popoverWidth||undefined};
      return h('span',{ref:el=>{anchorBox.el=el;},style:{position:'relative',display:'inline-flex',alignItems:'center'}},
        typeof HC==='function'
          ?h(HC,{open,onOpenChange:handleOpenChange,placement:'bottom-end',disableMobileSheet:true},
            h(IC,{asChild:true},triggerButton),
            h(JC,{className:'pt-qp-pop pt-popover-card','data-testid':'agy-quick-popover','aria-label':triggerLabel,role:'dialog',style:popoverStyle},(open||contentMounted)?renderContent():null))
          :h('div',{style:{position:'relative',display:'inline-flex',alignItems:'center'}},
            triggerButton,
            open&&h('div',{className:'pt-qp-pop pt-popover-card','data-testid':'agy-quick-popover',role:'dialog','aria-label':triggerLabel,style:{...popoverStyle,position:'absolute',top:'100%',right:0,marginTop:6,zIndex:50,border:'1px solid var(--border)',borderRadius:12,background:'var(--card)',boxShadow:'0 10px 28px rgba(0,0,0,.18)'}},renderContent())),
        alertCallout,
        h(Sy,{id:triggerTipId,place:'bottom'},triggerTooltipContent));
    }
    function Sidebar({source,container}={}){
      useData();
      const opts=env.options?.()||{};
      const linkRef=R.useRef(null);
      const [navMetrics,setNavMetrics]=R.useState(null);
      (R.useLayoutEffect||R.useEffect)(()=>{
        let disposed=false, anchor;
        const findAnchor=()=>{
          if(source?.isConnected&&source.matches?.('a[href]'))return source;
          return container?.querySelector?.('a[href="/customizations"],a[href="/automations"]')
            ||container?.querySelector?.('a[href]:not([href="/powertools"])');
        };
        const measure=()=>{
          const link=linkRef.current;
          if(disposed||!link?.isConnected||!anchor?.isConnected)return;
          const linkRect=link.getBoundingClientRect(),anchorRect=anchor.getBoundingClientRect();
          if(linkRect.width<=0||anchorRect.width<=0)return;
          const style=getComputedStyle(anchor);
          const nativeIcon=anchor.querySelector('svg,[role="img"],i,span[class*="material"]');
          const iconRect=nativeIcon?.getBoundingClientRect();
          let labelLeft=NaN;
          const walker=document.createTreeWalker(anchor,NodeFilter.SHOW_TEXT);
          for(let node=walker.nextNode();node;node=walker.nextNode()){
            if(nativeIcon?.contains(node)||!node.nodeValue?.trim())continue;
            const range=document.createRange();range.selectNodeContents(node);
            const rect=range.getBoundingClientRect();
            if(rect.width>0){labelLeft=rect.left;break;}
          }
          const hasIcon=iconRect&&iconRect.width>=10&&iconRect.width<=28;
          const textGap=hasIcon?labelLeft-iconRect.right:NaN;
          const next={
            paddingLeft:hasIcon?Math.max(0,iconRect.left-linkRect.left):parseFloat(style.paddingLeft)||8,
            iconWidth:hasIcon?iconRect.width:16,
            iconSize:hasIcon&&iconRect.height>=12&&iconRect.height<=24?Math.round(iconRect.height):16,
            gap:textGap>=-1&&textGap<=28?Math.max(0,textGap):parseFloat(style.columnGap)||6,
            height:anchorRect.height,fontSize:style.fontSize,lineHeight:style.lineHeight
          };
          setNavMetrics(prev=>prev&&Object.keys(next).every(key=>prev[key]===next[key])?prev:next);
        };
        const resize=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
        const syncAnchor=()=>{
          const next=findAnchor();
          if(next===anchor)return;
          if(anchor&&anchor!==container)resize?.unobserve(anchor);
          anchor=next;
          if(anchor&&anchor!==container)resize?.observe(anchor);
          if(anchor)measure();else setNavMetrics(null);
        };
        if(container)resize?.observe(container);
        syncAnchor();
        const mutations=container&&typeof MutationObserver==='function'?new MutationObserver(syncAnchor):null;
        mutations?.observe(container,{childList:true,subtree:true});
        const frame=requestAnimationFrame(measure);
        window.addEventListener('resize',measure);
        document.fonts?.ready?.then(measure,()=>{});
        return()=>{
          disposed=true;
          cancelAnimationFrame(frame);
          window.removeEventListener('resize',measure);
          mutations?.disconnect();
          resize?.disconnect();
        };
      },[source,container,opts.language,opts.compact,opts.customFont]);
      const linkStyle=navMetrics?{paddingLeft:navMetrics.paddingLeft,gap:navMetrics.gap,height:navMetrics.height,fontSize:navMetrics.fontSize,lineHeight:navMetrics.lineHeight}:undefined;
      const iconStyle=navMetrics?{width:navMetrics.iconWidth}:undefined;
      return h('a',{ref:linkRef,style:linkStyle,href:'/powertools','data-testid':'agy-management-trigger','aria-current':location.pathname==='/powertools'?'page':undefined,className:`flex w-full items-center justify-start h-8 min-w-0 gap-1.5 px-2 py-1 rounded-lg text-secondary-foreground hover:bg-sidebar-muted transition-colors duration-150 ${location.pathname==='/powertools'?'bg-sidebar-muted text-foreground font-medium':''}`,onClick:event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();void env.adapter.router().navigate({to:'/powertools'});}}},h('span',{className:'inline-flex shrink-0 items-center justify-center',style:iconStyle},icon('tune',navMetrics?.iconSize||16)),h('span',{className:'truncate'},'Powertools'));
    }
    return{Page,Overview,EventTable,Sidebar,QuickPopover,Quotas,Settings,Progress,OverviewQuota,NativeMarkdownBoundary,Outline,dispose(){style.remove();}};
  };
})();
