(() => {
  globalThis.__agyResolveNativeBindings = function (declaredNames=[]) {
    const entries=[];
    const seen=new Set();
    for(const bag of [globalThis.__agyScopeOriginals,globalThis.__agyScopeExports]){
      if(bag&&typeof bag==='object'){
        for(const name of Object.keys(bag)){
          if(!seen.has(name)){entries.push({name,value:bag[name]});seen.add(name);}
        }
      }
    }
    for(const [name,d] of Object.entries(Object.getOwnPropertyDescriptors(globalThis))){
      if('value' in d&&!seen.has(name)){entries.push({name,value:d.value});seen.add(name);}
    }
    for(const name of declaredNames)if(/^[A-Za-z_$][\w$]*$/.test(name)&&!seen.has(name)){
      try{entries.push({name,value:(0,eval)(name)});seen.add(name);}catch{}
    }
    const callable=value=>{try{for(let i=0;i<3&&value&&typeof value!=='function';i++){
      if(value.$$typeof===Symbol.for('react.forward_ref'))value=value.render;
      else if(value.$$typeof===Symbol.for('react.memo'))value=value.type;
      else return null;
    }return typeof value==='function'?value:null;}catch{return null;}};
    const body=value=>{const fn=callable(value);return fn?Function.prototype.toString.call(fn):'';};
    const functions=entries.filter(e=>e.name!=='__agyResolveNativeBindings').map(e=>({...e,callable:callable(e.value),source:body(e.value)})).filter(e=>e.source);
    const names={},bindings={B:globalThis.React},missing=[];
    const find=(key,test)=>{
      const matches=functions.filter(e=>test(e.source,e.value));
      const unique=[...new Map(matches.map(e=>[e.callable,e])).values()];
      if(unique.length!==1){missing.push(`${key} (${unique.map(e=>e.name).join(',')||'missing'})`);return;}
      names[key]=unique[0].name;bindings[key]=unique[0].value;
    };
    // 非核心组件：匹配失败时只影响对应功能，用简化替代件（或留空由调用方判空）继续运行。
    const degraded=[];
    const soft=(key,feature,test,fallback)=>{
      const matches=functions.filter(e=>test(e.source,e.value));
      const unique=[...new Map(matches.map(e=>[e.callable,e])).values()];
      if(unique.length===1){names[key]=unique[0].name;bindings[key]=unique[0].value;return;}
      degraded.push({key,feature,reason:unique.length?'ambiguous':'missing'});
      if(fallback)bindings[key]=fallback;
    };
    const ce=(...args)=>globalThis.React.createElement(...args);
    const pass=props=>{const out={};for(const k of ['data-testid','aria-label','aria-describedby','id','className'])if(props?.[k]!=null)out[k]=props[k];return out;};
    const fallbacks={
      UP:({label,description,descriptionId,rightElement,extraContent,children,...rest})=>ce('div',{...pass(rest),className:'agy-fb-row',style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'10px 12px'}},
        ce('div',{style:{minWidth:0}},ce('div',null,label),description?ce('div',{id:descriptionId,style:{fontSize:12,opacity:.7}},description):null),
        rightElement,extraContent,children),
      TP:({children,...rest})=>ce('div',{...pass(rest),className:'agy-fb-card',style:{border:'1px solid var(--border)',borderRadius:12,overflow:'hidden'}},children),
      VP:({title,headerRight,children,...rest})=>ce('section',{...pass(rest),className:'agy-fb-section',style:{display:'flex',flexDirection:'column',gap:8}},
        ce('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center'}},ce('h3',{style:{margin:0,fontSize:13,fontWeight:600}},title),headerRight),children),
      XP:({checked,onCheckedChange,disabled,...rest})=>ce('button',{...pass(rest),type:'button',role:'switch','aria-checked':Boolean(checked),disabled,onClick:()=>onCheckedChange?.(!checked),style:{minWidth:40,padding:'2px 8px',borderRadius:999,border:'1px solid var(--border)',background:checked?'var(--primary)':'transparent',color:checked?'var(--primary-foreground)':'inherit'}},checked?'开':'关'),
      k0:({trigger,defaultExpanded,children})=>ce('details',{open:Boolean(defaultExpanded)},ce('summary',{style:{cursor:'pointer',padding:'4px 8px'}},trigger),children),
      Sy:()=>null,
      KC:({children})=>children,
      GC:({icon,children,onClick,disabled,...rest})=>ce('button',{...pass(rest),type:'button',role:'menuitem',disabled,onClick,style:{display:'flex',alignItems:'center',gap:8,width:'100%',padding:'6px 8px',background:'transparent',border:0,textAlign:'left',color:'inherit',cursor:'pointer'}},icon,children),
      HU:step=>step?.sourceTrajectoryStepInfo?.stepIndex??-1
    };
    find('HC',s=>s.includes('defaultOpen:')&&s.includes('matchTriggerWidth:')&&s.includes('disableMobileSheet:'));
    find('IC',s=>s.includes('startDragTracking:')&&s.includes('popover-trigger-element')&&s.includes('asChild:'));
    find('JC',s=>s.includes('arrowNavigable:')&&s.includes('matchTriggerWidth:')&&(s.includes('scrollContainerClassName:')||s.includes('collisionAvoidance:')||s.includes('contentRef.current=')));
    soft('KC','分支菜单',s=>s.includes('asChild:')&&s.includes('isMobile:')&&s.includes('setIsOpen:')&&!s.includes('openOnMouseDown:')&&s.length<900,fallbacks.KC);
    soft('GC','分支菜单',s=>s.includes('tooltipPlace:')&&s.includes('secondaryAction:')&&s.includes('main-row-trigger'),fallbacks.GC);
    find('Uy',s=>s.includes('paddingClassName:')&&s.includes('computedAriaLabel:')&&s.includes('asChild:'));
    soft('XP','设置页',s=>s.includes('onCheckedChange:')&&s.includes('aria-describedby')&&s.includes('role:"switch"'),fallbacks.XP);
    soft('UP','设置页',s=>/^\(\{label:/.test(s)&&s.includes('rightElement:')&&s.includes('extraContent:')&&s.includes('descriptionId:')&&!s.includes('options:')&&!s.includes('placeholder:'),fallbacks.UP);
    soft('TP','设置页',s=>s.includes('agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border')&&s.length<400,fallbacks.TP);
    soft('VP','设置页',s=>s.includes('headerRight:')&&s.includes('defaultCollapsed:')&&s.includes('forceExpanded:'),fallbacks.VP);
    find('dq',s=>s.startsWith('({name:')&&s.includes('google-symbols')&&s.includes('Icon'));
    soft('k0','折叠区',s=>s.startsWith('({trigger:')&&s.includes('triggerVisible:')&&s.includes('onCollapseComplete:')&&s.includes('defaultExpanded:'),fallbacks.k0);
    // 2.41 起改名为 CompactTooltip，props 不变；新旧并存时取旧名，保证候选唯一
    const tipName=functions.some(e=>e.value?.displayName==='CompactTooltipBaseUi')?'CompactTooltipBaseUi':'CompactTooltip';
    soft('Sy','提示框',(s,v)=>v?.displayName===tipName,fallbacks.Sy);
    soft('kT','下拉选择',s=>s.includes('ownsHighlight:')&&s.includes('onHighlightExit:')&&s.includes('onSearchQueryChange:'));
    soft('lT','下拉选择',s=>s.includes('asChild:')&&s.includes('openOnHover:')&&s.includes('closeDelay:')&&s.includes('"data-no-drag"')&&s.length<1000);
    soft('mT','下拉选择',s=>s.includes('collisionBoundary:')&&s.includes('pad:')&&s.includes('alignOffset:')&&s.includes('keepMounted:'));
    soft('nT','下拉选择',s=>s.includes('highlighted:')&&s.includes('selected:')&&s.includes('action:')&&s.includes('description:')&&s.includes('managedHighlight:'));
    const toasts=functions.filter(e=>e.source.includes('showNotification')&&e.source.includes('plainTextFallback:')&&e.source.includes('autoDismissMs:')&&e.source.includes('primaryActionLabel:'));
    const uniqueToasts=[...new Map(toasts.map(e=>[e.callable,e])).values()];
    if(uniqueToasts.length===1){bindings.um=uniqueToasts[0].value;names.um=uniqueToasts[0].name;}
    soft('HU','会话分支',s=>s.includes('sourceTrajectoryStepInfo?.stepIndex')&&s.length<150,fallbacks.HU);
    soft('menu','侧栏分支菜单',s=>/^function\s+[\w$]+\(\w+,\{onRenameClick:/.test(s)&&s.includes('onRestoreClick:')&&s.includes('onCreateGroup:'));
    const schemas=[...new Map(entries.filter(e=>{try{return e.value&&typeof e.value==='object'&&Object.getOwnPropertyDescriptor(e.value,'CascadeConfigSchema')?.value;}catch{return false;}}).map(e=>[e.value,e])).values()];
    if(schemas.length===1){bindings.I=schemas[0].value;names.I=schemas[0].name;}else degraded.push({key:'I',feature:'会话分支',reason:'missing'});
    const annSchemas=[...new Map(entries.filter(e=>{try{return e.value&&typeof e.value==='object'&&Object.getOwnPropertyDescriptor(e.value,'ConversationAnnotationsSchema')?.value;}catch{return false;}}).map(e=>[e.value,e])).values()];
    if(annSchemas.length===1){bindings.YF=annSchemas[0].value;names.YF=annSchemas[0].name;}
    const findOptional=(key,test)=>{
      const matches=functions.filter(e=>test(e.source,e.value));
      const unique=[...new Map(matches.map(e=>[e.callable,e])).values()];
      if(unique.length===1){names[key]=unique[0].name;bindings[key]=unique[0].value;}
    };
    findOptional('createProjectMsg',s=>s.includes('projectResources:{resources:')&&s.includes('isWorkspaceOnly:')&&s.includes('fileAccessPolicy:')&&s.length<400);
    findOptional('markdown',s=>s.includes('plannerResponse')&&s.includes('disableBrowserPreview:')&&s.includes('latexFeature'));
    soft('Wb','会话分支',s=>s.includes('.$typeName=')&&s.includes('.members')&&s.includes('oneof')&&s.includes('Object.create'));
    bindings.VD=options=>globalThis.createFileRoute('/agy-tools')(options);
    if(typeof globalThis.createFileRoute!=='function')missing.push('route factory');
    if(missing.length)throw Error('Antigravity compatibility: '+missing.join('; '));
    bindings.names={menu:names.menu};
    return {bindings,names,degraded};
  };
})();
