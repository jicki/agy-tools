import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {startNativeIntegration,declaredNativeNames,isHubTarget,isSwarmTarget,swarmI18nSource} from '../lib/native-host.mjs';

test('same window reattaches after an updater changes the origin or debug endpoint',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'agy-recovery-')),portFile=join(directory,'port');
  writeFileSync(portFile,'12345\n');
  const originalFetch=globalThis.fetch,clients=[],origins=[];
  let target={id:'same-window',type:'page',title:'Conversation - Antigravity',url:'https://127.0.0.1:5000/c/a',webSocketDebuggerUrl:'ws://127.0.0.1:12345/devtools/page/a'};
  globalThis.fetch=async()=>({json:async()=>[target]});
  let stop;
  try{
    stop=startNativeIntegration({portFile,parseSessionData:()=>({}),onStatus:()=>{},discover:async origin=>{origins.push(origin);return ['sampleNativeName'];},connect:async endpoint=>{
      const client={endpoint,closed:false,calls:[],onEvent(){},socket:{addEventListener(){},close(){client.closed=true;}},async send(method,params){this.calls.push({method,params});if(method==='Page.getFrameTree')return{frameTree:{frame:{id:'frame'}}};if(method==='Page.addScriptToEvaluateOnNewDocument')return{identifier:'script'};if(method==='Runtime.evaluate'&&params?.expression?.includes('navigator.userAgent'))return{result:{value:{isHub:true}}};return{result:{value:false}};}};
      clients.push(client);return client;
    }});
    await stop.ready;
    assert.equal(clients.length,1);
    target={...target,url:'https://127.0.0.1:6000/c/a'};
    await stop.check();
    assert.equal(clients.length,2);assert.equal(clients[0].closed,true);
    assert.deepEqual(origins,['https://127.0.0.1:5000','https://127.0.0.1:6000']);
    target={...target,webSocketDebuggerUrl:'ws://127.0.0.1:12345/devtools/page/b'};
    await stop.check();
    assert.equal(clients.length,3);assert.equal(clients[1].closed,true);
    for(const client of clients)assert.ok(client.calls.some(c=>c.method==='Page.addScriptToEvaluateOnNewDocument'));
  }finally{await stop?.();globalThis.fetch=originalFetch;rmSync(directory,{recursive:true,force:true});}
});

test('component discovery includes lexical declarations without executing bundle text',()=>{
  const source='var Alpha=1;const Beta=2,Gamma=3;let Delta=4;globalThis.sideEffect();';
  assert.deepEqual(declaredNativeNames(source),['Alpha','Beta','Gamma','Delta']);
});

