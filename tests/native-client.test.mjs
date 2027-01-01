import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('sidebar title prefixes use the creation date and known project without updating the title', () => {
  const createdTime = { seconds: new Date(2026, 11, 1, 12).getTime() / 1000 };
  const state = {
    projects: { projects: { 'sample-project': { name: 'Example project' } } },
    trajectorySummaries: { summaries: {
      a: { createdTime, annotations: { title: 'Write release notes' }, trajectoryMetadata: { projectId: 'sample-project' } },
      b: { createdTime, summary: 'Check docs', trajectoryMetadata: { workspaceFolderAbsoluteUri: 'file:///example/Docs%20project' } },
      c: { createdTime, summary: 'Review tests' },
      d: { createdTime, summary: '12-01 Example project｜Already formatted' },
      e: { createdTime, summary: 'Example project｜Retitle examples', trajectoryMetadata: { projectId: 'sample-project' } },
      f: { lastModifiedTime: createdTime, summary: 'Missing creation date' },
      g: { createdTime, summary: 'Not requested' }
    } }
  };
  const store = { getState: () => state, dispatch: () => assert.fail('Display formatting must not write to the store') };
  const element = { '__reactFiber$fixture': { tag: 10, memoizedProps: { value: { store } } } };
  const context = vm.createContext({ document: { querySelector: () => element } });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const adapter = context.__agyNativeAdapter;
  assert.equal(typeof adapter.sidebarTitlePrefixes, 'function');
  assert.equal(typeof adapter.workspaceUri, 'function');
  assert.equal(typeof adapter.workspaceUris, 'function');
  const prefixes = adapter.sidebarTitlePrefixes(['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.fromEntries(prefixes))), {
    a: { date: '12-01', project: 'Example project' },
    b: { date: '12-01', project: 'Docs project' },
    c: { date: '12-01', project: '' },
    e: { date: '12-01', project: '' }
  });
  assert.equal(state.trajectorySummaries.summaries.a.annotations.title, 'Write release notes');
  assert.deepEqual(Object.fromEntries(adapter.sidebarTitlePrefixes(null)), {});
});

test('execution snapshot reads native lifecycle only for the requested conversation',()=>{
  let snapshot={conversationId:'current',status:2,turns:[{startStepIndex:7}],executorMetadata:{terminationReason:0}};
  const value={cascadeContext:{state:{agentStateProvider:{getState:()=>snapshot}}}};
  const element={'__reactFiber$fixture':{tag:10,type:{},memoizedProps:{value},return:null}};
  const context=vm.createContext({document:{querySelector:()=>element}});
  vm.runInContext(readFileSync(new URL('../lib/native-client.js',import.meta.url),'utf8'),context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__agyNativeAdapter.executionState('current'))),{conversationId:'current',status:2,turnStartStepIndex:7,terminationReason:0});
  assert.equal(context.__agyNativeAdapter.executionState('other'),null);
  snapshot={...snapshot,turns:[]};assert.equal(context.__agyNativeAdapter.executionState('current'),null);
});

test('executionState surfaces SYSTEM_MESSAGE wakeup origin, notFullyIdle, and active subagents',()=>{
  const summaries={
    main:{notFullyIdle:true},
    'sub-1':{parentConversationId:'main',status:2,trajectoryMetadata:{subagentSpec:{role:'UI Verification'}}},
    'sub-done':{parentConversationId:'main',status:1,trajectoryMetadata:{subagentSpec:{role:'Finished Check'}}}
  };
  const reduxStore={getState:()=>({trajectorySummaries:{summaries}}),dispatch(){}};
  const snapshot={
    conversationId:'main',status:1,
    turns:[{startStepIndex:10},{startStepIndex:12}],
    executorMetadata:{terminationReason:4},
    trajectorySlice:{
      stepsSlice:{startIndex:10},
      stepsInSlice:[
        {step:{case:'userInput',value:{}}},
        {step:{case:'plannerResponse',value:{response:'Working'}}},
        {step:{case:'systemMessage',value:{}}},
        {step:{case:'plannerResponse',value:{response:'Dispatched'}}}
      ]
    }
  };
  const element={
    '__reactFiber$fixture':{
      tag:10,type:{},memoizedProps:{value:{store:reduxStore}},
      return:{tag:10,type:{},memoizedProps:{value:{cascadeContext:{state:{agentStateProvider:{getState:()=>snapshot}}}}},return:null}
    }
  };
  const context=vm.createContext({document:{querySelector:()=>element,querySelectorAll:()=>[element]}});
  vm.runInContext(readFileSync(new URL('../lib/native-client.js',import.meta.url),'utf8'),context);
  const ex=JSON.parse(JSON.stringify(context.__agyNativeAdapter.executionState('main')));
  assert.equal(ex.status,1);
  assert.equal(ex.turnStartStepIndex,12);
  assert.equal(ex.userTurnStartStepIndex,10);
  assert.equal(ex.isSystemTurn,true);
  assert.equal(ex.notFullyIdle,true);
  assert.deepEqual(ex.activeSubagents,[{title:'UI Verification',status:'running'}]);
});

test('native fork inherits history via ForkConversation without sending a model prompt', async () => {
  const calls = [];
  const service = { async getCascadeTrajectory() { return { trajectory: { steps: [{metadata:{index:42},step:{case:'plannerResponse'}},{metadata:{index:43},step:{case:'systemMessage'}},{metadata:{index:44},step:{case:'userInput'}}] } }; }, async forkConversation(request) { calls.push(request); return { newCascadeId: 'new-id', newProjectId: 'project-id', forkedAtStepIndex: 183, warnings: [] }; } };
  const element = { '__reactFiber$fixture': { tag: 5, return: { tag: 10, type: {}, memoizedProps: { value: service }, return: null } } };
  const context = vm.createContext({ document: { querySelector: () => element }, HU: metadata => metadata.index });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const result = await context.__agyNativeAdapter.fork('source-id');
  assert.equal(result.conversationId, 'new-id');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ sourceCascadeId: 'source-id', forkAtStepIndex: -1, targetForkWorkspace: 1 }]);
  await context.__agyNativeAdapter.fork('source-id', 42);
  assert.equal(calls[1].forkAtStepIndex, 43);
  assert.equal(await context.__agyNativeAdapter.forkPoint('source-id', 44), -1);
  await assert.rejects(context.__agyNativeAdapter.fork('../source', 4), /Invalid/);
  await assert.rejects(context.__agyNativeAdapter.fork('source', -2), /Invalid/);
  assert.equal(calls.length, 2);
  await context.__agyNativeAdapter.fork('source-id', 42, { exact: true });
  assert.equal(calls[2].forkAtStepIndex, 42);
});

