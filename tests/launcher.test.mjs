import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, utimesSync, symlinkSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { EventEmitter } from 'node:events';
import { pathToFileURL } from 'node:url';
import {
  injectDebugArg,
  removeDebugArg,
  resolveAntigravityExecutable,
  manualLaunchCommand,
  shouldPromptPostUpdate,
  shouldAutoRelaunchMac,
  maybeAutoRelaunchMac,
  recordDebugPortReady,
  scheduleRelaunchWithDebugPort,
  verifyRelaunchStarted,
  missingPortGraceElapsed,
  MISSING_DEBUG_PORT_GRACE_MS,
  CONFIRMED_MISSING_DEBUG_PORT_GRACE_MS,
  inspectMainProcessDebugFlag,
} from '../lib/launcher.mjs';
import { startSidecarWebUi, renderAuxPaneHtml } from '../lib/sidecar-ui.mjs';

test('injectDebugArg and removeDebugArg preserve user arguments and avoid duplicates', () => {
  assert.equal(injectDebugArg(''), '--remote-debugging-port=0');
  assert.equal(injectDebugArg('--wsl-distro=Ubuntu'), '--wsl-distro=Ubuntu --remote-debugging-port=0');
  assert.equal(injectDebugArg('--remote-debugging-port=9222'), '--remote-debugging-port=9222');
  assert.equal(removeDebugArg('--remote-debugging-port=0'), '');
  assert.equal(removeDebugArg('--wsl-distro=Ubuntu --remote-debugging-port=0 --flag'), '--wsl-distro=Ubuntu --flag');
  assert.equal(removeDebugArg('--remote-debugging-port=9222'), '--remote-debugging-port=9222');
});

