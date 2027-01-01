(() => {
  const version=typeof globalThis.__agyVersion==='string'&&globalThis.__agyVersion?globalThis.__agyVersion:'0.0.0-dev';
  const bundleHash=typeof globalThis.__agyBundleHash==='string'?globalThis.__agyBundleHash:'';
  if(globalThis.__agyNativeAdapter?.version===version&&(!bundleHash||globalThis.__agyNativeAdapter?.bundleHash===bundleHash)&&globalThis.__agyNativeAdapter.active)return;
  globalThis.__agyNativeAdapter?.dispose?.();
  let disposed=false;
  const trackedSideQuestions = new Map();
  const storeListeners = new Set();
  const SIDE_QUESTION_PROBE_INTERVAL_MS = 4000;
  const SIDE_QUESTION_UNVERIFIED_TTL_MS = 60000;
  const isSpecialPaneToken = token => !token || token === '_new' || token.startsWith('_view:');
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
  function parseActiveConversationId(pathname = '', search = '') {
    let ids = [];
    const match = String(pathname || '').match(/^\/c\/([^/]+)/);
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
    if (focused && ids.includes(focused) && !isSpecialPaneToken(focused)) return focused;
    return ids.find(id => !isSpecialPaneToken(id)) || '';
  }
  const currentConversationId = () => parseActiveConversationId(globalThis.location?.pathname, globalThis.location?.search);
  const fiber = element => {
    if (!element || typeof element !== 'object') return undefined;
    const key = Object.keys(element).find(k => k.startsWith('__reactFiber$'));
    return key ? element[key] : undefined;
  };
  function providers(element) {
    const result = [];
    for (let node = fiber(element); node; node = node.return) {
      if (node.tag === 10 && node.memoizedProps?.value !== undefined) result.push({ type: node.type, value: node.memoizedProps.value });
    }
    return result;
  }
  const COMPOSER_INPUT_SELECTOR = '[aria-label="Message input"],[data-agy-original-aria-label="Message input"],[data-testid="agent-input-box"],.surface-composer-card [contenteditable="true"],.surface-composer-card [contenteditable]';
  const pageSource = () => document.querySelector(COMPOSER_INPUT_SELECTOR)
    || document.querySelector('a[href="/customizations"]')
    || document.querySelector('[data-testid="sidebar-navigation-items"]')
    || document.querySelector('#root')?.firstElementChild
    || document.body?.firstElementChild
    || null;
  function findProviderInTree(predicate, maxNodes = 4096) {
    const container = document.querySelector('#root');
    const containerKey = container && typeof container === 'object'
      ? Object.keys(container).find(key => key.startsWith('__reactContainer$'))
      : null;
    let root = (containerKey ? container[containerKey] : null) || fiber(container?.firstElementChild || document.body?.firstElementChild);
    if (!root) return null;
    while (root.return) root = root.return;
    const stack = [root.stateNode?.current || root];
    let visited = 0;
    while (stack.length && visited < maxNodes) {
      visited += 1;
      const node = stack.pop();
      const value = node?.memoizedProps?.value;
      if (node?.tag === 10 && value !== undefined && predicate(value)) return value;
      if (node?.sibling) stack.push(node.sibling);
      if (node?.child) stack.push(node.child);
    }
    return null;
  }
  function service(source) {
    const isService = v => typeof v?.forkConversation === 'function';
    const entry = providers(source || pageSource()).find(p => isService(p.value))?.value || findProviderInTree(isService);
    if (!entry) throw new Error('Antigravity conversation service is unavailable');
    return entry;
  }
  function wrap(child, element) {
    return providers(element).reduce((tree, p) => B.createElement(p.type, { value: p.value }, tree), child);
  }
  function browserPaneProvider() {
    const available = value => value?.isBrowserPaneAvailable === true && typeof value.openUrlInBrowserPane === 'function';
    const bar = document.querySelector('[data-testid="browser-url-bar"]');
    const nearest = providers(bar || pageSource()).find(({ value }) => available(value));
    if (nearest) return nearest.value;
    return findProviderInTree(available, Infinity);
  }
  const isBrowserPaneAvailable = () => !disposed && Boolean(browserPaneProvider());
  async function openUrlInBrowserPane(url) {
    const browser = !disposed && browserPaneProvider();
    if (!browser) return false;
    return (await browser.openUrlInBrowserPane(url)) !== false;
  }
  const isStoreValue = v => Boolean(v?.store?.getState && v.store.dispatch);
  const isRouterValue = v => typeof v?.navigate === 'function' && typeof v?.buildRouteTree === 'function';
  const isOverviewValue = v => Boolean(v?.cascadeId && typeof v.togglePanel === 'function' && typeof v.setOverlayOpen === 'function');
  const store = (list = providers(pageSource())) => list.map(p=>p.value?.store).find(s=>s?.getState&&s?.dispatch) || findProviderInTree(isStoreValue)?.store;
  const router = () => providers(pageSource()).map(p=>p.value).find(isRouterValue) || findProviderInTree(isRouterValue);
  const overview = () => providers(pageSource()).map(p=>p.value).find(isOverviewValue) || findProviderInTree(isOverviewValue);
  const authService = () => providers(pageSource()).find(p=>p.value?.core?.authService)?.value?.core?.authService || findProviderInTree(v=>Boolean(v?.core?.authService))?.core?.authService || null;
  const cloudCodeService = source => {
    const list = providers(source || pageSource());
    return list.find(p => typeof p.value?.core?.cloudCodeService?.retrieveUserQuotaSummary === 'function')?.value?.core?.cloudCodeService
      || list.find(p => typeof p.value?.cloudCodeService?.retrieveUserQuotaSummary === 'function')?.value?.cloudCodeService
      || findProviderInTree(v => typeof v?.core?.cloudCodeService?.retrieveUserQuotaSummary === 'function')?.core?.cloudCodeService
      || findProviderInTree(v => typeof v?.cloudCodeService?.retrieveUserQuotaSummary === 'function')?.cloudCodeService
      || null;
  };
  async function retrieveUserQuotaSummary(opts = {}) {
    const forceRefresh = Boolean(opts?.forceRefresh);
    let legacySvc = null;
    try { legacySvc = service(); } catch {}
    if (typeof legacySvc?.retrieveUserQuotaSummary === 'function') {
      return legacySvc.retrieveUserQuotaSummary(forceRefresh ? { forceRefresh: true } : {});
    }
    const ccs = cloudCodeService();
    if (typeof ccs?.retrieveUserQuotaSummary === 'function') {
      return ccs.retrieveUserQuotaSummary(forceRefresh);
    }
    const mqData = store()?.getState?.()?.modelQuotaApi?.queries?.all?.data;
    if (mqData && Array.isArray(mqData.groups) && mqData.groups.length) {
      return { response: mqData };
    }
    throw new Error('Antigravity quota service is unavailable');
  }
  const projectService = () => providers(pageSource()).find(p=>p.value?.core?.projectManagementService)?.value?.core?.projectManagementService || null;
  const storageService = () => providers(pageSource()).find(p=>p.value?.core?.storageService)?.value?.core?.storageService || null;
  function pinProjectsInSidebar(projectIds = []) {
    const ids = Array.isArray(projectIds) ? projectIds.filter(id => typeof id === 'string' && id) : [];
    if (!ids.length) return false;
    const ss = storageService();
    if (!ss || typeof ss.store !== 'function') return false;
    let raw;
    try { raw = typeof ss.get === 'function' ? ss.get('pinnedProjectIds') : undefined; } catch {}
    const merged = typeof mergePinnedProjectIds === 'function'
      ? mergePinnedProjectIds(raw, ids)
      : (() => {
          let current = [];
          try {
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : Array.isArray(raw) ? raw : [];
            if (Array.isArray(parsed)) current = parsed.filter(id => typeof id === 'string' && id);
          } catch {}
          const seen = new Set(current);
          const toPrepend = [];
          for (const id of ids) {
            if (!seen.has(id)) { seen.add(id); toPrepend.push(id); }
          }
          return { next: toPrepend.length ? [...toPrepend, ...current] : current, changed: toPrepend.length > 0 };
        })();
    if (merged.changed) {
      try { ss.store('pinnedProjectIds', JSON.stringify(merged.next)); } catch { return false; }
    }
    return true;
  }
  async function createProjectsFromDroppedEntries(entries = [], { pin = false } = {}) {
    if (disposed || globalThis.sshRemote?.kind === 'ssh' || /\(SSH:\s*[^)]+\)/i.test(globalThis.document?.title || '')) throw new Error('Folder drop requires a local window');
    if (typeof localPathToFileUri !== 'function' || typeof folderBaseName !== 'function' || typeof uniqueProjectName !== 'function' || typeof findExistingLocalProject !== 'function') {
      throw new Error('Sidebar folder drop helpers are unavailable');
    }
    const pms = projectService();
    if (!pms || typeof pms.createProject !== 'function') {
      throw new Error('Antigravity project service is unavailable');
    }
    const svc = (() => { try { return service(); } catch { return null; } })();
    const statUriFn = typeof svc?.statUri === 'function'
      ? uri => svc.statUri({ uri })
      : typeof pms.lsClient?.statUri === 'function'
        ? uri => pms.lsClient.statUri({ uri })
        : null;
    const knownProjects = [...(pms.projectsStateProvider?.getState?.() || [])];
    const created = [];
    const existingMatches = [];
    let skippedFiles = 0;

    for (const entry of entries || []) {
      const rawPath = String(entry?.path || '');
      if (!rawPath) continue;
      const uri = localPathToFileUri(rawPath);
      if (!uri) continue;

      if (entry.entryIsFile === true) {
        skippedFiles++;
        continue;
      }
      let isDir = false;
      if (statUriFn) {
        const st = await statUriFn(uri).catch(() => null);
        if (st?.fileType === 2) isDir = true;
        else if (st?.fileType === 3 && typeof pms.resolveFolderOrThrow === 'function') {
          isDir = await pms.resolveFolderOrThrow(uri).then(() => true, () => false);
        }
      } else if (typeof pms.statFolder === 'function') {
        isDir = Boolean(await pms.statFolder(uri).catch(() => false));
      }
      if (!isDir) {
        skippedFiles++;
        continue;
      }

      const existing = findExistingLocalProject(uri, knownProjects);
      if (existing?.project?.id) {
        if (existing.project.archived && typeof pms.updateProject === 'function') {
          const restored = Object.assign(Object.create(Object.getPrototypeOf(existing.project)), existing.project, { archived: false });
          await pms.updateProject(restored);
        }
        existingMatches.push({ id: existing.project.id, name: existing.project.name || folderBaseName(uri), uri });
        continue;
      }

      const resolved = typeof pms.resolveFolder === 'function'
        ? await pms.resolveFolder(uri).catch(() => ({ type: 0, uri }))
        : { type: 0, uri };
      let resource;
      if (resolved?.type === 1) {
        let defaultBranch = '';
        if (typeof pms.getRepoInfos === 'function') {
          try {
            const repos = await pms.getRepoInfos([uri]);
            const branches = Array.isArray(repos?.[0]?.branches) ? repos[0].branches.map(b => b?.name).filter(Boolean) : [];
            defaultBranch = branches.includes('main') ? 'main' : branches.includes('master') ? 'master' : '';
          } catch {}
        }
        resource = { type: { case: 'gitFolder', value: { folderUri: uri, defaultBranch } } };
      } else {
        resource = { type: { case: 'folderUri', value: uri } };
      }

      const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
      const name = uniqueProjectName(uri, knownProjects);
      const project = typeof createProjectMsg === 'function'
        ? createProjectMsg(name, id, [resource], false)
        : {
            id,
            name,
            projectResources: { resources: [resource] },
            isWorkspaceOnly: false,
            settings: { fileAccessPolicy: 0, internetPolicy: 0, autoExecutionPolicy: 0 }
          };

      await pms.createProject(project);
      if (!pms.projectsStateProvider?.getState?.()?.some(p => p?.project?.id === id)) {
        pms.addPlaceholderProject?.(project);
      }
      try { storageService()?.store?.('lastCreatedProjectId', id); } catch {}
      knownProjects.push({ project });
      created.push({ id, name, uri });
    }

    const target = created.at(-1) || existingMatches.at(-1) || null;
    const affectedIds = [...created, ...existingMatches].map(item => item.id).filter(Boolean);
    const pinned = pin && affectedIds.length ? pinProjectsInSidebar(affectedIds) : false;
    if (target?.id) {
      const r = router();
      if (typeof r?.navigate === 'function') {
        await r.navigate({
          to: '/',
          search: prev => {
            const next = { ...(prev && typeof prev === 'object' ? prev : {}) };
            delete next.cascadeId;
            delete next.focused;
            delete next.tab;
            delete next.q;
            delete next.ws;
            next.project = target.id;
            return next;
          }
        });
      }
    }
    return { created, existing: existingMatches, skippedFiles, pinned, target };
  }
  const EMPTY_CAPABILITY_MODELS = [];
  let cachedCapabilityConfigs;
  let cachedCapabilityModels = EMPTY_CAPABILITY_MODELS;
  function capabilities() {
    const p=providers(pageSource()),s=store(p)?.getState(),context=p.find(p=>p.value?.cascadeContext)?.value;
    const model=context?.cascadeContext?.state?.selectedModel;
    const rawConfigs=s?.userStatus?.cascadeModelConfigData?.clientModelConfigs;
    if (rawConfigs !== cachedCapabilityConfigs) {
      cachedCapabilityConfigs = rawConfigs;
      cachedCapabilityModels = Array.isArray(rawConfigs) ? rawConfigs.map(m=>({label:m.label,modelId:m.modelId})) : EMPTY_CAPABILITY_MODELS;
    }
    const rawTier=s?.userStatus?.userTier;
    const tier=rawTier&&typeof rawTier==='object'?{
      id:typeof rawTier.id==='string'?rawTier.id:'',
      name:typeof rawTier.name==='string'?rawTier.name:'',
      ...(typeof rawTier.description==='string'&&rawTier.description?{description:rawTier.description}:{}),
      ...(typeof rawTier.upgradeSubscriptionText==='string'&&rawTier.upgradeSubscriptionText?{upgradeSubscriptionText:rawTier.upgradeSubscriptionText}:{}),
      ...(typeof rawTier.upgradeSubscriptionUri==='string'&&rawTier.upgradeSubscriptionUri?{upgradeSubscriptionUri:rawTier.upgradeSubscriptionUri}:{})
    }:null;
    return {email:s?.userStatus?.email||'',name:s?.userStatus?.name||'',avatarUrl:s?.userStatus?.profilePictureUrl||'',subscription:globalThis.__agyDashboard?.subscriptionIdentity(rawTier),plan:rawTier?.name||'',planId:rawTier?.id||'',...(tier?{tier}:{}),models:cachedCapabilityModels,model:model?.label||'',contextOptions:model?.contextWindowOptions||[],
      contextSelectionEnabled:!!p.find(p=>p.value?.getCache&&p.value?.featureNames)?.value.get('contextWindowSelector')?.enabled};
  }
  const liveActivityByConv = new Map();
  function isAutoCommitTrajectory(entry) {
    return entry?.trajectoryType === 23 || entry?.trajectoryMetadata?.trajectoryType === 23 || entry?.metadata?.trajectoryType === 23;
  }
  function isAutoCommitConversation(id) {
    if (!id) return false;
    try { return isAutoCommitTrajectory(store()?.getState?.()?.trajectorySummaries?.summaries?.[id]); }
    catch { return false; }
  }
  function isAutoCommitRequest(payload) {
    return isAutoCommitTrajectory(payload) || isAutoCommitConversation(payload?.cascadeId);
  }
  function executionState(conversationId, activeChildren) {
    if(!conversationId||disposed)return null;
    const inputs=typeof document?.querySelectorAll==='function'?[...document.querySelectorAll(COMPOSER_INPUT_SELECTOR)]:[];
    let state=null;
    for(const el of inputs){
      const candidate=readAgentStateProvider(providers(el).find(p=>p.value?.cascadeContext)?.value?.cascadeContext?.state?.agentStateProvider);
      if(candidate?.conversationId===conversationId){state=candidate;break;}
    }
    if(!state){
      const fallback=readAgentStateProvider(providers(pageSource()).find(p=>p.value?.cascadeContext)?.value?.cascadeContext?.state?.agentStateProvider);
      if(fallback?.conversationId===conversationId)state=fallback;
    }
    const turnStartStepIndex=state?.turns?.at(-1)?.startStepIndex;
    const hasTurnStart=Number.isInteger(turnStartStepIndex);
    const isIdleColdState=state&&(state.status===1||state.status===0);
    if(!state||isAutoCommitTrajectory(state)||isAutoCommitConversation(conversationId)||(!hasTurnStart&&!isIdleColdState))return null;
    let live=null,isSystemTurn=false,userTurnStartStepIndex=null;
    try{
      const slice=state?.trajectorySlice;
      const steps=Array.isArray(slice?.stepsInSlice)?slice.stepsInSlice:null;
      if(hasTurnStart&&steps&&steps.length){
        const baseIdx=Number(slice?.stepsSlice?.startIndex||0);
        const startStep=steps[turnStartStepIndex-baseIdx]||null;
        const startCase=String(startStep?.step?.case||'');
        if(startCase&&startCase!=='userInput')isSystemTurn=true;
        if(startCase==='userInput'){
          userTurnStartStepIndex=turnStartStepIndex;
        }else if(Array.isArray(state?.turns)){
          for(let i=state.turns.length-1;i>=0;i--){
            const idx=state.turns[i]?.startStepIndex;
            if(!Number.isInteger(idx))continue;
            const st=steps[idx-baseIdx];
            if(!st)break;
            if(st?.step?.case==='userInput'){userTurnStartStepIndex=idx;break;}
          }
        }
        const turnTail=steps.filter((_,idx)=>baseIdx+idx>=turnStartStepIndex);
        const last=turnTail.at(-1)||null;
        if(last){
          const waiting=turnTail.some(s=>s?.status===9);
          const lastCase=String(last?.step?.case||'');
          const lastStatus=Number(last?.status||0);
          const val=last?.step?.value||{};
          const toolCalls=Array.isArray(val.toolCalls)?val.toolCalls:[];
          const toolName=String(last?.metadata?.toolCall?.name||toolCalls.at(-1)?.name||'').trim();
          const errObj=lastCase==='errorMessage'?(val.error||val):null;
          const errorText=errObj?String(errObj.userErrorMessage||errObj.shortError||errObj.message||'').trim().slice(0,180):'';
          const gens=Array.isArray(slice?.generatorMetadatasInSlice)?slice.generatorMetadatasInSlice:[];
          const lastGen=gens.at(-1);
          const genError=lastGen?.error?String(lastGen.error).trim().slice(0,180):'';
          const thinkingLen=typeof val.thinking==='string'?val.thinking.length:0;
          const responseLen=typeof val.response==='string'?val.response.length:0;
          let lastActivityAtMs=null;
          if(state.status===2||state.status===4){
            const activitySig=`${turnStartStepIndex}|${steps.length}|${lastCase}|${lastStatus}|${thinkingLen}|${responseLen}|${toolCalls.length}`;
            const prevAct=liveActivityByConv.get(conversationId);
            const nowMs=Date.now();
            if(prevAct&&prevAct.sig===activitySig){
              lastActivityAtMs=prevAct.atMs;
            }else{
              lastActivityAtMs=nowMs;
              if(liveActivityByConv.size>=32){
                const oldestKey=liveActivityByConv.keys().next().value;
                if(oldestKey!==undefined)liveActivityByConv.delete(oldestKey);
              }
              liveActivityByConv.set(conversationId,{sig:activitySig,atMs:nowMs});
            }
          }else{
            liveActivityByConv.delete(conversationId);
          }
          live={
            waiting,
            lastCase,
            lastStatus,
            hasThinking:Boolean(typeof val.thinking==='string'&&val.thinking.trim()),
            hasResponse:Boolean(typeof val.response==='string'&&val.response.trim()),
            toolCallCount:toolCalls.length,
            toolName,
            errorText,
            genError,
            ...(Number.isFinite(lastActivityAtMs)?{lastActivityAtMs}:{})
          };
        }
      }
    }catch{}
    const storeState=store()?.getState?.();
    const resolvedChildren=activeChildren??collectActiveChildren(storeState,currentConversationId()).children;
    const summary=storeState?.trajectorySummaries?.summaries?.[conversationId];
    const notFullyIdle=Boolean(summary?.notFullyIdle);
    const activeSubagents=subagents(conversationId, resolvedChildren)
      .filter(s=>s.status==='running'||s.status==='stopping')
      .map(s=>({title:s.title,status:s.status,...(s.isSideQuestion?{isSideQuestion:true}:{})}));
    let hasAnonymousSideQuestion=false,hasAnonymousSubagent=false;
    if(resolvedChildren&&typeof resolvedChildren[Symbol.iterator]==='function'){
      for(const [,child] of resolvedChildren){
        if(child?.rootId!==conversationId||!child.anonymous)continue;
        if(child.isSideQuestion)hasAnonymousSideQuestion=true;
        else hasAnonymousSubagent=true;
      }
    }
    const hasRealActiveSubagent=hasAnonymousSubagent||activeSubagents.some(s=>!s.isSideQuestion);
    const hasActiveSideQuestion=hasAnonymousSideQuestion||activeSubagents.some(s=>Boolean(s.isSideQuestion));
    const hasOnlySideQuestions=hasActiveSideQuestion&&!hasRealActiveSubagent;
    return {
      conversationId,status:state.status,turnStartStepIndex:hasTurnStart?turnStartStepIndex:null,terminationReason:state.executorMetadata?.terminationReason,
      ...(isSystemTurn?{isSystemTurn:true}:{}),
      ...(Number.isInteger(userTurnStartStepIndex)&&userTurnStartStepIndex!==turnStartStepIndex?{userTurnStartStepIndex}:{}),
      ...(notFullyIdle?{notFullyIdle:true}:{}),
      ...(activeSubagents.length?{activeSubagents}:{}),
      ...(hasOnlySideQuestions?{hasOnlySideQuestions:true}:{}),
      ...(live?{live}:{})
    };
  }
  function isSideQuestionSummary(entry) {
    if (!entry) return false;
    const meta = entry.trajectoryMetadata || {};
    return entry.trajectoryType === 22 || meta.trajectoryType === 22
      || Boolean(entry.isSideQuestion || meta.isSideQuestion)
      || Boolean(
        entry.baseTrajectoryIdentifier?.identifier?.value
        || meta.baseTrajectoryIdentifier?.identifier?.value
        || entry.parentCascadeId
        || meta.parentCascadeId
      );
  }
  function parentIdOfSummary(entry) {
    if (!entry) return '';
    const meta = entry.trajectoryMetadata || {};
    return String(
      meta.parentConversationId
      || entry.parentConversationId
      || meta.parentCascadeId
      || entry.parentCascadeId
      || entry.baseTrajectoryIdentifier?.identifier?.value
      || meta.baseTrajectoryIdentifier?.identifier?.value
      || ''
    ).trim();
  }
  function isChildSummary(entry) {
    if (!entry) return false;
    const meta = entry.trajectoryMetadata || {};
    return Boolean(
      parentIdOfSummary(entry)
      || Number(entry.nestingDepth || meta.nestingDepth || 0) > 0
      || isSideQuestionSummary(entry)
    );
  }
  const isTerminalReason = reason => [1, 2, 3, 6, 11].includes(reason);
  function rootOfSummary(byId, id) {
    let cur = id;
    for (let depth = 0; depth < 8 && cur; depth++) {
      const item = byId.get(cur);
      const root = item?.trajectoryMetadata?.rootConversationId || item?.rootConversationId;
      if (root && root !== cur) return root;
      const parent = parentIdOfSummary(item);
      if (!parent || parent === cur) return cur;
      cur = parent;
    }
    return cur;
  }
  function inspectChildSummary(entry, waiting = Array.isArray(entry?.waitingSteps) && entry.waitingSteps.length > 0) {
    if (!entry || typeof entry !== 'object') return null;
    if (entry.killed) return { active: false };
    const status = Number(entry.status || 0);
    const reason = entry.executorMetadata?.terminationReason ?? entry.latestExecutorTerminationReason ?? entry.terminationReason;
    const active = status === 2 || status === 3 || status === 4 || waiting
      || (status === 1 && !isTerminalReason(reason) && Boolean(entry.notFullyIdle));
    return active || status === 1 || isTerminalReason(reason) ? { active, waiting, stopping: status === 3 } : null;
  }
  function inspectAgentState(state) {
    const steps = state?.trajectorySlice?.stepsInSlice;
    const turnStart = Array.isArray(state?.turns) ? state.turns.at(-1)?.startStepIndex : null;
    const start = Number(state?.trajectorySlice?.stepsSlice?.startIndex || 0);
    const waiting = (Array.isArray(state?.waitingSteps) && state.waitingSteps.length > 0)
      || (Array.isArray(steps) && Number.isInteger(turnStart)
        && steps.some((step, index) => start + index >= turnStart && step?.status === 9));
    return inspectChildSummary(state, waiting);
  }
  function readAgentStateProvider(provider) {
    try { return provider?.getState?.(); } catch { return null; }
  }
  function sideQuestionReduxStatus(state, byId, sqId, tracked) {
    const summary = byId.get(sqId) ?? state?.trajectorySummaries?.externalSummaries?.[sqId];
    const summaryStatus = inspectChildSummary(summary);
    if (summaryStatus) return summaryStatus;
    // Native side-question history is indexed by the owning conversation.
    const states = state?.sideQuestion?.states;
    const panel = states?.[tracked.parentId];
    const history = Array.isArray(panel?.history) ? panel.history.find(item => item?.cascadeId === sqId) : null;
    const question = states?.[sqId] ?? (panel?.cascadeId === sqId ? panel : history);
    return inspectChildSummary(question) ?? (question?.error ? { active: false } : null);
  }
  function probeSideQuestion(sqId, tracked, now) {
    if (tracked.pendingProbe || now - tracked.lastCheckedAt < SIDE_QUESTION_PROBE_INTERVAL_MS) return;
    tracked.lastCheckedAt = now;
    let svc;
    try { svc = service(); } catch { return; }
    const probe = typeof svc.getCascadeTrajectorySummary === 'function' ? svc.getCascadeTrajectorySummary : svc.getCascadeTrajectory;
    if (typeof probe !== 'function') return;
    const request = {};
    tracked.pendingProbe = request;
    const isCurrent = () => trackedSideQuestions.get(sqId) === tracked && tracked.pendingProbe === request;
    void (async () => {
      let status;
      try {
        const reply = await Promise.resolve().then(() => isCurrent() ? probe.call(svc, { cascadeId: sqId }) : null);
        status = inspectChildSummary(reply?.trajectorySummary ?? reply?.summary) ?? inspectChildSummary(reply);
      } catch (error) {
        if (error?.code === 5 || error?.status === 404) status = { active: false };
      }
      if (!isCurrent()) return;
      tracked.pendingProbe = null;
      if (!status) return;
      const previous = tracked.lastSummaryStatus;
      tracked.lastSummaryStatus = status;
      if (status.active) tracked.lastActiveAt = Date.now();
      if (previous?.active === status.active && previous.waiting === status.waiting && previous.stopping === status.stopping) return;
      for (const listener of storeListeners) {
        try { listener(); } catch {}
      }
    })();
  }
  function backgroundSideQuestionStatus(state, byId, sqId, tracked, now) {
    const reduxStatus = sideQuestionReduxStatus(state, byId, sqId, tracked);
    if (reduxStatus) {
      tracked.pendingProbe = null;
      tracked.lastSummaryStatus = reduxStatus;
      if (reduxStatus.active) tracked.lastActiveAt = now;
      return reduxStatus;
    }
    const snapshot = readAgentStateProvider(tracked.provider);
    // A shared provider can expose the focused tab's idle state with no conversation ID.
    const providerStatus = snapshot?.conversationId === sqId
      ? inspectAgentState(snapshot) : null;
    if (providerStatus?.active === false || tracked.lastSummaryStatus.active === false) return { active: false };
    // Detached providers can retain an active snapshot after they stop receiving updates.
    if (now - tracked.lastActiveAt >= SIDE_QUESTION_UNVERIFIED_TTL_MS) return { active: false };
    probeSideQuestion(sqId, tracked, now);
    return tracked.lastSummaryStatus;
  }
  function runningConversationIds() {
    const ids = new Set();
    const isActiveSummary = summary => {
      if (!summary || summary.killed) return false;
      const st = summary.status;
      if (st === 2 || st === 4) return true;
      if (st === 1 && !isTerminalReason(summary.terminationReason) && Boolean(summary.notFullyIdle)) return true;
      return false;
    };
    const isActiveExec = exec => {
      if (!exec) return false;
      if (exec.status === 2 || exec.status === 4) return true;
      if (exec.activeSubagents?.length) return true;
      if (exec.status === 1 && !isTerminalReason(exec.terminationReason) && Boolean(exec.notFullyIdle)) return true;
      return false;
    };
    const activeCid = currentConversationId();
    try {
      const { byId, children, knownSideQuestions } = collectActiveChildren(store()?.getState?.(), activeCid);
      for (const [cid, summary] of byId) {
        if (!knownSideQuestions.has(cid) && isActiveSummary(summary)) ids.add(cid);
      }
      for (const [cid, child] of children) {
        if (!child.anonymous) ids.add(cid);
        ids.add(child.rootId);
      }
      if (activeCid && isActiveExec(executionState(activeCid, children))) ids.add(activeCid);
    } catch {}
    return [...ids];
  }
  function collectActiveChildren(state, activeCid) {
    const summaries = state?.trajectorySummaries?.summaries;
    const byId = new Map(Object.entries(summaries || {}).filter(([, entry]) => !isAutoCommitTrajectory(entry)));
    const children = new Map();
    const knownSideQuestions = new Set(trackedSideQuestions.keys());
    if (disposed) return { byId, children, knownSideQuestions };
    const mounted = new Set();
    const now = Date.now();
    const record = (id, rootId, status, anonymous = false, isSideQuestion = false) => {
      if (!status?.active || !rootId || rootId === id) return;
      const entry = byId.get(id);
      const modifiedSec = Number(entry?.lastModifiedTime?.seconds || entry?.trajectoryMetadata?.createdAt?.seconds || entry?.createdTime?.seconds || 0);
      children.set(id, { rootId, waiting: status.waiting, stopping: status.stopping, modifiedSec, anonymous, isSideQuestion: Boolean(isSideQuestion) });
    };
    try {
      const inputs = typeof document?.querySelectorAll === 'function'
        ? [...document.querySelectorAll('[aria-label="Message input"],[data-agy-original-aria-label="Message input"],[data-testid="agent-input-box"]')]
        : [];
      const visitedEls = new Set();
      let domSeq = 0;
      for (const el of inputs) {
        if (!el || visitedEls.has(el)) continue;
        visitedEls.add(el);
        let isSideQuestion = Boolean(el.closest?.('[data-testid="side-question-tab-conversation"]'));
        let parentId = '';
        let sqId = '';
        let ancestorId = '';
        let agentState = null;
        let provider = null;
        let fiberActive = false;
        for (let node = fiber(el); node; node = node.return) {
          const p = node.memoizedProps;
          if (!p || typeof p !== 'object') continue;
          isSideQuestion ||= isSideQuestionSummary(p) || isSideQuestionSummary(p.value);
          if (!parentId) {
            const candParent = p.parentCascadeId || p.parentConversationId || p.value?.parentCascadeId || p.value?.parentConversationId || p.baseTrajectoryIdentifier?.identifier?.value || p.value?.baseTrajectoryIdentifier?.identifier?.value;
            if (typeof candParent === 'string' && candParent.trim()) parentId = candParent.trim();
          }
          const candId = p.conversationId || p.effectiveCascadeId || p.cascadeId || p.value?.cascadeId || p.value?.cascadeContext?.cascadeId || p.value?.cascadeContext?.state?.conversationId;
          if (typeof candId === 'string' && candId.trim()) {
            const trimmed = candId.trim();
            if (!sqId) sqId = trimmed;
            else if (!ancestorId && trimmed !== sqId) ancestorId = trimmed;
          }
          if (!agentState) {
            const candidate = p.value?.cascadeContext?.state?.agentStateProvider
              || p.value?.agentStateProvider || p.agentStateProvider
              || (sqId && typeof p.value?.getAgentStates === 'function' ? p.value.peek?.(sqId) : null);
            const snapshot = readAgentStateProvider(candidate);
            const st = snapshot || p.agentState;
            if (st && typeof st === 'object') {
              const stCid = typeof st.conversationId === 'string' ? st.conversationId.trim() : '';
              const matchesSelf = !sqId || !stCid || stCid === sqId;
              const matchesParentOnly = Boolean(stCid && parentId && stCid === parentId && parentId !== sqId);
              if (matchesSelf && !matchesParentOnly) {
                agentState = st;
                provider = snapshot ? candidate : null;
              }
            }
          }
          if (p.isRunning === true || p.isGenerating === true || p.isStreaming === true) fiberActive = true;
        }
        if (!sqId && typeof agentState?.conversationId === 'string' && agentState.conversationId.trim()) {
          sqId = agentState.conversationId.trim();
        }
        if (isAutoCommitTrajectory(agentState) || isAutoCommitTrajectory(summaries?.[sqId])) continue;
        const sqSummary = byId.get(sqId);
        const tracked = trackedSideQuestions.get(sqId);
        isSideQuestion ||= Boolean(tracked) || isSideQuestionSummary(sqSummary);
        const resolvedParent = parentId || parentIdOfSummary(sqSummary)
          || tracked?.parentId
          || (isSideQuestion ? ancestorId || (activeCid !== sqId ? activeCid : '') : '');
        if (!resolvedParent || resolvedParent === sqId) continue;
        const rootId = trackedSideQuestions.get(resolvedParent)?.rootId || rootOfSummary(byId, resolvedParent);
        const liveState = inspectAgentState(agentState);
        const summaryState = inspectChildSummary(sqSummary);
        const status = liveState ?? (fiberActive && !summaryState?.active ? { active: true } : summaryState);
        if (isSideQuestion && sqId && rootId !== sqId) {
          mounted.add(sqId);
          knownSideQuestions.add(sqId);
          if (status?.active) {
            trackedSideQuestions.set(sqId, {
              rootId, parentId: resolvedParent, provider, lastActiveAt: now,
              lastCheckedAt: tracked?.lastCheckedAt ?? -Infinity, lastSummaryStatus: status, pendingProbe: null
            });
          } else {
            trackedSideQuestions.delete(sqId);
          }
        }
        record(sqId || `dom-sq:${rootId}:${++domSeq}`, rootId, status, !sqId, isSideQuestion);
      }
    } catch {}
    for (const [sqId, tracked] of trackedSideQuestions) {
      if (isAutoCommitTrajectory(summaries?.[sqId])) { trackedSideQuestions.delete(sqId); continue; }
      if (mounted.has(sqId)) continue;
      const status = backgroundSideQuestionStatus(state, byId, sqId, tracked, now);
      if (status.active) record(sqId, tracked.rootId, status, false, true);
      else trackedSideQuestions.delete(sqId);
    }
    for (const [id, entry] of byId) {
      const root = entry?.trajectoryMetadata?.rootConversationId || entry?.rootConversationId;
      if (knownSideQuestions.has(id) || (!isChildSummary(entry) && (!root || root === id))) continue;
      record(id, rootOfSummary(byId, id), inspectChildSummary(entry), false, isSideQuestionSummary(entry));
    }
    return { byId, children, knownSideQuestions };
  }
  function runningConversations() {
    const state = store()?.getState?.();
    const summaries = state?.trajectorySummaries?.summaries;
    let dir = null;
    const getDir = () => (dir ??= conversationDirectory());
    const activeCid = currentConversationId();
    const { byId, children, knownSideQuestions } = collectActiveChildren(state, activeCid);
    const activeExec = activeCid ? executionState(activeCid, children) : null;
    const activeChildrenByRoot = new Map();
    const childWaitingIds = new Set();
    const childRunningIds = new Set();
    const childStoppingIds = new Set();
    const childUpdatedSec = new Map();
    const sideQuestionsByRoot = new Map();
    const recordActiveChild = (rootId, childKey, { waiting = false, stopping = false, modifiedSec = 0 } = {}) => {
      if (!rootId || rootId === childKey) return;
      let set = activeChildrenByRoot.get(rootId);
      if (!set) { set = new Set(); activeChildrenByRoot.set(rootId, set); }
      set.add(childKey);
      if (waiting) childWaitingIds.add(rootId);
      else if (stopping) childStoppingIds.add(rootId);
      else childRunningIds.add(rootId);
      if (modifiedSec > (childUpdatedSec.get(rootId) || 0)) childUpdatedSec.set(rootId, modifiedSec);
    };
    for (const [id, child] of children) {
      recordActiveChild(child.rootId, id, child);
      if (!child.isSideQuestion || child.anonymous) continue;
      const summary = byId.get(id) ?? state?.trajectorySummaries?.externalSummaries?.[id];
      const fork = state?.ephemeralFork?.forks?.[id];
      const ownerId = trackedSideQuestions.get(id)?.parentId || parentIdOfSummary(summary) || fork?.parentConversationId || child.rootId;
      const title = [byId.get(ownerId)?.annotations?.sideQuestionTitles?.[id], fork?.question, resolveSummaryTitle(id, summary)]
        .find(value => typeof value === 'string' && value.trim());
      const snippet = title?.replace(/\s+/g, ' ').trim() || '';
      const list = sideQuestionsByRoot.get(child.rootId) || [];
      list.push({
        id,
        title: snippet.length > 120 ? snippet.slice(0, 119).trimEnd() + '…' : snippet,
        status: child.waiting ? 'waiting' : child.stopping ? 'stopping' : 'running'
      });
      sideQuestionsByRoot.set(child.rootId, list);
    }
    const items = [];
    const seen = new Set();
    const addOrInspect = (id, summary) => {
      if (!id || seen.has(id) || isAutoCommitTrajectory(summary)) return;
      const meta = summary?.trajectoryMetadata || {};
      const isSub = knownSideQuestions.has(id) || children.has(id) || isChildSummary(summary);
      if (isSub || summary?.annotations?.archived || summary?.killed) return;
      const st = Number(summary?.status || 0);
      const termReason = summary?.latestExecutorTerminationReason ?? summary?.terminationReason;
      const summaryWaiting = Array.isArray(summary?.waitingSteps) && summary.waitingSteps.length > 0;
      const subCount = activeChildrenByRoot.get(id)?.size || 0;
      const hasChildren = Boolean(summary?.hasRunningSubagents || summary?.hasActiveChildren);
      const isActiveFromSummary = st === 2 || st === 3 || st === 4 || summaryWaiting || hasChildren || subCount > 0 || (!isTerminalReason(termReason) && Boolean(summary?.notFullyIdle));
      const isActiveFromExec = Boolean(id === activeCid && activeExec && (
        activeExec.status === 2 || activeExec.status === 3 || activeExec.status === 4
        || Boolean(activeExec.activeSubagents?.length)
        || (activeExec.status === 1 && !isTerminalReason(activeExec.terminationReason) && Boolean(activeExec.notFullyIdle))
      ));
      if (!isActiveFromSummary && !isActiveFromExec) return;
      seen.add(id);
      const dirEntry = getDir().byId?.[id] || null;
      const execWaiting = Boolean(id === activeCid && activeExec?.live?.waiting);
      const mainRunning = st === 2 || st === 4 || Boolean(id === activeCid && activeExec && (activeExec.status === 2 || activeExec.status === 4));
      const mainStopping = st === 3 || Boolean(id === activeCid && activeExec?.status === 3);
      const onlyChildStopping = !mainRunning && !mainStopping && childStoppingIds.has(id) && !childRunningIds.has(id) && !childWaitingIds.has(id);
      const resolvedStatus = (summaryWaiting || execWaiting || childWaitingIds.has(id))
        ? 'waiting'
        : (mainStopping || onlyChildStopping)
          ? 'stopping'
          : 'running';
      const totalSub = Math.max(subCount, id === activeCid ? (activeExec?.activeSubagents?.length || 0) : 0);
      const modifiedSec = Math.max(
        Number(summary?.lastModifiedTime?.seconds || meta.createdAt?.seconds || summary?.createdTime?.seconds || 0),
        childUpdatedSec.get(id) || 0
      );
      const updatedAtMs = dirEntry?.updatedAtMs || (modifiedSec > 0 ? modifiedSec * 1000 : 0);
      items.push({
        id,
        title: dirEntry?.title || resolveSummaryTitle(id, summary) || id,
        projectId: dirEntry?.projectId || String(meta.projectId || summary?.projectId || '').trim(),
        projectName: dirEntry?.projectName || '',
        status: resolvedStatus,
        activeSubagents: totalSub,
        ...(sideQuestionsByRoot.has(id) ? { sideQuestions: sideQuestionsByRoot.get(id) } : {}),
        stepCount: Number(summary?.stepCount || 0),
        updatedAtMs,
        isCurrent: id === activeCid,
        archived: Boolean(summary?.annotations?.archived),
        pinned: Boolean(summary?.annotations?.pinned),
        markedAsUnread: Boolean(summary?.annotations?.markedAsUnread)
      });
    };
    if (summaries && typeof summaries === 'object') {
      for (const [id, summary] of Object.entries(summaries)) addOrInspect(id, summary);
    }
    for (const rootId of activeChildrenByRoot.keys()) {
      if (!seen.has(rootId)) addOrInspect(rootId, summaries?.[rootId] || {});
    }
    if (activeCid && !seen.has(activeCid) && activeExec) {
      addOrInspect(activeCid, summaries?.[activeCid] || {});
    }
    const rank = status => status === 'waiting' ? 0 : status === 'running' ? 1 : 2;
    return items.sort((a, b) => (rank(a.status) - rank(b.status)) || ((b.updatedAtMs || 0) - (a.updatedAtMs || 0)) || a.id.localeCompare(b.id));
  }
  function isConversationRunning(id) {
    if (!id || typeof id !== 'string' || disposed) return false;
    try {
      const state = store()?.getState?.();
      const summaries = state?.trajectorySummaries?.summaries;
      const summary = summaries?.[id];
      if (isAutoCommitTrajectory(summary) || summary?.annotations?.archived || summary?.killed) return false;
      if (summary && !isChildSummary(summary) && !trackedSideQuestions.has(id)) {
        const st = Number(summary.status || 0);
        const termReason = summary.latestExecutorTerminationReason ?? summary.terminationReason;
        const summaryWaiting = Array.isArray(summary.waitingSteps) && summary.waitingSteps.length > 0;
        if (st === 2 || st === 3 || st === 4 || summaryWaiting || Boolean(summary.hasRunningSubagents || summary.hasActiveChildren) || (!isTerminalReason(termReason) && Boolean(summary.notFullyIdle))) {
          return true;
        }
      }
      const activeCid = currentConversationId();
      const { children, knownSideQuestions } = collectActiveChildren(state, activeCid);
      if (knownSideQuestions.has(id) || children.has(id) || isChildSummary(summary)) return false;
      for (const child of children.values()) {
        if (child?.rootId === id) return true;
      }
      if (id === activeCid) {
        const activeExec = executionState(activeCid, children);
        if (activeExec && (
          activeExec.status === 2 || activeExec.status === 3 || activeExec.status === 4
          || Boolean(activeExec.activeSubagents?.length)
          || (activeExec.status === 1 && !isTerminalReason(activeExec.terminationReason) && Boolean(activeExec.notFullyIdle))
        )) return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  const optimisticTitles=new Map();
  const optimisticUnread=new Map();
  const OPTIMISTIC_TTL_MS=15000;
  function notifyStoreListeners() {
    for(const listener of [...storeListeners]){
      try{listener();}catch{}
    }
  }
  function resolveSummaryTitle(id, summary) {
    const storeTitle=String(summary?.annotations?.title||summary?.summary||'').trim();
    const pending=optimisticTitles.get(id);
    if(pending){
      if(Date.now()-pending.atMs>OPTIMISTIC_TTL_MS){
        optimisticTitles.delete(id);
      }else if(storeTitle&&storeTitle===pending.title){
        optimisticTitles.delete(id);
      }else{
        return pending.title;
      }
    }
    return storeTitle;
  }
  function resolveOptimisticUnread(id, computedUnread) {
    const pending=optimisticUnread.get(id);
    if(!pending)return computedUnread;
    if(Date.now()-pending.atMs>OPTIMISTIC_TTL_MS||computedUnread===pending.unread){
      optimisticUnread.delete(id);
      return computedUnread;
    }
    return pending.unread;
  }
  async function updateConversationAnnotationsRpc(conversationId, patch) {
    if(!conversationId||typeof conversationId!=='string'||disposed)return {ok:false,error:'Invalid conversationId'};
    const svc=service();
    if(typeof svc?.updateConversationAnnotations!=='function')return {ok:false,error:'updateConversationAnnotations unavailable'};
    let annotations=patch;
    try{
      const annSchemas=(typeof YF==='object'&&YF)||globalThis.YF||globalThis.__agyNativeBindings?.YF||globalThis.__agyNativeBindings?.bindings?.YF;
      const schema=annSchemas?.ConversationAnnotationsSchema;
      const createMsg=(typeof Wb==='function'&&Wb)||globalThis.Wb||globalThis.__agyNativeBindings?.Wb||globalThis.__agyNativeBindings?.bindings?.Wb;
      if(schema&&typeof createMsg==='function')annotations=createMsg(schema,patch);
    }catch{}
    await svc.updateConversationAnnotations([conversationId],annotations,true);
    return {ok:true};
  }
  async function renameConversation(conversationId, newTitle) {
    const title=String(newTitle??'').trim();
    if(!conversationId||!title)return {ok:false,error:'Title cannot be empty'};
    try{
      const res=await updateConversationAnnotationsRpc(conversationId,{title});
      if(!res.ok)return res;
      optimisticTitles.set(conversationId,{title,atMs:Date.now()});
      notifyStoreListeners();
      return {ok:true,title};
    }catch(error){
      return {ok:false,error:error?.message||String(error)};
    }
  }
  async function setConversationUnread(conversationId, unread) {
    if(!conversationId||typeof conversationId!=='string'||disposed)return {ok:false,error:'Invalid conversationId'};
    const nextUnread=Boolean(unread);
    try{
      const s=store()?.getState?.();
      const summary=s?.trajectorySummaries?.summaries?.[conversationId];
      const lastModSec=Number(summary?.lastModifiedTime?.seconds||0);
      const nowSec=Math.max(lastModSec,Math.floor(Date.now()/1000))+1;
      const patch=nextUnread
        ? {markedAsUnread:true}
        : {markedAsUnread:false,lastUserViewTime:{seconds:BigInt(nowSec),nanos:0}};
      const res=await updateConversationAnnotationsRpc(conversationId,patch);
      if(!res.ok)return res;
      optimisticUnread.set(conversationId,{unread:nextUnread,atMs:Date.now()});
      notifyStoreListeners();
      return {ok:true,unread:nextUnread};
    }catch(error){
      return {ok:false,error:error?.message||String(error)};
    }
  }
  async function setConversationPinned(conversationId, pinned) {
    try{
      const res=await updateConversationAnnotationsRpc(conversationId,{pinned:Boolean(pinned)});
      if(res.ok)notifyStoreListeners();
      return res;
    }catch(error){
      return {ok:false,error:error?.message||String(error)};
    }
  }
  async function setConversationArchived(conversationId, archived) {
    try{
      const res=await updateConversationAnnotationsRpc(conversationId,{archived:Boolean(archived)});
      if(res.ok)notifyStoreListeners();
      return res;
    }catch(error){
      return {ok:false,error:error?.message||String(error)};
    }
  }
  async function stopConversation(conversationId) {
    if(!conversationId||typeof conversationId!=='string'||disposed)return {ok:false,error:'Invalid conversationId'};
    try{
      const svc=service();
      if(typeof svc?.cancelCascadeInvocation==='function'){
        await svc.cancelCascadeInvocation({cascadeId:conversationId});
        notifyStoreListeners();
        return {ok:true};
      }
      if(typeof svc?.cancelCascadeSteps==='function'){
        await svc.cancelCascadeSteps({cascadeId:conversationId});
        notifyStoreListeners();
        return {ok:true};
      }
      return {ok:false,error:'stop unavailable'};
    }catch(error){
      return {ok:false,error:error?.message||String(error)};
    }
  }
  async function deleteConversation(conversationId) {
    if(!conversationId||typeof conversationId!=='string'||disposed)return {ok:false,error:'Invalid conversationId'};
    try{
      const svc=service();
      if(typeof svc?.deleteCascadeTrajectory!=='function')return {ok:false,error:'deleteCascadeTrajectory unavailable'};
      await svc.deleteCascadeTrajectory(conversationId);
      optimisticTitles.delete(conversationId);
      optimisticUnread.delete(conversationId);
      notifyStoreListeners();
      return {ok:true};
    }catch(error){
      return {ok:false,error:error?.message||String(error)};
    }
  }
  function sidebarCacheState(kind) {
    if (optimisticTitles.size || optimisticUnread.size) return null;
    if (kind === 'running' && (currentConversationId() || trackedSideQuestions.size || document.querySelector?.('[data-testid="side-question-tab-conversation"]'))) return null;
    return store()?.getState?.() || null;
  }
  function subscribeStore(listener) {
    if (typeof listener !== 'function') return () => {};
    try {
      const s = store();
      if (typeof s?.subscribe === 'function') {
        const notify = () => { if (!disposed) listener(); };
        const unsubscribe = s.subscribe(notify);
        storeListeners.add(notify);
        return () => {
          storeListeners.delete(notify);
          unsubscribe?.();
        };
      }
    } catch {}
    return null;
  }
  function collectUnreadEntries(activeId='',focused=true,extraIds=null) {
    const s=store()?.getState?.();
    const summaries=s?.trajectorySummaries?.summaries;
    const hasSummaries=Boolean(summaries&&typeof summaries==='object');
    const localViewed=s?.conversation?.localLastViewedTimes||{};
    const extraSet=new Set();
    if(extraIds&&typeof extraIds!=='string'&&typeof extraIds[Symbol.iterator]==='function'){
      for(const rawId of extraIds){
        if(typeof rawId==='string'&&rawId.trim())extraSet.add(rawId.trim());
      }
    }
    if(!hasSummaries&&extraSet.size===0)return [];
    const activeRootIds=new Set();
    if(hasSummaries){
      const byId=new Map(Object.entries(summaries));
      const isTerminalReason=reason=>reason===2||[1,3,6,11].includes(reason);
      const rootOf=id=>{
        let cur=id;
        for(let depth=0;depth<8&&cur;depth++){
          const item=byId.get(cur);
          const meta=item?.trajectoryMetadata||{};
          const root=meta.rootConversationId||item?.rootConversationId||'';
          if(root&&root!==cur)return root;
          const parent=parentIdOfSummary(item);
          if(!parent||parent===cur)return cur;
          cur=parent;
        }
        return cur;
      };
      for(const [id,entry] of byId){
        if(!entry||isAutoCommitTrajectory(entry)||entry.killed||!isChildSummary(entry))continue;
        const st=Number(entry.status||0);
        const waiting=Array.isArray(entry.waitingSteps)&&entry.waitingSteps.length>0;
        const termReason=entry.latestExecutorTerminationReason??entry.terminationReason;
        const active=st===2||st===3||st===4||waiting||(st===1&&!isTerminalReason(termReason)&&Boolean(entry.notFullyIdle));
        if(active){
          const rootId=rootOf(id);
          if(rootId&&rootId!==id)activeRootIds.add(rootId);
        }
      }
    }
    const entries=[];
    const seen=new Set();
    if(hasSummaries){
      for(const [id,summary] of Object.entries(summaries)){
        seen.add(id);
        if(!summary||isAutoCommitTrajectory(summary)||summary.annotations?.archived||summary.killed||summary.notFullyIdle)continue;
        if(isChildSummary(summary))continue;
        const st=Number(summary.status||0);
        const waiting=Array.isArray(summary.waitingSteps)&&summary.waitingSteps.length>0;
        if(st===2||st===3||st===4||waiting||summary.hasRunningSubagents||summary.hasActiveChildren||activeRootIds.has(id))continue;
        const isManual=Boolean(summary.annotations?.markedAsUnread);
        const isExtra=extraSet.has(id);
        let computedUnread=isManual;
        if(!computedUnread){
          if(!(id===activeId&&focused)){
            const modified=Number(summary.lastModifiedTime?.seconds||0);
            const viewed=Math.max(Number(summary.annotations?.lastUserViewTime?.seconds||0),Number(localViewed[id]||0));
            computedUnread=Boolean(isExtra||(modified>0&&viewed>0&&modified>viewed));
          }
        }
        const effectiveUnread=resolveOptimisticUnread(id,computedUnread);
        if(!effectiveUnread)continue;
        entries.push({id,summary,isManual:effectiveUnread&&(isManual||Boolean(optimisticUnread.get(id)?.unread))});
      }
    }
    for(const id of extraSet){
      if(seen.has(id))continue;
      if(id===activeId&&focused)continue;
      entries.push({id,summary:null,isManual:false});
    }
    return entries;
  }
  function unreadCount(activeId='',focused=true,extraIds=null) {
    return collectUnreadEntries(activeId,focused,extraIds).length;
  }
  function unreadConversations(activeId='',focused=true,extraIds=null) {
    const entries=collectUnreadEntries(activeId,focused,extraIds);
    if(!entries.length)return [];
    const dir=conversationDirectory();
    const items=entries.map(({id,summary,isManual})=>{
      const dirEntry=dir.byId?.[id]||null;
      const meta=summary?.trajectoryMetadata||{};
      const modifiedSec=Number(summary?.lastModifiedTime?.seconds||meta.createdAt?.seconds||summary?.createdTime?.seconds||0);
      const updatedAtMs=dirEntry?.updatedAtMs||(modifiedSec>0?modifiedSec*1000:0);
      return {
        id,
        title:dirEntry?.title||resolveSummaryTitle(id,summary)||id,
        projectId:dirEntry?.projectId||String(meta.projectId||summary?.projectId||'').trim(),
        projectName:dirEntry?.projectName||'',
        status:'unread',
        activeSubagents:0,
        stepCount:Number(summary?.stepCount||0),
        updatedAtMs,
        isCurrent:Boolean(activeId&&id===activeId),
        archived:Boolean(summary?.annotations?.archived),
        pinned:Boolean(summary?.annotations?.pinned),
        markedAsUnread:isManual
      };
    });
    return items.sort((a,b)=>((b.updatedAtMs||0)-(a.updatedAtMs||0))||a.id.localeCompare(b.id));
  }
  function conversationSummary(id,activeId='',focused=true,extraIds=null) {
    if(!id||typeof id!=='string'||isAutoCommitConversation(id))return null;
    const running=runningConversations().find(item=>item.id===id);
    if(running)return running;
    const unread=unreadConversations(activeId,focused,extraIds).find(item=>item.id===id);
    if(unread)return unread;
    const s=store()?.getState?.();
    const summary=s?.trajectorySummaries?.summaries?.[id];
    const dir=conversationDirectory();
    const dirEntry=dir.byId?.[id]||null;
    if(!summary&&!dirEntry)return null;
    const meta=summary?.trajectoryMetadata||{};
    const modifiedSec=Number(summary?.lastModifiedTime?.seconds||meta.createdAt?.seconds||summary?.createdTime?.seconds||0);
    const updatedAtMs=dirEntry?.updatedAtMs||(modifiedSec>0?modifiedSec*1000:0);
    return {
      id,
      title:dirEntry?.title||resolveSummaryTitle(id,summary)||id,
      projectId:dirEntry?.projectId||String(meta.projectId||summary?.projectId||'').trim(),
      projectName:dirEntry?.projectName||'',
      status:'idle',
      activeSubagents:0,
      stepCount:Number(summary?.stepCount||0),
      updatedAtMs,
      isCurrent:Boolean(activeId&&id===activeId),
      archived:Boolean(summary?.annotations?.archived??dirEntry?.archived),
      pinned:Boolean(summary?.annotations?.pinned??dirEntry?.pinned),
      markedAsUnread:Boolean(summary?.annotations?.markedAsUnread)
    };
  }
  function extractWorkspaceUriFromSummary(summary) {
    const meta=summary?.trajectoryMetadata||summary||{};
    const ws=Array.isArray(meta.workspaces)?meta.workspaces[0]:null;
    const candidates=[
      ws?.workspaceFolderAbsoluteUri,
      ws?.gitRootAbsoluteUri,
      ws?.absoluteUri,
      meta.workspaceFolderAbsoluteUri,
      meta.cwdUri,
      meta.workingDirectoryUri,
      summary?.workspaceFolderAbsoluteUri
    ];
    for(const item of candidates){
      if(typeof item==='string'&&item.trim().startsWith('file://'))return item.trim();
    }
    return '';
  }
  function workspaceNameFromUri(uri) {
    if(!uri)return '';
    try{
      const clean=decodeURIComponent(String(uri).split('#')[0].split('?')[0]).replace(/[\\/]+$/,'');
      return clean.split(/[\\/]/).filter(Boolean).pop()||'';
    }catch{return '';}
  }
  function projectFolderUrisFromState(projectId) {
    if(!projectId)return [];
    const uris=[];
    try{
      const list=projectService()?.projectsStateProvider?.getState?.();
      if(!Array.isArray(list))return uris;
      const entry=list.find(p=>String(p?.project?.id||'').trim()===projectId);
      const resources=entry?.project?.projectResources?.resources;
      if(!Array.isArray(resources))return uris;
      for(const res of resources){
        const raw=res?.type?.case==='gitFolder'
          ? res?.type?.value?.folderUri
          : res?.type?.case==='folderUri'
            ? res?.type?.value
            : '';
        if(typeof raw==='string'&&raw.trim().startsWith('file://'))uris.push(raw.trim());
      }
    }catch{}
    return uris;
  }
  function workspaceUris(conversationId='') {
    const out=new Set();
    const s=store()?.getState?.();
    const summaries=s?.trajectorySummaries?.summaries;
    let cid=typeof conversationId==='string'?conversationId.trim():'';
    if(!cid&&typeof location!=='undefined'){
      cid=parseActiveConversationId(location.pathname,location.search);
    }
    if(!cid){
      try{const ovId=String(overview()?.cascadeId||'').trim();if(ovId)cid=ovId;}catch{}
    }
    const addProjectById=projId=>{
      if(!projId)return;
      const storeProjects=s?.projects?.projects||s?.workspaces?.workspaces||{};
      const proj=storeProjects?.[projId];
      const projUri=proj?.workspaceFolderAbsoluteUri||proj?.folderUri||proj?.uri||'';
      if(typeof projUri==='string'&&projUri.trim().startsWith('file://'))out.add(projUri.trim());
      for(const u of projectFolderUrisFromState(projId))out.add(u);
    };
    if(cid&&summaries?.[cid]){
      const found=extractWorkspaceUriFromSummary(summaries[cid]);
      if(found)out.add(found);
      const meta=summaries[cid]?.trajectoryMetadata||{};
      const projId=String(meta.projectId||summaries[cid]?.projectId||'').trim();
      addProjectById(projId);
    }
    if(typeof location!=='undefined'){
      try{
        const params=new URLSearchParams(String(location.search||''));
        const projId=String(params.get('project')||'').trim();
        if(projId){
          addProjectById(projId);
          if(!out.size&&summaries&&typeof summaries==='object'){
            let bestUri='',bestTs=-1;
            for(const summary of Object.values(summaries)){
              if(!summary)continue;
              const meta=summary.trajectoryMetadata||{};
              const pid=String(meta.projectId||summary.projectId||'').trim();
              if(pid!==projId)continue;
              const u=extractWorkspaceUriFromSummary(summary);
              if(!u)continue;
              const ts=Number(summary.lastModifiedTime?.seconds||meta.createdAt?.seconds||0);
              if(ts>=bestTs){bestTs=ts;bestUri=u;}
            }
            if(bestUri)out.add(bestUri);
          }
        }
      }catch{}
    }
    return [...out];
  }
  function workspaceUri(conversationId='') {
    return workspaceUris(conversationId)[0]||'';
  }
  function summaryProjectName(summary, projects, projectId) {
    const project=projectId?projects?.[projectId]:null;
    return String(project?.name||project?.title||workspaceNameFromUri(extractWorkspaceUriFromSummary(summary))||'').trim();
  }
  function sidebarTitlePrefixes(ids) {
    const state=store()?.getState?.();
    const summaries=state?.trajectorySummaries?.summaries;
    const projects=state?.projects?.projects||state?.workspaces?.workspaces;
    const prefixes=new Map();
    for(const id of new Set(ids||[])){
      const summary=summaries?.[id];
      if(isAutoCommitTrajectory(summary))continue;
      const title=resolveSummaryTitle(id,summary);
      if(!title||/^\d{2}-\d{2}\s/.test(title))continue;
      const meta=summary?.trajectoryMetadata;
      const seconds=Number(summary?.createdTime?.seconds||meta?.createdAt?.seconds||0);
      if(!(seconds>0))continue;
      const created=new Date(seconds*1000);
      if(!Number.isFinite(created.getTime()))continue;
      const month=String(created.getMonth()+1).padStart(2,'0');
      const day=String(created.getDate()).padStart(2,'0');
      const date=`${month}-${day}`;
      const projectId=String(meta?.projectId||summary?.projectId||'').trim();
      const rawProject=summaryProjectName(summary,projects,projectId);
      const titleProject=title.split(/[｜|]/,1)[0].trim();
      const project=rawProject&&titleProject!==rawProject?rawProject:'';
      prefixes.set(id,{date,project});
    }
    return prefixes;
  }
  function conversationDirectory() {
    const s=store()?.getState?.();
    const summaries=s?.trajectorySummaries?.summaries;
    if(!summaries||typeof summaries!=='object')return {projects:[],byId:{},subagentIds:[]};
    const storeProjects=s?.projects?.projects||s?.workspaces?.workspaces||{};
    const byId={},subagentIds=[];
    const projectBuckets=new Map();
    for(const [id,summary] of Object.entries(summaries)){
      if(!summary||isAutoCommitTrajectory(summary))continue;
      const meta=summary.trajectoryMetadata||{};
      const isSubagent=Boolean(summary.parentConversationId||meta.parentConversationId||Number(summary.nestingDepth||meta.nestingDepth||0)>0);
      if(isSubagent){subagentIds.push(id);continue;}
      const archived=Boolean(summary.annotations?.archived);
      const pinned=Boolean(summary.annotations?.pinned);
      const title=resolveSummaryTitle(id,summary);
      const projectId=String(meta.projectId||summary.projectId||'').trim();
      const projectName=summaryProjectName(summary,storeProjects,projectId);
      const modifiedSec=Number(summary.lastModifiedTime?.seconds||meta.createdAt?.seconds||summary.createdTime?.seconds||0);
      const updatedAtMs=modifiedSec>0?modifiedSec*1000:0;
      byId[id]={id,title,projectId,projectName,archived,pinned,updatedAtMs};
      const pKey=projectId||(projectName?`name:${projectName}`:'');
      if(pKey&&projectName){
        let bucket=projectBuckets.get(pKey);
        if(!bucket){bucket={id:pKey,projectId,label:projectName,conversationIds:[],updatedAtMs:0};projectBuckets.set(pKey,bucket);}
        bucket.conversationIds.push(id);
        if(updatedAtMs>bucket.updatedAtMs)bucket.updatedAtMs=updatedAtMs;
      }
    }
    const projects=[...projectBuckets.values()].sort((a,b)=>(b.updatedAtMs-a.updatedAtMs)||a.label.localeCompare(b.label));
    return {projects,byId,subagentIds};
  }
  function subagents(conversationId='', activeChildren) {
    if(!conversationId||disposed)return [];
    const state=store()?.getState?.();
    const byId=new Map(Object.entries(state?.trajectorySummaries?.summaries||{}));
    const children=activeChildren??collectActiveChildren(state,currentConversationId()).children;
    const belongs=id=>{
      let cur=id;
      for(let depth=0;depth<8&&cur;depth++){
        const item=byId.get(cur);
        const meta=item?.trajectoryMetadata;
        const parent=parentIdOfSummary(item);
        const root=meta?.rootConversationId||item?.rootConversationId;
        if(parent===conversationId||root===conversationId)return true;
        if(!parent||parent===cur)break;
        cur=parent;
      }
      return false;
    };
    const out=[];
    for(const [id,child] of children){
      if(child.rootId===conversationId&&!child.anonymous&&!byId.get(id))byId.set(id,{});
    }
    for(const [id,entry] of byId){
      const child=children.get(id);
      if(!entry||id===conversationId||(child?.rootId!==conversationId&&!belongs(id)))continue;
      const meta=entry.trajectoryMetadata||{};
      const spec=meta.subagentSpec||{};
      const createdSec=Number(meta.createdAt?.seconds||entry.createdTime?.seconds||0);
      const modifiedSec=Number(entry.lastModifiedTime?.seconds||0);
      const status=entry.killed?'killed':child?.stopping?'stopping':child?'running':'done';
      const isSideQuestion=Boolean(child?.isSideQuestion||trackedSideQuestions.has(id)||isSideQuestionSummary(entry));
      out.push({
        id,
        parentId:parentIdOfSummary(entry)||child?.rootId||'',
        depth:Number(meta.nestingDepth||entry.nestingDepth||1),
        typeName:String(spec.typeName||'').trim(),
        role:String(spec.role||'').trim(),
        title:String(spec.role||entry.summary||spec.typeName||(isSideQuestion?'Side question':'Subagent')).trim(),
        status,
        ...(isSideQuestion?{isSideQuestion:true}:{}),
        stepCount:Number(entry.stepCount||0),
        createdAtMs:createdSec>0?createdSec*1000:null,
        lastModifiedAtMs:modifiedSec>0?modifiedSec*1000:null
      });
    }
    return out.sort((a,b)=>(a.depth-b.depth)||((a.createdAtMs||0)-(b.createdAtMs||0))||a.id.localeCompare(b.id));
  }
  function openSubagent(id='') {
    if(!id||typeof document==='undefined')return false;
    for(const node of document.querySelectorAll('[data-testid="subagent-node"][data-cascade-id]')){
      if(node.dataset?.cascadeId===id){node.click();return true;}
    }
    const r=router();
    if(r?.navigate){void r.navigate({to:`/c/${id}`});return true;}
    return false;
  }
  function focusSideQuestion(parentId, id) {
    if (!id || !parentId || disposed) return false;
    try {
      if (currentConversationId() !== parentId) return false;
      const matches = (selector) => [...(document.querySelectorAll?.(selector) || [])]
        .find(node => node.getAttribute?.('data-cascade-id') === id && !node.closest?.('[hidden],[inert],[aria-hidden="true"]'));
      const row = matches('[data-testid="side-question-row"][data-cascade-id]');
      if (typeof row?.click === 'function') {
        row.click();
        return true;
      }
      const input = matches('[data-testid="side-question-tab-conversation"][data-cascade-id]')
        ?.querySelector?.('[contenteditable="true"],textarea');
      if (typeof input?.focus !== 'function') return false;
      input.focus({ preventScroll: true });
      return true;
    } catch { return false; }
  }
  function composerCascadeId(element) {
    for(let n=fiber(element);n;n=n.return){
      const p=n.memoizedProps;
      const id=p?.conversationId||p?.effectiveCascadeId||p?.cascadeId||p?.value?.cascadeId||p?.value?.cascadeContext?.cascadeId||p?.value?.cascadeContext?.state?.conversationId;
      if(typeof id==='string'&&id)return id;
    }
    return '';
  }
  function installPage(component) {
    const r=router(); if (!r || typeof VD!=='function') return false;
    const existing=r.routesById?.['/manager-layout/manager-landing-layout/agy-tools'];
    if (existing) {
      existing.update({component});
      if(location.pathname==='/agy-tools')void r.navigate({to:'/customizations',replace:true}).then(()=>r.navigate({to:'/agy-tools',replace:true}));
      return true;
    }
    const parent=r.routesById?.['/manager-layout/manager-landing-layout'];
    if (!parent) return false;
    const pending=parent.children.find(route=>route.options.path==='/agy-tools');
    if(pending)pending.update({component});else parent.addChildren([...parent.children,VD({getParentRoute:()=>parent,path:'/agy-tools',component})]);
    r.routeTree = null;
    r.update({routeTree:r.options.routeTree});
    if(location.pathname==='/agy-tools')void r.load();
    return true;
  }
  function extractFinalResponseFromSteps(steps) {
    if (!Array.isArray(steps) || !steps.length) return { finalText: '', hasIntermediate: false };
    let trailing = [];
    let lastPlannerText = '';
    let hasIntermediate = false;
    let seenAnswerCount = 0;
    for (const item of steps) {
      const c = item?.step?.case;
      const v = item?.step?.value;
      if (!c || c === 'userInput' || c === 'systemMessage' || c === 'checkpoint' || c === 'ephemeralMessage') continue;
      if (c === 'plannerResponse') {
        const text = String(v?.modifiedResponse || v?.response || '').trim();
        const hasTools = Array.isArray(v?.toolCalls) && v.toolCalls.length > 0;
        if (text) {
          lastPlannerText = text;
          seenAnswerCount++;
        }
        if (hasTools) {
          hasIntermediate = true;
          trailing = [];
        } else if (text) {
          if (seenAnswerCount > 1) hasIntermediate = true;
          trailing.push(text);
        }
      } else if (c === 'notifyUser') {
        const text = String(v?.message || '').trim();
        if (text) {
          lastPlannerText = text;
          seenAnswerCount++;
          trailing.push(text);
        }
      } else {
        hasIntermediate = true;
        trailing = [];
      }
    }
    const finalText = (trailing.length ? trailing.join('\n\n') : lastPlannerText).trim();
    return { finalText, hasIntermediate };
  }
  function finalResponseText(element) {
    for (let node = fiber(element); node; node = node.return) {
      const steps = node.memoizedProps?.steps;
      if (Array.isArray(steps) && steps.length) {
        return extractFinalResponseFromSteps(steps);
      }
    }
    return { finalText: '', hasIntermediate: false };
  }
  function userMessage(element) {
    for (let node = fiber(element); node; node = node.return) {
      const props = node.memoizedProps;
      if (props?.step?.items && props.metadata && props.cascadeId) return props;
    }
    return null;
  }
  function intentUserStepIndex(element, conversationId) {
    const message = userMessage(element);
    return message?.cascadeId === conversationId && typeof HU === 'function' ? HU(message.metadata) : undefined;
  }
  function navigateTurn(turn) {
    const source=document.querySelector('[data-testid="user-input-step"],[data-testid="agent-response"]');
    const nav=providers(source).find(p=>typeof p.value?.jumpTo==='function'&&Array.isArray(p.value.turns))?.value;
    const index=nav?.turns.findIndex(item=>item.startStepIndex===turn.stepIndexStart)??-1;
    if(index>=0){nav.jumpTo(index);return true;}
    for(const element of document.querySelectorAll('[data-testid="user-input-step"]')){
      const message=userMessage(element);
      if(message&&HU(message.metadata)===turn.stepIndexStart){element.scrollIntoView({behavior:'smooth',block:'start'});return true;}
    }
    return false;
  }
  async function forkPoint(conversationId, stepIndex) {
    if (stepIndex === -1) return -1;
    const data = await service().getCascadeTrajectory({ cascadeId: conversationId });
    const steps = data.trajectory.steps;
    const next = steps.find(step => HU(step.metadata) > stepIndex && step.step?.case === 'userInput');
    return next ? HU(next.metadata) - 1 : -1;
  }
  // 插件自身界面固定简体中文，与宿主是否汉化无关
  function defaultBranchTitle() {
    return '分支会话';
  }
  function nextBranchTitle(sourceTitle, existingTitles = []) {
    const base = String(sourceTitle || '').trim().replace(/\s*\(\d+\)$/, '').trim() || defaultBranchTitle();
    const taken = new Set((existingTitles || []).map(item => String(item || '').trim()).filter(Boolean));
    let index = 1;
    while (taken.has(`${base} (${index})`)) index++;
    return `${base} (${index})`;
  }
  async function renameForkedConversation(sourceId, newId, fallbackTitle = '') {
    if (!sourceId || !newId || sourceId === newId) return null;
    const svc = service();
    if (typeof svc.updateConversationAnnotations !== 'function') return null;
    const map = store()?.getState()?.trajectorySummaries?.summaries || {};
    const sourceEntry = map[sourceId];
    const domSourceTitle = typeof document !== 'undefined'
      ? document.querySelector?.(`a[href="/c/${sourceId}"],a[href^="/c/${sourceId}?"]`)?.textContent?.trim()
      : '';
    const sourceTitle = (sourceEntry?.annotations?.title || sourceEntry?.summary || domSourceTitle || fallbackTitle || '').trim();
    const summaryTitles = Object.values(map).map(entry => (entry?.annotations?.title || entry?.summary || '').trim());
    const domTitles = typeof document !== 'undefined'
      ? [...(document.querySelectorAll?.('a[href^="/c/"]') || [])].map(el => el.textContent?.trim())
      : [];
    const title = nextBranchTitle(sourceTitle, [...summaryTitles, ...domTitles]);
    const annotations = typeof YF === 'object' && YF?.ConversationAnnotationsSchema && typeof Wb === 'function'
      ? Wb(YF.ConversationAnnotationsSchema, { title })
      : { title };
    const apply = () => svc.updateConversationAnnotations([newId], annotations, true);
    try { await apply(); } catch {}
    if (typeof setTimeout === 'function') setTimeout(() => { void Promise.resolve(apply()).catch(() => {}); }, 450);
    return title;
  }
  function isSubagentForkError(error) {
    return /invoked subagents/i.test(String(error?.message || error || ''));
  }
  async function forkViaSideQuestion(conversationId, targetStepIndex = -1) {
    const svc = service();
    if (typeof svc.startCascade !== 'function' || typeof svc.forkConversation !== 'function') {
      throw new Error('Side question fork promotion is unavailable');
    }
    const sqId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
    const baseTrajectoryIdentifier = typeof I === 'object' && I?.BaseTrajectoryIdentifierSchema && typeof Wb === 'function'
      ? Wb(I.BaseTrajectoryIdentifierSchema, { identifier: { case: 'cascadeId', value: conversationId } })
      : { identifier: { case: 'cascadeId', value: conversationId } };
    let started = false;
    try {
      await svc.startCascade({
        cascadeId: sqId,
        trajectoryType: 22,
        source: 1,
        baseTrajectoryIdentifier
      });
      started = true;
      return await svc.forkConversation({
        sourceCascadeId: sqId,
        forkAtStepIndex: targetStepIndex,
        targetForkWorkspace: 1
      });
    } finally {
      if (started && typeof svc.deleteCascadeTrajectory === 'function') {
        try { await svc.deleteCascadeTrajectory(sqId); } catch {}
      }
    }
  }
  async function fork(conversationId, stepIndex = -1, { exact = false, autoRename = true, allowSideQuestionFallback = true } = {}) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(conversationId || '') || !Number.isInteger(stepIndex) || stepIndex < -1) throw new Error('Invalid fork point');
    if (!exact) stepIndex = await forkPoint(conversationId, stepIndex);
    const svc = service();
    let response, promotedViaSideQuestion = false;
    try {
      response = await svc.forkConversation({ sourceCascadeId: conversationId, forkAtStepIndex: stepIndex, targetForkWorkspace: 1 });
    } catch (error) {
      if (!allowSideQuestionFallback || !isSubagentForkError(error) || typeof svc.startCascade !== 'function') throw error;
      response = await forkViaSideQuestion(conversationId, stepIndex);
      promotedViaSideQuestion = true;
    }
    if (!response?.newCascadeId) throw new Error('Antigravity returned no forked conversation');
    if (autoRename) await renameForkedConversation(conversationId, response.newCascadeId);
    return { conversationId: response.newCascadeId, projectId: response.newProjectId || '', forkedAtStepIndex: response.forkedAtStepIndex, warnings: response.warnings || [], promotedViaSideQuestion };
  }
  globalThis.__agyNativeAdapter = { version,bundleHash,get active(){return !disposed;},parseActiveConversationId,fiber, providers, isBrowserPaneAvailable, openUrlInBrowserPane, service, authService, cloudCodeService, retrieveUserQuotaSummary, projectService, pinProjectsInSidebar, createProjectsFromDroppedEntries, wrap, store, subscribeStore, sidebarCacheState, router, overview, capabilities, isAutoCommitConversation, executionState, runningConversationIds, runningConversations, isConversationRunning, unreadCount, unreadConversations, conversationSummary, conversationDirectory, sidebarTitlePrefixes, workspaceUri, workspaceUris, subagents, openSubagent, focusSideQuestion, composerCascadeId, installPage, fork, forkViaSideQuestion, forkPoint, nextBranchTitle, renameForkedConversation, renameConversation, setConversationUnread, setConversationPinned, setConversationArchived, stopConversation, deleteConversation, userMessage, intentUserStepIndex, extractFinalResponseFromSteps, finalResponseText, navigateTurn,
    dispose(){disposed=true;liveActivityByConv.clear();optimisticTitles.clear();optimisticUnread.clear();trackedSideQuestions.clear();storeListeners.clear();} };
})();