test('fork automatically promotes via Side Question and cleans up temp trajectory when direct fork rejects subagents', async () => {
  const events = [];
  const service = {
    async getCascadeTrajectory() { return { trajectory: { steps: [{ metadata: { index: 10 }, step: { case: 'plannerResponse' } }, { metadata: { index: 11 }, step: { case: 'userInput' } }] } }; },
    async startCascade(req) { events.push({ op: 'startCascade', trajectoryType: req.trajectoryType, parent: req.baseTrajectoryIdentifier?.identifier?.value, cascadeId: req.cascadeId }); },
    async forkConversation(req) {
      events.push({ op: 'forkConversation', sourceCascadeId: req.sourceCascadeId, forkAtStepIndex: req.forkAtStepIndex });
      if (req.sourceCascadeId === 'sub-chat') throw new Error('failed to create forked conversation: forking is not supported for conversations that have invoked subagents');
      return { newCascadeId: 'promoted-id', newProjectId: 'proj-1', forkedAtStepIndex: req.forkAtStepIndex, warnings: [] };
    },
    async deleteCascadeTrajectory(id) { events.push({ op: 'delete', id }); }
  };
  const element = { '__reactFiber$fixture': { tag: 5, return: { tag: 10, type: {}, memoizedProps: { value: service }, return: null } } };
  const context = vm.createContext({ document: { querySelector: () => element }, HU: m => m.index, crypto: { randomUUID: () => 'sq-temp-1' } });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);

  const resEnd = await context.__agyNativeAdapter.fork('sub-chat', -1);
  assert.equal(resEnd.conversationId, 'promoted-id');
  assert.equal(resEnd.promotedViaSideQuestion, true);
  assert.deepEqual(JSON.parse(JSON.stringify(events)), [
    { op: 'forkConversation', sourceCascadeId: 'sub-chat', forkAtStepIndex: -1 },
    { op: 'startCascade', trajectoryType: 22, parent: 'sub-chat', cascadeId: 'sq-temp-1' },
    { op: 'forkConversation', sourceCascadeId: 'sq-temp-1', forkAtStepIndex: -1 },
    { op: 'delete', id: 'sq-temp-1' }
  ]);

  events.length = 0;
  const resHist = await context.__agyNativeAdapter.fork('sub-chat', 10, { exact: true });
  assert.equal(resHist.conversationId, 'promoted-id');
  assert.equal(events[2].forkAtStepIndex, 10);
  assert.deepEqual(JSON.parse(JSON.stringify(events[3])), { op: 'delete', id: 'sq-temp-1' });
});

test('forked conversations automatically receive an incremented (N) title annotation', async () => {
  const annotationCalls = [];
  const summaries = {
    'source-1': { summary: '优化 README 文件指南' },
    'existing-1': { annotations: { title: '优化 README 文件指南 (1)' } }
  };
  const reduxStore = { getState: () => ({ trajectorySummaries: { summaries } }), dispatch() {} };
  const service = {
    async getCascadeTrajectory() { return { trajectory: { steps: [] } }; },
    async forkConversation() { return { newCascadeId: 'forked-2', newProjectId: 'proj-1', forkedAtStepIndex: -1, warnings: [] }; },
    async updateConversationAnnotations(ids, ann, merge) { annotationCalls.push([ids, ann, merge]); }
  };
  const element = {
    '__reactFiber$fixture': {
      tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } },
      return: { tag: 10, type: {}, memoizedProps: { value: service }, return: null }
    }
  };
  const context = vm.createContext({
    document: { querySelector: () => element, querySelectorAll: () => [] },
    HU: m => m.index,
    YF: { ConversationAnnotationsSchema: 'ann-schema' },
    Wb: (schema, value) => ({ schema, ...value })
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const adapter = context.__agyNativeAdapter;
  assert.equal(adapter.nextBranchTitle('测试会话', []), '测试会话 (1)');
  assert.equal(adapter.nextBranchTitle('测试会话 (1)', ['测试会话', '测试会话 (1)']), '测试会话 (2)');

  await adapter.fork('source-1');
  assert.equal(annotationCalls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(annotationCalls[0])), [['forked-2'], { schema: 'ann-schema', title: '优化 README 文件指南 (2)' }, true]);
});

test('nextBranchTitle：源会话没有标题时固定用中文默认标题，与宿主语言无关', () => {
  const source = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  for (const localization of [undefined, { language: 'en' }, { language: 'zh-CN' }]) {
    const ctx = vm.createContext({ document: { querySelector: () => null }, ...(localization ? { __agyLocalization: localization } : {}) });
    vm.runInContext(source, ctx);
    assert.equal(ctx.__agyNativeAdapter.nextBranchTitle('', []), '分支会话 (1)', JSON.stringify(localization));
    assert.equal(ctx.__agyNativeAdapter.nextBranchTitle('', ['分支会话 (1)']), '分支会话 (2)');
  }
});