test('onMissingDebugPort triggers on missing/refused port before connection, ignores transient timeouts, and stops after debug port is ready', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-port-guard-'));
  const missingFile = join(dir, 'missing-port');
  const activeFile = join(dir, 'active-port');
  writeFileSync(activeFile, '12345\n');
  const originalFetch = globalThis.fetch;

  let stopMissing, stopTimeout, stopReady;
  try {
    let missingCalls = 0;
    stopMissing = startNativeIntegration({
      portFile: missingFile,
      parseSessionData: () => ({}),
      onStatus: () => {},
      onMissingDebugPort: () => { missingCalls++; }
    });
    await stopMissing.ready;
    assert.equal(missingCalls, 1, 'missing DevToolsActivePort file should notify onMissingDebugPort');

    globalThis.fetch = async () => {
      throw Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) });
    };
    let refusedCalls = 0;
    const stopRefused = startNativeIntegration({
      portFile: activeFile,
      parseSessionData: () => ({}),
      onStatus: () => {},
      onMissingDebugPort: () => { refusedCalls++; }
    });
    try {
      await stopRefused.ready;
      assert.equal(refusedCalls, 1, 'ECONNREFUSED before first connection should notify onMissingDebugPort');
    } finally {
      await stopRefused();
    }

    let fetchMode = 'timeout';
    globalThis.fetch = async () => {
      if (fetchMode === 'timeout') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      if (fetchMode === 'abort') throw Object.assign(new Error('Aborted'), { name: 'AbortError', code: 'ABORT_ERR' });
      if (fetchMode === 'refused') throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
      return { json: async () => [] };
    };
    let timeoutMissingCalls = 0;
    stopTimeout = startNativeIntegration({
      portFile: activeFile,
      parseSessionData: () => ({}),
      onStatus: () => {},
      onMissingDebugPort: () => { timeoutMissingCalls++; }
    });
    await stopTimeout.ready;
    fetchMode = 'abort';
    await stopTimeout.check();
    assert.equal(timeoutMissingCalls, 0, 'transient timeouts before connection must not trigger onMissingDebugPort');

    let readyCalls = 0, postReadyMissingCalls = 0;
    fetchMode = 'ok';
    stopReady = startNativeIntegration({
      portFile: activeFile,
      parseSessionData: () => ({}),
      onStatus: () => {},
      onDebugPortReady: () => { readyCalls++; },
      onMissingDebugPort: () => { postReadyMissingCalls++; }
    });
    await stopReady.ready;
    assert.equal(readyCalls, 1, 'successful /json/list poll should invoke onDebugPortReady');

    fetchMode = 'timeout';
    await stopReady.check();
    fetchMode = 'refused';
    await stopReady.check();
    assert.equal(postReadyMissingCalls, 0, 'subsequent timeout or ECONNREFUSED after debug port reached must not trigger onMissingDebugPort');
  } finally {
    await stopMissing?.();
    await stopTimeout?.();
    await stopReady?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('isSwarmTarget and startNativeIntegration localize Swarm plugin iframes and dispose cleanly', async () => {
  assert.equal(isSwarmTarget({ type: 'iframe', url: 'plugin://swarm--swarm_board-123/index.html' }), true);
  assert.equal(isSwarmTarget({ type: 'page', url: 'plugin://swarm--swarm_board-123/index.html' }), false);
  assert.equal(isSwarmTarget({ type: 'iframe', url: 'https://127.0.0.1:5000/c/a' }), false);
  const src = swarmI18nSource({ enabled: true, language: 'zh-CN' });
  assert.doesNotThrow(() => new Function(src));
  assert.ok(src.includes('"language":"zh-CN"'));

  const dir = mkdtempSync(join(tmpdir(), 'agy-swarm-i18n-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12345\n');
  const originalFetch = globalThis.fetch;
  const swarmClientCalls = [];
  let swarmClosed = false;
  globalThis.fetch = async () => ({
    json: async () => [
      { id: 'swarm-1', type: 'iframe', title: 'Swarm', url: 'plugin://swarm--swarm_board-abc/index.html', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/swarm-1' }
    ]
  });
  let stop;
  try {
    stop = startNativeIntegration({
      portFile,
      parseSessionData: () => ({}),
      onStatus: () => {},
      connect: async () => ({
        onEvent() {},
        socket: { addEventListener() {}, close() { swarmClosed = true; } },
        async send(method, params) {
          swarmClientCalls.push({ method, params });
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'swarm-script-1' };
          return { result: { value: { ready: true, lang: 'zh-CN' } } };
        }
      })
    });
    await stop.ready;
    assert.ok(swarmClientCalls.some(c => c.method === 'Runtime.evaluate' && String(c.params?.expression || '').includes('__agyLocalization')));
    const beforeStop = swarmClientCalls.length;
    await stop();
    assert.equal(swarmClosed, true);
    const cleanup = [];
    const context = {
      __agyLocalization: { dispose: () => cleanup.push(['i18n']) }
    };
    for (const { method, params } of swarmClientCalls.slice(beforeStop)) {
      if (method === 'Runtime.evaluate') runInNewContext(params.expression, context);
    }
    assert.deepEqual(cleanup, [['i18n']]);
    assert.ok(swarmClientCalls.some(c => c.method === 'Page.removeScriptToEvaluateOnNewDocument' && c.params?.identifier === 'swarm-script-1'));
  } finally {
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('isHubTarget matches Swarm/plugin views and multi-pane conversation routes while excluding unrelated localhost apps', () => {
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'http://127.0.0.1:54579/view/swarm%2Fswarm_board' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'http://127.0.0.1:54579/view/swarm/board' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'WYD-123', url: 'http://127.0.0.1:54579/c/conv-1+conv-2?focused=conv-2' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'http://127.0.0.1:54579/c/conv-1+_view:eyJ2Ijoic3dhcm0ifQ' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'http://127.0.0.1:54579/c/conv-1%2B_view%3AeyJ2Ijoic3dhcm0ifQ' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'http://127.0.0.1:54579/c/_view:eyJ2Ijoic3dhcm0ifQ' }), true);
  assert.equal(isHubTarget({ type: 'page', title: '', url: 'http://127.0.0.1:54579/c/_new' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Sidecars', url: 'http://127.0.0.1:54579/sidecars/swarm' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Plugins', url: 'http://127.0.0.1:54579/plugins/installed' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Battle', url: 'http://127.0.0.1:54579/battle/b-1' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Forked', url: 'http://127.0.0.1:54579/forked/src-1/dst-2' }), true);
  assert.equal(isHubTarget({ type: 'page', title: 'Feeds', url: 'http://127.0.0.1:54579/feeds' }), true);

  // Unrelated local dev servers & invalid paths remain rejected
  assert.equal(isHubTarget({ type: 'page', title: 'My Vite App', url: 'http://127.0.0.1:5173/' }), false);
  assert.equal(isHubTarget({ type: 'page', title: 'Antigravity Docs', url: 'https://127.0.0.1:1234/' }), false);
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'https://127.0.0.1:54579/c/bad!id' }), false);
  assert.equal(isHubTarget({ type: 'page', title: 'Swarm', url: 'https://example.com/view/swarm' }), false);
  assert.equal(isHubTarget({ type: 'iframe', title: 'Swarm', url: 'http://127.0.0.1:54579/view/swarm' }), false);
});

test('startNativeIntegration falls back safely when Swarm iframe is active on an untitled hub page, ignores non-Antigravity loopback dev servers, and reuses knownHubOrigins', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-swarm-fallback-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12345\n');
  const originalFetch = globalThis.fetch;
  let targets = [
    { id: 'vite-dev', type: 'page', title: 'Vite Dev App', url: 'http://127.0.0.1:5173/', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/vite-dev' },
    { id: 'hub-swarm', type: 'page', title: 'Swarm', url: 'http://127.0.0.1:54579/', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/hub-swarm' },
    { id: 'swarm-iframe', type: 'iframe', title: 'Swarm', url: 'plugin://swarm--swarm_board-54691/?conversationId=c1', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/swarm-iframe' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });
  const connectsByTarget = new Map();
  const injectedTargets = new Set();
  let stop;
  try {
    stop = startNativeIntegration({
      portFile,
      dataDir: dir,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => ['sampleNativeName'],
      connect: async wsUrl => {
        const targetId = wsUrl.split('/').pop();
        connectsByTarget.set(targetId, (connectsByTarget.get(targetId) || 0) + 1);
        return {
          onEvent() {},
          socket: { addEventListener() {}, close() {} },
          async send(method, params = {}) {
            if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: `frame-${targetId}` } } };
            if (method === 'Page.addScriptToEvaluateOnNewDocument') {
              injectedTargets.add(targetId);
              return { identifier: `script-${targetId}` };
            }
            if (method === 'Runtime.evaluate' && String(params.expression || '').includes('const isHub=')) {
              const ctx = targetId === 'vite-dev'
                ? { location: { origin: 'http://127.0.0.1:5173' }, navigator: { userAgent: 'Mozilla/5.0 Antigravity/2.43.1' }, document: { title: 'Vite Dev App' } }
                : { location: { origin: 'http://127.0.0.1:54579' }, navigator: { userAgent: 'Mozilla/5.0 Antigravity/2.43.1' }, document: { title: 'Swarm' }, createFileRoute() {}, __APP_CONFIG__: { productName: 'antigravity' } };
              const value = await runInNewContext(params.expression, ctx);
              return { result: { value } };
            }
            return { result: { value: { ready: true, lang: 'zh-CN' } } };
          }
        };
      }
    });
    await stop.ready;
    assert.equal(injectedTargets.has('hub-swarm'), true, 'Swarm 打开且主窗口标题/路径未命中常规正则时，应通过严格标记校验接入主窗口');
    assert.equal(injectedTargets.has('vite-dev'), false, '即便共享 Electron UA，本机非 Antigravity 开发页也不得被注入');
    assert.equal(connectsByTarget.get('vite-dev'), 1);

    // Next poll must NOT re-probe the rejected Vite target, and a second window on the verified hub origin should attach even after Swarm closes
    targets = [
      targets[0],
      targets[1],
      { id: 'hub-win-2', type: 'page', title: 'Loading', url: 'http://127.0.0.1:54579/', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/hub-win-2' }
    ];
    await stop.check();
    assert.equal(connectsByTarget.get('vite-dev'), 1, '已拒绝的非宿主页面在 URL/标题未变化时不重复探测');
    assert.equal(injectedTargets.has('hub-win-2'), true, '同一已验证 hub origin 上的新窗口或重载页应直接接入');
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});
