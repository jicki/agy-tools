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
  patchDesktopEntry,
  unpatchDesktopEntry,
  configureLaunchers,
  restoreLaunchers,
  resolveAntigravityExecutable,
  resolveMacSourceApp,
  manualLaunchCommand,
  shouldPromptPostUpdate,
  shouldAutoRelaunchMac,
  maybeAutoRelaunchMac,
  recordDebugPortReady,
  scheduleRelaunchWithDebugPort,
  verifyRelaunchStarted,
  isRemoteSshEnvironment,
  MAC_DIRECT_LAUNCHER_BUNDLE_ID,
  MAC_DIRECT_LAUNCHER_NAME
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

test('Linux desktop launcher override patches and restores cleanly in sandbox', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-launcher-linux-'));
  try {
    const home = join(root, 'home'), dataDir = join(root, 'data'), sysApps = join(root, 'sys-apps');
    mkdirSync(sysApps, { recursive: true });
    writeFileSync(join(sysApps, 'antigravity.desktop'), '[Desktop Entry]\nName=Antigravity\nExec=/opt/Antigravity/antigravity %U\nType=Application\n');
    const created = configureLaunchers({ home, dataDir, platform: 'linux', sandbox: true, systemApplicationsDir: sysApps });
    const userFile = join(home, '.local', 'share', 'applications', 'antigravity.desktop');
    assert.equal(created.updated.length, 1);
    assert.equal(created.macApp, undefined);
    assert.equal(created.iconConfigured, undefined);
    assert.equal(existsSync(join(home, 'Applications', 'Antigravity (Powertools).app')), false);
    assert.match(readFileSync(userFile, 'utf8'), /Exec=\/opt\/Antigravity\/antigravity --remote-debugging-port=0 %U/);

    const restored = restoreLaunchers({ home, dataDir, platform: 'linux', sandbox: true });
    assert.equal(restored.restored.length, 1);
    assert.equal(existsSync(userFile), false);

    mkdirSync(join(home, '.local', 'share', 'applications'), { recursive: true });
    writeFileSync(userFile, '[Desktop Entry]\nExec="/opt/Antigravity App/antigravity" --ozone-platform=wayland %U\n');
    configureLaunchers({ home, dataDir, platform: 'linux', sandbox: true });
    assert.match(readFileSync(userFile, 'utf8'), /Exec="\/opt\/Antigravity App\/antigravity" --remote-debugging-port=0 --ozone-platform=wayland %U/);
    restoreLaunchers({ home, dataDir, platform: 'linux', sandbox: true });
    assert.equal(readFileSync(userFile, 'utf8'), '[Desktop Entry]\nExec="/opt/Antigravity App/antigravity" --ozone-platform=wayland %U\n');
    assert.equal(patchDesktopEntry('[Desktop Entry]\nExec=/usr/bin/firefox %u\n').changed, false);
    assert.equal(unpatchDesktopEntry('[Desktop Entry]\nExec=/usr/bin/firefox %u\n').changed, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS removes legacy duplicate launcher app, auto-relaunches with circuit breaker, and respects opt-out', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-launcher-mac-'));
  try {
    const home = join(root, 'home'), dataDir = join(root, 'data');
    const legacyApp = join(home, 'Applications', 'Antigravity (Powertools).app');
    mkdirSync(join(legacyApp, 'Contents', 'MacOS'), { recursive: true });
    writeFileSync(join(legacyApp, 'Contents', 'MacOS', 'launcher'), '#!/bin/sh\n', 'utf8');
    writeFileSync(join(legacyApp, 'Contents', 'Info.plist'), `<key>CFBundleIdentifier</key><string>${MAC_DIRECT_LAUNCHER_BUNDLE_ID}</string>`);

    // configureLaunchers on macOS no longer creates a duplicate .app and cleans up legacy ones
    const res = configureLaunchers({ home, dataDir, platform: 'darwin', sandbox: true });
    assert.deepEqual(res.updated, []);
    assert.deepEqual(res.removedLegacyMacApps, [legacyApp]);
    assert.equal(existsSync(legacyApp), false);

    // Second run stays clean without creating any wrapper app
    const res2 = configureLaunchers({ home, dataDir, platform: 'darwin', sandbox: true });
    assert.deepEqual(res2.removedLegacyMacApps, []);
    assert.equal(existsSync(legacyApp), false);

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

test('macOS configure and restore only remove owned launcher bundles directly in Applications', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-launcher-ownership-'));
  try {
    for (const operation of [configureLaunchers, restoreLaunchers]) {
      const home = join(root, operation.name);
      const dataDir = join(home, 'data');
      const apps = join(home, 'Applications');
      const owned = join(apps, MAC_DIRECT_LAUNCHER_NAME);
      const outside = join(home, 'Documents', MAC_DIRECT_LAUNCHER_NAME);
      const nested = join(apps, 'backups', MAC_DIRECT_LAUNCHER_NAME);
      const otherApp = join(apps, 'Other.app');
      const directory = join(home, 'Documents', 'files');
      const linkedDir = join(apps, 'linked');
      for (const path of [owned, outside, nested, otherApp]) {
        mkdirSync(join(path, 'Contents', 'Resources'), { recursive: true });
        writeFileSync(join(path, 'Contents', 'Resources', '.agy-powertools-launcher'), MAC_DIRECT_LAUNCHER_BUNDLE_ID);
      }
      mkdirSync(directory);
      symlinkSync(join(home, 'Documents'), linkedDir, 'junction');
      mkdirSync(dataDir);
      const stateFile = join(dataDir, 'launcher-state.json');
      const survivors = [outside, nested, otherApp, directory, linkedDir, join(linkedDir, MAC_DIRECT_LAUNCHER_NAME)];
      const writeState = () => writeFileSync(stateFile, JSON.stringify({ macApps: [null, 42, ...survivors], macDirectLauncherAppPath: outside }));
      const run = () => (operation({ home, dataDir, platform: 'darwin', sandbox: true }));
      writeState();
      const result = run();
      assert.deepEqual(result.removedLegacyMacApps ?? result.restored, [owned]);
      assert.equal(existsSync(owned), false);
      for (const path of survivors) assert.equal(existsSync(path), true, path);

      writeState();
      symlinkSync(outside, owned, 'junction');
      const linked = run();
      assert.deepEqual(linked.removedLegacyMacApps ?? linked.restored, []);
      assert.equal(existsSync(owned), true);
      assert.equal(existsSync(outside), true);

      rmSync(owned, { recursive: true });
      mkdirSync(owned);
      writeState();
      const unowned = run();
      assert.deepEqual(unowned.removedLegacyMacApps ?? unowned.restored, []);
      assert.equal(existsSync(owned), true);
    }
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
    assert.match(spawned[0].args[1], /open -a "\$target" --args --remote-debugging-port=0/);
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000' }, now: now + 1000 }).prompt, false);
    assert.equal(shouldPromptPostUpdate({ dataDir, installDir, env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:6000' }, now: now + 1000 }).reason, 'cooldown');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS relaunch script uses staged graceful shutdown, monitors full Contents/ tree, scrubs env, and omits -n (Issue #128)', () => {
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
        AGY_POWERTOOLS_VERSION: '2.17.0',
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
    assert.equal(spawned[0].opts.env.AGY_POWERTOOLS_VERSION, undefined);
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
    assert.ok(!script.includes('/usr/bin/open -n'));
    assert.ok(script.includes('/usr/bin/open -a "$target" --args --remote-debugging-port=0 >/dev/null 2>&1'));
    assert.ok(!script.includes('--remote-debugging-port=0 >/dev/null 2>&1 &'));

    // Verify sidecars/inspector/main.mjs waits until missingPortPolls >= 2 before cold-start macAutoRelaunch
    const mainSrc = readFileSync(join(process.cwd(), 'sidecars', 'inspector', 'main.mjs'), 'utf8');
    assert.match(mainSrc, /if\s*\(current\.enabled\s*!==\s*false\s*&&\s*missingPortPolls\s*>=\s*2\)\s*\{[\s\S]*?relaunchCoordinator\.attemptMac/);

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
    assert.ok(html.includes('需要重启 Antigravity 以启用 Powertools 插件'));
    assert.ok(html.includes('复制启动命令'));
    assert.equal(html.includes('检查插件更新'), false);
    assert.ok(html.includes('复制诊断信息'));
    assert.equal(html.includes('mac-auto-relaunch'), false);
    assert.ok(!html.includes('Antigravity (Powertools).app'));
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

test('isRemoteSshEnvironment detects headless SSH remote hosts without false positives on local desktop', () => {
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { SSH_CONNECTION: '1.2.3.4 22', ANTIGRAVITY_VSCODE_HOST: '1' } }), true);
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { ANTIGRAVITY_VSCODE_HOST: '1' } }), true);
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { SSH_CONNECTION: '1.2.3.4 22', DISPLAY: ':0' } }), false);
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { WAYLAND_DISPLAY: 'wayland-0' } }), false);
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
    assert.ok(!macScript.includes('/usr/bin/open -n'));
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