test('runningConversations rolls up Side Question trajectories, mounted side-question composers, and running children even when main conversation has terminal reason (Issue #150)', () => {
  const source = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const summaries = {
    'main-sq': {
      summary: 'Main with running Side Question',
      status: 1,
      terminationReason: 2,
      notFullyIdle: false,
      lastModifiedTime: { seconds: 100 }
    },
    'sq-base-id': {
      trajectoryType: 22,
      baseTrajectoryIdentifier: { identifier: { case: 'cascadeId', value: 'main-sq' } },
      status: 2,
      lastModifiedTime: { seconds: 250 }
    },
    'main-sq-parent': {
      summary: 'Main with parentCascadeId Side Question',
      status: 1,
      latestExecutorTerminationReason: 2,
      lastModifiedTime: { seconds: 120 }
    },
    'sq-parent-id': {
      parentCascadeId: 'main-sq-parent',
      status: 2,
      lastModifiedTime: { seconds: 260 }
    },
    'main-sub-term': {
      summary: 'Main stopped with running subagent',
      status: 1,
      terminationReason: 2,
      lastModifiedTime: { seconds: 130 }
    },
    'sub-running': {
      parentConversationId: 'main-sub-term',
      nestingDepth: 1,
      status: 2,
      lastModifiedTime: { seconds: 270 }
    },
    'main-idle-term': {
      summary: 'Main stopped with stale notFullyIdle only',
      status: 1,
      terminationReason: 2,
      notFullyIdle: true,
      lastModifiedTime: { seconds: 140 }
    },
    'main-dom-sq': {
      summary: 'Main stopped with live DOM Side Question',
      status: 1,
      terminationReason: 2,
      lastModifiedTime: { seconds: 150 }
    },
    'main-done-sq': {
      summary: 'Main and Side Question both stopped',
      status: 1,
      terminationReason: 2,
      lastModifiedTime: { seconds: 160 }
    },
    'sq-done': {
      trajectoryType: 22,
      baseTrajectoryIdentifier: { identifier: { case: 'cascadeId', value: 'main-done-sq' } },
      status: 1,
      terminationReason: 2,
      lastModifiedTime: { seconds: 170 }
    }
  };
  const reduxStore = { getState: () => ({ trajectorySummaries: { summaries } }), dispatch() {} };
  const mainRootEl = {
    '__reactFiber$root': {
      tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } }, return: null
    }
  };
  const liveSqState = { conversationId: 'sq-live-dom', status: 2, turns: [{ startStepIndex: 0 }] };
  const sideQuestionInput = {
    '__reactFiber$sq': {
      tag: 0,
      memoizedProps: { isSideQuestion: true, parentCascadeId: 'main-dom-sq', conversationId: 'sq-live-dom' },
      return: {
        tag: 10,
        type: {},
        memoizedProps: { value: { cascadeContext: { state: { agentStateProvider: { getState: () => liveSqState } } } } },
        return: {
          tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } }, return: null
        }
      }
    }
  };
  // Idle side-question composer whose ancestor holds an active parent provider must NOT falsely mark main-done-sq running
  const idleSqComposerWithParentProvider = {
    '__reactFiber$idleSq': {
      tag: 0,
      memoizedProps: { isSideQuestion: true, parentCascadeId: 'main-done-sq', conversationId: 'sq-done' },
      return: {
        tag: 10,
        type: {},
        memoizedProps: { value: { cascadeContext: { state: { agentStateProvider: { getState: () => ({ conversationId: 'main-done-sq', status: 2 }) } } } } },
        return: null
      }
    }
  };

  const context = vm.createContext({
    location: { pathname: '/c/main-sub-term' },
    document: {
      querySelector: () => mainRootEl,
      querySelectorAll: sel => (sel.includes('Message input') ? [sideQuestionInput, idleSqComposerWithParentProvider] : [])
    }
  });
  vm.runInContext(source, context);
  const running = JSON.parse(JSON.stringify(context.__agyNativeAdapter.runningConversations()));
  const byId = new Map(running.map(item => [item.id, item]));

  assert.ok(byId.has('main-sq'), 'Side Question via trajectoryType=22 + baseTrajectoryIdentifier must roll up to main');
  assert.equal(byId.get('main-sq').status, 'running');
  assert.equal(byId.get('main-sq').activeSubagents, 1);
  assert.equal(byId.has('sq-base-id'), false, 'Side Question trajectory must not appear as a separate top-level item');

  assert.ok(byId.has('main-sq-parent'), 'Side Question via parentCascadeId must roll up to main');
  assert.equal(byId.get('main-sq-parent').activeSubagents, 1);
  assert.equal(byId.has('sq-parent-id'), false);

  assert.ok(byId.has('main-sub-term'), 'Running child subagent must stay active even when main has terminal reason');
  assert.equal(byId.get('main-sub-term').activeSubagents, 1);

  assert.ok(byId.has('main-dom-sq'), 'Mounted active side-question composer must roll up to parent main conversation');
  assert.equal(byId.get('main-dom-sq').status, 'running');
  assert.equal(byId.get('main-dom-sq').activeSubagents, 1);

  assert.equal(byId.has('main-idle-term'), false, 'Stale notFullyIdle alone must remain guarded by terminal terminationReason');
  assert.equal(byId.has('main-done-sq'), false, 'Stopped Side Question must not keep main conversation lit');

  // Verify stopping the Side Question removes main-sq from runningConversations
  summaries['sq-base-id'].status = 1;
  summaries['sq-base-id'].terminationReason = 2;
  const afterStop = context.__agyNativeAdapter.runningConversations();
  assert.equal(afterStop.some(item => item.id === 'main-sq'), false);
});

