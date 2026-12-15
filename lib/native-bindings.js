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
    find('HC',s=>s.includes('defaultOpen:')&&s.includes('matchTriggerWidth:')&&s.includes('disableMobileSheet:'));
    find('IC',s=>s.includes('startDragTracking:')&&s.includes('popover-trigger-element')&&s.includes('asChild:'));
    find('JC',s=>s.includes('arrowNavigable:')&&s.includes('matchTriggerWidth:')&&(s.includes('scrollContainerClassName:')||s.includes('collisionAvoidance:')||s.includes('contentRef.current=')));
    find('KC',s=>s.includes('asChild:')&&s.includes('isMobile:')&&s.includes('setIsOpen:')&&!s.includes('openOnMouseDown:')&&s.length<900);
    find('GC',s=>s.includes('tooltipPlace:')&&s.includes('secondaryAction:')&&s.includes('main-row-trigger'));
    find('Uy',s=>s.includes('paddingClassName:')&&s.includes('computedAriaLabel:')&&s.includes('asChild:'));
    find('XP',s=>s.includes('onCheckedChange:')&&s.includes('aria-describedby')&&s.includes('role:"switch"'));
    find('UP',s=>/^\(\{label:/.test(s)&&s.includes('rightElement:')&&s.includes('extraContent:')&&s.includes('descriptionId:')&&!s.includes('options:'));
    find('TP',s=>s.includes('agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border')&&s.length<400);
    find('VP',s=>s.includes('headerRight:')&&s.includes('defaultCollapsed:')&&s.includes('forceExpanded:'));
    find('dq',s=>s.startsWith('({name:')&&s.includes('google-symbols')&&s.includes('Icon'));
    find('k0',s=>s.startsWith('({trigger:')&&s.includes('triggerVisible:')&&s.includes('onCollapseComplete:')&&s.includes('defaultExpanded:'));
    // 2.41 起改名为 CompactTooltip，props 不变；新旧并存时取旧名，保证候选唯一
    const tipName=functions.some(e=>e.value?.displayName==='CompactTooltipBaseUi')?'CompactTooltipBaseUi':'CompactTooltip';
    find('Sy',(s,v)=>v?.displayName===tipName);
    find('kT',s=>s.includes('ownsHighlight:')&&s.includes('onHighlightExit:')&&s.includes('onSearchQueryChange:'));
    find('lT',s=>s.includes('asChild:')&&s.includes('openOnHover:')&&s.includes('closeDelay:')&&s.includes('"data-no-drag"')&&s.length<1000);
    find('mT',s=>s.includes('collisionBoundary:')&&s.includes('pad:')&&s.includes('alignOffset:')&&s.includes('keepMounted:'));
    find('nT',s=>s.includes('highlighted:')&&s.includes('selected:')&&s.includes('action:')&&s.includes('description:')&&s.includes('managedHighlight:'));
    const toasts=functions.filter(e=>e.source.includes('showNotification')&&e.source.includes('plainTextFallback:')&&e.source.includes('autoDismissMs:')&&e.source.includes('primaryActionLabel:'));
    const uniqueToasts=[...new Map(toasts.map(e=>[e.callable,e])).values()];
    if(uniqueToasts.length===1){bindings.um=uniqueToasts[0].value;names.um=uniqueToasts[0].name;}
    find('HU',s=>s.includes('sourceTrajectoryStepInfo?.stepIndex')&&s.length<150);
    find('menu',s=>/^function\s+[\w$]+\(\w+,\{onRenameClick:/.test(s)&&s.includes('onRestoreClick:')&&s.includes('onCreateGroup:'));
    const schemas=[...new Map(entries.filter(e=>{try{return e.value&&typeof e.value==='object'&&Object.getOwnPropertyDescriptor(e.value,'CascadeConfigSchema')?.value;}catch{return false;}}).map(e=>[e.value,e])).values()];
    if(schemas.length===1){bindings.I=schemas[0].value;names.I=schemas[0].name;}else missing.push('protobuf schemas');
    const annSchemas=[...new Map(entries.filter(e=>{try{return e.value&&typeof e.value==='object'&&Object.getOwnPropertyDescriptor(e.value,'ConversationAnnotationsSchema')?.value;}catch{return false;}}).map(e=>[e.value,e])).values()];
    if(annSchemas.length===1){bindings.YF=annSchemas[0].value;names.YF=annSchemas[0].name;}
    const findOptional=(key,test)=>{
      const matches=functions.filter(e=>test(e.source,e.value));
      const unique=[...new Map(matches.map(e=>[e.callable,e])).values()];
      if(unique.length===1){names[key]=unique[0].name;bindings[key]=unique[0].value;}
    };
    findOptional('createProjectMsg',s=>s.includes('projectResources:{resources:')&&s.includes('isWorkspaceOnly:')&&s.includes('fileAccessPolicy:')&&s.length<400);
    findOptional('markdown',s=>s.includes('plannerResponse')&&s.includes('disableBrowserPreview:')&&s.includes('latexFeature'));
    find('Wb',s=>s.includes('.$typeName=')&&s.includes('.members')&&s.includes('oneof')&&s.includes('Object.create'));
    bindings.VD=options=>globalThis.createFileRoute('/agy-tools')(options);
    if(typeof globalThis.createFileRoute!=='function')missing.push('route factory');
    if(missing.length)throw Error('Antigravity compatibility: '+missing.join('; '));
    bindings.names={menu:names.menu};
    return {bindings,names};
  };
})();