test('scripts/launch-macos.mjs builds the open plan, scrubs sidecar env, and keeps the debug flag', async () => {
  const {
    buildMacDirectLaunchPlan,
    launchMacDirect,
    sanitizeLaunchPlanForOutput,
    parseMacLaunchCliArgs
  } = await import('../scripts/launch-macos.mjs');
  const root = mkdtempSync(join(tmpdir(), 'agy-mac-direct-'));
  try {
    const home = join(root, 'home');
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });
    const app = '/Applications/Antigravity.app';

    const plan = buildMacDirectLaunchPlan({
      platform: 'darwin',
      home,
      dataDir,
      sourceApp: app,
      env: {
        HTTPS_PROXY: 'http://user-corp-proxy:8080',
        ELECTRON_RUN_AS_NODE: '1',
        NODE_OPTIONS: '--inspect',
        NODE_USE_ENV_PROXY: '1',
        ANTIGRAVITY_SIDECAR_TOKEN: 'secret-tok',
        ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000',
        GITHUB_TOKEN: 'ghp_must_not_leak'
      },
      extraArgs: ['-psn_0_123456', '/Users/dev/project']
    });
    assert.equal(plan.command, '/usr/bin/open');
    assert.deepEqual(plan.appArgs, ['--remote-debugging-port=0', '/Users/dev/project']);
    assert.deepEqual(plan.primaryArgs, ['-a', app, '--args', '--remote-debugging-port=0', '/Users/dev/project']);
    // 用户自己的系统代理环境变量保持原样，只清理 Electron / sidecar 相关变量。
    assert.equal(plan.env.HTTPS_PROXY, 'http://user-corp-proxy:8080');
    assert.equal(plan.env.ELECTRON_RUN_AS_NODE, undefined);
    assert.equal(plan.env.NODE_OPTIONS, undefined);
    assert.equal(plan.env.NODE_USE_ENV_PROXY, undefined);
    assert.equal(plan.env.ANTIGRAVITY_SIDECAR_TOKEN, undefined);
    assert.equal(plan.env.ANTIGRAVITY_LS_ADDRESS, undefined);

    const safeOut = sanitizeLaunchPlanForOutput(plan);
    assert.equal(JSON.stringify(safeOut).includes('ghp_must_not_leak'), false);
    assert.deepEqual(safeOut.primaryArgs, plan.primaryArgs);

    const newInstancePlan = buildMacDirectLaunchPlan({ platform: 'darwin', home, dataDir, sourceApp: app, newInstance: true, env: {} });
    assert.deepEqual(newInstancePlan.primaryArgs, ['-n', '-a', app, '--args', '--remote-debugging-port=0']);

    let dryCalls = 0;
    const dryRes = launchMacDirect({
      platform: 'darwin', home, dataDir, sourceApp: app, dryRun: true, env: {},
      run: () => { dryCalls++; return { status: 0 }; }
    });
    assert.equal(dryRes.ok, true);
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.launched, false);
    assert.equal(dryCalls, 0);

    const calls = [];
    const res = launchMacDirect({
      platform: 'darwin', home, dataDir, sourceApp: app, env: {},
      run(cmd, args, opts) { calls.push({ cmd, args, opts }); return { status: 0 }; }
    });
    assert.equal(res.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].cmd, '/usr/bin/open');

    assert.throws(() => buildMacDirectLaunchPlan({ platform: 'linux', home, dataDir, sourceApp: app }), /requires macOS/);
    assert.throws(() => buildMacDirectLaunchPlan({ platform: 'darwin', home, dataDir, resolveApp: () => '' }), /not found/);
    assert.throws(
      () => buildMacDirectLaunchPlan({ platform: 'darwin', home, dataDir, resolveApp: () => join(home, 'Applications', 'Antigravity (Powertools).app') }),
      /not found/
    );
    assert.throws(
      () => launchMacDirect({ platform: 'darwin', home, dataDir, sourceApp: app, env: {}, run: () => ({ status: 1, stderr: 'LSOpenURLsWithRole failed' }) }),
      /LSOpenURLsWithRole failed/
    );

    const parsedCli = parseMacLaunchCliArgs(['--dry-run', '--json', '--data-dir', '/tmp/d', '-psn_0_999', '--', '--verbose', '/tmp/proj']);
    assert.deepEqual(parsedCli, {
      dryRun: true,
      json: true,
      newInstance: false,
      help: false,
      dataDir: '/tmp/d',
      extraArgs: ['--verbose', '/tmp/proj']
    });
    assert.throws(() => parseMacLaunchCliArgs(['--unknown-flag']), /Unknown option/);

    const cliHelp = spawnSync(process.execPath, [join('scripts', 'launch-macos.mjs'), '--help'], { encoding: 'utf8' });
    assert.equal(cliHelp.status, 0, cliHelp.stderr);
    assert.match(cliHelp.stdout, /Usage: node launch-macos\.mjs/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS direct launcher skips the Electron Helper and repairs an existing wrapper (Issue #126)', async () => {
  const { createMacDirectLauncher } = await import('../lib/launcher.mjs');
  const home = mkdtempSync(join(tmpdir(), 'agy-mac-launcher-helper-'));
  try {
    const dataDir = join(home, 'data');
    const sourceApp = join(home, 'Applications', "Antigravity's Build.app");
    const helper = join(sourceApp, 'Contents', 'Frameworks', 'Antigravity Helper.app', 'Contents', 'MacOS', 'Antigravity Helper');
    mkdirSync(sourceApp, { recursive: true });
    const options = { home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: helper, macSourceApp: sourceApp };
    const created = createMacDirectLauncher({ ...options, nodePath: helper });
    const launcher = join(created.appPath, 'Contents', 'MacOS', 'launcher');
    const fixed = readFileSync(launcher, 'utf8');
    assert.match(fixed, /^RECORDED_NODE=''$/m);

    const escapedHelper = helper.replaceAll("'", "'\\''");
    const legacy = fixed.replace("RECORDED_NODE=''", `RECORDED_NODE='${escapedHelper}'`);
    writeFileSync(launcher, legacy);
    const repaired = configureLaunchers(options);
    assert.deepEqual(repaired.updated, [created.appPath]);
    assert.equal(repaired.preservedMacDirectLauncher, true);
    assert.equal(readFileSync(launcher, 'utf8'), fixed);
    assert.deepEqual(configureLaunchers(options).updated, []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('macOS opt-in direct launcher .app API creates, inspects, reveals, preserves/refreshes icon on upgrade, and cleans up on remove/uninstall (Issues #87 & #101)', async () => {
  const {
    MAC_DIRECT_LAUNCHER_BUNDLE_ID,
    macDirectLauncherPath,
    inspectMacDirectLauncher,
    createMacDirectLauncher,
    removeMacDirectLauncher,
    revealMacDirectLauncher
  } = await import('../lib/launcher.mjs');
  const root = mkdtempSync(join(tmpdir(), 'agy-mac-optin-app-'));
  try {
    const home = join(root, 'home');
    const dataDir = join(root, 'data');
    const pluginDir = join(home, '.gemini', 'config', 'plugins', 'agy-powertools');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(join(pluginDir, 'scripts'), { recursive: true });

    // Non-darwin checks
    const winInspect = inspectMacDirectLauncher({ home, dataDir, platform: 'win32' });
    assert.equal(winInspect.supported, false);
    assert.equal(winInspect.exists, false);
    assert.throws(() => createMacDirectLauncher({ home, dataDir, platform: 'win32' }), /only supported on macOS/);
    assert.throws(() => removeMacDirectLauncher({ home, dataDir, platform: 'win32' }), /only supported on macOS/);
    assert.equal(revealMacDirectLauncher({ home, platform: 'win32' }).reason, 'not-darwin');

    // Missing Antigravity.app fails clearly
    assert.throws(
      () => createMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '' }),
      /not found/
    );

    // Seed fake Antigravity.app with Info.plist and .icns icon
    const sourceApp = join(home, 'Applications', 'Antigravity.app');
    const sourceRes = join(sourceApp, 'Contents', 'Resources');
    mkdirSync(sourceRes, { recursive: true });
    writeFileSync(join(sourceApp, 'Contents', 'Info.plist'), '<plist><dict><key>CFBundleIconFile</key><string>Antigravity</string></dict></plist>', 'utf8');
    const sourceIcon = join(sourceRes, 'Antigravity.icns');
    writeFileSync(sourceIcon, Buffer.from('ICNS_V1_DATA'));

    // Seed pre-existing fields in launcher-state.json to verify preservation
    const stateFile = join(dataDir, 'launcher-state.json');
    writeFileSync(stateFile, JSON.stringify({ shortcuts: ['keep-me'], desktopEntries: [], customFlag: 42 }), 'utf8');

    const expectedAppPath = macDirectLauncherPath({ home });
    assert.equal(expectedAppPath, join(home, 'Applications', 'Antigravity (Powertools).app'));

    const before = inspectMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '' });
    assert.equal(before.supported, true);
    assert.equal(before.exists, false);
    assert.equal(before.optIn, false);
    assert.equal(before.sourceApp, sourceApp);
    assert.equal(before.iconUpToDate, false);
    assert.equal(before.cliCommand, 'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"');

    // Create opt-in launcher .app
    const createCmds = [];
    const created = createMacDirectLauncher({
      home,
      dataDir,
      pluginDir,
      nodePath: '/opt/custom/bin/node',
      platform: 'darwin',
      sandbox: true,
      env: {},
      execPath: '',
      runCommand: (cmd, args) => { createCmds.push({ cmd, args }); return { status: 0 }; }
    });
    assert.equal(created.ok, true);
    assert.equal(created.exists, true);
    assert.equal(created.optIn, true);
    assert.equal(created.appPath, expectedAppPath);
    assert.equal(created.iconConfigured, true);
    assert.equal(created.iconUpToDate, true);

    // Verify Info.plist, LSUIElement, marker, icon.icns, and shell launcher script
    const plist = readFileSync(join(expectedAppPath, 'Contents', 'Info.plist'), 'utf8');
    assert.ok(plist.includes('<key>CFBundleExecutable</key>\n  <string>launcher</string>'));
    assert.ok(plist.includes(`<string>${MAC_DIRECT_LAUNCHER_BUNDLE_ID}</string>`));
    assert.ok(plist.includes('<key>CFBundleName</key>\n  <string>Antigravity (Powertools)</string>'));
    assert.ok(plist.includes('<key>CFBundleDisplayName</key>\n  <string>Antigravity (Powertools)</string>'));
    assert.ok(plist.includes('<key>CFBundlePackageType</key>\n  <string>APPL</string>'));
    assert.ok(plist.includes('<key>CFBundleIconFile</key>\n  <string>icon</string>'));
    assert.ok(plist.includes('<key>LSUIElement</key>\n  <true/>'));

    const marker = readFileSync(join(expectedAppPath, 'Contents', 'Resources', '.agy-powertools-launcher'), 'utf8').trim();
    assert.equal(marker, MAC_DIRECT_LAUNCHER_BUNDLE_ID);
    assert.deepEqual(readFileSync(join(expectedAppPath, 'Contents', 'Resources', 'icon.icns')), Buffer.from('ICNS_V1_DATA'));

    const launcherScript = readFileSync(join(expectedAppPath, 'Contents', 'MacOS', 'launcher'), 'utf8');
    assert.ok(launcherScript.startsWith('#!/bin/sh\n'));
    assert.equal(launcherScript.includes('\r\n'), false);
    assert.ok(launcherScript.includes("RECORDED_NODE='/opt/custom/bin/node'"));
    const idxRecorded = launcherScript.indexOf('"$RECORDED_NODE"');
    const idxAgyNode = launcherScript.indexOf('"$HOME/Library/Application Support/Antigravity/bin/agy-node"');
    const idxBrew = launcherScript.indexOf('"/opt/homebrew/bin/node"');
    const idxUsrLocal = launcherScript.indexOf('"/usr/local/bin/node"');
    const idxCmdV = launcherScript.indexOf('command -v node');
    assert.ok(idxRecorded > 0 && idxRecorded < idxAgyNode && idxAgyNode < idxBrew && idxBrew < idxUsrLocal && idxUsrLocal < idxCmdV);
    assert.ok(launcherScript.includes('exec "$NODE_BIN" "$LAUNCH_SCRIPT" "$@"'));
    assert.ok(launcherScript.includes('exec /usr/bin/open -a "$SOURCE_APP"'));
    if (process.platform !== 'win32') {
      const shCheck = spawnSync('sh', ['-n', join(expectedAppPath, 'Contents', 'MacOS', 'launcher')], { encoding: 'utf8' });
      assert.equal(shCheck.status, 0, shCheck.stderr);
    }

    // Verify lsregister -f and mdimport were invoked
    assert.equal(createCmds.some(c => c.cmd.endsWith('lsregister') && c.args[0] === '-f' && c.args[1] === expectedAppPath), true);
    assert.equal(createCmds.some(c => c.cmd === '/usr/bin/mdimport' && c.args[0] === expectedAppPath), true);

    // Verify launcher-state.json preserved unrelated fields and recorded opt-in + icon signature
    const stateAfterCreate = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(stateAfterCreate.macDirectLauncherOptIn, true);
    assert.equal(stateAfterCreate.macDirectLauncherAppPath, expectedAppPath);
    assert.ok(stateAfterCreate.macDirectLauncherIconSig);
    assert.deepEqual(stateAfterCreate.shortcuts, ['keep-me']);
    assert.equal(stateAfterCreate.customFlag, 42);

    const inspected = inspectMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '' });
    assert.equal(inspected.exists, true);
    assert.equal(inspected.optIn, true);
    assert.equal(inspected.iconUpToDate, true);

    // Reveal calls /usr/bin/open -R
    const revealCmds = [];
    const revealed = revealMacDirectLauncher({
      home,
      platform: 'darwin',
      runCommand: (cmd, args) => { revealCmds.push({ cmd, args }); return { status: 0 }; }
    });
    assert.equal(revealed.ok, true);
    assert.equal(revealed.revealed, true);
    assert.deepEqual(revealCmds, [{ cmd: '/usr/bin/open', args: ['-R', expectedAppPath] }]);

    // configureLaunchers preserves opted-in .app without refreshing when icon unchanged
    const cfgCmds1 = [];
    const cfg1 = configureLaunchers({
      home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '',
      runCommand: (cmd, args) => { cfgCmds1.push({ cmd, args }); return { status: 0 }; }
    });
    assert.deepEqual(cfg1.removedLegacyMacApps, []);
    assert.equal(cfg1.preservedMacDirectLauncher, true);
    assert.equal(cfg1.iconRefreshed, false);
    assert.equal(existsSync(expectedAppPath), true);
    assert.equal(cfgCmds1.length, 0);

    // Updating Antigravity.app icon causes inspect -> iconUpToDate: false and configureLaunchers -> silent icon refresh + lsregister -f
    writeFileSync(sourceIcon, Buffer.from('ICNS_V2_UPDATED_LONGER_PAYLOAD'));
    const future = new Date(Date.now() + 5000);
    utimesSync(sourceIcon, future, future);
    assert.equal(inspectMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '' }).iconUpToDate, false);

    const cfgCmds2 = [];
    const cfg2 = configureLaunchers({
      home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '',
      runCommand: (cmd, args) => { cfgCmds2.push({ cmd, args }); return { status: 0 }; }
    });
    assert.equal(cfg2.preservedMacDirectLauncher, true);
    assert.equal(cfg2.iconRefreshed, true);
    assert.deepEqual(readFileSync(join(expectedAppPath, 'Contents', 'Resources', 'icon.icns')), Buffer.from('ICNS_V2_UPDATED_LONGER_PAYLOAD'));
    assert.equal(cfgCmds2.some(c => c.cmd.endsWith('lsregister') && c.args[0] === '-f' && c.args[1] === expectedAppPath), true);
    assert.equal(inspectMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '' }).iconUpToDate, true);

    // removeMacDirectLauncher runs lsregister -u, deletes .app, clears opt-in while preserving other state
    const removeCmds = [];
    const removed = removeMacDirectLauncher({
      home, dataDir, platform: 'darwin', sandbox: true,
      runCommand: (cmd, args) => { removeCmds.push({ cmd, args }); return { status: 0 }; }
    });
    assert.equal(removed.ok, true);
    assert.equal(removed.removed, true);
    assert.equal(existsSync(expectedAppPath), false);
    assert.equal(removeCmds.some(c => c.cmd.endsWith('lsregister') && c.args[0] === '-u' && c.args[1] === expectedAppPath), true);
    const stateAfterRemove = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(stateAfterRemove.macDirectLauncherOptIn, false);
    assert.equal(stateAfterRemove.customFlag, 42);
    assert.equal(revealMacDirectLauncher({ home, platform: 'darwin', runCommand: () => assert.fail('must not call open') }).reason, 'not-found');

    // Fail-safe: removeMacDirectLauncher refuses to delete an unrecognized app bundle lacking our marker/bundleId
    mkdirSync(join(expectedAppPath, 'Contents'), { recursive: true });
    writeFileSync(join(expectedAppPath, 'Contents', 'Info.plist'), '<plist><dict><key>CFBundleIdentifier</key><string>com.other.app</string></dict></plist>', 'utf8');
    assert.throws(
      () => removeMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true }),
      /unrecognized app bundle/
    );
    assert.equal(existsSync(expectedAppPath), true);
    rmSync(expectedAppPath, { recursive: true, force: true });

    // Uninstall via restoreLaunchers ALWAYS removes opted-in .app (running lsregister -u first) and clears launcher-state.json
    createMacDirectLauncher({ home, dataDir, pluginDir, platform: 'darwin', sandbox: true, env: {}, execPath: '', runCommand: () => ({ status: 0 }) });
    assert.equal(existsSync(expectedAppPath), true);
    const restoreCmds = [];
    const restored = restoreLaunchers({
      home, dataDir, platform: 'darwin', sandbox: true,
      runCommand: (cmd, args) => { restoreCmds.push({ cmd, args }); return { status: 0 }; }
    });
    assert.deepEqual(restored.restored, [expectedAppPath]);
    assert.equal(existsSync(expectedAppPath), false);
    assert.equal(existsSync(stateFile), false);
    assert.equal(restoreCmds.some(c => c.cmd.endsWith('lsregister') && c.args[0] === '-u' && c.args[1] === expectedAppPath), true);
    const afterUninstall = inspectMacDirectLauncher({ home, dataDir, platform: 'darwin', sandbox: true, env: {}, execPath: '' });
    assert.equal(afterUninstall.exists, false);
    assert.equal(afterUninstall.optIn, false);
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