test('unreadCount tracks idle completed background chats and unfocused active chat while excluding subagents and archived chats', () => {
  const summaries = {
    'active-chat': { lastModifiedTime: { seconds: 200 }, annotations: { lastUserViewTime: { seconds: 150 } }, notFullyIdle: false },
    'bg-done': { lastModifiedTime: { seconds: 300 }, annotations: { lastUserViewTime: { seconds: 100 } }, notFullyIdle: false },
    'bg-running': { lastModifiedTime: { seconds: 400 }, annotations: { lastUserViewTime: { seconds: 100 } }, notFullyIdle: true },
    'subagent-1': { lastModifiedTime: { seconds: 400 }, annotations: { lastUserViewTime: { seconds: 100 } }, parentConversationId: 'active-chat', nestingDepth: 1 },
    'archived-1': { lastModifiedTime: { seconds: 400 }, annotations: { lastUserViewTime: { seconds: 100 }, archived: true } },
    'old-unviewed': { lastModifiedTime: { seconds: 400 }, annotations: {} },
    'manual-unread': { lastModifiedTime: { seconds: 50 }, annotations: { markedAsUnread: true } }
  };
  const reduxStore = { getState: () => ({ trajectorySummaries: { summaries }, conversation: { localLastViewedTimes: { 'bg-done': 120 } } }), dispatch() {} };
  const element = { '__reactFiber$fixture': { tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } }, return: null } };
  const context = vm.createContext({ document: { querySelector: () => element } });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  assert.equal(context.__agyNativeAdapter.unreadCount('active-chat', true), 2); // bg-done + manual-unread
  assert.equal(context.__agyNativeAdapter.unreadCount('active-chat', false), 3); // + active-chat when unfocused
});

test('composerCascadeId resolves nearest conversationId or effectiveCascadeId for side-question and split-pane composers',()=>{
  const context=vm.createContext({document:{querySelector:()=>null}});
  vm.runInContext(readFileSync(new URL('../lib/native-client.js',import.meta.url),'utf8'),context);
  const adapter=context.__agyNativeAdapter;
  const sideQuestionEl={
    '__reactFiber$sq':{
      memoizedProps:{},
      return:{
        memoizedProps:{conversationId:'sq-123',parentCascadeId:'main-1',isSideQuestion:true},
        return:{memoizedProps:{cascadeId:'main-1'},return:null}
      }
    }
  };
  const effectiveEl={
    '__reactFiber$eff':{
      memoizedProps:{effectiveCascadeId:'sq-456',parentCascadeId:'main-1'},
      return:{memoizedProps:{cascadeId:'main-1'},return:null}
    }
  };
  assert.equal(adapter.composerCascadeId(sideQuestionEl),'sq-123');
  assert.equal(adapter.composerCascadeId(effectiveEl),'sq-456');
});

test('Issue #289: executionState tags /btw side questions separately from real subagents while preserving runningConversationIds and runningConversations (#252/#272)', () => {
  const source = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const summaries = {
    main: { status: 1, summary: 'Main chat', notFullyIdle: true, lastModifiedTime: { seconds: 100 } }
  };
  const reduxStore = { getState: () => ({ trajectorySummaries: { summaries } }), dispatch() {} };
  const storeFiber = { tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } }, return: null };
  let mainSnap = {
    conversationId: 'main',
    status: 1,
    turns: [{ startStepIndex: 0 }],
    executorMetadata: { terminationReason: 4 }
  };
  const mainInput = {
    '__reactFiber$main': {
      tag: 10,
      type: {},
      memoizedProps: { value: { cascadeContext: { state: { agentStateProvider: { getState: () => mainSnap } } } } },
      return: storeFiber
    }
  };
  let sqSnap = { conversationId: 'sq-dom', status: 2, turns: [{ startStepIndex: 0 }] };
  const sqProvider = { getState: () => sqSnap };
  const sqDomInput = {
    closest: sel => sel === '[data-testid="side-question-tab-conversation"]' ? {} : null,
    '__reactFiber$sq': {
      tag: 0,
      memoizedProps: { conversationId: 'sq-dom', parentConversationId: 'main' },
      return: {
        tag: 10,
        type: {},
        memoizedProps: { value: { agentStateProvider: sqProvider } },
        return: storeFiber
      }
    }
  };
  const anonSqInput = {
    closest: sel => sel === '[data-testid="side-question-tab-conversation"]' ? {} : null,
    '__reactFiber$anonSq': {
      tag: 0,
      memoizedProps: { parentCascadeId: 'main', isRunning: true },
      return: storeFiber
    }
  };
  let mountedInputs = [mainInput, sqDomInput];
  const context = vm.createContext({
    location: { pathname: '/c/main' },
    document: {
      querySelector: () => mainInput,
      querySelectorAll: sel => (sel.includes('Message input') || sel.includes('agent-input-box')) ? mountedInputs : []
    }
  });
  vm.runInContext(source, context);
  const adapter = context.__agyNativeAdapter;

  // 1. Mounted DOM /btw side question only (even with main summary notFullyIdle: true)
  let exec = JSON.parse(JSON.stringify(adapter.executionState('main')));
  assert.equal(exec.status, 1);
  assert.equal(exec.notFullyIdle, true);
  assert.equal(exec.hasOnlySideQuestions, true);
  assert.deepEqual(exec.activeSubagents, [{ title: 'Side question', status: 'running', isSideQuestion: true }]);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['main', 'sq-dom']);
  let running = JSON.parse(JSON.stringify(adapter.runningConversations()));
  assert.deepEqual(running.map(item => [item.id, item.status, item.activeSubagents]), [['main', 'running', 1]]);

  // 2. Detached background /btw side question (DOM input unmounted) still stays tagged & tracked (#252/#272)
  mountedInputs = [mainInput];
  exec = JSON.parse(JSON.stringify(adapter.executionState('main')));
  assert.equal(exec.hasOnlySideQuestions, true);
  assert.deepEqual(exec.activeSubagents, [{ title: 'Side question', status: 'running', isSideQuestion: true }]);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['main', 'sq-dom']);

  // 3. Real subagent running alongside /btw clears hasOnlySideQuestions and leaves real subagent untagged
  summaries['sub-real'] = {
    parentConversationId: 'main',
    nestingDepth: 1,
    status: 2,
    trajectoryMetadata: { subagentSpec: { role: 'Codebase Researcher' } }
  };
  exec = JSON.parse(JSON.stringify(adapter.executionState('main')));
  assert.equal(exec.hasOnlySideQuestions, undefined);
  assert.deepEqual(exec.activeSubagents, [
    { title: 'Side question', status: 'running', isSideQuestion: true },
    { title: 'Codebase Researcher', status: 'running' }
  ]);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['main', 'sq-dom', 'sub-real']);

  // 4. Side question finishes, real subagent remains active -> clean activeSubagents without side-question flags
  sqSnap = { conversationId: 'sq-dom', status: 1, turns: [{ startStepIndex: 0 }] };
  exec = JSON.parse(JSON.stringify(adapter.executionState('main')));
  assert.equal(exec.hasOnlySideQuestions, undefined);
  assert.deepEqual(exec.activeSubagents, [{ title: 'Codebase Researcher', status: 'running' }]);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['main', 'sub-real']);

  // 5. Redux-only /btw side question (trajectoryType=22 + baseTrajectoryIdentifier, no DOM composer)
  delete summaries['sub-real'];
  summaries['sq-redux'] = {
    trajectoryType: 22,
    baseTrajectoryIdentifier: { identifier: { case: 'cascadeId', value: 'main' } },
    status: 2,
    summary: 'Quick question'
  };
  exec = JSON.parse(JSON.stringify(adapter.executionState('main')));
  assert.equal(exec.hasOnlySideQuestions, true);
  assert.deepEqual(exec.activeSubagents, [{ title: 'Quick question', status: 'running', isSideQuestion: true }]);
  assert.equal(adapter.subagents('main').find(s => s.id === 'sq-redux')?.isSideQuestion, true);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['main', 'sq-redux']);

  // 6. Anonymous DOM /btw side question (no cascadeId yet) still sets hasOnlySideQuestions while tracking main
  delete summaries['sq-redux'];
  mountedInputs = [mainInput, anonSqInput];
  exec = JSON.parse(JSON.stringify(adapter.executionState('main')));
  assert.equal(exec.hasOnlySideQuestions, true);
  assert.equal(exec.activeSubagents, undefined);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['main']);

  adapter.dispose();
});


