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
      const v=Number(value);
      return new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(v);
    };
    const resolveDisplayContextWindow=contextWindow=>{
      const cw=contextWindow||{};
      const usedTokens=Number(cw.usedTokens)||0;
      const isOverCapacity=cw.usedPercent==null&&Number(cw.reportedMaxTokens)>0&&usedTokens>Number(cw.reportedMaxTokens);
      return {usedTokens,maxTokens:cw.maxTokens??null,usedPercent:cw.usedPercent??null,isOverCapacity};
    };
    const pad2=v=>String(v).padStart(2,'0');
    const time=value=>{if(!value)return '-';const d=new Date(value);return Number.isFinite(d.getTime())?`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`:'-';};
    const text=zh=>zh;
    const subLabel=zh=>text(zh);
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
      .pt-page{--pt-motion-fast:120ms;--pt-motion-enter:180ms;--pt-ease-out:cubic-bezier(.22,1,.36,1)}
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
      .pt-tabs{position:relative}
      .pt-tab{position:relative}
      .pt-tab[aria-current=page]{background:var(--pt-tab-active-bg);color:var(--foreground);box-shadow:var(--pt-tab-active-shadow)}
      .pt-tabs[data-tab-indicator]::before{
        content:'';position:absolute;inset:0 auto auto 0;pointer-events:none;
        width:var(--pt-tab-w);height:var(--pt-tab-h);transform:translate(var(--pt-tab-x),var(--pt-tab-y));
        border-radius:var(--pt-tab-radius);background:var(--pt-tab-active-bg);box-shadow:var(--pt-tab-active-shadow)
      }
      .pt-tabs[data-tab-indicator] > [aria-current=page]{background:transparent;box-shadow:none}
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
      .pt-errors{table-layout:fixed;min-width:600px}.pt-table thead tr{height:36px}.pt-requests tbody tr,.pt-errors tbody tr{height:46px}.pt-requests tbody tr:hover{background:color-mix(in srgb,var(--secondary) 45%,transparent)}.pt-cache-drop-row{background:color-mix(in srgb,var(--error) 8%,transparent);box-shadow:inset 3px 0 0 var(--error)}.pt-cache-drop-row:hover{background:color-mix(in srgb,var(--error) 13%,transparent)!important}.pt-cache-hit[data-tone=high]{color:var(--pt-success-text);font-weight:var(--agy-fw-medium,500)}.pt-cache-hit[data-tone=low]{color:var(--warning)}.pt-cache-hit[data-tone=drop]{color:var(--pt-error-text);font-weight:var(--agy-fw-semibold,600)}.pt-cache-drop-tag{display:inline-flex;align-items:center;padding:0 5px;height:15px;border-radius:4px;font-size:10px;font-weight:var(--agy-fw-semibold,600);line-height:1;background:color-mix(in srgb,var(--error) 16%,transparent);color:var(--pt-error-text);margin-top:2px}.pt-error-text{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;line-height:18px;max-height:36px}
      .pt-errors tbody tr,.pt-errors tbody td{height:58px;box-sizing:border-box}
      .pt-errors tbody td{padding-block:0;vertical-align:middle}
      .pt-errors .pt-error-cell-content{max-height:56px;overflow:hidden}
      .pt-errors .pt-model-cell{flex-wrap:nowrap}
      .pt-errors .pt-model-cell>.pt-error-text{min-width:0}
      .pt-errors .pt-model-cell>.pt-source-tag,.pt-errors .pt-model-cell>.pt-compaction-tag,.pt-errors .pt-model-cell>.pt-cache-drop-tag{flex:none;white-space:nowrap}
      .pt-errors .pt-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-errors .pt-error-copy{text-align:right}
      .pt-model-cell{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
      .pt-compaction-tag{display:inline-flex;align-items:center;padding:0 5px;height:16px;border-radius:4px;font-size:10px;font-weight:var(--agy-fw-medium,500);line-height:1;white-space:nowrap;border:1px solid color-mix(in srgb,var(--primary) 28%,var(--border));background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary)}
      .pt-source-tag{display:inline-flex;align-items:center;padding:0 5px;height:16px;border-radius:4px;font-size:10px;font-weight:var(--agy-fw-medium,500);line-height:1;white-space:nowrap;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);background:color-mix(in srgb,var(--secondary) 72%,transparent);color:var(--muted-foreground);flex:none}
      .pt-source-tag[data-source=cli]{border-color:color-mix(in srgb,var(--primary) 32%,var(--border));background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary);font-weight:var(--agy-fw-semibold,600)}
      .pt-source-tag[data-source=t3]{border-color:color-mix(in srgb,#6366f1 34%,var(--border));background:color-mix(in srgb,#6366f1 14%,transparent);color:color-mix(in srgb,#6366f1 60%,var(--foreground));font-weight:var(--agy-fw-semibold,600)}
      .pt-source-tag[data-source=orca]{border-color:color-mix(in srgb,#0d9488 34%,var(--border));background:color-mix(in srgb,#0d9488 14%,transparent);color:color-mix(in srgb,#0d9488 60%,var(--foreground));font-weight:var(--agy-fw-semibold,600)}
      .pt-source-tag[data-source=acp]{border-color:color-mix(in srgb,#0284c7 34%,var(--border));background:color-mix(in srgb,#0284c7 14%,transparent);color:color-mix(in srgb,#0284c7 60%,var(--foreground));font-weight:var(--agy-fw-semibold,600)}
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
      .pt-heat{padding:0 18px 16px;display:flex;flex-direction:column;gap:6px;overflow:auto}.pt-heat-grid{display:grid;gap:4px;grid-template-rows:repeat(7,1fr);grid-auto-flow:column;grid-auto-columns:minmax(7px,1fr);min-width:430px;aspect-ratio:53/7;width:100%}.pt-heat-cell{border-radius:3px;min-width:0;min-height:7px;background:var(--secondary)}.pt-heat-axis{display:flex;align-items:center;justify-content:space-between;min-width:430px;font-size:10px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-health{padding:0 18px 18px;display:flex;flex-direction:column;gap:10px}.pt-health-row{display:grid;grid-template-columns:135px minmax(0,1fr) 44px;align-items:center;gap:10px;font-size:11px}.pt-health-rail{display:grid;grid-template-columns:repeat(32,1fr);gap:3px}.pt-health-cell{height:16px;border-radius:3px;background:var(--secondary)}.pt-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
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
      .pt-dist-card .pt-donut-dot,.pt-projects .pt-donut-dot{background:color-mix(in oklab,var(--pt-chart) 82%,var(--card))}
      .pt-distribution-legend-clickable{cursor:pointer;border-radius:6px;padding:3px 6px;margin:-3px -6px;transition:background-color 120ms ease-out}
      .pt-distribution-legend-clickable:hover{background:color-mix(in srgb,var(--secondary) 65%,transparent)}
      .pt-distribution-legend-clickable[data-selected=true]{background:color-mix(in srgb,var(--primary) 10%,transparent)}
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
      .pt-plan-badge{--pt-plan-hue:#6B7280;position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:9px;padding:9px 15px;border-radius:9999px;font-size:14px;font-weight:var(--agy-fw-semibold,600);border:1px solid color-mix(in srgb,var(--pt-plan-hue) 34%,var(--border));background:linear-gradient(115deg,color-mix(in srgb,var(--pt-plan-hue) 14%,var(--card)),color-mix(in srgb,var(--pt-plan-hue) 6%,var(--card)));color:color-mix(in srgb,var(--pt-plan-hue) 58%,var(--foreground));white-space:nowrap}.pt-plan-symbol{display:flex;align-items:center;justify-content:center}.pt-plan-badge[data-plan=pro]{--pt-plan-hue:#2F7BB5}.pt-plan-badge[data-plan=plus]{--pt-plan-hue:#B4762A}.pt-plan-badge[data-plan=team]{--pt-plan-hue:#8A5BB5}
      .pt-plan-badge[data-plan^=ultra]{color:#f8f9fa;background:#202124;border-color:#5f6368;box-shadow:inset 0 1px 0 #ffffff14}.pt-plan-badge[data-plan^=ultra] .pt-plan-symbol{color:#f3d28f}.pt-plan-badge[data-plan=ultra5]{background:#202124;border-color:#ad905b;box-shadow:inset 0 1px 0 #eedbb844}.pt-plan-badge[data-plan=ultra20]{background:linear-gradient(110deg,#171819,#303033 60%,#24211a);border-color:#e7c37b;box-shadow:0 0 0 1px #d7b66e24,0 2px 12px #b9984c29,inset 0 1px 0 #fff0c955}.pt-plan-badge[data-plan=ultra20] .pt-plan-symbol{color:#f9df9b}
      .pt-bar{display:block;width:100%;height:6px;flex-shrink:0;background:var(--secondary);border-radius:9999px;overflow:hidden}.pt-bar-wrap{position:relative;width:100%;flex-shrink:0}.pt-bar-tick{position:absolute;top:-1.5px;bottom:-1.5px;width:1.5px;border-radius:1px;transform:translateX(-50%);background:color-mix(in srgb,var(--foreground) 55%,transparent);z-index:2}.pt-fill{display:block;height:100%;background:var(--primary);border-radius:inherit}@keyframes pt-indeterminate{from{transform:translateX(-100%)}to{transform:translateX(400%)}}.pt-fill[data-indeterminate=true]{animation:pt-indeterminate 1.4s ease-in-out infinite}@media(prefers-reduced-motion:reduce){.pt-fill[data-indeterminate=true]{animation:none}}.pt-quota{padding:18px;display:flex;flex-direction:column;gap:12px;font-size:13px;line-height:1.45}.pt-estimate{display:inline-flex;align-items:center;gap:10px;font-size:12px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .pt-ov-sec{padding:4px;border-top:1px solid var(--border);display:flex;flex-direction:column}
      .pt-ov-toggle{display:flex;align-items:center;gap:6px;width:100%;padding:4px 6px 4px 8px;border:0;border-radius:8px;background:transparent;color:var(--foreground);font:inherit;text-align:left;cursor:pointer;outline:none}
      .pt-ov-toggle:focus-visible{box-shadow:0 0 0 1px var(--ring,var(--primary))}
      .pt-ov-header{display:flex;align-items:center;gap:4px}
      .pt-ov-header>.pt-ov-toggle{flex:1;min-width:0}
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
      button.pt-ov-quota-row:hover{background:color-mix(in srgb,var(--secondary) 80%,transparent)}
      .pt-ov-quota-pills{display:grid;grid-auto-flow:column;grid-auto-columns:84px;gap:7px;flex:none;font-variant-numeric:tabular-nums}
      .pt-ov-qpill{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:space-between;gap:6px;width:84px;height:25px;padding:0 8px;border-radius:7px;font-size:12.5px;white-space:nowrap;box-sizing:border-box;background:color-mix(in srgb,var(--secondary) 85%,transparent);color:var(--foreground)}
      .pt-ov-qpill-label{font-size:11.5px;font-weight:var(--agy-fw-medium,500);opacity:.85}
      .pt-ov-qpill-pct{font-size:12.5px;font-weight:var(--agy-fw-semibold,600);font-variant-numeric:tabular-nums}
      .pt-ov-qpill-bar{position:absolute;left:0;bottom:0;height:3px;background:var(--primary)}
      .pt-ov-qpill[data-tone=warning] .pt-ov-qpill-bar{background:var(--warning)}.pt-ov-qpill[data-tone=warning]{color:var(--warning)}
      .pt-ov-qpill[data-tone=critical] .pt-ov-qpill-bar{background:var(--error)}.pt-ov-qpill[data-tone=critical]{color:var(--pt-error-text,var(--error))}
      @keyframes pt-beacon{0%{box-shadow:0 0 0 2.5px var(--background),0 0 0 2.5px color-mix(in srgb,var(--primary) 45%,transparent)}75%{box-shadow:0 0 0 2.5px var(--background),0 0 0 7px transparent}100%{box-shadow:0 0 0 2.5px var(--background),0 0 0 7px transparent}}
      @media(prefers-reduced-motion:reduce){.pt-trail-dot{animation:none!important}.pt-dot-progress-fill{transition:none!important}}
      .pt-outline{position:absolute;left:0;top:50%;transform:translateY(-50%);z-index:20;display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:28px;max-height:min(300px,46%);padding:8px 0;overflow-y:auto;scrollbar-width:none;box-sizing:border-box;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 10px,#000 calc(100% - 10px),transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 10px,#000 calc(100% - 10px),transparent 100%)}.pt-outline::-webkit-scrollbar{display:none}.pt-outline-item{width:24px;height:10px;padding:0 0 0 7px;flex:none;display:flex;align-items:center;justify-content:flex-start;cursor:pointer;border:0;border-radius:4px;background:transparent;color:var(--muted-foreground)}.pt-outline-item:focus-visible{outline:none}.pt-outline-bar{display:block;width:10px;height:2px;border-radius:999px;background:color-mix(in srgb,var(--foreground) 22%,transparent);transition:width 140ms ease,background-color 140ms ease,opacity 140ms ease}.pt-outline:hover .pt-outline-bar{background:color-mix(in srgb,var(--foreground) 34%,transparent)}.pt-outline-item[data-active=true] .pt-outline-bar{width:14px;background:color-mix(in srgb,var(--foreground) 68%,transparent)}.pt-outline-item:hover .pt-outline-bar,.pt-outline-item:focus-visible .pt-outline-bar{width:16px;background:var(--foreground)}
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
      .pt-bubble-panel{padding:12px 12px 14px;display:flex;flex-direction:column;gap:12px;background:color-mix(in srgb,var(--secondary) 22%,transparent)}
      .pt-bubble-head{display:flex;align-items:center;justify-content:space-between;gap:10px 14px;flex-wrap:wrap}
      .pt-bubble-meta{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 220px}
      .pt-bubble-title{font-size:13px;font-weight:var(--agy-fw-normal,400);color:var(--foreground);line-height:1.45}
      .pt-bubble-panel .pt-muted,.pt-bubble-meta .pt-muted{font-size:12px;font-weight:var(--agy-fw-normal,400);line-height:1.5;color:var(--muted-foreground)}
      .pt-page .pt-settings>:is(.pt-settings-nav,[role=alert]){
        box-sizing:border-box;width:100%;max-width:calc(var(--pt-page-width) + 2 * var(--pt-content-gutter));
        margin-inline:auto;padding-inline:var(--pt-content-gutter)
      }
      .pt-settings-tabs{flex:0 1 auto;max-width:100%}
      .pt-settings-search{min-width:150px;max-width:220px;flex:0 1 200px;padding-right:8px}
      .pt-sub-toggle-row{align-items:center}
      .pt-font-size-control{display:inline-flex;align-items:center;gap:8px}
      .pt-font-size-input{box-sizing:border-box;width:64px;height:30px;padding:0 8px;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--foreground);font:inherit;font-size:13px;text-align:right;font-variant-numeric:tabular-nums;outline:none}
      .pt-font-size-input:focus-visible{border-color:var(--primary);box-shadow:0 0 0 1px var(--primary)}
      .pt-theme-select{box-sizing:border-box;height:30px;min-width:132px;padding:0 8px;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--foreground);font:inherit;font-size:13px;outline:none;cursor:pointer}
      .pt-theme-select:focus-visible{border-color:var(--primary);box-shadow:0 0 0 1px var(--primary)}
      .pt-font-size-hint{font-size:11px;line-height:1.4;white-space:nowrap}
      .pt-settings,.pt-settings-panel{flex:1;min-width:0;min-height:0}
      .pt-settings-panel{overflow:auto;scrollbar-gutter:stable;scroll-padding-top:12px;background:var(--background)}
      .pt-settings-panel>*{box-sizing:border-box;flex:none;width:100%}
      .pt-page .pt-settings-panel{padding:0 var(--pt-content-gutter) var(--pt-content-bottom)}
      .pt-page .pt-settings-panel>*{max-width:var(--pt-page-width);margin-inline:auto}
      /* 设置页实际容器是 .pt-settings（旧规则只覆盖了 -panel），收窄为居中一列并允许纵向滚动 */
      .pt-page .pt-settings{--pt-settings-width:860px;overflow:auto;scrollbar-gutter:stable;scroll-padding-top:12px;padding:0 var(--pt-content-gutter) var(--pt-content-bottom)}
      .pt-page .pt-settings>*{box-sizing:border-box;flex:none;width:100%;max-width:var(--pt-settings-width);margin-inline:auto}
      [data-agy-powertools-root="overview-external-workers"]:empty{display:none}
      @media(max-width:500px){
        .pt-dist-card{grid-template-columns:1fr;justify-items:center}
        .pt-dist-card-legend{width:100%}
      }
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
      .pt-qp-alert-callout[data-tone=info]{border-color:color-mix(in srgb,var(--primary) 42%,var(--border));box-shadow:0 12px 30px rgba(0,0,0,.22),0 0 0 1px color-mix(in srgb,var(--primary) 10%,transparent),inset 0 1px 0 color-mix(in srgb,var(--foreground) 6%,transparent)}
      .pt-qp-alert-callout[data-tone=info]:hover{border-color:color-mix(in srgb,var(--primary) 60%,var(--border))}
      .pt-qp-alert-callout[data-tone=info] .pt-qp-alert-caret{border-top-color:color-mix(in srgb,var(--primary) 42%,var(--border));border-left-color:color-mix(in srgb,var(--primary) 42%,var(--border))}
      .pt-qp-alert-callout[data-tone=info]:hover .pt-qp-alert-caret{border-top-color:color-mix(in srgb,var(--primary) 60%,var(--border));border-left-color:color-mix(in srgb,var(--primary) 60%,var(--border))}
      .pt-qp-alert-callout[data-tone=critical]{border-color:color-mix(in srgb,var(--error) 46%,var(--border));box-shadow:0 12px 30px rgba(0,0,0,.26),0 0 0 1px color-mix(in srgb,var(--error) 10%,transparent),inset 0 1px 0 color-mix(in srgb,var(--foreground) 6%,transparent)}
      .pt-update-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;border:1px solid color-mix(in srgb,var(--primary) 34%,var(--border));background:color-mix(in srgb,var(--primary) 8%,var(--card));color:var(--foreground);font-size:13px;line-height:1.45}
      .pt-update-banner-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 240px}
      .pt-update-banner-title{display:flex;align-items:center;gap:7px;font-weight:var(--agy-fw-semibold,600)}
      .pt-update-banner-desc{font-size:12px;color:var(--muted-foreground)}
      .pt-update-banner-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .pt-update-link{display:inline-flex;align-items:center;padding:4px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--foreground);font-size:12px;text-decoration:none;transition:background-color 120ms ease}
      .pt-update-link:hover{background:var(--secondary)}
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
      .pt-qp-pop{display:flex!important;flex-direction:column!important;width:min(288px,var(--pt-qp-max-w,calc(100vw - 24px)))!important;max-width:calc(100vw - 24px)!important;height:auto!important;max-height:calc(100vh - 84px)!important;padding:0!important;overflow:hidden!important}
      .agy-quick-card{display:flex;flex-direction:column;gap:6px;width:100%;padding:10px 11px 7px;box-sizing:border-box;color:var(--foreground);font-size:12.5px;line-height:1.3;font-variant-numeric:tabular-nums}
      .agy-quick-head{display:flex;align-items:center;gap:8px;min-width:0;padding-bottom:2px}
      .agy-quick-model{display:inline-flex;align-items:center;gap:5px;flex:1 1 auto;min-width:0;font-size:13px;font-weight:var(--agy-fw-semibold,600);letter-spacing:-.01em}
      .agy-quick-model-dot{width:6px;height:6px;flex:none;border-radius:50%;background:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 22%,transparent)}
      .agy-quick-model-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .agy-quick-speed,.agy-quick-sub{flex:none;color:var(--muted-foreground);font-size:11.5px;white-space:nowrap;font-variant-numeric:tabular-nums}
      .agy-quick-meter{display:grid;grid-template-columns:44px minmax(0,1fr) 42px 62px;align-items:center;gap:7px}
      .agy-quick-meter-label{color:var(--secondary-foreground);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .agy-quick-meter-track{display:block;height:6px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--foreground) 10%,transparent)}
      .agy-quick-meter-fill{display:block;height:100%;border-radius:inherit;background:var(--primary);transition:width 220ms cubic-bezier(.22,1,.36,1)}
      .agy-quick-meter-fill[data-empty=true]{width:10%!important;background:color-mix(in srgb,var(--foreground) 8%,transparent)}
      .agy-quick-meter-pct{text-align:right;font-size:11.5px;font-weight:var(--agy-fw-medium,500);white-space:nowrap}
      .agy-quick-meter-detail{text-align:right;color:var(--muted-foreground);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .agy-quick-meter[data-tone=warning] .agy-quick-meter-fill{background:var(--warning)}
      .agy-quick-meter[data-tone=warning] .agy-quick-meter-pct{color:var(--warning)}
      .agy-quick-meter[data-tone=critical] .agy-quick-meter-fill{background:var(--error)}
      .agy-quick-meter[data-tone=critical] .agy-quick-meter-pct{color:var(--error)}
      .agy-quick-foot{display:flex;justify-content:flex-end;margin-top:2px;padding-top:5px;border-top:1px solid color-mix(in srgb,var(--border) 65%,transparent)}
      .agy-quick-foot-link{padding:1px 2px;border-radius:4px;color:var(--muted-foreground);font-size:11px;text-decoration:none;transition:color 120ms ease}
      .agy-quick-foot-link:hover{color:var(--primary);text-decoration:underline}
      .agy-quick-foot-link:focus-visible{outline:2px solid var(--primary);outline-offset:1px}
      @media(prefers-reduced-motion:reduce){.agy-quick-meter-fill,.agy-quick-foot-link{transition:none}}
      .agy-status-card{display:flex;flex-direction:column;padding:2px 0 2px}
      .agy-status-head-actions{display:inline-flex;align-items:center;gap:6px}
      .pt-sb-preview{display:flex;flex-direction:column;gap:10px;padding:12px 14px}
      .pt-sb-preview-head{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:var(--muted-foreground)}
      .pt-sb-preview-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
      .pt-sb-sample{display:flex;flex-direction:column;gap:6px;min-width:0}
      .pt-sb-sample-label{font-size:11.5px;color:var(--muted-foreground)}
      .pt-sb-sample-pick{display:block;width:100%;padding:0;border:0;background:none;text-align:left;color:inherit;border-radius:10px;cursor:pointer}
      .pt-sb-sample-pick[data-static]{cursor:default}
      .pt-sb-sample-pick:focus-visible{outline:2px solid var(--ring,var(--primary));outline-offset:2px}
      .pt-sb-sample-pick[data-selected] .pt-sb-sample-row{border-color:color-mix(in srgb,var(--primary) 55%,var(--border))}
      .pt-sb-sample-row{display:flex;align-items:center;gap:6px;height:36px;padding:0 10px;border:1px solid var(--border);border-radius:10px;background:var(--card,var(--background));font-size:13px;overflow:visible}
      .pt-sb-sample-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pt-cb-preview-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
      .pt-cb-sample[data-ornament="true"] .pt-cb-sample-pick{margin-top:15px}
      .pt-cb-sample-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .pt-cb-sample-badge{font-size:10px;line-height:15px;padding:0 5px;border-radius:999px;color:var(--muted-foreground);background:color-mix(in srgb,var(--foreground) 6%,transparent);white-space:nowrap}
      .pt-cb-sample[data-selected] .pt-cb-sample-badge{color:var(--primary);background:color-mix(in srgb,var(--primary) 12%,transparent)}
      .pt-cb-sample-pick{display:block;width:100%;padding:0;border:0;background:none;text-align:left;color:inherit;border-radius:12px;cursor:pointer}
      .pt-cb-sample-pick:focus-visible{outline:2px solid var(--ring,var(--primary));outline-offset:3px}
      .pt-sb-sample[data-selected] .pt-sb-sample-label,.pt-cb-sample[data-selected] .pt-sb-sample-label{color:var(--primary);font-weight:var(--agy-fw-semibold,600)}
      .pt-cb-sample-card{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;gap:10px;min-height:64px;padding:10px 11px 8px;border:1px solid var(--border);border-radius:12px;background:var(--card,var(--background));overflow:visible;transition:border-color 140ms ease,box-shadow 140ms ease}
      .pt-cb-sample-pick[data-selected] .pt-cb-sample-card{border-color:color-mix(in srgb,var(--primary) 65%,var(--border));box-shadow:0 0 0 1px color-mix(in srgb,var(--primary) 30%,transparent)}
      .pt-cb-sample-placeholder{font-size:11.5px;line-height:1.35;color:var(--muted-foreground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}
      .pt-cb-sample-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--muted-foreground)}
      .pt-cb-sample-meta{display:inline-flex;align-items:center;gap:5px;min-width:0}
      .pt-cb-sample-spark{width:7px;height:7px;border-radius:2px;background:linear-gradient(135deg,#4285F4,#9B72CB,#D96570);transform:rotate(45deg);flex:none}
      .pt-cb-sample-send{width:16px;height:16px;border-radius:9999px;background:var(--foreground);opacity:.85;flex:none}
      .agy-status-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 10px 6px;color:var(--muted-foreground);font-size:12.5px;font-weight:var(--agy-fw-medium,500)}
      .agy-status-btn{appearance:none;border:0;background:transparent;padding:1px 6px;border-radius:6px;color:var(--muted-foreground);font:inherit;font-size:12px;font-weight:400;line-height:18px;cursor:pointer;white-space:nowrap}
      .agy-status-btn:hover{color:var(--foreground);background:color-mix(in srgb,var(--foreground) 7%,transparent)}
      .agy-status-btn:focus-visible{outline:2px solid var(--ring,var(--primary));outline-offset:1px}
      .agy-status-row{display:grid;grid-template-columns:44px minmax(0,1fr);gap:10px;align-items:start;padding:5px 10px}
      .agy-status-label{color:var(--muted-foreground);font-size:12.5px;line-height:20px;white-space:nowrap}
      .agy-status-body{display:flex;flex-direction:column;gap:5px;min-width:0}
      .agy-status-line{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;min-height:20px}
      .agy-status-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--foreground);font-size:13px;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums}
      .agy-status-note{display:block;margin-top:4px;color:var(--muted-foreground);font-size:11.5px}
      .agy-status-meta{flex-shrink:0;color:var(--muted-foreground);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
      .agy-status-mono{font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px;font-weight:400}
      .agy-status-track{display:block;height:5px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--foreground) 10%,transparent)}
      .agy-status-fill{display:block;height:100%;border-radius:inherit;background:var(--primary);transition:width 220ms cubic-bezier(.22,1,.36,1)}
      .agy-status-row[data-tone=warning] .agy-status-fill{background:var(--warning)}
      .agy-status-row[data-tone=warning] .agy-status-value{color:var(--warning)}
      .agy-status-row[data-tone=critical] .agy-status-fill{background:var(--error)}
      .agy-status-row[data-tone=critical] .agy-status-value{color:var(--error)}
      .agy-status-details{margin-top:4px;padding-top:2px;border-top:1px solid var(--border)}
      @media(prefers-reduced-motion:reduce){.agy-status-fill{transition:none}}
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
        .pt-content:has(>.pt-body>.pt-settings){overflow:auto;scrollbar-gutter:stable}
        .pt-settings,.pt-settings-panel,.pt-body:has(>.pt-settings){flex:none}
        .pt-settings,.pt-settings-panel{overflow:visible}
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
        :is(.pt-content,.pt-settings-panel)[data-tab-slide-back]{--pt-tab-slide-in:-100%;--pt-tab-slide-out:100%}
        :is(.pt-content,.pt-settings-panel)::view-transition{pointer-events:none}
        :is(.pt-content,.pt-settings-panel)::view-transition-group(root){animation-duration:240ms;animation-timing-function:var(--pt-ease-out)}
        :is(.pt-content,.pt-settings-panel)::view-transition-image-pair(root){overflow:clip}
        :is(.pt-content,.pt-settings-panel)::view-transition-old(root){mix-blend-mode:normal;animation:pt-tab-content-out 240ms var(--pt-ease-out) both}
        :is(.pt-content,.pt-settings-panel)::view-transition-new(root){
          mix-blend-mode:normal;animation:pt-tab-content-in 240ms var(--pt-ease-out) both;
          box-shadow:0 0 0 1px color-mix(in srgb,var(--foreground) 8%,transparent),0 0 16px rgb(0 0 0 / .16)
        }
        .pt-tabs[data-tab-moving]::before{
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
        .pt-tab,.pt-field,.pt-search,.pt-header-wrap,.pt-page .pt-filter-bar,.pt-ov-chev,.pt-donut-segment,.pt-filter-chip-clear,.pt-filter-chip-action,.pt-drill-link,.pt-drill-btn,.pt-model-row{transition:none}
        .pt-refresh-icon{animation:none!important}
        :is(.pt-content,.pt-settings-panel)::view-transition-group(root),
        :is(.pt-content,.pt-settings-panel)::view-transition-old(root),
        :is(.pt-content,.pt-settings-panel)::view-transition-new(root){animation:none}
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
    const RESPONSIVE_PARTS='.pt-header > h1, .pt-header .pt-tabs, .pt-settings-tabs, .pt-settings-search, .pt-metric';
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
      return h('nav',{ref:indicatorRef,className:'agy-pill pt-tabs','aria-label':'agy-tools','data-testid':testId},
        ...items.map(([key,label],index)=>h('button',{
          key,type:'button',className:'agy-pill pt-tab',
          'aria-current':value===key?'page':undefined,
          'data-testid':testId==='agy-page-tabs'?`agy-tab-${key}`:undefined,
          onClick:()=>onChange(key),onKeyDown:event=>navigateTabs(event,index,items,onChange)
        },t(label))));
    }
    function Select({value,onChange,label,items,testId,disabled=false,preserveValueText=false}){const selected=items.find(([key])=>String(key)===String(value));const display=name=>typeof name!=='string'||preserveValueText?name:t(name);if(disabled)return h('button',{type:'button',disabled:true,'aria-label':t(label),'data-testid':testId,className:'agy-field pt-field'},h('span',null,display(selected?.[1]||label)),icon('expand_more'));if(!kT||!lT||!mT||!nT)return h('select',{'aria-label':t(label),'data-testid':testId,className:'agy-field pt-field',value:selected?String(selected[0]):'',onChange:event=>{const hit=items.find(([key])=>String(key)===event.target.value);if(hit)onChange(hit[0]);}},...items.map(([key,name])=>h('option',{key,value:String(key)},display(name))));return h(kT,null,h(lT,{asChild:true},h('button',{type:'button','aria-label':t(label),'data-testid':testId,className:'agy-field pt-field'},h('span',{translate:preserveValueText&&selected?.[0]?'no':undefined},display(selected?.[1]||label)),icon('expand_more'))),h(mT,{align:'end',className:'min-w-44 max-h-80 overflow-y-auto'},...items.map(([key,name,tip])=>h(nT,{key,selected:String(key)===String(value),onClick:()=>onChange(key),'data-testid':testId?`${testId}-${key}`:undefined,'data-pt-tip':tip||undefined,translate:preserveValueText&&key?'no':undefined},display(name)))));}
    function CalendarDropdown({value,onChange,options:choices,...props}){const year=String(props['aria-label']||'').toLowerCase().includes('year')||Number(value)>31;return h(Select,{value,onChange:next=>onChange?.({target:{value:String(next)}}),label:year?text('选择年份'):text('选择月份'),items:choices.filter(option=>!option.disabled).map(option=>[option.value,option.label]),testId:year?'agy-calendar-year':'agy-calendar-month'});}
    function DateRangePicker({start,end,onChange}){const [open,setOpen]=R.useState(false),Calendar=globalThis.__agyLoadCalendar?.().DateRangeCalendar,from=start?new Date(start+'T00:00:00'):undefined,to=end?new Date(end+'T00:00:00'):undefined,label=from&&to?`${from.toLocaleDateString(env.options().language)} - ${to.toLocaleDateString(env.options().language)}`:text('选择日期范围'),key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;return h(HC,{open,onOpenChange:setOpen,placement:'bottom-start'},h(IC,{asChild:true},h('button',{type:'button',className:'agy-field pt-field','data-testid':'agy-date-range','aria-label':text('选择日期范围')},icon('schedule'),h('span',null,label))),h(JC,{className:'!w-auto p-0 max-w-[calc(100vw-32px)] pt-popover-card','data-testid':'agy-date-range-popup','aria-label':text('日期范围'),role:'dialog'},Calendar&&h(Calendar,{value:from&&to?{from,to}:undefined,language:env.options().language,Dropdown:CalendarDropdown,Chevron:({orientation})=>icon(orientation==='left'?'chevron_left':'chevron_right'),onComplete:range=>{onChange(key(range.from),key(range.to));setOpen(false);}})));}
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
    const PAGE_TABS=['overview','requests','errors','quota','settings'];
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
      const retryReason=p.retrySummary?text(p.retrySummary.zh):'';
      const stateLabel=status==='stopped'?text('已停止'):status==='canceling'?text('正在停止'):t(status==='running'?'进行中':status==='error'?'错误':status==='complete'?'已完成':'等待任务');
      const phaseText=status==='running'&&p.phase?(
        p.phase==='subagent'?(p.activeSubagentCount>1?text(`子智能体运行中（${p.activeSubagentCount} 个）`):text(`子智能体运行中${p.phaseDetail?`：${p.phaseDetail}`:''}`))
          :p.phase==='background'?text('等待后台任务完成')
          :p.phase==='waiting'?text(`等待操作确认${p.phaseDetail?`：${p.phaseDetail}`:''}`)
          :p.phase==='retrying'?text(`正在重试${p.retryCount>0?`（第 ${p.retryCount} 次）`:''}`)
          :p.phase==='tool'?text(`正在执行：${p.phaseDetail||'工具'}`)
          :p.phase==='streaming'?text('正在生成回复')
          :p.phaseDetail==='thinking'?text(`正在思考${waitSec>=3?` (${waitSec}s)`:''}`)
          :p.phaseDetail==='waiting-model'?text(`等待模型响应${waitSec>=3?` (${waitSec}s)`:''}`)
          :text(`思考与响应中${waitSec>=3?` (${waitSec}s)`:''}`)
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
      const stallSubText=isStallSuspected?`${text('疑似静默断流')} (${formatClock(liveSilentMs)})`:'';
      const stallTip=isStallSuspected?text('超过 90 秒未检测到新输出或步骤推进，可能是长思考或上游代理静默断流；插件不会自动中断原生请求，可按需手动停止重试。'):'';
      const subText=status==='running'&&p.phase==='retrying'&&retryReason?retryReason:stallSubText;
      const subTip=status==='running'&&p.phase==='retrying'&&retryReason?(p.retryError||subText):(stallTip||subText);
      const shortLive=p.phase==='waiting'?text('等待确认'):p.phase==='retrying'?text('重试中'):isStallSuspected?text('疑似断流'):p.phase==='subagent'?text('子智能体'):p.phase==='background'?text('后台任务'):stateLabel;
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
        const dur=call.status==='running'?text('执行中'):(formatStepDur(call.durationMs)||'');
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
            elapsedText&&h('span',{'data-testid':'agy-progress-elapsed',className:'tabular-nums',style:{marginLeft:'auto'}},text('用时 ')+elapsedText)),
          collapseTrail&&showTrail&&renderTrail()
        ]
      });
    }
    const readBucketFraction=b=>{const raw=b?.remaining?.case==='remainingFraction'?b.remaining.value:b?.remainingFraction;return typeof raw==='number'&&Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):null;};
    const readBucketResetMs=(b,frac=readBucketFraction(b))=>{if(frac!=null&&frac>=1&&b?.description==='')return null;return D?.timestampToMs?D.timestampToMs(b?.resetTime??b?.resetTimeMs):(Number.isFinite(b?.resetTimeMs)?b.resetTimeMs:(b?.resetTime?.seconds!=null?Number(b.resetTime.seconds)*1000+Math.floor((Number(b.resetTime.nanos)||0)/1e6):null));};
    // 5 小时与每周两档额度：同档多个桶时取剩余最少的那个。快捷卡片与状态卡片共用。
    const resolveQuotaWindows=groups=>{
      let fiveHour=null,weekly=null;
      for(const group of Array.isArray(groups)?groups:[]){
        for(const bucket of Array.isArray(group?.buckets)?group.buckets:[]){
          if(bucket?.disabled)continue;
          const fraction=readBucketFraction(bucket);
          if(fraction==null)continue;
          const item={fraction,resetMs:readBucketResetMs(bucket,fraction)};
          const isWeekly=bucket?.window==='weekly'||/weekly/i.test(bucket?.bucketId||'');
          if(isWeekly){if(!weekly||item.fraction<weekly.fraction)weekly=item;}
          else if(!fiveHour||item.fraction<fiveHour.fraction)fiveHour=item;
        }
      }
      return{fiveHour,weekly};
    };
    const formatResetSpan=(ms,now=Date.now())=>{
      const diffMs=Number(ms)-now;
      if(!Number.isFinite(diffMs)||diffMs<=0)return '';
      const totalMin=Math.max(1,Math.ceil(diffMs/60000));
      const days=Math.floor(totalMin/1440),hours=Math.floor((totalMin%1440)/60),mins=totalMin%60;
      if(days>0)return `${days}d ${hours}h`;
      if(hours>0)return `${hours}h ${mins}m`;
      return `${mins}m`;
    };
    const formatResetDate=(ms,now=Date.now())=>{
      const d=new Date(Number(ms));
      if(!Number.isFinite(d.getTime())||d.getTime()<=now)return '';
      return `${d.getMonth()+1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    };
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
      const lang='zh-CN',H=helpers();
      const {rows,minBucket,shortLabel,fmtReset}=buildQuotaGroupRows(Array.isArray(groups)?groups:[],lang,now,H);
      if(!rows.length)return null;
      const badge=rows.length?(open?String(rows.length):(minBucket?`${minBucket.pct}%`:String(rows.length))):undefined;
      const badgeTone=!open&&minBucket&&minBucket.tone!=='ok'?minBucket.tone:undefined;
      const renderPills=buckets=>h('span',{className:'pt-ov-quota-pills'},...buckets.map(b=>{
        const winLbl=b.win==='weekly'?text('周'):'5h';
        const resetTip=fmtReset(b.resetMs);
        return h('span',{key:b.id,className:'pt-ov-qpill','data-tone':b.tone,'data-pt-tip':resetTip?`${winLbl} ${b.pct}% (${resetTip})`:`${winLbl} ${b.pct}%`,'data-pt-tip-place':'left'},
          h('span',{className:'pt-ov-qpill-label pt-muted'},winLbl),
          h('span',{className:'pt-ov-qpill-pct'},`${b.pct}%`),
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
        title:text('当前额度'),
        badge,
        badgeTone,
        open,
        onToggle:()=>{setOpen(prev=>{const next=!prev;writeOvOpen('quota',next);return next;});},
        bodyClass:'pt-ov-quota-body',
        children
      });
    }
    function Outline(){useData();const data=env.currentState?env.currentState():env.state();if(!data)return null;const turns=Array.isArray(data.turns)?data.turns:[];const lastIdx=turns.length-1;return h('nav',{'aria-label':text('会话目录'),'data-testid':'agy-turn-outline',className:'pt-outline'},...turns.map((turn,idx)=>h('button',{key:turn.turnNumber,type:'button',className:'pt-outline-item','data-active':idx===lastIdx?'true':undefined,'data-pt-tip':`${turn.turnNumber}. ${turn.promptTitle}`,'data-pt-tip-place':'right','aria-label':`${turn.turnNumber}. ${turn.promptTitle}`,onClick:()=>env.navigateTurn(turn)},h('span',{className:'pt-outline-bar','aria-hidden':true}))));}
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
      },[requests,rangeStart,rangeEnd,metric]);
      return card('用量热力图',h('div',{className:'pt-heat'},
        h('div',{className:'pt-heat-grid','data-testid':'agy-usage-heatmap'},...cells),
        h('div',{className:'pt-heat-axis'},...ticks.map((lbl,i)=>h('span',{key:i},lbl)))),
        h(Tabs,{value:metric,onChange:setMetric,items:[['tokens','Token'],['requests',text('请求')]]}));
    }
    const retryErrorsLabel=()=>text('重试错误');
    function Health({summary}){
      const entries=summary.models.filter(m=>m.requests).slice(0,8);
      const successRate=({success,errors})=>success+errors?`${Math.round(success/(success+errors)*100)}%`:null;
      const overallRate=successRate(summary);
      const renderBucket=(bucket,index)=>{
        const {good=0,errors=0,recorded=0,retryErrorCount=0}=bucket||{};
        const completed=good+errors;
        const counts=[completed?`${good}/${completed} ${t('成功')}`:'',recorded?`${recorded} ${t('已记录')}`:''].filter(Boolean).join(' + ');
        const retryCount=retryErrorCount?`${retryErrorCount} ${retryErrorsLabel()}`:'';
        const tip=[counts,retryCount].filter(Boolean).join(' / ')||text('无请求');
        const background=errors?'var(--error)':good?'var(--success)':recorded?'color-mix(in srgb,var(--primary) 22%,var(--secondary))':undefined;
        return h('span',{key:index,className:'pt-health-cell','data-pt-tip':tip,style:background?{background,opacity:good&&!errors ? .75 : 1}:undefined});
      };
      return card(text('模型健康时间线'),h('div',{className:'pt-health'},
        ...entries.map(model=>{
          const modelLabel=model.id||t('未知模型');
          return h('div',{key:model.id||'__unknown__',className:'pt-health-row'},
            h('span',{className:'pt-label','data-pt-tip':modelLabel},modelLabel),
            h('div',{className:'pt-health-rail'},...Array.from({length:32},(_,index)=>renderBucket(model.healthBuckets[index],index))),
            h('span',null,successRate(model)||'-'));
        }),
        !entries.length&&h('div',{className:'pt-distribution-empty pt-muted'},text('此时间范围内暂无请求'))),
      h('span',{className:'pt-muted'},overallRate?`${overallRate} ${t('成功')}`:'-'));
    }
    function DistributionRing({metric,total,entries,testIdPrefix='',ariaLabels=null,nameOf=null,dataAttr='data-model',onSelect=null}){
      const label='Token';
      const ariaLabel=ariaLabels?.tokens||text('各模型 Token 占比');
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
            const name=nameOf?nameOf(model):(model.id==='__other__'?text('其他'):(model.id||t('未知模型')));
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
          const modelLabel=model.id==='__other__'?text('其他'):(model.id||t('未知模型'));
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
            ?h('div',{className:'pt-dist-card-empty','data-testid':'agy-distribution-empty'},text('此时间范围内暂无请求'))
            :h('div',{className:'pt-dist-card-legend','data-testid':legendTestId},...rows)));
      };
      return h('div',{className:'pt-distribution-split','data-testid':'agy-usage-distribution'},
        renderCard('tokens',text('Token 分布'),'agy-distribution-legend'));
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
      const labelOf=p=>p.isOther?text('其他'):p.unassigned?text('未归属项目'):(p.displayName||p.name);
      const fmtVal=v=>n(v);
      const totalMetric=projects.reduce((sum,p)=>sum+metricVal(p),0);
      const selectedProject=selectedId?projects.find(p=>p.id===selectedId)||null:null;

      const body=(()=>{
        if(!projects.length){
          return h('div',{className:'pt-distribution-empty pt-muted','data-testid':'agy-project-usage-empty'},text('此时间范围内暂无请求'));
        }
        const metricLabel=metric==='requests'?text('请求'):'Token';
        const topEntries=typeof D.distributionProjects==='function'
          ?D.distributionProjects(projects,{metric,limit:5}).map(entry=>({...entry,name:labelOf(entry)}))
          :[
              ...projects.slice(0,5).map(p=>({id:p.id,name:labelOf(p),value:metricVal(p),unassigned:p.unassigned,isOther:false})),
              ...(projects.length>5?[{id:'__other__',name:text('其他'),value:projects.slice(5).reduce((sum,p)=>sum+metricVal(p),0),isOther:true}]:[])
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
            h('svg',{viewBox:'0 0 200 200',role:'img','aria-label':text('项目用量统计'),'data-testid':'agy-project-donut'},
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
            h('button',{type:'button',className:'pt-project-donut-clear','aria-label':text('返回全部项目'),onClick:clearSelectedId},'×')));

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
            const rowTipParts=[p.path||label,`${t('请求次数')}: ${n(p.requests)} / ${text('会话')}: ${n(p.conversations)}`];
            if(p.cacheHitPercent!=null)rowTipParts.push(`${text('缓存命中')}: ${p.cacheHitPercent.toFixed(1)}%`);
            const secondary=metric==='requests'?`${n(p.tokens)} Token`:`${n(p.requests)} ${text('次')}`;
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
                    'aria-label':text('在请求事件中查看'),
                    'data-pt-tip':text('在请求事件中查看'),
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
            expanded?text('收起'):text(`展开全部 ${projects.length} 个项目`)));

        return h('div',{className:'pt-projects'},donutEl,listEl);
      })();

      return card(text('项目用量统计'),body,h(Tabs,{value:metric,onChange:setMetric,items:[['tokens','Token'],['requests',text('请求')]]}));
    }
    function Status({value}){return h('span',{className:'pt-status','data-state':value},h('span',{className:'pt-status-dot','aria-hidden':true}),t(value==='success'?'成功':value==='error'?'错误':'已记录'));}
    const cacheTone=(pct,anomaly)=>anomaly?'drop':pct==null?'neutral':pct>=75?'high':pct>0&&pct<40?'low':'neutral';
    const overviewRangeItems=(includeCustom=true)=>[['weeklyQuota',text('本轮周限额内用量')],['today',text('今天')],['24h',text('最近 24 小时')],['yesterday',text('昨天')],['week',text('本周')],['month',text('本月')],['30d',text('最近 30 天')],['all',text('全部时间')],...(includeCustom?[['custom',text('自定义')]]:[])];
    const formatAccountLabel=(email,compact=false)=>{const key=String(email||'').trim().toLowerCase();if(!key)return text('未归属');return compact?(key.split('@')[0]||key):key;};
    const collectAccountEmails=(dashboard,rows,activeEmail,rowsAreEmails=false)=>{const seen=new Set(),list=[];const add=value=>{const key=String(value||'').trim().toLowerCase();if(key&&!seen.has(key)){seen.add(key);list.push(key);}};add(activeEmail);for(const e of dashboard?.accountEmails||[])add(e);for(const r of rows||[])add(rowsAreEmails?r:r?.accountEmail);return list;};
    function OverviewSkeleton(){
      const bar=(w,hPx=12,cls='')=>h('span',{className:`pt-skel ${cls}`.trim(),style:{width:typeof w==='number'?`${w}px`:w,height:`${hPx}px`},'aria-hidden':true});
      return h('div',{className:'pt-stack','data-testid':'agy-overview-skeleton','aria-busy':'true','aria-label':text('正在加载概览数据')},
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
      return h('div',{className:'pt-stack','data-testid':'agy-events-skeleton','aria-busy':'true','aria-label':text('正在加载事件记录')},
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
    const eventSourceOf=r=>r?.source==='cli'?'cli':'app';
    const usageSourceItems=rowsOrSet=>{
      let sources;
      if(rowsOrSet instanceof Set){
        sources=rowsOrSet;
      }else{
        sources=new Set();
        for(const r of rowsOrSet||[])sources.add(eventSourceOf(r));
      }
      return sources.has('cli')?[['all',text('全部来源')],['app','App'],['cli','CLI']]:[];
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
      const opts=env.options?.()||{},lang='zh-CN',defaultPreset='weeklyQuota';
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
      const sourceItems=useMemo(()=>usageSourceItems(reqIndex.sources),[reqIndex]);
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
      const accountItems=[['all',text('全部账号')],...accountEmails.map(email=>[email,formatAccountLabel(email,false)]),...(hasUnattributed?[['__unattributed__',text('历史未归属')]]:[])];
      const activeModels=modelSummary.models.filter(m=>m.requests>0),distEntries=D.distributionModels(modelSummary.models);
      const totalIn=(summary.inputTokens||0)+(summary.cacheReadTokens||0);
      const fmtCycleFull=ms=>new Date(ms).toLocaleString(lang,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
      const fmtCycleShort=ms=>new Date(ms).toLocaleString(lang,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
      const activePools=range.activePools||[];
      const singleReset=activePools.length<=1||activePools.every(p=>Math.abs(p.resetTimeMs-activePools[0].resetTimeMs)<60000);
      const weeklyLabel=range.status==='active'
        ?(singleReset
          ?text(`${fmtCycleFull(range.start)} - 现在（${fmtCycleShort(range.resetTimeMs)} 重置）`)
          :text(`${fmtCycleFull(range.start)} - 现在（${activePools.map(p=>`${p.label} ${fmtCycleShort(p.resetTimeMs)}`).join(' / ')} 重置）`))
        :range.status==='unstarted'
          ?text('本轮周限额尚未开始消耗（剩余 100%）')
          :range.status==='expired'
            ?text('本轮周限额已过重置时间，待刷新最新周期')
            :!env.account?.()
              ?text('最近 7 天（正在同步周限额重置时间…）')
              :text('最近 7 天（暂未读取到周限额周期）');
      const weeklyTitle=range.status==='active'&&activePools.length>0?activePools.map(p=>`${p.label}: ${fmtCycleFull(p.startMs)} - ${fmtCycleFull(p.resetTimeMs)}`).join('\n'):undefined;
      const rangeSummaryText=preset==='weeklyQuota'
        ?weeklyLabel
        :preset==='all'
          ?text('全部时间')
          :preset==='today'
            ?`${new Date(range.start).toLocaleDateString(lang)} 00:00 - ${text('现在')}`
            :preset==='yesterday'
              ?`${new Date(range.start).toLocaleDateString(lang)} 00:00 - 24:00`
              :preset==='24h'
                ?`${fmtCycleShort(range.start)} - ${text('现在')}`
                :`${new Date(range.start).toLocaleDateString(lang)} - ${new Date(range.end).toLocaleDateString(lang)}`;
      const showWeeklySourceNote=Boolean(showAccountFilter&&accountEmails.length>1&&effectiveAccountFilter==='all'&&preset==='weeklyQuota');
      const weeklySourceTip=`${text('未开启共享额度池，全部账号按当前主账号的周限额重置周期统计')}${activeEmail?` (${activeEmail})`:''}`;
      const activeProjectObj=effectiveProjectFilter&&typeof D.summarizeProjects==='function'?D.summarizeProjects(rangeReqs).find(p=>p.id===effectiveProjectFilter)||null:null;
      const activeProjectLabel=effectiveProjectFilter?(effectiveProjectFilter==='__unassigned__'?text('未归属项目'):(activeProjectObj?.displayName||activeProjectObj?.name||effectiveProjectFilter)):'';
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
          'data-pt-tip':text('查看错误事件'),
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
        const lines=[`${text('平均')}: ${fmtTtft(model.avgTtftMs)}`];
        const qParts=[];
        if(Number.isFinite(model.p50TtftMs)&&model.p50TtftMs>0)qParts.push(`P50: ${fmtTtft(model.p50TtftMs)}`);
        if(Number.isFinite(model.p90TtftMs)&&model.p90TtftMs>0)qParts.push(`P90: ${fmtTtft(model.p90TtftMs)}`);
        if(qParts.length)lines.push(qParts.join(' / '));
        const sampleCount=Number.isFinite(model.ttftCount)&&model.ttftCount>0?model.ttftCount:null;
        const bufferedCount=Number.isFinite(model.bufferedTtftCount)&&model.bufferedTtftCount>0?model.bufferedTtftCount:0;
        const genuineCount=Number.isFinite(model.genuineTtftCount)?model.genuineTtftCount:(sampleCount!=null?Math.max(0,sampleCount-bufferedCount):null);
        if(sampleCount!=null){
          if(genuineCount===0&&bufferedCount>0)lines.push(`${text('样本')}: ${sampleCount} (${text('仅短尾缓冲')})`);
          else if(bufferedCount>0)lines.push(`${text('样本')}: ${sampleCount} (${text('已排除短尾缓冲')}: ${bufferedCount})`);
          else lines.push(`${text('样本')}: ${sampleCount}`);
        }else if(bufferedCount>0){
          lines.push(`${text('短尾缓冲样本')}: ${bufferedCount}`);
        }
        return lines.join('\n');
      };
      const tokensTip=model=>{
        if(!(model.tokens>0))return undefined;
        const lines=[
          `${text('未缓存输入')}: ${n(model.inputTokens||0)}`,
          `${t('缓存读取')}: ${n(model.cacheReadTokens||0)}`,
          `${t('输出')}: ${n(model.outputTokens||0)}`
        ];
        if(model.thinkingTokens>0)lines.push(`${t('思考 Token')}: ${n(model.thinkingTokens)}`);
        return lines.join('\n');
      };
      const activeChips=[];
      if(effectiveProjectFilter){
        activeChips.push(h('span',{key:'project',className:'pt-filter-chip','data-testid':'agy-overview-chip-project'},
          h('span',{'data-pt-tip':activeProjectObj?.path||activeProjectLabel},`${text('项目')}: ${activeProjectLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-overview-chip-project-clear','aria-label':text('清除项目筛选'),onClick:()=>setProjectFilter(null)},'×')));
      }
      if(effectiveModelFilter){
        activeChips.push(h('span',{key:'model',className:'pt-filter-chip','data-testid':'agy-overview-chip-model'},
          h('span',{'data-pt-tip':activeModelLabel},`${t('模型')}: ${activeModelLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-overview-chip-model-clear','aria-label':text('清除模型筛选'),onClick:()=>updateViewState({modelFilter:null})},'×')));
      }
      return h('div',{className:'pt-stack'},
        h('div',{className:'pt-toolbar pt-filter-bar','data-testid':'agy-overview-filter-bar'},
          h(Select,{value:preset,onChange:next=>{setPreset(next);},label:text('时间范围'),testId:'agy-range',items:overviewRangeItems(true)}),
          showAccountFilter&&h(Select,{value:effectiveAccountFilter,onChange:setAccountFilter,label:text('账号'),testId:'agy-overview-account-filter',items:accountItems,preserveValueText:true}),
          sourceItems.length>0&&h(Select,{value:effectiveSourceFilter,onChange:setSourceFilter,label:text('来源'),testId:'agy-overview-source-filter',items:sourceItems,preserveValueText:true}),
          preset==='custom'&&h(DateRangePicker,{start,end,onChange:(a,b)=>{setStart(a);setEnd(b);}}),
          preset!=='custom'&&h('span',{className:'pt-muted','data-testid':'agy-range-summary','data-pt-tip':preset==='weeklyQuota'?weeklyTitle:undefined},rangeSummaryText),
          showWeeklySourceNote&&h('span',{className:'pt-range-note','data-testid':'agy-weekly-source-note','data-pt-tip':weeklySourceTip},text('周周期按当前主账号计算')),
          activeChips.length>0&&h('div',{className:'pt-active-filters','data-testid':'agy-overview-active-filters'},
            ...activeChips,
            typeof onDrillDown==='function'&&h('button',{
              type:'button',
              className:'pt-filter-chip-action',
              'data-testid':'agy-overview-drill-requests',
              onClick:()=>onDrillDown(buildDrillPayload({tab:'requests'}))
            },icon('open_in_new',12),text('查看筛选请求')),
            activeChips.length>1&&h('button',{
              type:'button',
              className:'pt-filter-chip-action',
              'data-testid':'agy-overview-chips-clear-all',
              onClick:()=>updateViewState({projectFilter:null,modelFilter:null})
            },t('清除筛选')))),
        h('div',{className:'pt-metrics'},
          h(Metric,{label:'请求次数',value:n(summary.requests.length),detail:requestDetail,values:summary.points.map(p=>p.requests),iconName:'swap_horiz'}),
          h(Metric,{label:'累计 Token',value:h(R.Fragment,null,n(summary.tokens)),detail:h('div',{style:{display:'flex',flexDirection:'column',gap:2}},h('span',null,`${n(totalIn)} ${t('输入')} / ${n(summary.outputTokens)} ${t('输出')}`),summary.cacheHitPercent!=null&&h('span',{'data-pt-tip':text(`缓存读取 ${n(summary.cacheReadTokens)} / 总输入 ${n(totalIn)}`)},text('缓存命中 '),h('span',{className:'pt-cache-hit','data-tone':cacheTone(summary.cacheHitPercent,false),'data-testid':'agy-overview-cache-hit'},`${summary.cacheHitPercent.toFixed(1)}%`),` (${n(summary.cacheReadTokens)})`)),values:summary.points.map(p=>p.tokens),iconName:'token'})),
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
        card(text('模型数据'),activeModels.length?h('div',{className:'pt-table-wrap'},h('table',{className:'pt-table','data-testid':'agy-model-statistics'},h('thead',null,h('tr',null,...[['模型',t('模型')],['请求次数',t('请求次数')],['Token',t('Token')],['缓存命中',t('缓存命中')],['平均首字',text('平均首字')],['平均速度',t('平均速度')],['峰值速度',t('峰值速度')]].map(([key,label])=>h('th',{key,className:key==='模型'?'':'numeric'},label)))),h('tbody',null,...activeModels.flatMap(model=>{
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
              h('span',{className:'pt-label','data-pt-tip':`${modelLabel}\n${text('点击按此模型筛选概览')}`},modelLabel),
              variantGroup&&h('button',{
                type:'button',
                className:'pt-variant-toggle',
                'data-testid':`agy-model-variants-toggle-${mKey}`,
                'aria-expanded':isVariantsExpanded,
                'aria-label':isVariantsExpanded?text('收起路由变体对照'):text('展开路由变体对照'),
                'data-pt-tip':`${isVariantsExpanded?text('收起路由变体对照'):text('展开路由变体对照')} (${variantGroup.variantCount})`,
                onKeyDown:e=>e?.stopPropagation?.(),
                onClick:e=>{e?.stopPropagation?.();setExpandedModelVariants(prev=>({...prev,[mKey]:!prev[mKey]}));}
              },h('span',{className:'pt-variant-chevron','aria-hidden':true},icon('chevron_right',12)),String(variantGroup.variantCount)),
              typeof onDrillDown==='function'&&h('button',{
                type:'button',
                className:'pt-drill-btn',
                'data-testid':`agy-model-drill-${mKey}`,
                'aria-label':text('在请求事件中查看'),
                'data-pt-tip':text('在请求事件中查看'),
                onKeyDown:e=>e?.stopPropagation?.(),
                onClick:e=>{e?.stopPropagation?.();onDrillDown(buildDrillPayload({tab:'requests',modelId:mKey}));}
              },icon('open_in_new',12)))),
            h('td',{className:'numeric'},n(model.requests)),
            h('td',{className:'numeric','data-testid':'agy-model-tokens','data-pt-tip':tokensTip(model)},n(model.tokens)),
            h('td',{className:'numeric','data-testid':'agy-model-cache-hit','data-pt-tip':mTotalIn>0?text(`缓存读取 ${n(model.cacheReadTokens)} / 总输入 ${n(mTotalIn)}`):undefined},h('span',{className:'pt-cache-hit','data-tone':cacheTone(model.cacheHitPercent,false)},model.cacheHitPercent==null?'-':`${model.cacheHitPercent.toFixed(1)}%`)),
            h('td',{className:'numeric','data-testid':'agy-model-avg-ttft','data-pt-tip':ttftTip(model)},Number.isFinite(model.avgTtftMs)&&model.avgTtftMs>0?`${(model.avgTtftMs/1000).toFixed(1)}s`:'-'),
            h('td',{className:'numeric'},model.avgTps==null?'-':`${model.avgTps.toFixed(1)} tok/s`),
            h('td',{className:'numeric'},model.peakTps==null?'-':`${model.peakTps.toFixed(1)} tok/s`));
          if(!isVariantsExpanded)return[parentRow];
          const variantRows=variantGroup.variants.map((v,vIdx)=>{
            const vTotalIn=(v.inputTokens||0)+(v.cacheReadTokens||0);
            const vLabel=v.unrecorded?text('未记录'):v.label;
            const vRoutingDesc=v.routingKind==='mismatch'?text('异族返回')
              :v.routingKind==='variant'?text('同族路由变体（多为灰度或分档）')
              :v.routingKind==='matched'?text('一致'):'';
            const vNameTip=v.unrecorded
              ?text('历史缓存或空流请求未记录实际返回模型')
              :[`${text('实际返回')}: ${v.responseModel}`,vRoutingDesc].filter(Boolean).join('\n');
            const vSpeedTip=v.avgTps==null
              ?undefined
              :(v.avgTpsMode==='stream'
                ?[
                  `${text('流式均速（已隔离短尾缓冲）')}: ${v.streamAvgTps.toFixed(1)} tok/s (${v.streamCount})`,
                  v.wholeCount>0?`${text('另含端到端样本未混算')}: ${v.wholeCount}`:''
                ].filter(Boolean).join('\n')
                :`${text('仅端到端样本（未混入流式均速）')}: ${v.wholeAvgTps.toFixed(1)} tok/s (${v.wholeCount})`);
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
                v.routingKind==='mismatch'&&h('span',{className:'pt-routing-tag','data-routing':'mismatch'},text('异族返回')),
                !v.unrecorded&&typeof onDrillDown==='function'&&h('button',{
                  type:'button',
                  className:'pt-drill-btn',
                  'data-testid':`agy-model-variant-drill-${mKey}-${vIdx}`,
                  'aria-label':text('在请求事件中查看此变体'),
                  'data-pt-tip':text('在请求事件中查看此变体'),
                  onKeyDown:e=>e?.stopPropagation?.(),
                  onClick:e=>{e?.stopPropagation?.();onDrillDown(buildDrillPayload({tab:'requests',modelId:mKey,variantResponseModel:v.responseModel,variantModelEnum:v.modelEnum??null}));}
                },icon('open_in_new',11)))),
              h('td',{className:'numeric','data-pt-tip':vReqTip},n(v.requests)),
              h('td',{className:'numeric','data-pt-tip':tokensTip(v)},n(v.tokens)),
              h('td',{className:'numeric','data-pt-tip':vTotalIn>0?text(`缓存读取 ${n(v.cacheReadTokens)} / 总输入 ${n(vTotalIn)}`):undefined},h('span',{className:'pt-cache-hit','data-tone':cacheTone(v.cacheHitPercent,false)},v.cacheHitPercent==null?'-':`${v.cacheHitPercent.toFixed(1)}%`)),
              h('td',{className:'numeric','data-pt-tip':ttftTip(v)},Number.isFinite(v.avgTtftMs)&&v.avgTtftMs>0?`${(v.avgTtftMs/1000).toFixed(1)}s`:'-'),
              h('td',{className:'numeric','data-testid':`agy-model-variant-tps-${mKey}-${vIdx}`,'data-pt-tip':vSpeedTip},v.avgTps==null?'-':`${v.avgTps.toFixed(1)} tok/s`),
              h('td',{className:'numeric'},v.peakTps==null?'-':`${v.peakTps.toFixed(1)} tok/s`));
          });
          return[parentRow,...variantRows];
        })))):h('div',{className:'p-6 text-center pt-muted'},text('此时间范围内暂无请求'))));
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
      const sourceItems=useMemo(()=>usageSourceItems(errors?[...raw,...(dashboard?.requests||[])]:raw),[raw,dashboard?.requests,errors]);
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
      const accountItems=[['all',text('全部账号')],...accountEmails.map(email=>[email,formatAccountLabel(email,false)]),...(hasUnattributed?[['__unattributed__',text('历史未归属')]]:[])];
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
      const activeProjectLabel=projectFilter?(projectFilter==='__unassigned__'?text('未归属项目'):(activeProjectObj?.displayName||activeProjectObj?.name||projectLabelHint||projectFilter)):'';
      const activeModelGroupLabel=modelGroup?(modelGroup==='__unknown__'?t('未知模型'):modelGroup):'';
      const eventChips=[];
      if(projectFilter){
        eventChips.push(h('span',{key:'project',className:'pt-filter-chip','data-testid':'agy-events-chip-project'},
          h('span',{'data-pt-tip':activeProjectObj?.path||activeProjectLabel},`${text('项目')}: ${activeProjectLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-events-chip-project-clear','aria-label':text('清除项目筛选'),onClick:()=>{setProjectFilter(null);setProjectLabelHint('');}},'×')));
      }
      if(modelGroup){
        eventChips.push(h('span',{key:'model',className:'pt-filter-chip','data-testid':'agy-events-chip-model'},
          h('span',{'data-pt-tip':activeModelGroupLabel},`${t('模型')}: ${activeModelGroupLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-events-chip-model-clear','aria-label':text('清除模型筛选'),onClick:()=>setModelGroup(null)},'×')));
      }
      if(variantFilter){
        const variantChipLabel=variantFilter.modelEnum!=null?`${variantFilter.responseModel} (#${variantFilter.modelEnum})`:variantFilter.responseModel;
        eventChips.push(h('span',{key:'variant',className:'pt-filter-chip','data-testid':'agy-events-chip-variant'},
          h('span',{'data-pt-tip':variantChipLabel},`${text('实际返回')}: ${variantChipLabel}`),
          h('button',{type:'button',className:'pt-filter-chip-clear','data-testid':'agy-events-chip-variant-clear','aria-label':text('清除变体筛选'),onClick:()=>setVariantFilter(null)},'×')));
      }
      const columns=errors?['时间','模型','错误','']:['时间','模型','结果','速度 / 延迟','输入','缓存读取',text('缓存命中率'),'输出'];
      const copy=async r=>{try{await navigator.clipboard.writeText(r.error);setCopied(r.id);setCopyError('');}catch{setCopyError(text('复制失败，请重试'));}};
      const speedTip=r=>{
        const parts=[];
        const compact=isCompaction(r);
        if(compact){
          if(r.tps!=null&&r.tps>0)parts.push(text(`压缩总吞吐（含预填充）：${r.tps} tok/s`));
          if(r.durationMs!=null)parts.push(text(`压缩总耗时：${(r.durationMs/1000).toFixed(1)}s`));
          return parts.length?parts.join('\n'):undefined;
        }
        if(r.tps!=null)parts.push(r.tpsMode==='whole'?text(`端到端吞吐（短尾缓冲）：${r.tps} tok/s`):text(`流式生成速度：${r.tps} tok/s`));
        if(r.wholeTps!=null&&r.tpsMode==='stream')parts.push(text(`含首字端到端吞吐：${r.wholeTps} tok/s`));
        if(r.ttftMs!=null)parts.push(text(`首字延迟 (TTFT)：${(r.ttftMs/1000).toFixed(1)}s`));
        if(r.streamingMs!=null)parts.push(text(`流式输出耗时：${(r.streamingMs/1000).toFixed(1)}s`));
        return parts.length?parts.join('\n'):undefined;
      };
      const anomalyTip=a=>{
        if(!a)return undefined;
        const sec=Math.round(a.gapMs/1000);
        if(a.kind==='missed')return text(`短间隔连续未命中：距上次同模型请求（输入 ${n(a.prevTotalIn)}）仅 ${sec} 秒，缓存读取仍为 0`);
        return text(`短间隔${a.kind==='cleared'?'缓存清空':'缓存骤降'}：距上次同模型请求 ${sec} 秒，缓存命中率由 ${a.prevHit.toFixed(1)}% (${n(a.prevCache)}) 降至 ${a.curHit.toFixed(1)}% (${n(a.curCache)})`);
      };
      return h('div',{className:'pt-stack'},
        h('div',{className:'pt-toolbar pt-filter-bar','data-testid':errors?'agy-errors-filter-bar':'agy-requests-filter-bar'},
          h('div',{className:'pt-search'},icon('search',15,{'aria-hidden':true}),h('input',{ref:searchRef,type:'search',value:query,style:{outline:'none',boxShadow:'none',border:0,background:'transparent'},'aria-label':t('搜索事件'),placeholder:t('搜索事件'),onChange:e=>setQuery(e.target.value)})),
          showAccountFilter&&h(Select,{value:effectiveAccountFilter,onChange:next=>{setUserPickedAccount(true);setAccountFilter(next);},label:text('账号'),testId:'agy-account-filter',items:accountItems,preserveValueText:true}),
          sourceItems.length>0&&h(Select,{value:effectiveSourceFilter,onChange:setSourceFilter,label:text('来源'),testId:'agy-source-filter',items:sourceItems,preserveValueText:true}),
          h(Select,{value:model,onChange:next=>{setModel(next);setModelGroup(null);},label:'模型',testId:'agy-model-filter',items:[['all','全部模型'],...models.map(m=>[m,m])]}),
          h(Select,{value:scope,onChange:setScope,label:text('会话'),testId:'agy-scope-filter',items:[['all','全部会话'],['current','当前会话']]}),
          !errors&&h(Select,{value:status,onChange:setStatus,label:'结果',testId:'agy-result-filter',items:[['all','全部结果'],['success','成功'],['error','错误'],['recorded','已记录'],['cache-drop',text('缓存异常')],['routing-diff',text('路由变体/差异')]]}),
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
              const switchTip=routingSwitch?`${routingSwitch.from} → ${routingSwitch.to} (${routingSwitch.nearAccountSwitch?text('与切号同步'):text('同账号内切换')})`:'';
              const modelTip=[
                r.model||'',
                r.responseModel?`${text('实际返回')}: ${r.responseModel}`:'',
                r.responseModelFull&&r.responseModelFull!==r.responseModel?`${text('完整模型')}: ${r.responseModelFull}`:'',
                r.serviceTier?`${text('服务档位')}: ${r.serviceTier}`:'',
                routing.kind==='mismatch'?text('异族返回'):routing.kind==='variant'?text('同族路由变体（多为灰度或分档）'):'',
                switchTip
              ].filter(Boolean).join('\n')||undefined;
              const showRoutingSubline=Boolean(!compact&&r.responseModel&&(routing.kind==='variant'||routing.kind==='mismatch'||routingSwitch));
              const sourceBadgeEl=showSourceBadge&&h('span',{className:'pt-source-tag','data-source':reqSource,'data-testid':'agy-request-source-badge',translate:'no','data-pt-tip':reqSource==='cli'?text('Antigravity CLI 终端'):text('Antigravity 桌面端')},reqSource==='cli'?'CLI':'App');
              const mismatchBadgeEl=routing.kind==='mismatch'&&h('span',{className:'pt-routing-tag','data-routing':'mismatch','data-testid':'agy-request-routing-badge','data-pt-tip':modelTip},text('异族返回'));
              const switchBadgeEl=routingSwitch&&h('span',{className:'pt-routing-tag','data-routing':'switched','data-testid':'agy-request-routing-switch-badge','data-pt-tip':switchTip},'⇄');
              const inlineSubMeta=showRoutingSubline&&!errors;
              return h('tr',{key:`${errors?'err':'req'}:${r.id}:${index}`,className:anomaly?'pt-cache-drop-row':undefined,'data-cache-anomaly':anomaly?anomaly.kind:undefined},
                h('td',{className:'pt-muted pt-date'},h(errors?'div':R.Fragment,errors?{className:'pt-error-cell-content'}:null,time(r.timestampMs),(showAccountFilter&&effectiveAccountFilter==='all')&&h('div',{className:'pt-label','data-testid':'agy-request-account',style:{fontSize:11,opacity:.85},'data-pt-tip':reqEmail?reqEmail:text('升级前或未记录账号时间线的历史请求')},formatAccountLabel(reqEmail,true)))),
                h('td',{'data-pt-tip':modelTip},h(errors?'div':R.Fragment,errors?{className:'pt-error-cell-content'}:null,
                  h('div',{className:'pt-model-cell'},
                    h('span',{className:'pt-error-text'},r.model||t('未知模型')),
                    !inlineSubMeta&&mismatchBadgeEl,
                    !inlineSubMeta&&switchBadgeEl,
                    !inlineSubMeta&&sourceBadgeEl,
                    compact&&h('span',{className:'pt-compaction-tag','data-testid':'agy-request-compaction-badge','data-pt-tip':text('上下文压缩')},text('压缩'))),
                  showRoutingSubline&&h('div',{className:'pt-routing-meta'},
                    inlineSubMeta&&sourceBadgeEl,
                    inlineSubMeta&&mismatchBadgeEl,
                    inlineSubMeta&&switchBadgeEl,
                    h('span',{className:'pt-routing-subline','data-routing':routing.kind,'data-testid':'agy-request-routing-subline','data-pt-tip':modelTip},r.responseModel))
                )),
                errors?h(R.Fragment,null,h('td',null,
                  /stream\s+idle\s+timeout|stream\s+reading\s+error\b.*(?:unexpected\s+eof|context\s+deadline\s+exceeded|idle\s+timeout)/i.test(String(r.error||''))
                    ?h('span',{className:'pt-model-cell'},
                        h('span',{className:'pt-cache-drop-tag','data-testid':'agy-error-stream-stall-badge','data-pt-tip':text('上游流式连接意外中断或触发内核 10 分钟空闲超时')},text('断流超时')),
                        h('span',{className:'pt-error-text',title:r.error||undefined,'data-pt-tip':r.error||undefined,'data-pt-tip-mono':'true'},r.error))
                    :h('span',{className:'pt-error-text',title:r.error||undefined,'data-pt-tip':r.error||undefined,'data-pt-tip-mono':'true'},r.error)),
                  h('td',{className:'pt-error-copy'},h(Uy,{variant:'ghost',size:'icon',tooltip:t(copied===r.id?'已复制':'复制'),'aria-label':text('复制错误'),'data-testid':'agy-copy-error',onClick:()=>{void copy(r);}},icon(copied===r.id?'check':'content_copy',15)))):
                h(R.Fragment,null,
                  h('td',null,h(Status,{value:r.status})),
                  h('td',{className:'numeric','data-pt-tip':speedTip(r)},r.tps==null?'-':`${r.tps} tok/s`,h('div',{className:'pt-muted'},r.ttftMs!=null?`${(r.ttftMs/1000).toFixed(1)}s`:(compact&&r.durationMs!=null?`${(r.durationMs/1000).toFixed(1)}s`:'-'))),
                  h('td',{className:'numeric'},n(r.inputTokens)),
                  h('td',{className:'numeric'},n(r.cacheReadTokens)),
                  h('td',{className:'numeric','data-testid':'agy-request-cache-hit','data-pt-tip':anomalyTip(anomaly)},
                    h('span',{className:'pt-cache-hit','data-tone':hitTone},r.cacheHitPercent==null?'-':`${r.cacheHitPercent.toFixed(1)}%`),
                    anomaly&&h('div',null,h('span',{className:'pt-cache-drop-tag','data-testid':'agy-cache-drop-badge'},text(anomaly.kind==='cleared'?'缓存异常':anomaly.kind==='missed'?'未命中':'骤降')))),
                  h('td',{className:'numeric'},n(r.outputTokens))));
            }))),
          !rows.length&&h('div',{className:'pt-empty-state','data-testid':'agy-events-empty'},
            h('span',{className:'pt-empty-icon','aria-hidden':true},icon(raw.length?'search':'receipt_long',18)),
            h('strong',{role:'status'},raw.length?text('无匹配结果'):t(errors?'暂无错误记录':'暂无请求记录')),
            raw.length>0&&h(Uy,{variant:'secondary',size:'sm',type:'button',onClick:resetFilters,'data-testid':'agy-events-clear-filter'},text('清除筛选')))),
        h('div',{className:'pt-row pt-muted'},`${Math.min(limit,rows.length)} / ${rows.length}`,rows.length>limit&&button('显示更多',()=>setLimit(limit+100))));
    }
    function PlanBadge({tier}){const cap=env.capabilities()||{},plan=tier?D.subscriptionIdentity(tier):(cap.subscription||D.subscriptionIdentity(cap.tier||{id:cap.planId,name:cap.plan}));return h('span',{className:'pt-plan-badge','data-plan':plan.style,'data-testid':'agy-subscription-badge','data-pt-tip':plan.family==='ultra'&&!plan.multiplier?text('客户端未提供 Ultra 倍率'):undefined},h('span',{className:'pt-plan-symbol'},icon(plan.family==='ultra'?'auto_awesome':'verified',20)),plan.label);}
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
      const H=helpers(),lang='zh-CN',now=Date.now();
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
        if(ms<=now)return text('预计已重置');
        const cd=H?.formatResetCountdown?H.formatResetCountdown(ms,now,lang):'';
        return cd||fmtAxis(ms);
      };
      const observedLabel=Number.isFinite(info.observedAtMs)
        ?(H?.formatRelativeTime?`${text('观测于 ')}${H.formatRelativeTime(info.observedAtMs,now,lang)}`:fmtAxis(info.observedAtMs))
        :'';
      const resetLabel=info.likelyReset?text('预计已重置'):fmtReset(info.resetTimeMs);
      const pctText=info.observedFraction==null?'-':`${(info.observedFraction*100).toFixed(1)}%`;
      const spanLabel=chart.hasCurve&&chart.spanMs>0?(H?.formatBurnSpan?H.formatBurnSpan(chart.spanMs,lang):`${Math.max(1,Math.round(chart.spanMs/60000))}m`):'';
      const deltaSummary=chart.hasCurve
        ?(chart.consumedPercent>=0.1
          ?`${text('净消耗 ')}${chart.consumedPercent.toFixed(1)}%`
          :chart.deltaPercent>=0.1
            ?`${text('回升 ')}+${chart.deltaPercent.toFixed(1)}%`
            :text('区间内无变化'))
        :'';
      const cleanGradId=`pt-burn-g-${String(info.key||'curve').replace(/[^a-zA-Z0-9_-]/g,'')}`;
      return h('div',{className:'pt-burn-card','data-agy-powertools-root':'burn-popover'},
        h('div',{className:'pt-burn-pop-head'},
          h('div',{className:'pt-burn-pop-title'},
            h('span',null,info.groupLabel||'-'),
            h('span',{className:'pt-acct-win-tag'},info.window==='weekly'?text('周'):'5H')),
          info.likelyReset
            ?h('span',{className:'pt-quota-reset-badge','data-testid':'agy-burn-likely-reset'},text('预计已重置'))
            :h('span',{className:'pt-burn-pop-pct',style:{color:strokeColor}},pctText)),
        (observedLabel||resetLabel)&&h('div',{className:'pt-burn-pop-meta'},
          observedLabel&&h('span',{'data-testid':'agy-burn-observed-at'},observedLabel),
          resetLabel&&!info.likelyReset&&h('span',{'data-testid':'agy-burn-reset-at'},resetLabel),
          info.likelyReset&&info.observedFraction!=null&&h('span',null,`${text('上次观测 ')}${pctText}`)),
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
            :h('div',{className:'pt-burn-empty','data-testid':'agy-quota-burn-empty'},text('采样积累中，至少需要 2 次观测以绘制消耗曲线'))),
        chart.hasCurve&&h('div',{className:'pt-burn-foot','data-testid':'agy-quota-burn-footer'},
          h('span',{className:'pt-burn-delta'},deltaSummary),
          h('span',null,spanLabel?`${chart.sampleCount} ${text('次采样')} | ${spanLabel}`:`${chart.sampleCount} ${text('次采样')}`)));
    }
    function bucketToneColor(tone){return tone==='critical'?'var(--error)':tone==='warning'?'var(--warning)':'var(--primary)';}
    function shortGroupName(group){return group?.shortName||helpers()?.quotaGroupMeta?.(group)?.shortName||(group?.key==='gemini'?'Gemini':'Claude / GPT');}
    function compactGroupName(group){return group?.compactName||group?.shortName||helpers()?.quotaGroupMeta?.(group)?.compactName||(group?.key==='gemini'?'Gemini':'Claude/GPT');}
    function Quotas(){
      useScopedData(()=>[env.options(),env.account?.(),env.accountFetchedAt?.(),env.quotaHistory?.(),env.quotaSnapshots?.(),
        env.capabilities?.()?.email]);
      const H=helpers(),lang='zh-CN',now=Date.now();
      const [openBurnKey,setOpenBurnKey]=R.useState('');
      R.useEffect?.(()=>{void env.loadQuotaHistory?.();},[]);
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
        const tipLabel=text('查看额度消耗曲线');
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
      const visibleTopGroups=Array.isArray(groups)?groups:[];
      return h('div',{className:'pt-stack'},
        section(text('订阅'),h(TP,null,h(UP,{label:text('订阅方案'),'data-testid':'agy-setting-row-current-plan',rightElement:h(PlanBadge,{tier:activeBadgeTier})}))),
        ...visibleTopGroups.map((group,gIdx)=>{const visibleBuckets=(Array.isArray(group?.buckets)?group.buckets:[]).filter(b=>b&&b.disabled!==true);if(!visibleBuckets.length)return null;return card(group.displayName,h('div',{className:'pt-grid2'},...visibleBuckets.map((bucket,bIdx)=>{const fraction=readBucketFraction(bucket),reset=readBucketResetMs(bucket,fraction),isWeekly=bucket.window==='weekly'||/weekly/i.test(bucket.bucketId||''),estimate=env.estimates()?.find(e=>e.bucketId===bucket.bucketId);const pace=isWeekly?readWeeklyPace({bucketId:bucket.bucketId,window:'weekly',remainingFraction:fraction,resetTimeMs:reset,cycleStartMs:estimate&&estimate.resetTimeMs===reset?estimate.cycleStartMs:undefined,description:bucket.description},now):null;const activePace=pace&&pace.status!=='untouched'?pace:null;const expectedPctRaw=activePace?activePace.expectedRemainingFraction*100:null;const expectedPct=activePace?Math.round(expectedPctRaw):null;const tickPos=activePace?Number(Math.min(98,Math.max(2,expectedPctRaw)).toFixed(2)):null;const tickTip=activePace?text(`${activePace.totalCycleDays} 天匀速参考剩余 ${expectedPct}%`):undefined;let paceBucketTip;if(activePace){const dayText=text(`第 ${activePace.dayIndex} / ${activePace.totalCycleDays} 天`);const deltaPct=Math.round(Math.abs(activePace.deltaFraction)*100);const statusText=activePace.status==='early'?text('周期刚开始'):activePace.status==='surplus'?text(`结余 +${deltaPct}%`):activePace.status==='fast'?text(`超前 ${deltaPct}%`):text('节奏平稳');const tipLines=[`${dayText} | ${statusText}`,tickTip];if(activePace.status!=='early'){const remPct=Math.round(activePace.remainingFraction*100);const dailyP=activePace.dailyBudgetFraction*100;const dailyText=dailyP>0&&dailyP<1?'<1':String(Math.round(dailyP));const budgetLine=activePace.isFinalDay?text(`最后一天剩余 ${remPct}%`):text(`后续日均 ${dailyText}%/天`);const projLine=activePace.projectedDaysLeft!=null?(activePace.willLastUntilReset?text('预计可撑至重置'):text(`预计可撑 ${activePace.projectedDaysLeft.toFixed(1)} 天`)):'';tipLines.push(projLine?`${budgetLine} | ${projLine}`:budgetLine);}paceBucketTip=tipLines.join('\n');}const activeObsMs=env.accountFetchedAt?.()||now;const burnKey=`active:${bucket.bucketId||`${gIdx}-${bIdx}`}`;const activeBurnPayload={groupLabel:shortGroupName(group),window:isWeekly?'weekly':'5h',observedFraction:fraction,observedAtMs:activeObsMs,resetTimeMs:reset,likelyReset:false,tone:fraction!=null&&fraction<.1?'critical':fraction!=null&&fraction<.25?'warning':'ok',points:resolveBurnPoints(capEmail||activeAcct?.email||'',bucket.bucketId||'',fraction,activeObsMs,reset,false)};const barNode=h('div',{className:'pt-bar'},h('div',{className:'pt-fill',style:{width:`${Math.max(0,Math.min(1,fraction||0))*100}%`,background:fraction!=null&&fraction<.1?'var(--error)':fraction!=null&&fraction<.25?'var(--warning)':undefined}}));return h('div',{key:bucket.bucketId||`${gIdx}-${bIdx}`,className:'pt-quota'},h('div',{className:'pt-row','data-pt-tip':paceBucketTip,'data-testid':isWeekly?`agy-quota-panel-weekly-row-${gIdx}`:undefined},h('span',null,t(isWeekly?'周限额':'5 小时限额')),h('span',{style:{display:'inline-flex',alignItems:'center',gap:4}},h('span',{className:'font-medium tabular-nums'},fraction==null?'-':`${(fraction*100).toFixed(1)}%`),renderBurnTrigger(burnKey,activeBurnPayload,`agy-quota-burn-trigger-active-${gIdx}-${bIdx}`))),activePace?h('div',{className:'pt-bar-wrap','data-pt-tip':tickTip},barNode,h('span',{className:'pt-bar-tick','data-testid':'agy-quota-pace-tick','data-expected-percent':String(expectedPct),'data-pt-tip':tickTip,'aria-hidden':true,style:{left:`${tickPos}%`}})):barNode,h('div',{className:'pt-row'},h('span',{className:'pt-estimate'},h(Tip,{label:estimate?.estimateTokens==null?text('按本周期消耗推算100%的额度（消耗满 1% 后显示）'):text(`按本周期消耗推算100%的额度：${n(estimate.estimateTokens)} Token`)},h('span',{className:'inline-flex items-center gap-1'},icon('token',14),n(estimate?.estimateTokens)))),h('span',{className:'pt-muted'},reset?new Date(reset).toLocaleString(env.options().language,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'')));})));}),
        standaloneOfflineSnapshots.length>0&&h('section',{className:'pt-stack pt-offline-snaps',style:{gap:10},'data-testid':'agy-offline-quota-snapshots'},
          h('div',{className:'pt-row'},
            h('h2',{className:'pt-section-title'},text('本地离线额度记录')),
            h('span',{className:'pt-muted'},text('仅本机被动观测，不发起联网请求'))),
          h('div',{className:'pt-acct-cards'},...standaloneOfflineSnapshots.map(snap=>{
            const summary=H?H.summarizeAccountQuota({email:snap.email,groups:snap.groups,syncedAtMs:snap.observedAt},now,{isActive:false,syncedAtMs:snap.observedAt}):{groups:[]};
            const visibleSnapGroups=Array.isArray(summary.groups)?summary.groups:[];
            return h('article',{key:snap.email,className:'pt-card pt-acct-card','data-testid':`agy-offline-snapshot-${snap.email}`},
              h('div',{className:'pt-acct-card-body'},
                h('div',{className:'pt-acct-card-head-row'},
                  h('div',{style:{minWidth:0,flex:1}},
                    h('strong',{style:{fontSize:13.5,fontWeight:'var(--agy-fw-medium,500)'}},snap.email.split('@')[0]),
                    h('div',{className:'pt-muted pt-label',style:{marginTop:2}},snap.email)),
                  snap.observedAt&&h('span',{className:'pt-quota-obs-tag','data-testid':`agy-offline-observed-${snap.email}`},
                    H?.formatRelativeTime?`${text('观测于 ')}${H.formatRelativeTime(snap.observedAt,now,lang)}`:'')),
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
                                h('span',{className:'pt-quota-reset-badge','data-testid':'agy-quota-likely-reset'},text('预计已重置')))
                            :h('span',{className:'tabular-nums font-medium'},rawPct??'-'),
                          renderBurnTrigger(burnKey,burnPayload,`agy-quota-burn-trigger-offline-${snap.email}-${b.bucketId}`,true))),
                      h('div',{className:'pt-bar','data-likely-reset':b.isReset?'true':undefined,style:{height:5}},h('div',{className:'pt-fill',style:{width:`${Math.max(0,Math.min(1,b.rawFraction??0))*100}%`,background:bucketToneColor(b.tone)}})),
                      resetLabel&&h('div',{className:'pt-muted'},resetLabel));
                  })))))));
          }))));
    }
    // 侧栏运行态预览：复用同一套共享离屏 WebGL 着色器（无 WebGL 时退回 CSS），点击示例卡即时切换动效。
    function SidebarBeamPreview({options}){
      const style=resolveSidebarStyle(options.sidebarBeamStyle),palette=resolveSidebarPalette(options.sidebarBeamPalette);
      const pill=options.sidebarStatusPill!==false;
      const rowsRef=R.useRef?R.useRef({}):{current:{}};
      const previewRef=R.useRef?R.useRef(null):{current:null};
      R.useEffect?.(()=>{
        if(typeof createComposerBeamPreview!=='function')return undefined;
        const cards=AGY_SB_STYLES.map(rowStyle=>({style:rowStyle,el:rowsRef.current[rowStyle]})).filter(item=>item.el);
        if(!cards.length)return undefined;
        const preview=createComposerBeamPreview({cards,palette,pad:4,markAttr:'data-agy-sb-gl',useFallback:false});
        previewRef.current=preview;
        return ()=>{
          preview.dispose?.();
          if(previewRef.current===preview)previewRef.current=null;
        };
      },[]);
      R.useEffect?.(()=>{previewRef.current?.setPalette?.(palette);},[palette]);
      let active=0;
      try{active=(env.adapter?.runningConversations?.()||[]).length;}catch{}
      const sample=({key,label,title,rowStyle,waiting,selectable})=>{
        const selected=selectable&&style===rowStyle;
        const rowProps={className:'pt-sb-sample-row','data-agy-sb-running':'true','data-agy-sb-style':rowStyle,'data-agy-sb-palette':palette,'data-agy-sb-tone':waiting?'waiting':undefined,ref:selectable?(el=>{if(el)rowsRef.current[rowStyle]=el;else delete rowsRef.current[rowStyle];}):undefined};
        const body=h('div',rowProps,
          h('span',{className:'agy-sb-beam','aria-hidden':true}),
          h('span',{className:'pt-sb-sample-title'},title),
          pill&&h('span',{className:'agy-sb-pill','data-tone':waiting?'waiting':'running'},waiting?'待确认':'运行中'));
        return h('div',{key,className:'pt-sb-sample','data-selected':selected?'true':undefined},
          h('div',{className:'pt-sb-sample-label'},label),
          selectable
            ?h('button',{type:'button',className:'pt-sb-sample-pick','aria-pressed':selected,'data-selected':selected?'true':undefined,'data-testid':`agy-sb-style-${rowStyle}`,'aria-label':`${t('使用')}${AGY_SB_STYLE_LABELS[rowStyle]}`,onClick:()=>{if(!selected)void env.change({sidebarBeamStyle:rowStyle});}},body)
            :h('div',{className:'pt-sb-sample-pick','data-static':'true'},body));
      };
      const paletteLabel=AGY_SB_PALETTE_LABELS[palette];
      const titles={prism:'重构鉴权中间件',silk:'排查 SQLite 锁超时',comet:'补全接口文档',orbit:'生成测试用例',frost:'分析构建日志',chrome:'整理依赖清单',firefly:'整理星图架构笔记'};
      return h('div',{className:'pt-sb-preview','data-testid':'agy-sb-preview'},
        h('div',{className:'pt-sb-preview-head'},
          h('span',null,t('进行中的会话')),
          h('span',{'data-testid':'agy-sb-active-count'},`${active} ${t('个活跃任务')}`)),
        h('div',{className:'pt-sb-preview-grid'},
          ...AGY_SB_STYLES.map(rowStyle=>sample({key:rowStyle,label:`${AGY_SB_STYLE_LABELS[rowStyle]} / ${paletteLabel}`,title:t(titles[rowStyle]),rowStyle,selectable:true})),
          sample({key:'waiting',label:t('外光晕脉冲 / 等待确认态'),title:t('运行数据库迁移脚本'),rowStyle:style,waiting:true,selectable:false})));
    }
    // 输入框流光实时预览：复用生产 WebGL 着色器，9 张迷你输入框示例卡（含 3 款顶部陪伴动效）点击即切换。
    function ComposerBeamPreview({options}){
      const style=AGY_CB_STYLES.includes(options.composerBeamStyle)?options.composerBeamStyle:'prism';
      const palette=resolveSidebarPalette(options.composerBeamPalette);
      const paletteLabel=AGY_SB_PALETTE_LABELS[palette];
      const [c1,c2,c3]=AGY_SB_PALETTE_COLORS[palette]||AGY_SB_PALETTE_COLORS.gemini;
      const sparkStyle={background:`linear-gradient(135deg,${c1},${c2},${c3})`};
      const cardsRef=R.useRef?R.useRef({}):{current:{}};
      const previewRef=R.useRef?R.useRef(null):{current:null};
      R.useEffect?.(()=>{
        if(typeof createComposerBeamPreview!=='function')return undefined;
        const cards=AGY_CB_STYLES.map(rowStyle=>({style:rowStyle,el:cardsRef.current[rowStyle]})).filter(item=>item.el);
        if(!cards.length)return undefined;
        const preview=createComposerBeamPreview({cards,palette});
        previewRef.current=preview;
        return ()=>{
          preview.dispose?.();
          if(previewRef.current===preview)previewRef.current=null;
        };
      },[]);
      R.useEffect?.(()=>{previewRef.current?.setPalette?.(palette);},[palette]);
      const ornaments=new Set(['sleigh','cat','firefly']);
      return h('div',{className:'pt-sb-preview pt-cb-preview','data-testid':'agy-cb-preview'},
        h('div',{className:'pt-sb-preview-head'},
          h('span',null,t('输入框流光')),
          h('span',{'data-testid':'agy-cb-active-label'},`${AGY_SB_STYLE_LABELS[style]} / ${paletteLabel}`)),
        h('div',{className:'pt-cb-preview-grid'},
          ...AGY_CB_STYLES.map(rowStyle=>{
            const selected=style===rowStyle;
            const hasOrnament=ornaments.has(rowStyle);
            return h('div',{key:rowStyle,className:'pt-sb-sample pt-cb-sample','data-selected':selected?'true':undefined,'data-ornament':hasOrnament?'true':undefined},
              h('div',{className:'pt-cb-sample-head'},
                h('div',{className:'pt-sb-sample-label'},`${AGY_SB_STYLE_LABELS[rowStyle]} / ${paletteLabel}`),
                hasOrnament&&h('span',{className:'pt-cb-sample-badge'},t('陪伴'))),
              h('button',{type:'button',className:'pt-cb-sample-pick','aria-pressed':selected,'data-selected':selected?'true':undefined,'data-testid':`agy-cb-style-${rowStyle}`,'aria-label':`${t('使用')}${AGY_SB_STYLE_LABELS[rowStyle]}`,onClick:()=>{if(!selected)void env.change({composerBeamStyle:rowStyle});}},
                h('div',{className:'pt-cb-sample-card',ref:el=>{if(el)cardsRef.current[rowStyle]=el;else delete cardsRef.current[rowStyle];}},
                  h('div',{className:'pt-cb-sample-placeholder'},t('输入消息，@ 引用，/ 选择操作')),
                  h('div',{className:'pt-cb-sample-bar'},
                    h('span',{className:'pt-cb-sample-meta'},h('span',{className:'pt-cb-sample-spark',style:sparkStyle,'aria-hidden':true}),h('span',null,paletteLabel)),
                    h('span',{className:'pt-cb-sample-send','aria-hidden':true})))));
          })));
    }
    function Settings(){
      useData();
      useQuickBadgePrefs();
      const [copiedCmd,setCopiedCmd]=R.useState(false);
      const copyCmdTimer=R.useRef?R.useRef(0):{current:0};
      R.useEffect?.(()=>()=>{if(copyCmdTimer.current)clearTimeout(copyCmdTimer.current);},[]);
      const options=env.options();
      const updateInfo=env.updateInfo?.()||null;
      const updateChecking=Boolean(env.updateChecking?.()||updateInfo?.checking);
      const hasVisibleUpdate=Boolean(updateInfo?.hasUpdate&&!updateInfo.dismissed&&updateInfo.latestVersion);
      const updateCmd='git pull && sh ./install.sh';
      const handleCopyUpdateCmd=()=>{
        try{void globalThis.navigator?.clipboard?.writeText?.(updateCmd);}catch{}
        setCopiedCmd(true);
        if(copyCmdTimer.current)clearTimeout(copyCmdTimer.current);
        copyCmdTimer.current=setTimeout(()=>{setCopiedCmd(false);copyCmdTimer.current=0;},1800);
      };
      const updateBanner=hasVisibleUpdate&&h('div',{role:'status',className:'pt-update-banner','data-testid':'agy-update-banner'},
        h('div',{className:'pt-update-banner-main'},
          h('div',{className:'pt-update-banner-title'},
            h('span',{className:'pt-qp-tip-dot','data-tone':'info','aria-hidden':true}),
            h('span',null,`发现新版本 v${updateInfo.latestVersion}（当前 v${env.version}）`)),
          h('div',{className:'pt-update-banner-desc'},text('在仓库目录执行 git pull && sh ./install.sh 即可热更新生效。'))),
        h('div',{className:'pt-update-banner-actions'},
          h(Uy,{variant:'secondary',size:'sm',type:'button','data-testid':'agy-update-copy-cmd',onClick:handleCopyUpdateCmd},copiedCmd?text('已复制命令'):text('复制更新命令')),
          updateInfo.repoUrl&&h('a',{href:updateInfo.repoUrl,target:'_blank',rel:'noreferrer',className:'pt-update-link','data-testid':'agy-update-repo-link'},text('查看仓库')),
          h(Uy,{variant:'ghost',size:'sm',type:'button','data-testid':'agy-update-dismiss',onClick:()=>{void env.dismissUpdate?.(updateInfo.latestVersion);}},text('忽略此版本'))));
      const versionDesc=updateChecking
        ?text('正在检查远端最新版本…')
        :updateInfo?.error
          ?`${text('上次检查失败：')}${updateInfo.error}`
          :updateInfo?.hasUpdate
            ?`发现新版本 v${updateInfo.latestVersion}${updateInfo.dismissed?'（已忽略提示）':''}`
            :updateInfo?.checkedAt
              ?text('当前已是最新版本。')
              :text('自动定期检查 GitHub 仓库最新版本，也可随时手动核查。');
      const versionRow=h(UP,{key:'version',label:`agy-tools v${env.version}`,description:versionDesc,descriptionId:'agy-setting-description-version','data-testid':'agy-setting-row-version',rightElement:
        h(Uy,{variant:'secondary',size:'sm',type:'button',disabled:updateChecking,'data-testid':'agy-check-update-btn',onClick:()=>{void env.checkUpdate?.(true);}},updateChecking?text('检查中…'):text('检查更新'))});
      const toggle=(key,label,description,labelNode)=>{
        const lbl=t(label);
        return h(UP,{key,label:labelNode||lbl,description,descriptionId:description?`agy-setting-description-${key}`:undefined,'data-testid':`agy-setting-row-${key}`,rightElement:h(XP,{checked:options[key],onCheckedChange:value=>{void env.change({[key]:value});},'aria-label':lbl,'aria-describedby':description?`agy-setting-description-${key}`:undefined,'data-testid':`agy-setting-${key}`})});
      };
      const subDrawer=(key,testId,label,description,rightEl)=>h('div',{key,className:'pt-bubble-panel','data-testid':testId},
        h('div',{className:'pt-bubble-head pt-sub-toggle-row'},
          h('div',{className:'pt-bubble-meta'},
            h('div',{className:'pt-bubble-title'},label),
            description&&h('div',{className:'pt-muted'},description)),
          rightEl));
      const enabledRow=toggle('enabled',text('启用 agy-tools'),text('关闭后暂停所有增强，保留当前设置。'));
      const fontSizeRow=h(UP,{key:'fontSize',label:t('字号'),description:t('聊天与侧栏文字大小，修改后立即生效。'),descriptionId:'agy-setting-description-fontSize','data-testid':'agy-setting-row-fontSize',rightElement:
        h('div',{className:'pt-font-size-control'},
          h('input',{key:`agy-font-size-${options.fontSize}`,type:'number',min:AGY_FONT_SIZE_MIN,max:AGY_FONT_SIZE_MAX,step:1,defaultValue:options.fontSize,'data-testid':'agy-font-size-input',className:'pt-font-size-input','aria-label':t('字号'),'aria-describedby':'agy-setting-description-fontSize',onChange:event=>{const next=Number(event.target.value);if(Number.isInteger(next)&&next>=AGY_FONT_SIZE_MIN&&next<=AGY_FONT_SIZE_MAX)void env.change({fontSize:next});},onBlur:event=>{const next=Number(event.target.value);if(!(Number.isInteger(next)&&next>=AGY_FONT_SIZE_MIN&&next<=AGY_FONT_SIZE_MAX))event.target.value=String(options.fontSize);}}),
          h('span',{className:'pt-muted pt-font-size-hint'},t('12–18 px')))});
      if(!options.enabled){
        return h('div',{className:'pt-stack'},
          env.settingsError()&&h('div',{role:'alert'},env.settingsError()),
          updateBanner,
          h(TP,null,enabledRow,versionRow));
      }
      const degradedFeatures=[...new Set((env.degraded?.()||[]).map(item=>item?.feature).filter(Boolean))];
      const clientWarning=String(env.clientWarning?.()||'');
      return h('div',{className:'pt-stack pt-settings'},
        env.settingsError()&&h('div',{role:'alert'},env.settingsError()),
        updateBanner,
        clientWarning&&h('div',{role:'status',className:'pt-alert text-sm','data-testid':'agy-client-warning'},`${clientWarning}。如有显示异常，可运行 node scripts/compat-check.mjs 体检。`),
        degradedFeatures.length>0&&h('div',{role:'status',className:'pt-alert text-sm','data-testid':'agy-degraded-notice'},
          `${t('当前客户端版本中以下部分未能匹配原生组件，已改用简化样式或暂停：')}${degradedFeatures.join('、')}${t('。其余功能不受影响。')}`),
        h(VP,{key:'appearance',title:t('外观')},h(TP,null,
          enabledRow,
          toggle('localizeHostUi',text('翻译 Antigravity 原生界面'),text('默认开启。关闭后保持 Antigravity 原生界面为英文。')),
          toggle('compact','紧凑排版',text('收紧聊天行高、段落留白与工具行高，字号跟随客户端设置。')),
          fontSizeRow)),
        h(VP,{key:'stats',title:t('统计')},h(TP,null,
          toggle('contextRing','上下文圆环',text('在输入框模型选择器旁显示上下文占用圆环与拆解浮窗。')),
          toggle('speedStats',text('速度与统计'),text('在输入框旁显示生成速度码表，点击查看会话统计详情。')),
          toggle('quickOverview',text('标题栏快捷概览'),text('在右上角标题栏显示 agy-tools 快捷卡片，就地查看模型速度、上下文占用与账号额度。')),
          options.quickOverview&&quickBadgeMuted&&subDrawer('quickBadgeMuted','agy-setting-row-quickBadgeMuted',text('快捷入口状态圆点提醒'),text('已设为不再提醒，低额度时不再显示圆点与浮卡提示。'),h(Uy,{variant:'secondary',size:'sm',type:'button','data-testid':'agy-quick-badge-unmute',onClick:()=>{setQuickBadgeMuted(false);setQuickBadgeAck('');}},text('恢复提醒'))),
          toggle('overviewQuota',text('概览显示账号额度'),text('在右侧概览面板底部显示当前账号各模型组的 5 小时与周剩余额度。')),
          toggle('progress','任务进度',text('在右侧概览面板展示任务清单、实时阶段与执行轨迹。')),
          toggle('keepOverviewOpen',text('切换会话时保持概览'),text('切换不同会话时保留右侧概览面板的展开状态。')),
          toggle('pinOverview',text('窄窗口固定概览面板'),text('默认关闭。开启后在窗口缩窄时保持右侧概览侧停不自动隐藏，也可点概览右上角图钉快速切换。')),
          toggle('responseBranch',text('分支会话功能'),text('在侧栏菜单与每条回复底部提供「分支会话 (agy-tools)」入口；兼容调用过子智能体的会话，并自动按序号重命名分支。')),
          toggle('sidebarBeam',text('侧栏运行中流光'),text('运行中的侧栏会话显示动效，等待确认时转为琥珀色外光晕，未读会话显示圆点。')),
          options.sidebarBeam&&h(SidebarBeamPreview,{key:'sidebarBeamPreview',options}),
          options.sidebarBeam&&h(UP,{key:'sidebarBeamPalette',label:t('侧栏流光配色'),description:t('作用于侧栏运行态；等待确认固定为琥珀色。'),descriptionId:'agy-setting-description-sidebarBeamPalette','data-testid':'agy-setting-row-sidebarBeamPalette',rightElement:
            h('select',{className:'pt-theme-select','data-testid':'agy-sb-palette-select','aria-label':t('流光配色'),'aria-describedby':'agy-setting-description-sidebarBeamPalette',value:resolveSidebarPalette(options.sidebarBeamPalette),onChange:event=>{void env.change({sidebarBeamPalette:event.target.value});}},
              ...AGY_SB_PALETTES.map(value=>h('option',{key:value,value},AGY_SB_PALETTE_LABELS[value])))}),
          options.sidebarBeam&&toggle('sidebarStatusPill',text('会话状态标签'),text('在运行中的会话标题后显示「运行中 / 待确认」。')),
          toggle('composerBeam',text('工作时输入框流光'),text('当前会话运行时，在输入框边框显示流动光效。')),
          options.composerBeam&&h(ComposerBeamPreview,{key:'composerBeamPreview',options}),
          options.composerBeam&&h(UP,{key:'composerBeamPalette',label:t('输入框配色'),description:t('输入框流光的配色，与侧栏配色互不影响。'),descriptionId:'agy-setting-description-composerBeamPalette','data-testid':'agy-setting-row-composerBeamPalette',rightElement:
            h('select',{className:'pt-theme-select','data-testid':'agy-cb-palette-select','aria-label':t('输入框配色'),'aria-describedby':'agy-setting-description-composerBeamPalette',value:AGY_SB_PALETTES.includes(options.composerBeamPalette)?options.composerBeamPalette:'gemini',onChange:event=>{void env.change({composerBeamPalette:event.target.value});}},
              ...AGY_SB_PALETTES.map(value=>h('option',{key:value,value},AGY_SB_PALETTE_LABELS[value])))}))),
        h(VP,{key:'about',title:t('版本与更新')},h(TP,null,versionRow)));
    }
    function Page(){
      const opts=env.options(),enabled=opts.enabled;
      const [tab,setTab]=R.useState(()=>{
        const req=env.consumeRequestedTab?.()||'';
        return PAGE_TABS.includes(req)?req:readSavedUiKey('agy_powertools_page_tab',PAGE_TABS,'overview');
      }),[busy,setBusy]=R.useState(false),[error,setError]=R.useState('');
      const [viewMode,setViewMode]=R.useState('main');
      const [overviewState,setOverviewState]=R.useState(()=>createOverviewViewState('weeklyQuota'));
      const [drillFilter,setDrillFilter]=R.useState(null);
      const tracksDashboard=enabled&&viewMode==='main'&&['overview','requests','errors'].includes(tab);
      useScopedData(()=>{
        const options=env.options();
        const data=tab==='errors'?env.state():null;
        const caps=tracksDashboard?env.capabilities?.():null;
        const modelKey=Array.isArray(caps?.models)?caps.models.map(m=>`${m?.modelId||''}:${m?.label||''}`).join('|'):'';
        return [options.enabled,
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
        const resolved=PAGE_TABS.includes(next)?next:'overview';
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
          h('header',{className:'pt-header'},h('h1',null,h('span',{className:'pt-heading-icon','aria-hidden':true},icon('tune',18)),'agy-tools'),enabled&&h('div',{className:'pt-toolbar'},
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
    function QuotaMeter({label,percent,detail,tone,testId}){
      const value=percent==null||!Number.isFinite(Number(percent))?null:Math.max(0,Math.min(100,Number(percent)));
      const pctText=value==null?'—':`${Number.isInteger(value)?value:value.toFixed(1)}%`;
      return h('div',{className:'agy-quick-meter','data-tone':tone||undefined,'data-testid':testId},
        h('span',{className:'agy-quick-meter-label'},label),
        h('span',{className:'agy-quick-meter-track','aria-hidden':true},
          h('span',{className:'agy-quick-meter-fill','data-empty':value==null?'true':undefined,style:value==null?{width:'10%'}:{width:`${value}%`}})),
        h('span',{className:'agy-quick-meter-pct'},pctText),
        h('span',{className:'agy-quick-meter-detail'},detail||''));
    }
    // remaining: undefined 表示该行没有进度条；null 表示有进度条但暂无数据。
    function StatusRow({label,value,meta,remaining,note,testId}){
      const hasBar=remaining!==undefined;
      const pct=remaining==null||!Number.isFinite(Number(remaining))?null:Math.max(0,Math.min(100,Number(remaining)));
      const tone=pct==null?undefined:pct<=5?'critical':pct<=20?'warning':undefined;
      return h('div',{className:'agy-status-row','data-testid':testId,'data-tone':tone},
        h('span',{className:'agy-status-label'},label),
        h('div',{className:'agy-status-body'},
          h('div',{className:'agy-status-line'},
            h('span',{className:'agy-status-value'},value),
            meta?h('span',{className:'agy-status-meta'},meta):null),
          hasBar&&h('span',{className:'agy-status-track','aria-hidden':true},
            h('span',{className:'agy-status-fill',style:{width:pct==null?'0%':`${pct}%`}})),
          note?h('span',{className:'agy-status-note'},note):null));
    }
    // 输入框行内指标的展开视图：会话、上下文、速度与两档额度收拢成一张「状态」卡片，
    // 进度条统一表示「剩余」，与文字一致；原有详细内容收进底部折叠区。
    // getData 读最新会话状态：输入框根组件刻意不为弹层数据重渲染，props 里的 data 可能已过期。
    // 按最近几轮（最后一次压缩之后）每轮上下文增量的中位数，估算到窗口上限还能聊几轮。
    // 样本不足 2 个增量、或增长为 0/负数（刚压缩）时不估算，避免给出误导性的数字。
    function estimateTurnsLeft(turns,cw,{window=5}={}){
      const display=resolveDisplayContextWindow(cw);
      if(display.maxTokens==null||display.isOverCapacity)return null;
      const list=Array.isArray(turns)?turns:[];
      let start=0;
      for(let i=list.length-1;i>=0;i--)if(list[i]?.isCompactionTurn){start=i+1;break;}
      const sizes=list.slice(start).map(t=>Number(t?.contextTokens)||0).filter(v=>v>0).slice(-(window+1));
      const deltas=[];
      for(let i=1;i<sizes.length;i++)if(sizes[i]>sizes[i-1])deltas.push(sizes[i]-sizes[i-1]);
      if(deltas.length<2)return null;
      const sorted=[...deltas].sort((a,b)=>a-b),mid=sorted.length>>1;
      const perTurn=sorted.length%2?sorted[mid]:Math.round((sorted[mid-1]+sorted[mid])/2);
      if(!(perTurn>0))return null;
      const free=Math.max(0,display.maxTokens-display.usedTokens);
      return{turns:Math.floor(free/perTurn),perTurn,samples:deltas.length};
    }
    // focus：输入框的两个指标各开一张卡。上下文卡只看上下文，会话卡看会话与额度，
    // 不再把同一份内容在两处重复一遍；未传时保持旧的完整视图。
    function StatusCard({data:initialData,getData,close,details,detailsLabel,focus}){
      useData();
      let data=initialData;
      try{data=(typeof getData==='function'?getData():null)||initialData;}catch{}
      const [copied,setCopied]=R.useState('');
      R.useEffect(()=>{if(!copied)return undefined;const id=setTimeout(()=>setCopied(''),1500);return()=>clearTimeout(id);},[copied]);
      const now=Date.now();
      const scope=focus==='context'||focus==='session'?focus:'both';
      const scopeTitle=scope==='context'?text('上下文'):scope==='session'?text('会话'):text('状态');
      const conversationId=String(data?.conversationId||'');
      const cw=resolveDisplayContextWindow(data?.contextWindow);
      const approx=data?.contextWindow?.compactedPending?'≈':'';
      const ctxRemaining=cw.isOverCapacity?0:cw.usedPercent==null?null:Number(Math.max(0,100-Number(cw.usedPercent)).toFixed(1));
      const ctxValue=cw.isOverCapacity?text('已超出窗口'):ctxRemaining==null?(cw.usedTokens>0?`${text('已用')} ${n(cw.usedTokens)}`:'—'):`${text('剩余')} ${approx}${ctxRemaining}%`;
      const ctxUsage=cw.maxTokens!=null?`${text('已用')} ${n(cw.usedTokens)} / ${n(cw.maxTokens)}`:'';
      const est=estimateTurnsLeft(data?.turns,data?.contextWindow);
      const estText=est?(est.turns>0?`${text('约还能聊')} ${est.turns} ${text('轮')}`:text('即将触发压缩')):'';
      const ctxNote=est?h('span',{'data-testid':'agy-status-turns-left','data-pt-tip':`${text('按最近')} ${est.samples} ${text('轮每轮增长的中位数')} ${n(est.perTurn)} ${text('估算')}`},estText):null;
      const stats=data?.telemetry||{};
      const latestTps=stats.latestTps??stats.tps??null;
      const speedMeta=[
        stats.tps!=null&&stats.latestTps!=null&&stats.tps!==stats.latestTps?`${text('均值')} ${stats.tps}`:'',
        stats.cacheHitPercent!=null?`${text('缓存')} ${stats.cacheHitPercent}%`:''
      ].filter(Boolean).join(' · ');
      const {fiveHour,weekly}=resolveQuotaWindows(env.account?.()?.groups);
      const quotaPct=item=>item==null?null:Number((item.fraction*100).toFixed(1));
      const quotaValue=item=>item==null?text('暂无数据'):`${text('剩余')} ${quotaPct(item)}%`;
      const fiveReset=fiveHour?formatResetSpan(fiveHour.resetMs,now):'';
      const weekReset=weekly?formatResetDate(weekly.resetMs,now):'';
      const write=(value,kind)=>{
        const done=Promise.resolve(globalThis.navigator?.clipboard?.writeText?.(value));
        done.then(()=>setCopied(kind)).catch(()=>{});
      };
      const copy=()=>{if(conversationId)write(conversationId,'id');};
      const withMeta=(value,meta)=>meta?`${value}（${meta}）`:value;
      const summary=()=>{
        const lines=[`**agy-tools ${text('状态')}**`];
        if(scope!=='context')lines.push(`- ${text('会话')}：${conversationId?`\`${conversationId}\``:'—'}`);
        if(scope!=='session')lines.push(`- ${text('上下文')}：${withMeta(ctxValue,[ctxUsage,estText].filter(Boolean).join('，'))}`);
        if(scope!=='context')lines.push(
          `- ${text('速度')}：${withMeta(latestTps==null?'—':`${latestTps} tok/s`,speedMeta)}`,
          `- ${text('5 小时')}：${withMeta(quotaValue(fiveHour),fiveReset?`${fiveReset} ${text('后重置')}`:'')}`,
          `- ${text('每周')}：${withMeta(quotaValue(weekly),weekReset?`${weekReset} ${text('重置')}`:'')}`);
        return lines.join('\n');
      };
      return h('div',{className:'agy-status-card','data-testid':'agy-status-card','data-focus':scope,'data-agy-powertools-root':'status-card'},
        h('div',{className:'agy-status-head'},h('span',null,scopeTitle),
          h('span',{className:'agy-status-head-actions'},
            scope!=='context'?h('button',{type:'button',className:'agy-status-btn','data-testid':'agy-status-copy-summary','data-pt-tip':text('复制为 Markdown，便于贴到 issue 或聊天里'),onClick:()=>write(summary(),'summary')},copied==='summary'?text('已复制'):text('复制摘要')):null,
            close||null)),
        scope!=='context'?h(StatusRow,{testId:'agy-status-session',label:text('会话'),
          value:h('span',{className:'agy-status-mono','data-pt-tip':conversationId||undefined},conversationId||'—'),
          meta:conversationId?h('button',{type:'button',className:'agy-status-btn','data-testid':'agy-status-copy',onClick:copy},copied==='id'?text('已复制'):text('复制')):''}):null,
        scope!=='session'?h(StatusRow,{testId:'agy-status-context',label:text('上下文'),value:ctxValue,meta:ctxUsage,remaining:ctxRemaining,note:ctxNote}):null,
        scope!=='context'?h(StatusRow,{testId:'agy-status-speed',label:text('速度'),value:latestTps==null?'—':`${latestTps} tok/s`,meta:speedMeta}):null,
        scope!=='context'?h(StatusRow,{testId:'agy-status-5h',label:text('5 小时'),value:quotaValue(fiveHour),meta:fiveReset?`${fiveReset} ${text('后重置')}`:'',remaining:quotaPct(fiveHour)}):null,
        scope!=='context'?h(StatusRow,{testId:'agy-status-weekly',label:text('每周'),value:quotaValue(weekly),meta:weekReset?`${weekReset} ${text('重置')}`:'',remaining:quotaPct(weekly)}):null,
        details&&h('div',{className:'agy-status-details','data-testid':'agy-status-details'},
          h(k0,{trigger:detailsLabel||text('详细信息'),defaultExpanded:false},details)));
    }
    function QuickPopover(){
      useData();
      useQuickBadgePrefs();
      const opts=env.options?.()||{};
      const [open,setOpen]=R.useState(false);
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
      const triggerLabel=text('agy-tools 快捷概览');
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
              const winLbl=isWeekly?text('周'):'5h';
              const tier=pct<10?'critical':'warning';
              lowQuotaItems.push({pct,text:`${gLabel} ${winLbl} ${pct}%`});
              alertParts.push(`${gKey}:${isWeekly?'weekly':'5h'}:${tier}`);
            }
          }
        }
      }
      lowQuotaItems.sort((a,b)=>a.pct-b.pct);
      const updateInfo=env.updateInfo?.()||null;
      const hasUpdateNotice=Boolean(updateInfo?.hasUpdate&&!updateInfo.dismissed&&updateInfo.latestVersion);
      if(hasUpdateNotice)alertParts.push(`update:${updateInfo.latestVersion}`);
      const quotaTone=(minQuotaPct!=null&&minQuotaPct<10)?'critical':(minQuotaPct!=null&&minQuotaPct<25)?'warning':'';
      const alertTone=quotaTone||(hasUpdateNotice?'info':'');
      const triggerBadgeTone=alertTone;
      const acctScope=activeAcct?.id==='live-current'?activeAcct.email.trim().toLowerCase():(activeAcct?.id||capEmail||'active');
      const alertKey=alertParts.length?`${acctScope}|${[...new Set(alertParts)].sort().join('|')}`:'';
      R.useEffect(()=>{if(!alertKey&&quickBadgeAck)setQuickBadgeAck('');},[alertKey]);
      const badgeSuppressed=quickBadgeMuted||Boolean(alertKey&&quickBadgeAck===alertKey);
      const quickActive=Boolean(opts.enabled&&opts.quickOverview);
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
      if(!opts.enabled||!opts.quickOverview)return null;
      const badgeReasons=[];
      if(hasUpdateNotice)badgeReasons.push({tone:'info',text:`发现新版本：v${updateInfo.latestVersion}（当前 v${env.version}）`});
      for(const item of lowQuotaItems){
        const tone=item.pct<10?'critical':'warning';
        const prefix=item.pct<10?text('额度告急：'):text('低额度：');
        badgeReasons.push({tone,text:`${prefix}${item.text}`});
      }
      const triggerAriaLabel=badgeReasons.length
        ?`${triggerLabel}（${badgeReasons.map(r=>r.text).join('；')}）`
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
        if(hasUpdateNotice)void env.dismissUpdate?.(updateInfo.latestVersion);
        if(kind==='mute')setQuickBadgeMuted(true);
        else if(lowQuotaItems.length>0)setQuickBadgeAck(alertKey);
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
      const openFull=(targetTab='overview')=>{if(exitTimerBox.closeId){clearTimeout(exitTimerBox.closeId);exitTimerBox.closeId=0;}setContentMounted(false);setOpen(false);env.openManagementTab?.(targetTab);};
      const renderContent=()=>{
        const data=(env.currentState?env.currentState():env.state?.())||null;
        const cw=data?.contextWindow||{};
        const displayCw=resolveDisplayContextWindow(cw);
        const stats=data?.telemetry||{};
        const tps=stats?.latestTps??stats?.tps??null;
        const modelLabel=String(data?.modelLabel||data?.model||data?.shortModel||data?.modelName||'').trim()||'agy-tools';
        const conversationId=env.currentConversationId?.()||data?.conversationId||'';
        const subs=(env.adapter?.subagents?.(conversationId)||[]).filter(Boolean);
        const subDone=subs.filter(item=>item?.status==='done').length;
        const {fiveHour,weekly}=resolveQuotaWindows(env.account?.()?.groups);
        const remainingPercent=item=>item==null?null:Number((item.fraction*100).toFixed(1));
        const warningTone=percent=>percent!=null&&percent<=20?'warning':undefined;
        const contextPercent=displayCw.isOverCapacity?100:displayCw.usedPercent;
        const contextDetail=displayCw.maxTokens==null
          ?(displayCw.usedTokens>0?n(displayCw.usedTokens):'')
          :`${n(displayCw.usedTokens)} / ${n(displayCw.maxTokens)}`;
        return h('div',{className:'agy-quick-card','data-testid':'agy-quick-card','data-agy-powertools-root':'quick-popover'},
          h('div',{className:'agy-quick-head'},
            h('div',{className:'agy-quick-model','data-pt-tip':modelLabel},
              h('span',{className:'agy-quick-model-dot','aria-hidden':true}),
              h('span',{className:'agy-quick-model-name'},modelLabel)),
            tps!=null&&h('span',{className:'agy-quick-speed','data-testid':'agy-quick-speed'},`${tps} tok/s`),
            subs.length>0&&h('span',{className:'agy-quick-sub','data-testid':'agy-quick-sub'},`Sub: ${subDone}/${subs.length}`)),
          h(QuotaMeter,{key:'context',testId:'agy-quick-meter-context',label:text('上下文'),percent:contextPercent,detail:contextDetail,tone:displayCw.isOverCapacity?'critical':undefined}),
          h(QuotaMeter,{key:'five-hour',testId:'agy-quick-meter-5h',label:text('5 小时'),percent:remainingPercent(fiveHour),detail:fiveHour?formatResetSpan(fiveHour.resetMs):'',tone:warningTone(remainingPercent(fiveHour))}),
          h(QuotaMeter,{key:'weekly',testId:'agy-quick-meter-weekly',label:text('周额度'),percent:remainingPercent(weekly),detail:weekly?formatResetSpan(weekly.resetMs):'',tone:warningTone(remainingPercent(weekly))}),
          h('div',{className:'agy-quick-foot'},
            h('a',{className:'agy-quick-foot-link',href:'/agy-tools','data-testid':'agy-quick-foot-link',onClick:event=>{
              if(event?.ctrlKey||event?.metaKey||event?.shiftKey||event?.altKey||(event?.button??0)>0)return;
              event?.preventDefault?.();
              openFull();
            }},text('用量与设置'))));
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
          h('span',null,text('agy-tools 状态提醒'))),
        h('div',{className:'pt-qp-alert-list'},
          ...badgeReasons.map((r,idx)=>h('div',{key:idx,className:'pt-qp-tip-row','data-tone':r.tone},
            h('span',{className:'pt-qp-tip-dot','data-tone':r.tone,'aria-hidden':true}),
            h('span',null,r.text)))),
        h('div',{className:'pt-qp-alert-actions'},
          hasUpdateNotice&&h(Uy,{variant:'ghost',size:'sm',type:'button',disabled:Boolean(exitingAlert),'data-testid':'agy-quick-alert-open-settings',onClick:()=>{openFull('settings');}},text('查看更新')),
          !hasUpdateNotice&&h(Uy,{variant:'ghost',size:'sm',type:'button',disabled:Boolean(exitingAlert),'data-testid':'agy-quick-alert-mute',onClick:()=>{dismissAlert('mute');}},text('不再提醒')),
          hasUpdateNotice&&lowQuotaItems.length>0&&h(Uy,{variant:'ghost',size:'sm',type:'button',disabled:Boolean(exitingAlert),'data-testid':'agy-quick-alert-mute',onClick:()=>{dismissAlert('mute');}},text('不再提醒')),
          h(Uy,{variant:'secondary',size:'sm',type:'button',disabled:Boolean(exitingAlert),'data-testid':'agy-quick-alert-ack',onClick:()=>{dismissAlert('ack');}},hasUpdateNotice&&!lowQuotaItems.length?text('忽略此版本'):text('我知道了'))));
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
            ||container?.querySelector?.('a[href]:not([href="/agy-tools"])');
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
      },[source,container,opts.compact]);
      const linkStyle=navMetrics?{paddingLeft:navMetrics.paddingLeft,gap:navMetrics.gap,height:navMetrics.height,fontSize:navMetrics.fontSize,lineHeight:navMetrics.lineHeight}:undefined;
      const iconStyle=navMetrics?{width:navMetrics.iconWidth}:undefined;
      return h('a',{ref:linkRef,style:linkStyle,href:'/agy-tools','data-testid':'agy-management-trigger','aria-current':location.pathname==='/agy-tools'?'page':undefined,className:`flex w-full items-center justify-start h-8 min-w-0 gap-1.5 px-2 py-1 rounded-lg text-secondary-foreground hover:bg-sidebar-muted transition-colors duration-150 ${location.pathname==='/agy-tools'?'bg-sidebar-muted text-foreground font-medium':''}`,onClick:event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();void env.adapter.router().navigate({to:'/agy-tools'});}}},h('span',{className:'inline-flex shrink-0 items-center justify-center',style:iconStyle},icon('tune',navMetrics?.iconSize||16)),h('span',{className:'truncate'},'agy-tools'));
    }
    return{Page,Overview,EventTable,Sidebar,QuickPopover,StatusCard,Quotas,Settings,Progress,OverviewQuota,NativeMarkdownBoundary,Outline,dispose(){style.remove();}};
  };
})();