test('Issue #157 & PR #158: resolveMacSourceApp and resolveAntigravityExecutable skip real on-disk Electron Helper and Frameworks bundles', () => {
  const home = mkdtempSync(join(tmpdir(), 'agy-mac-helper-disk-'));
  try {
    const sourceApp = join(home, 'Applications', 'Antigravity.app');
    const helperApp = join(sourceApp, 'Contents', 'Frameworks', 'Antigravity Helper.app');
    const helperBin = join(helperApp, 'Contents', 'MacOS', 'Antigravity Helper');
    const rendererApp = join(sourceApp, 'Contents', 'Frameworks', 'Antigravity Helper (Renderer).app');
    const rendererBin = join(rendererApp, 'Contents', 'MacOS', 'Antigravity Helper (Renderer)');
    const nestedApp = join(sourceApp, 'Contents', 'Frameworks', 'Antigravity Plugin.app');
    const nestedBin = join(nestedApp, 'Contents', 'MacOS', 'Antigravity Plugin');

    mkdirSync(join(helperApp, 'Contents', 'MacOS'), { recursive: true });
    mkdirSync(join(rendererApp, 'Contents', 'MacOS'), { recursive: true });
    mkdirSync(join(nestedApp, 'Contents', 'MacOS'), { recursive: true });
    writeFileSync(helperBin, '');
    writeFileSync(rendererBin, '');
    writeFileSync(nestedBin, '');

    assert.equal(existsSync(helperApp), true);
    assert.equal(existsSync(rendererApp), true);
    assert.equal(existsSync(nestedApp), true);

    for (const bin of [helperBin, rendererBin, nestedBin]) {
      assert.equal(
        resolveMacSourceApp({ home, sandbox: true, env: {}, execPath: bin }),
        sourceApp
      );
      assert.equal(
        resolveMacSourceApp({ home, sandbox: true, env: { ANTIGRAVITY_AGENTAPI_EXE: bin }, execPath: '' }),
        sourceApp
      );
      assert.equal(
        resolveAntigravityExecutable({ platform: 'darwin', home, env: {}, execPath: bin }),
        sourceApp
      );
      assert.equal(
        resolveAntigravityExecutable({ platform: 'darwin', home, env: { ANTIGRAVITY_AGENTAPI_EXE: bin }, execPath: '' }),
        sourceApp
      );
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('Issues #444 & #453: inspector sidecar timestamps status logs and skips launcher healing when enabled is false', () => {
  const mainSrc = readFileSync(join(process.cwd(), 'sidecars', 'inspector', 'main.mjs'), 'utf8');
  assert.match(mainSrc, /onStatus:\s*message\s*=>\s*console\.log\(`\[\$\{new Date\(\)\.toISOString\(\)\}\] \$\{message\}`\)/);
  assert.match(mainSrc, /const run = \(\) => \{\s*if \(settings\.get\(\)\.enabled === false\) return;/);
  assert.match(mainSrc, /onMissingDebugPort\(\) \{\s*if \(remoteSsh \|\| everConnectedDebugPort\) return;\s*const current = settings\.get\(\);\s*if \(current\.enabled === false\) return;\s*missingPortPolls\+\+;\s*scheduleHealLaunchers\(\);/);
});