test('auto-commit conversations stay out of conversation activity', () => {
  const summaries = {
    'auto-commit': { status: 2, trajectoryMetadata: { trajectoryType: 23 } },
    normal: { status: 2, trajectoryType: 1 }
  };
  const service = {
    store: { getState: () => ({ trajectorySummaries: { summaries } }), dispatch() {} },
    forkConversation() {}
  };
  const element = { '__reactFiber$fixture': { tag: 10, memoizedProps: { value: service } } };
  const context = vm.createContext({ document: { querySelector: () => element } });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const adapter = context.__agyNativeAdapter;
  assert.deepEqual([...adapter.runningConversationIds()], ['normal']);
  assert.deepEqual([...adapter.runningConversations()].map(item => item.id), ['normal']);
  assert.deepEqual(Object.keys(adapter.conversationDirectory().byId), ['normal']);
});


test('running conversations expose named real side questions with individual statuses and can focus a matching native row', () => {
  const summaries = {
    parent: { status: 1, annotations: { sideQuestionTitles: { 'sq-wait': 'Check   the working tree' } } },
    'sq-wait': { parentCascadeId: 'parent', status: 1, waitingSteps: [1] },
    'sq-run': { parentCascadeId: 'parent', status: 2, summary: 'Summary fallback' },
    'sq-done': { parentCascadeId: 'parent', status: 1, terminationReason: 2 },
    worker: { parentConversationId: 'parent', nestingDepth: 1, status: 2 }
  };
  const state = {
    trajectorySummaries: { summaries },
    ephemeralFork: { forks: { 'sq-run': { question: 'Review the build\nlogs' } } }
  };
  const root = { '__reactFiber$root': { tag: 10, memoizedProps: { value: { store: { getState: () => state, dispatch() {} } } } } };
  const clicks = [];
  const sideRow = id => ({ getAttribute: () => id, click: () => clicks.push(id) });
  const rows = [sideRow('sq-run'), sideRow('sq-wait')];
  let mountedPane = null;
  const context = vm.createContext({
    location: { pathname: '/c/parent' },
    document: {
      querySelector: () => root,
      querySelectorAll: selector => selector.includes('side-question-row') ? rows : selector.includes('side-question-tab-conversation') && mountedPane ? [mountedPane] : []
    }
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const adapter = context.__agyNativeAdapter;
  const [parent] = JSON.parse(JSON.stringify(adapter.runningConversations()));
  assert.equal(parent.id, 'parent');
  assert.equal(parent.activeSubagents, 3);
  assert.equal(parent.status, 'waiting');
  assert.deepEqual(parent.sideQuestions, [
    { id: 'sq-wait', status: 'waiting', title: 'Check the working tree' },
    { id: 'sq-run', status: 'running', title: 'Review the build logs' }
  ]);
  assert.equal(adapter.focusSideQuestion('wrong-parent', 'sq-run'), false);
  assert.equal(adapter.focusSideQuestion('parent', 'sq-missing'), false);
  assert.equal(adapter.focusSideQuestion('parent', 'sq-run'), true);
  assert.deepEqual(clicks, ['sq-run']);
  rows[1].click = () => { throw new Error('stale row'); };
  assert.equal(adapter.focusSideQuestion('parent', 'sq-wait'), false);
  mountedPane = { getAttribute: () => 'sq-done', querySelector: () => ({ focus: () => clicks.push('sq-done') }) };
  assert.equal(adapter.focusSideQuestion('parent', 'sq-done'), true);
  assert.deepEqual(clicks, ['sq-run', 'sq-done']);
  summaries['sq-run'].status = 1;
  summaries['sq-run'].terminationReason = 2;
  assert.deepEqual(Array.from(adapter.runningConversations()[0].sideQuestions, item => item.id), ['sq-wait']);
});

test('capabilities walks the React Fiber ancestor chain once per call', () => {
  let queryCalls = 0;
  let fiberReads = 0;
  const reduxStore = {
    getState: () => ({
      userStatus: {
        email: 'dev@example.com',
        name: 'Dev',
        userTier: { id: 'pro', name: 'Pro' },
        cascadeModelConfigData: { clientModelConfigs: [{ label: 'Gemini 4 Carbon', modelId: 'gemini-4-carbon' }] }
      }
    }),
    dispatch() {}
  };
  const fiberRoot = {
    tag: 10,
    memoizedProps: { value: { store: reduxStore } },
    return: {
      tag: 10,
      memoizedProps: { value: { cascadeContext: { state: { selectedModel: { label: 'Gemini 4 Carbon', contextWindowOptions: [200000] } } } } },
      return: null
    }
  };
  const element = {};
  Object.defineProperty(element, '__reactFiber$singlewalk', {
    enumerable: true,
    get() {
      fiberReads += 1;
      return fiberRoot;
    }
  });
  const context = vm.createContext({
    document: {
      querySelector: () => {
        queryCalls += 1;
        return element;
      }
    }
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  queryCalls = 0;
  fiberReads = 0;
  const caps = JSON.parse(JSON.stringify(context.__agyNativeAdapter.capabilities()));
  assert.equal(caps.email, 'dev@example.com');
  assert.equal(caps.model, 'Gemini 4 Carbon');
  assert.equal(queryCalls, 1);
  assert.equal(fiberReads, 1);
});

test('conversation annotation actions call updateConversationAnnotations with positional cascadeIds array and runtime bindings', async () => {
  const calls = [];
  const summaries = {
    'conv-rename-1': { summary: 'Old Title', lastModifiedTime: { seconds: 1700000100n } }
  };
  const reduxStore = { getState: () => ({ trajectorySummaries: { summaries } }), dispatch() {} };
  const service = {
    forkConversation() {},
    async updateConversationAnnotations(ids, annotations, mergeAnnotations) {
      assert.ok(Array.isArray(ids), 'cascadeIds must be an array of strings');
      calls.push({ ids: [...ids], annotations, mergeAnnotations });
    }
  };
  const element = {
    '__reactFiber$fixture': {
      tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } },
      return: { tag: 10, type: {}, memoizedProps: { value: service }, return: null }
    }
  };
  const context = vm.createContext({
    document: { querySelector: () => element },
    __agyNativeBindings: {
      YF: { ConversationAnnotationsSchema: 'ann-schema' },
      Wb: (schema, value) => ({ $schema: schema, ...value })
    }
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const adapter = context.__agyNativeAdapter;

  const renameRes = await adapter.renameConversation('conv-rename-1', '  New Title  ');
  assert.deepEqual(JSON.parse(JSON.stringify(renameRes)), { ok: true, title: 'New Title' });
  assert.deepEqual(calls[0], {
    ids: ['conv-rename-1'],
    annotations: { $schema: 'ann-schema', title: 'New Title' },
    mergeAnnotations: true
  });

  const unreadRes = await adapter.setConversationUnread('conv-rename-1', true);
  assert.deepEqual(JSON.parse(JSON.stringify(unreadRes)), { ok: true, unread: true });
  assert.deepEqual(calls[1], {
    ids: ['conv-rename-1'],
    annotations: { $schema: 'ann-schema', markedAsUnread: true },
    mergeAnnotations: true
  });

  const readRes = await adapter.setConversationUnread('conv-rename-1', false);
  assert.deepEqual(JSON.parse(JSON.stringify(readRes)), { ok: true, unread: false });
  assert.deepEqual(calls[2].ids, ['conv-rename-1']);
  assert.equal(calls[2].annotations.$schema, 'ann-schema');
  assert.equal(calls[2].annotations.markedAsUnread, false);
  assert.equal(typeof calls[2].annotations.lastUserViewTime?.seconds, 'bigint');
  assert.equal(calls[2].mergeAnnotations, true);

  const pinRes = await adapter.setConversationPinned('conv-rename-1', true);
  assert.deepEqual(JSON.parse(JSON.stringify(pinRes)), { ok: true });
  assert.deepEqual(calls[3], {
    ids: ['conv-rename-1'],
    annotations: { $schema: 'ann-schema', pinned: true },
    mergeAnnotations: true
  });

  const archiveRes = await adapter.setConversationArchived('conv-rename-1', true);
  assert.deepEqual(JSON.parse(JSON.stringify(archiveRes)), { ok: true });
  assert.deepEqual(calls[4], {
    ids: ['conv-rename-1'],
    annotations: { $schema: 'ann-schema', archived: true },
    mergeAnnotations: true
  });

  adapter.dispose();
});

test('updateConversationAnnotationsRpc resolves closure-scoped YF and Wb bindings from native-host wrapper', async () => {
  const calls = [];
  const service = {
    forkConversation() {},
    async updateConversationAnnotations(ids, annotations, mergeAnnotations) {
      calls.push([ids, annotations, mergeAnnotations]);
    }
  };
  const element = { '__reactFiber$fixture': { tag: 10, type: {}, memoizedProps: { value: service }, return: null } };
  const source = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const context = vm.createContext({ document: { querySelector: () => element } });
  const wrapped = `(function({ YF, Wb }) {\n${source}\n})({ YF: { ConversationAnnotationsSchema: 'closure-schema' }, Wb: (s, v) => ({ $schema: s, ...v }) });`;
  vm.runInContext(wrapped, context);

  const res = await context.__agyNativeAdapter.renameConversation('conv-closure-1', 'Renamed via closure');
  assert.deepEqual(JSON.parse(JSON.stringify(res)), { ok: true, title: 'Renamed via closure' });
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [[
    ['conv-closure-1'],
    { $schema: 'closure-schema', title: 'Renamed via closure' },
    true
  ]]);
  context.__agyNativeAdapter.dispose();
});

test('deleteConversation calls deleteCascadeTrajectory with positional string conversationId and clears optimistic state', async () => {
  const deleteCalls = [];
  const summaries = {
    'conv-del-1': { summary: 'Original Title', lastModifiedTime: { seconds: 1700000100n } }
  };
  let notifyCount = 0;
  const reduxStore = {
    getState: () => ({ trajectorySummaries: { summaries } }),
    subscribe: () => () => {},
    dispatch() {}
  };
  const service = {
    forkConversation() {},
    async updateConversationAnnotations() {},
    async deleteCascadeTrajectory(...args) {
      deleteCalls.push(args);
    }
  };
  const element = {
    '__reactFiber$fixture': {
      tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } },
      return: { tag: 10, type: {}, memoizedProps: { value: service }, return: null }
    }
  };
  const context = vm.createContext({ document: { querySelector: () => element } });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), context);
  const adapter = context.__agyNativeAdapter;
  const unsub = adapter.subscribeStore(() => { notifyCount++; });

  await adapter.renameConversation('conv-del-1', 'Optimistic Title');
  await adapter.setConversationUnread('conv-del-1', true);
  assert.equal(adapter.conversationSummary('conv-del-1')?.title, 'Optimistic Title');

  const badRes = await adapter.deleteConversation('');
  assert.equal(badRes.ok, false);
  assert.equal(deleteCalls.length, 0);

  const beforeNotify = notifyCount;
  const delRes = await adapter.deleteConversation('conv-del-1');
  assert.deepEqual(JSON.parse(JSON.stringify(delRes)), { ok: true });
  assert.deepEqual(JSON.parse(JSON.stringify(deleteCalls)), [['conv-del-1']]);
  assert.equal(typeof deleteCalls[0][0], 'string');
  assert.ok(notifyCount > beforeNotify);
  assert.equal(adapter.conversationSummary('conv-del-1')?.title, 'Original Title');

  unsub?.();
  adapter.dispose();
});