test('macOS auto-relaunch guards respect opt-out, session identity, cooldown and the circuit breaker', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-launcher-mac-'));
  try {
    const home = join(root, 'home'), dataDir = join(root, 'data');
    mkdirSync(home, { recursive: true });

    // Auto-relaunch guards: disabled / non-interactive / same session / cooldown / 2x circuit breaker / reset
    const appBundle = join(root, 'Antigravity.app');
    const lsExe = join(appBundle, 'Contents', 'Resources', 'bin', 'language_server');
    mkdirSync(join(appBundle, 'Contents', 'Resources', 'bin'), { recursive: true });
    writeFileSync(lsExe, '');

    const now = 1_700_000_000_000;
    const baseEnv = { ANTIGRAVITY_AGENTAPI_EXE: lsExe, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5001' };
    assert.equal(shouldAutoRelaunchMac({ dataDir, platform: 'darwin', env: baseEnv, enabled: false, now }).reason, 'disabled');
    assert.equal(shouldAutoRelaunchMac({ dataDir, platform: 'win32', env: baseEnv, enabled: true, now }).reason, 'not-darwin');
    assert.equal(shouldAutoRelaunchMac({ dataDir, platform: 'darwin', env: {}, enabled: true, now }).reason, 'non-interactive');

    let launches = 0;
    const fakeRelaunch = () => { launches++; return { scheduled: true }; };
    const first = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: baseEnv, enabled: true, now, relaunch: fakeRelaunch });
    assert.equal(first.relaunched, true);
    assert.equal(launches, 1);

    // Same session blocked
    const sameSession = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: baseEnv, enabled: true, now: now + 5000, relaunch: fakeRelaunch });
    assert.equal(sameSession.relaunched, false);
    assert.equal(sameSession.reason, 'already-attempted-session');

    // New session within 120s cooldown blocked
    const cool = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5002' }, enabled: true, now: now + 30_000, relaunch: fakeRelaunch });
    assert.equal(cool.relaunched, false);
    assert.equal(cool.reason, 'cooldown');

    // Second consecutive attempt after cooldown succeeds, then 3rd trips circuit breaker
    const second = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5002' }, enabled: true, now: now + 130_000, relaunch: fakeRelaunch });
    assert.equal(second.relaunched, true);
    assert.equal(launches, 2);

    const tripped = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5003' }, enabled: true, now: now + 260_000, relaunch: fakeRelaunch });
    assert.equal(tripped.relaunched, false);
    assert.equal(tripped.reason, 'circuit-open');

    // Successful debug port connection resets circuit breaker
    recordDebugPortReady({ dataDir });
    const recovered = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5004' }, enabled: true, now: now + 390_000, relaunch: fakeRelaunch });
    assert.equal(recovered.relaunched, true);
    assert.equal(launches, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('executable discovery, post-update prompt guards, and relaunch scheduling prevent loops', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-relaunch-'));
  try {
    const exe = join(root, 'Applications', 'Antigravity.app');
    const lsExe = join(exe, 'Contents', 'Resources', 'app', 'resources', 'bin', 'language_server');
    mkdirSync(join(lsExe, '..'), { recursive: true });
    writeFileSync(lsExe, '');
    assert.equal(resolveAntigravityExecutable({ platform: 'darwin', env: { ANTIGRAVITY_AGENTAPI_EXE: lsExe }, home: root, execPath: '' }), exe);
    assert.equal(manualLaunchCommand({ platform: 'darwin', env: { ANTIGRAVITY_AGENTAPI_EXE: lsExe }, home: root, execPath: '' }), `open -n -a "${exe}" --args --remote-debugging-port=0`);

    const installDir = join(root, 'installed'), dataDir = join(root, 'data');
    mkdirSync(installDir, { recursive: true }); mkdirSync(dataDir, { recursive: true });
    const receipt = join(installDir, '.agy-install.json');
    writeFileSync(receipt, '{}');
    const now = Date.now();
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: {}, now }).reason, 'non-interactive');
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000', ELECTRON_OZONE_PLATFORM_HINT: 'headless' }, now }).reason, 'non-interactive');
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000' }, now }).reason, 'fresh-install');

    const oldDate = new Date(now - 5 * 60 * 1000);
    utimesSync(receipt, oldDate, oldDate);
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000' }, now }).prompt, true);

    const spawned = [];
    const res = scheduleRelaunchWithDebugPort({
      dataDir,
      home: root,
      platform: 'darwin',
      env: { ANTIGRAVITY_AGENTAPI_EXE: lsExe, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000', ELECTRON_RUN_AS_NODE: '1' },
      spawnProcess(cmd, args, opts) { spawned.push({ cmd, args, opts }); return { unref() {} }; }
    });
    assert.equal(res.scheduled, true);
    assert.equal(res.target, exe);
    assert.equal(spawned.length, 1);
    assert.equal(spawned[0].cmd, 'sh');
    assert.equal(spawned[0].opts.env.ELECTRON_RUN_AS_NODE, undefined);
    assert.equal(spawned[0].opts.env.ANTIGRAVITY_LS_ADDRESS, undefined);
    assert.equal(spawned[0].opts.env.AGY_RELAUNCH_TARGET, exe);
    assert.match(spawned[0].args[1], /open -n -a "\$target" --args --remote-debugging-port=0/);
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000' }, now: now + 1000 }).prompt, false);
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:6000' }, now: now + 1000 }).reason, 'cooldown');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS relaunch script uses staged graceful shutdown, monitors full Contents/ tree, scrubs env, and forces a new instance with -n', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-relaunch-mac-'));
  try {
    const appBundle = join(root, 'Antigravity.app');
    const binDir = join(appBundle, 'Contents', 'Resources', 'bin');
    mkdirSync(binDir, { recursive: true });
    const lsExe = join(binDir, 'language_server');
    writeFileSync(lsExe, '');

    const spawned = [];
    const res = scheduleRelaunchWithDebugPort({
      dataDir: join(root, 'data'),
      home: root,
      platform: 'darwin',
      env: {
        ANTIGRAVITY_AGENTAPI_EXE: lsExe,
        ELECTRON_RUN_AS_NODE: '1',
        NODE_USE_ENV_PROXY: '1',
        AGY_PROXY_URL: 'http://127.0.0.1:7890',
        AGY_RELAUNCH_STALE: '1',
        AGY_ONBOARDING_EMAIL: 'stale@example.com',
        AGY_TOOLS_VERSION: '2.17.0',
        USER_CUSTOM_KEEP: 'ok'
      },
      spawnProcess(cmd, args, opts) { spawned.push({ cmd, args, opts }); return { unref() {} }; }
    });

    assert.equal(res.scheduled, true);
    assert.equal(res.target, appBundle);
    assert.equal(spawned.length, 1);
    assert.equal(spawned[0].cmd, 'sh');
    assert.equal(spawned[0].args[0], '-c');
    assert.equal(spawned[0].opts.detached, true);
    assert.equal(spawned[0].opts.env.ELECTRON_RUN_AS_NODE, undefined);
    assert.equal(spawned[0].opts.env.NODE_USE_ENV_PROXY, undefined);
    assert.equal(spawned[0].opts.env.AGY_PROXY_URL, undefined);
    assert.equal(spawned[0].opts.env.AGY_RELAUNCH_STALE, undefined);
    assert.equal(spawned[0].opts.env.AGY_ONBOARDING_EMAIL, undefined);
    assert.equal(spawned[0].opts.env.AGY_TOOLS_VERSION, undefined);
    assert.equal(spawned[0].opts.env.USER_CUSTOM_KEEP, 'ok');
    assert.equal(spawned[0].opts.env.AGY_RELAUNCH_TARGET, appBundle);

    const script = spawned[0].args[1];
    assert.ok(script.includes("trap '' HUP TERM"));
    assert.ok(script.includes('/bin/ps -axww -o pid=,comm='));
    assert.ok(!script.includes('/bin/ps -axo'));
    assert.ok(!script.includes('pid=,args='));
    assert.ok(script.includes('tolower('));
    assert.match(script, /\(\n[\s\S]+\n\) <\/dev\/null >\/dev\/null 2>&1 &$/);
    assert.ok(script.includes('-v self="$$"'));
    assert.ok(script.includes('pid != self'));
    assert.ok(script.includes('main_pids=$(bundle_pids "$AGY_RELAUNCH_TARGET/Contents/MacOS/")'));
    assert.ok(script.includes('if [ -n "$main_pids" ]; then kill -TERM $main_pids >/dev/null 2>&1 || true; fi'));
    assert.ok(script.includes('$AGY_RELAUNCH_TARGET/Contents/'));
    assert.ok(script.includes('while [ $i -lt 40 ] && bundle_alive; do sleep 0.25;'));
    assert.ok(script.includes('sleep 1.0'));
    assert.ok(!script.includes('pgrep -f'));
    assert.ok(!script.includes('osascript'));
    assert.ok(script.includes('/usr/bin/open -n -a "$target" --args --remote-debugging-port=0 >/dev/null 2>&1'));
    assert.ok(!script.includes('--remote-debugging-port=0 >/dev/null 2>&1 &'));

    // sidecars/inspector/main.mjs 要等端口缺失持续到宽限期（未带调试参数确认后为短宽限，否则 30 秒）才冷启动重启，
    // 避免冷启动时端口尚未就绪就白重启一次，同时不让确认无调试参数的实例死等 30 秒。
    const mainSrc = readFileSync(join(process.cwd(), 'sidecars', 'inspector', 'main.mjs'), 'utf8');
    assert.match(mainSrc, /if \(!missingPortSince\) missingPortSince = now;/);
    assert.match(mainSrc, /inspectMainProcessDebugFlag\(\{\s*home:\s*paths\.home\s*\}\)/);
    assert.match(mainSrc, /if\s*\(current\.enabled\s*!==\s*false\s*&&\s*missingPortGraceElapsed\(\{\s*since:\s*missingPortSince,\s*now,\s*debugFlagState:\s*lastDebugFlagState\s*\}\)\)\s*\{[\s\S]*?relaunchCoordinator\.attemptMac/);
    assert.ok(!mainSrc.includes('missingPortPolls >= 2'), '旧的两次轮询阈值已移除');

    if (process.platform !== 'win32') {
      const check = spawnSync('sh', ['-n', '-c', script], { encoding: 'utf8' });
      assert.equal(check.status, 0, check.stderr);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Linux relaunch script protects against HUP/TERM and matches executable via ps/awk without pgrep -f', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-relaunch-linux-'));
  try {
    const exe = join(root, 'antigravity');
    writeFileSync(exe, '');
    const spawned = [];
    const res = scheduleRelaunchWithDebugPort({
      dataDir: join(root, 'data'),
      home: root,
      platform: 'linux',
      env: { APPIMAGE: exe, ELECTRON_RUN_AS_NODE: '1' },
      spawnProcess(cmd, args, opts) { spawned.push({ cmd, args, opts }); return { unref() {} }; }
    });
    assert.equal(res.scheduled, true);
    assert.equal(res.target, exe);
    const script = spawned[0].args[1];
    assert.ok(script.includes("trap '' HUP TERM"));
    assert.ok(script.includes('ps -eo args='));
    assert.ok(!script.includes('pgrep -f'));
    assert.ok(script.includes('--remote-debugging-port=0'));
    if (process.platform !== 'win32') {
      const check = spawnSync('sh', ['-n', '-c', script], { encoding: 'utf8' });
      assert.equal(check.status, 0, check.stderr);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Sidecar Aux Pane Web UI serves relaunch prompt copy, enforces token auth, and triggers relaunch', async () => {
  const freePort = await new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
  let relaunched = 0, savedEnabled = true;
  const close = await startSidecarWebUi({
    port: freePort,
    token: 'secret-token',
    version: '2.13.0',
    getStatus: async () => ({
      healthy: false,
      compatibilityError: 'Antigravity compatibility: um (missing)',
      clientVersion: '2.34.0',
      connected: true,
      enabled: savedEnabled,
      language: 'zh-CN'
    }),
    onRelaunch: async () => { relaunched++; return { scheduled: true }; },
    onSetSettings: async patch => { savedEnabled = Boolean(patch.enabled); return { enabled: savedEnabled }; }
  });
  try {
    const html = renderAuxPaneHtml({ version: '2.13.0', language: 'zh-CN' });
    assert.ok(html.includes('需要重启 Antigravity 以启用 agy-tools 插件'));
    assert.ok(html.includes('复制启动命令'));
    assert.equal(html.includes('检查插件更新'), false);
    assert.ok(html.includes('复制诊断信息'));
    assert.equal(html.includes('mac-auto-relaunch'), false);
    assert.ok(!html.includes('Antigravity (agy-tools).app'));
    assert.ok(html.includes('[hidden] { display: none !important; }'));
    assert.equal(html.includes('\u00b7'), false);
    const inlineScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
    assert.ok(inlineScript);
    new Function(inlineScript);

    assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/settings`, { method: 'POST', body: '{"enabled":false}' })).status, 401);
    const badSettings = await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: '{"other":1}'
    });
    assert.equal(badSettings.status, 400);
    const retiredSettings = await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: '{"macAutoRelaunch":false}'
    });
    assert.equal(retiredSettings.status, 400);
    const okSettings = await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: '{"enabled":false}'
    });
    assert.equal(okSettings.status, 200);
    assert.equal(savedEnabled, false);

    const unauth = await fetch(`http://127.0.0.1:${freePort}/api/status`);
    assert.equal(unauth.status, 401);

    const statusRes = await fetch(`http://127.0.0.1:${freePort}/api/status?token=secret-token`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.healthy, false);
    assert.equal(statusJson.version, '2.13.0');
    assert.equal(statusJson.compatibilityError, 'Antigravity compatibility: um (missing)');
    assert.equal(statusJson.clientVersion, '2.34.0');

    const badPost = await fetch(`http://127.0.0.1:${freePort}/api/relaunch`, { method: 'POST' });
    assert.equal(badPost.status, 401);
    assert.equal(relaunched, 0);

    const okPost = await fetch(`http://127.0.0.1:${freePort}/api/relaunch`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token' }
    });
    assert.equal(okPost.status, 200);
    assert.equal(relaunched, 1);
  } finally {
    await close();
  }
});

test('relaunch scripts escalate lingering POSIX processes to SIGKILL and resolve Linux symlinks', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-relaunch-harden-'));
  try {
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });

    // 1. Linux: symlink target resolves realpath, targets main Electron PID before helpers, escalates to SIGKILL
    const realExe = join(root, 'opt-antigravity');
    const symExe = join(root, 'bin-antigravity');
    writeFileSync(realExe, '');
    if (process.platform !== 'win32') symlinkSync(realExe, symExe);
    const linSpawned = [];
    const linRes = scheduleRelaunchWithDebugPort({
      dataDir,
      home: root,
      platform: 'linux',
      env: { APPIMAGE: process.platform !== 'win32' ? symExe : realExe },
      spawnProcess(cmd, args, opts) { linSpawned.push({ cmd, args, opts }); return { unref() {} }; }
    });
    assert.equal(linRes.scheduled, true);
    assert.equal(linSpawned[0].opts.env.AGY_RELAUNCH_REAL, realpathSync(realExe));
    const linScript = linSpawned[0].args[1];
    assert.ok(linScript.includes('index($0, " --type=") == 0 && index($0, " --import=") == 0'));
    assert.ok(linScript.includes('kill -KILL $rem_pids'));
    assert.ok(linScript.includes('unset AGY_RELAUNCH_TARGET AGY_RELAUNCH_REAL'));
    if (process.platform !== 'win32') {
      assert.equal(spawnSync('sh', ['-n', '-c', linScript], { encoding: 'utf8' }).status, 0);
    }

    // 2. macOS: signals main Electron process first, drains full Contents/ tree, escalates lingering processes to SIGKILL
    const macApp = join(root, 'Antigravity.app');
    mkdirSync(join(macApp, 'Contents', 'Resources', 'bin'), { recursive: true });
    const macLs = join(macApp, 'Contents', 'Resources', 'bin', 'language_server');
    writeFileSync(macLs, '');
    const macSpawned = [];
    scheduleRelaunchWithDebugPort({
      dataDir,
      home: root,
      platform: 'darwin',
      env: { ANTIGRAVITY_AGENTAPI_EXE: macLs },
      spawnProcess(cmd, args, opts) { macSpawned.push({ cmd, args, opts }); return { unref() {} }; }
    });
    const macScript = macSpawned[0].args[1];
    assert.ok(macScript.includes('kill -TERM $main_pids'));
    assert.ok(macScript.includes('kill -TERM $pids'));
    assert.ok(macScript.includes('kill -KILL $pids'));
    assert.ok(macScript.includes('$AGY_RELAUNCH_TARGET/Contents/'));
    assert.ok(macScript.includes('/usr/bin/open -n -a "$target" --args --remote-debugging-port=0'));
    if (process.platform !== 'win32') {
      assert.equal(spawnSync('sh', ['-n', '-c', macScript], { encoding: 'utf8' }).status, 0);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('recordDebugPortReady clears relaunch cooldown timestamps on success so reopening within 120s still auto-relaunches (Issue #64)', async () => {
  const { maybeAutoRelaunchMac, recordDebugPortReady } = await import('../lib/launcher.mjs');
  const root = mkdtempSync(join(tmpdir(), 'agy-cooldown-reset-64-'));
  try {
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });
    const macApp = join(root, 'Applications', 'Antigravity.app');
    mkdirSync(macApp, { recursive: true });

    let relaunches = 0;
    const fakeRelaunch = () => { relaunches++; return { scheduled: true }; };

    // 1. macAutoRelaunch triggers once, then succeeds (recordDebugPortReady clears cooldown)
    const r1 = maybeAutoRelaunchMac({
      dataDir, home: root, platform: 'darwin',
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51001' },
      enabled: true, now: 1_000_000, relaunch: fakeRelaunch
    });
    assert.equal(r1.relaunched, true);
    recordDebugPortReady({ dataDir });

    // Reopening 20 seconds later (< 120s cooldown) with a new LS address MUST still auto-relaunch!
    const r2 = maybeAutoRelaunchMac({
      dataDir, home: root, platform: 'darwin',
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51002' },
      enabled: true, now: 1_020_000, relaunch: fakeRelaunch
    });
    assert.equal(r2.relaunched, true);
    assert.equal(relaunches, 2);

    assert.equal(relaunches, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('cold-start coordinator schedules at most one macOS relaunch per session', async () => {
  const { createColdStartRelaunchCoordinator } = await import('../lib/launcher.mjs');
  const root = mkdtempSync(join(tmpdir(), 'agy-race-64-'));
  try {
    mkdirSync(join(root, 'Applications', 'Antigravity.app'), { recursive: true });
    const dataDir = join(root, 'd1');
    mkdirSync(dataDir, { recursive: true });
    let calls = 0;
    const coord = createColdStartRelaunchCoordinator({
      dataDir,
      home: root,
      platform: 'darwin',
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:53001' },
      now: () => 3_000_000,
      relaunch: () => { calls++; return { scheduled: true }; }
    });
    assert.equal(coord.isScheduled(), false);
    const first = coord.attemptMac({ enabled: true });
    assert.equal(first.relaunched, true);
    assert.equal(coord.isScheduled(), true);
    const second = coord.attemptMac({ enabled: true });
    assert.equal(second.relaunched, false);
    assert.equal(second.reason, 'already-attempted-session');
    assert.equal(calls, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('verifyRelaunchStarted fails immediately on ack.state === "failed" or ack.ok === false, cleans stale job, and clears lastRelaunchAt (PR #102)', async () => {
  const { verifyRelaunchStarted } = await import('../lib/launcher.mjs');
  const root = mkdtempSync(join(tmpdir(), 'agy-verify-failed-ack-'));
  try {
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });
    const stateFile = join(dataDir, 'relaunch-state.json');
    const jobPath = join(dataDir, 'relaunch-job.json');
    const ackPath = join(dataDir, 'relaunch-ack.json');
    const nonce1 = 'aaaa1111-bbbb-2222-cccc-3333dddd4444';

    // 1. ack.state === 'failed' with explicit reason fails immediately, deletes stale job, clears lastRelaunchAt without setting lastRelaunchBlockedAt
    writeFileSync(stateFile, JSON.stringify({ lastRelaunchAt: 1_760_000_000_000, keepField: 'ok' }));
    writeFileSync(jobPath, JSON.stringify({ format: 1, nonce: nonce1 }));
    writeFileSync(ackPath, JSON.stringify({ nonce: nonce1, pid: 77111, state: 'failed', reason: 'switch-cancelled', at: Date.now() }));
    const res1 = await verifyRelaunchStarted(
      { scheduled: true, jobPath, ackPath, nonce: nonce1, target: 'C:\\Antigravity.exe' },
      { dataDir, timeoutMs: 2000, pollIntervalMs: 20 }
    );
    assert.equal(res1.scheduled, false);
    assert.equal(res1.confirmed, false);
    assert.equal(res1.manualRestartRequired, true);
    assert.equal(res1.reason, 'switch-cancelled');
    assert.equal(res1.workerPid, 77111);
    assert.equal(existsSync(jobPath), false);
    const saved1 = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(saved1.lastRelaunchAt, 0);
    assert.equal(saved1.keepField, 'ok');
    assert.equal(saved1.lastRelaunchBlockedAt, undefined);

    // 2. ack.ok === false (e.g. elevated-process-running) also fails immediately
    const nonce2 = 'bbbb2222-cccc-3333-dddd-4444eeee5555';
    writeFileSync(stateFile, JSON.stringify({ lastRelaunchAt: 1_760_000_100_000 }));
    writeFileSync(jobPath, JSON.stringify({ format: 1, nonce: nonce2 }));
    writeFileSync(ackPath, JSON.stringify({ nonce: nonce2, pid: 77222, state: 'launched', ok: false, reason: 'elevated-process-running', at: Date.now() }));
    const res2 = await verifyRelaunchStarted(
      { scheduled: true, jobPath, ackPath, nonce: nonce2, target: 'C:\\Antigravity.exe' },
      { dataDir, timeoutMs: 2000, pollIntervalMs: 20 }
    );
    assert.equal(res2.scheduled, false);
    assert.equal(res2.confirmed, false);
    assert.equal(res2.manualRestartRequired, true);
    assert.equal(res2.reason, 'elevated-process-running');
    assert.equal(existsSync(jobPath), false);
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).lastRelaunchAt, 0);

    // 3. ack.state === 'failed' without reason defaults to 'relaunch-failed'
    const nonce3 = 'cccc3333-dddd-4444-eeee-5555ffff6666';
    writeFileSync(jobPath, JSON.stringify({ format: 1, nonce: nonce3 }));
    writeFileSync(ackPath, JSON.stringify({ nonce: nonce3, pid: 77333, state: 'failed', at: Date.now() }));
    const res3 = await verifyRelaunchStarted(
      { scheduled: true, jobPath, ackPath, nonce: nonce3, target: 'C:\\Antigravity.exe' },
      { dataDir, timeoutMs: 2000, pollIntervalMs: 20 }
    );
    assert.equal(res3.scheduled, false);
    assert.equal(res3.confirmed, false);
    assert.equal(res3.manualRestartRequired, true);
    assert.equal(res3.reason, 'relaunch-failed');
    assert.equal(existsSync(jobPath), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Issue #146: startSidecarWebUi fails closed with 401 when token is empty or whitespace while keeping /preload.js readable', async () => {
  for (const emptyToken of ['', '   ']) {
    const freePort = await new Promise((resolve, reject) => {
      const s = createServer();
      s.once('error', reject);
      s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
    });
    let sideEffects = 0;
    const close = await startSidecarWebUi({
      port: freePort,
      token: emptyToken,
      version: '2.17.2',
      getStatus: async () => ({ healthy: true, enabled: true, language: 'en' }),
      onSetSettings: async () => { sideEffects++; return { enabled: false }; },
      onRelaunch: async () => { sideEffects++; return { scheduled: true }; }
    });
    try {
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/preload.js`)).status, 200);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/status`)).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/status?token=`)).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-sidecar-token': '' },
        body: JSON.stringify({ enabled: false })
      })).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/relaunch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      })).status, 401);
      assert.equal(sideEffects, 0);
    } finally {
      await close();
    }
  }
});

test('Issues #444 & #453: inspector sidecar timestamps status logs and skips auto-relaunch when enabled is false', () => {
  const mainSrc = readFileSync(join(process.cwd(), 'sidecars', 'inspector', 'main.mjs'), 'utf8');
  assert.match(mainSrc, /onStatus:\s*message\s*=>\s*console\.log\(`\[\$\{new Date\(\)\.toISOString\(\)\}\] \$\{message\}`\)/);
    assert.match(mainSrc, /onMissingDebugPort\(\) \{\s*if \(everConnectedDebugPort\) return;\s*const current = settings\.get\(\);\s*if \(current\.enabled === false\) return;\s*missingPortPolls\+\+;/);
});

test('端口缺失要持续到宽限期（30 秒）才判定为没有调试参数；已确认主进程无调试参数时缩短至 1.5 秒', () => {
  assert.equal(MISSING_DEBUG_PORT_GRACE_MS, 30_000);
  assert.equal(CONFIRMED_MISSING_DEBUG_PORT_GRACE_MS, 1_500);
  assert.equal(missingPortGraceElapsed({ since: 0 }), false, '还没开始计时');
  const start = 1_000_000;
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 4_000 }), false, '一次轮询不算缺失');
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 29_999 }), false);
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 30_000 }), true);
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 1_499, debugFlagState: 'absent' }), false, '确认无调试参数后仍需短复核');
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 1_500, debugFlagState: 'absent' }), true, '确认无调试参数后 1.5 秒即可重启');
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 10_000, debugFlagState: 'present' }), false, '主进程已带调试参数时保持 30 秒宽限');
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 4_000, graceMs: 4_000 }), true, '阈值可覆盖');
  assert.equal(missingPortGraceElapsed({ since: start, now: start + 4_000, graceMs: -1 }), true, '非法阈值按 0 处理');
});

test('inspectMainProcessDebugFlag 仅按 macOS 主进程路径前缀精确判定是否带调试参数', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-flag-check-'));
  try {
    const appDir = join(root, 'Applications', 'Antigravity.app');
    mkdirSync(join(appDir, 'Contents', 'MacOS'), { recursive: true });
    const env = { ANTIGRAVITY_AGENTAPI_EXE: join(appDir, 'Contents', 'Resources', 'bin', 'language_server') };

    assert.equal(inspectMainProcessDebugFlag({
      platform: 'darwin', home: root, env,
      listProcesses: () => [
        `zsh -c "echo ${appDir}/Contents/MacOS/Antigravity --remote-debugging-port=0"`,
        `${appDir}/Contents/MacOS/Antigravity`
      ].join('\n')
    }), 'absent', '忽略包含路径字符串的普通 shell 命令，仅判定主进程本身');

    assert.equal(inspectMainProcessDebugFlag({
      platform: 'darwin', home: root, env,
      listProcesses: () => [
        `${appDir}/Contents/MacOS/Antigravity`,
        `${appDir}/Contents/MacOS/Antigravity --remote-debugging-port=0`
      ].join('\n')
    }), 'present', '任一主进程带有调试参数时返回 present，避免误重启');

    assert.equal(inspectMainProcessDebugFlag({
      platform: 'darwin', home: root, env,
      listProcesses: () => `${appDir}/Contents/Frameworks/Antigravity Helper.app/Contents/MacOS/Antigravity Helper`
    }), 'unknown', '仅有 Helper 未见主进程时返回 unknown');

    assert.equal(inspectMainProcessDebugFlag({
      platform: 'darwin', home: root, env,
      listProcesses: () => { throw new Error('ps unavailable'); }
    }), 'unknown', 'ps 失败时安全回退 unknown');

    assert.equal(inspectMainProcessDebugFlag({
      platform: 'linux', home: root, env,
      listProcesses: () => ''
    }), 'unknown', '非 macOS 返回 unknown');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