test('Issue #470: defaultBranchTitle follows agy-tools language when localizeHostUi keeps host in English', async () => {
  const source = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const feedback = [];
  const makeNode = () => ({
    dataset: {}, isConnected: true, children: [], listeners: new Map(), parentNode: null,
    append(...nodes) { for (const node of nodes) this.insertBefore(node, null); },
    insertBefore(node, ref) {
      node.remove();
      const index = this.children.indexOf(ref);
      this.children.splice(index < 0 ? this.children.length : index, 0, node);
      node.parentNode = this;
    },
    prepend(node) { this.insertBefore(node, this.children[0]); },
    addEventListener(type, handler) { this.listeners.set(type, handler); },
    remove() {
      if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
      this.parentNode = null;
    }
  });
  const dock = makeNode();
  const input = makeNode();
  const element = makeNode();
  dock.append(input);
  const service = { forkConversation() {}, async sendUserCascadeMessage() {} };
  const stepHandler = { resolveArtifactUrl: uri => uri, async revertToIndex() {} };
  const editor = { getEditorState: () => ({ toJSON: () => [] }), setEditorState() {} };
  const box = { lexicalRef: { current: editor }, getMediaAttachments: () => [], setMediaAttachments() {} };
  const values = [
    { stepHandler, async sendMessage() {} },
    { cascadeId: 'conv-470', inputBoxRef: { current: box }, getLexicalEditor: () => editor },
    { cascadeContext: { state: { agentStateProvider: { getState: () => ({ conversationId: 'conv-470', status: 2, waitingSteps: [] }) } } } },
    service
  ];
  input.__reactFiber$fixture = values.reduceRight((rest, value) => ({ tag: 10, memoizedProps: { value }, return: rest }), null);
  input.closest = () => null;
  input.querySelector = () => ({ textContent: '' });
  element.__reactFiber$fixture = {
    memoizedProps: { cascadeId: 'conv-470', metadata: { index: 4 }, step: { items: [{ chunk: { case: 'text', value: 'hi' } }], media: [] } },
    return: input.__reactFiber$fixture
  };
  element.closest = () => ({ querySelector: () => input });
  const liveSettings = { language: 'zh-CN', localizeHostUi: false };
  const ctx = vm.createContext({
    document: { querySelector: () => element, querySelectorAll: () => [input], createElement: makeNode },
    location: { pathname: '/c/conv-470' },
    HU: metadata => metadata.index,
    LN: items => JSON.stringify(items),
    IJ: (_, json) => ({ toJSON: () => JSON.parse(json) }),
    I: { CascadeConfigSchema: {} },
    tc: (_, v) => structuredClone(v),
    Wb: (_, v) => v,
    __agyLocalization: { language: 'en' },
    __agyInitialSettings: { language: 'zh-CN', localizeHostUi: false },
    __agyPowertools: { get settings() { return { ...liveSettings }; } },
    __agyToZhTw: value => value
      .replaceAll('分支会话', '分支會話')
      .replaceAll('请等待当前轮次结束后再编辑消息。', '請等待當前輪次結束後再編輯訊息。'),
    __agyI18n: {
      uiText: (zh, en, lang) => {
        if (lang === 'fr' && en === 'Fork conversation') return 'Créer une branche';
        if (lang === 'fr' && en === 'Wait for the current turn to finish before editing this message.') return 'Attendez la fin du tour en cours avant de modifier ce message.';
        if (lang === 'zh-CN') return zh;
        if (lang === 'zh-TW') {
          if (zh === '分支会话') return '分支會話';
          if (zh === '请等待当前轮次结束后再编辑消息。') return '請等待當前輪次結束後再編輯訊息。';
        }
        return en;
      }
    }
  });
  vm.runInContext(source, ctx);

  // Even though __agyLocalization.language is 'en' (localizeHostUi: false), Powertools UI strings use zh-CN
  assert.equal(ctx.__agyNativeAdapter.nextBranchTitle('', []), '分支会话 (1)');

  // 插件只有简体中文：设置里残留的旧 language 值不再影响分支标题
  liveSettings.language = 'zh-TW';
  assert.equal(ctx.__agyNativeAdapter.nextBranchTitle('', []), '分支会话 (1)');
});

test('isConversationRunning 快速判定单个会话运行态，无需全量构造会话目录', () => {
  let queryAllCalls = 0;
  const summaries = {
    'conv-run': { status: 2, summary: 'Running' },
    'conv-wait': { status: 1, waitingSteps: [{ id: 'w1' }], summary: 'Waiting' },
    'conv-idle': { status: 1, summary: 'Idle' },
    'conv-arch': { status: 2, annotations: { archived: true } },
    'conv-parent': { status: 1, summary: 'Parent' },
    'conv-sub': { status: 2, parentConversationId: 'conv-parent', nestingDepth: 1 }
  };
  const rootEl = {
    __reactFiber$test: {
      tag: 10,
      memoizedProps: { value: { store: { getState: () => ({ trajectorySummaries: { summaries } }), dispatch() {} } } },
      return: null
    }
  };
  const ctx = vm.createContext({
    document: {
      querySelector: () => rootEl,
      querySelectorAll: () => { queryAllCalls += 1; return []; }
    },
    location: { pathname: '/c/conv-idle' }
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), ctx);

  assert.equal(ctx.__agyNativeAdapter.isConversationRunning('conv-run'), true);
  assert.equal(ctx.__agyNativeAdapter.isConversationRunning('conv-wait'), true);
  assert.equal(queryAllCalls, 0, '主状态已明确运行/等待时直接命中，不扫描输入框 DOM');

  assert.equal(ctx.__agyNativeAdapter.isConversationRunning('conv-arch'), false);
  assert.equal(ctx.__agyNativeAdapter.isConversationRunning('conv-idle'), false);
  assert.equal(ctx.__agyNativeAdapter.isConversationRunning('conv-parent'), true, '存在活跃子会话时父会话判定为运行中');
  assert.equal(ctx.__agyNativeAdapter.isConversationRunning(''), false);
  ctx.__agyNativeAdapter.dispose();
});

test('parseActiveConversationId handles split panes, Swarm _view tokens, and cascadeId query fallback', () => {
  const ctx = vm.createContext({
    document: { querySelector: () => null, querySelectorAll: () => [] },
    location: { pathname: '/c/conv-a+conv-b', search: '?focused=conv-b' }
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), ctx);
  const parse = ctx.__agyNativeAdapter.parseActiveConversationId;

  assert.equal(parse('/c/conv-1', ''), 'conv-1');
  assert.equal(parse('/c/conv-a+conv-b', '?focused=conv-b'), 'conv-b');
  assert.equal(parse('/c/conv-a+conv-b', '?focused=conv-a'), 'conv-a');
  assert.equal(parse('/c/conv-a+_view:eyJ2Ijoic3dhcm0ifQ', '?focused=_view:eyJ2Ijoic3dhcm0ifQ'), 'conv-a');
  assert.equal(parse('/c/_view:eyJ2Ijoic3dhcm0ifQ+conv-a', ''), 'conv-a');
  assert.equal(parse('/c/conv-a%2B_view%3AeyJ2Ijoic3dhcm0ifQ', ''), 'conv-a');
  assert.equal(parse('/c/_view:eyJ2Ijoic3dhcm0ifQ', ''), '');
  assert.equal(parse('/c/_new', ''), '');
  assert.equal(parse('/view/swarm', ''), '');
  assert.equal(parse('/', '?cascadeId=conv-q'), 'conv-q');
  assert.equal(ctx.__agyNativeAdapter.fiber(null), undefined);
  assert.deepEqual([...ctx.__agyNativeAdapter.providers(null)], []);
  ctx.__agyNativeAdapter.dispose();
});

test('router/store/service fall back to #root __reactContainer$ traversal when sidebar and composer are hidden, and executionState reads agent-input-box', () => {
  const fakeRouter = { navigate() {}, buildRouteTree() {}, subscribe() { return () => {}; } };
  const fakeStore = { getState: () => ({ trajectorySummaries: { summaries: {} } }), dispatch() {} };
  const fakeService = { forkConversation() {} };
  const routerNode = { tag: 10, memoizedProps: { value: fakeRouter }, sibling: null, child: null };
  const storeNode = { tag: 10, memoizedProps: { value: { store: fakeStore } }, sibling: routerNode, child: null };
  const serviceNode = { tag: 10, memoizedProps: { value: fakeService }, sibling: storeNode, child: null };
  const containerRoot = { tag: 3, child: serviceNode, sibling: null, return: null };
  const rootDiv = { '__reactContainer$test': { stateNode: { current: containerRoot } }, firstElementChild: null };

  const snapshot = { conversationId: 'conv-243', status: 2, turns: [{ startStepIndex: 3 }], executorMetadata: { terminationReason: 0 } };
  const inputBox = {
    '__reactFiber$test': {
      tag: 10,
      memoizedProps: { value: { cascadeContext: { state: { agentStateProvider: { getState: () => snapshot } } } } },
      return: null
    }
  };
  let showComposer = false;
  const ctx = vm.createContext({
    document: {
      body: { firstElementChild: rootDiv },
      querySelector: sel => {
        if (sel === '#root') return rootDiv;
        if (showComposer && sel.includes('agent-input-box')) return inputBox;
        return null;
      },
      querySelectorAll: sel => (showComposer && sel.includes('agent-input-box') ? [inputBox] : [])
    },
    location: { pathname: '/view/swarm', search: '' }
  });
  vm.runInContext(readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8'), ctx);
  const ad = ctx.__agyNativeAdapter;

  assert.equal(ad.router(), fakeRouter, '侧栏与输入框未挂载时应回落扫描 #root Fiber 树找到 router');
  assert.equal(ad.store(), fakeStore, '应回落找到 Redux store');
  assert.equal(ad.service(), fakeService, '应回落找到 conversation service');

  showComposer = true;
  assert.deepEqual(
    JSON.parse(JSON.stringify(ad.executionState('conv-243'))),
    { conversationId: 'conv-243', status: 2, turnStartStepIndex: 3, terminationReason: 0 },
    'Antigravity 2.43.1 无 Message input aria-label 时，应通过 agent-input-box 读到实时执行态'
  );
  ad.dispose();
});
