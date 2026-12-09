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
  MAC_DIRECT_LAUNCHER_NAME,
  resolveLocalFilePath,
  resolveVerifiedLocalFilePath,
  isWindowsRunnableFile,
  openLocalFile,
  copyLocalFile,
  readLocalFileForAttach,
  parseFileUriAnchor,
  discoverOpenWithApps,
  openFileWithApp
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
    assert.equal(shouldAutoRelaunchMac({ dataDir, platform: 'darwin', env: baseEnv, enabled: true, macAutoRelaunch: false, now }).reason, 'disabled');
    assert.equal(shouldAutoRelaunchMac({ dataDir, platform: 'win32', env: baseEnv, enabled: true, macAutoRelaunch: true, now }).reason, 'not-darwin');
    assert.equal(shouldAutoRelaunchMac({ dataDir, platform: 'darwin', env: {}, enabled: true, macAutoRelaunch: true, now }).reason, 'non-interactive');

    let launches = 0;
    const fakeRelaunch = () => { launches++; return { scheduled: true }; };
    const first = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: baseEnv, enabled: true, macAutoRelaunch: true, now, relaunch: fakeRelaunch });
    assert.equal(first.relaunched, true);
    assert.equal(launches, 1);

    // Same session blocked
    const sameSession = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: baseEnv, enabled: true, macAutoRelaunch: true, now: now + 5000, relaunch: fakeRelaunch });
    assert.equal(sameSession.relaunched, false);
    assert.equal(sameSession.reason, 'already-attempted-session');

    // New session within 120s cooldown blocked
    const cool = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5002' }, enabled: true, macAutoRelaunch: true, now: now + 30_000, relaunch: fakeRelaunch });
    assert.equal(cool.relaunched, false);
    assert.equal(cool.reason, 'cooldown');

    // Second consecutive attempt after cooldown succeeds, then 3rd trips circuit breaker
    const second = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5002' }, enabled: true, macAutoRelaunch: true, now: now + 130_000, relaunch: fakeRelaunch });
    assert.equal(second.relaunched, true);
    assert.equal(launches, 2);

    const tripped = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5003' }, enabled: true, macAutoRelaunch: true, now: now + 260_000, relaunch: fakeRelaunch });
    assert.equal(tripped.relaunched, false);
    assert.equal(tripped.reason, 'circuit-open');

    // Successful debug port connection resets circuit breaker
    recordDebugPortReady({ dataDir });
    const recovered = maybeAutoRelaunchMac({ dataDir, home, platform: 'darwin', env: { ...baseEnv, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5004' }, enabled: true, macAutoRelaunch: true, now: now + 390_000, relaunch: fakeRelaunch });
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

test('Windows default open blocks runnable paths with trailing dots, spaces and NTFS streams', async () => {
  const paths = ['file.exe.', 'file.BAT ', 'file.cmd. .', 'file.exe::$DATA', 'document.txt:stream', 'document.txt:stream:$DATA'];
  for (const path of paths) {
    assert.equal(isWindowsRunnableFile(`C:/Folder/${path}`), true, path);
    await assert.rejects(() => openLocalFile(`file:///C:/Folder/${encodeURIComponent(path)}`, {
      platform: 'win32',
      exists: () => true,
      stat: () => ({ isDirectory: () => false }),
      spawnProcess() { assert.fail('must not spawn'); }
    }), /可能直接执行/);
  }
  for (const path of ['C:/Folder/document.txt', 'C:/Folder/document.txt. ', 'C:document.txt', '\\\\?\\C:\\Folder\\document.txt']) {
    assert.equal(isWindowsRunnableFile(path), false, path);
  }
});

test('Windows batch editor quotes both paths and preserves the argument through cmd.exe', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-editor-spaces-'));
  try {
    const bin = join(root, 'Editor Bin');
    const file = join(root, 'Target File.txt');
    mkdirSync(bin);
    writeFileSync(file, '');
    for (const ext of ['cmd', 'bat']) {
      const editor = join(bin, `code.${ext}`);
      const received = join(bin, 'received.txt');
      writeFileSync(editor, '@echo off\r\n> "%~dp0received.txt" echo(%~1\r\n');
      let calls = 0;
      await openFileWithApp(pathToFileURL(file).href, 'vscode', {
        home: root, platform: 'win32', env: { ...process.env, PATH: bin },
        exists: path => path === editor || path === file,
        spawnProcess(command, args, options) {
          calls += 1;
          assert.deepEqual(args, ['/d', '/s', '/c', `""${editor}" "${file}""`]);
          assert.equal(options.windowsVerbatimArguments, true);
          if (process.platform === 'win32') {
            const child = spawnSync(command, args, { ...options, detached: false });
            assert.ifError(child.error);
            assert.equal(child.status, 0);
            assert.equal(readFileSync(received, 'utf8').trim(), file);
          }
        }
      });
      assert.equal(calls, 1);
      rmSync(editor);
      rmSync(received, { force: true });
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

test('Sidecar Aux Pane Web UI serves post-update prompt copy, enforces token auth, and triggers relaunch', async () => {
  const freePort = await new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
  let relaunched = 0, checked = 0, installedVer = '', savedMacAuto = true;
  const close = await startSidecarWebUi({
    port: freePort,
    token: 'secret-token',
    version: '2.13.0',
    getStatus: async () => ({
      healthy: false,
      compatibilityError: 'Antigravity compatibility: um (missing)',
      clientVersion: '2.34.0',
      connected: true,
      enabled: true,
      macAutoRelaunch: savedMacAuto,
      language: 'zh-CN'
    }),
    onRelaunch: async () => { relaunched++; return { scheduled: true }; },
    onSetSettings: async patch => { savedMacAuto = Boolean(patch.macAutoRelaunch); return { macAutoRelaunch: savedMacAuto }; },
    onCheckUpdate: async () => { checked++; return { status: 'available', version: '2.13.1', canInstall: true, releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.13.1' }; },
    onInstallUpdate: async ({ version }) => { installedVer = version; return { status: 'preparing', version }; },
    onUpdateStatus: async () => ({ status: installedVer ? 'installing' : 'idle', version: installedVer })
  });
  try {
    const html = renderAuxPaneHtml({ version: '2.13.0', language: 'zh-CN' });
    assert.ok(html.includes('需要重启 Antigravity 以启用 Powertools 插件'));
    assert.ok(html.includes('复制启动命令'));
    assert.ok(html.includes('检查插件更新'));
    assert.ok(html.includes('复制诊断信息'));
    assert.ok(html.includes('id="mac-auto-relaunch-row"'));
    assert.ok(html.includes('id="mac-auto-relaunch-toggle"'));
    assert.ok(html.includes("data.platform === 'darwin'"));
    assert.ok(!html.includes('Antigravity (Powertools).app'));
    assert.ok(html.includes('[hidden] { display: none !important; }'));
    assert.equal(html.includes('\u00b7'), false);
    const inlineScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
    assert.ok(inlineScript);
    new Function(inlineScript);

    assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/settings`, { method: 'POST', body: '{"macAutoRelaunch":false}' })).status, 401);
    const badSettings = await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: '{"other":1}'
    });
    assert.equal(badSettings.status, 400);
    const okSettings = await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: '{"macAutoRelaunch":false}'
    });
    assert.equal(okSettings.status, 200);
    assert.equal(savedMacAuto, false);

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

    assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/update/check`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/update/install`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/update/status`)).status, 401);

    const checkRes = await fetch(`http://127.0.0.1:${freePort}/api/update/check`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(checkRes.status, 200);
    assert.equal((await checkRes.json()).version, '2.13.1');
    assert.equal(checked, 1);

    const installRes = await fetch(`http://127.0.0.1:${freePort}/api/update/install`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'secret-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: '2.13.1' })
    });
    assert.equal(installRes.status, 200);
    assert.equal(installedVer, '2.13.1');

    const updStatusRes = await fetch(`http://127.0.0.1:${freePort}/api/update/status?token=secret-token`);
    assert.equal(updStatusRes.status, 200);
    assert.equal((await updStatusRes.json()).status, 'installing');
  } finally {
    await close();
  }
});

test('resolveLocalFilePath and resolveVerifiedLocalFilePath verify non-global IPs via DNS without domain suffix hardcoding', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-file-uri-'));
  try {
    const file = join(dir, 'sample #1.md');
    writeFileSync(file, 'hello', 'utf8');
    const fileUri = `${pathToFileURL(file).href}#L10-L20`;
    assert.equal(resolveLocalFilePath(fileUri), file);
    // Unescaped '#' in directory/file names (e.g. project-C#/app.exe) must not be truncated as URL hash
    const hashDir = join(dir, 'project-C#');
    mkdirSync(hashDir);
    const hashFile = join(hashDir, 'app.exe');
    writeFileSync(hashFile, 'bin', 'utf8');
    const rawHashUri = pathToFileURL(hashFile).href.replaceAll('%23', '#');
    assert.equal(resolveLocalFilePath(rawHashUri), hashFile);
    assert.equal(resolveLocalFilePath(`${rawHashUri}#L10-L20`), hashFile);
    // Antigravity URI serializer encodes '/' and second '#' inside the fragment as %2F and %23
    const fragStart = rawHashUri.indexOf('#');
    const encodedFragUri = `${rawHashUri.slice(0, fragStart + 1)}${rawHashUri.slice(fragStart + 1).replaceAll('/', '%2F')}`;
    assert.equal(resolveLocalFilePath(encodedFragUri), hashFile);
    assert.equal(resolveLocalFilePath(`${encodedFragUri}%23L10-L20`), hashFile);
    const readmeInHashDir = join(hashDir, 'README.md');
    writeFileSync(readmeInHashDir, '# hi', 'utf8');
    const rawReadmeUri = pathToFileURL(readmeInHashDir).href.replaceAll('%23', '#');
    assert.equal(resolveLocalFilePath(`${rawReadmeUri}#installation`), readmeInHashDir);
    const readmeFragStart = rawReadmeUri.indexOf('#');
    const encodedReadmeUri = `${rawReadmeUri.slice(0, readmeFragStart + 1)}${rawReadmeUri.slice(readmeFragStart + 1).replaceAll('/', '%2F')}%23installation`;
    assert.equal(resolveLocalFilePath(encodedReadmeUri), readmeInHashDir);
    assert.throws(() => resolveLocalFilePath('https://example.com/a.md'), /仅支持本地文件链接/);
    assert.throws(() => resolveLocalFilePath('file://evil.example/share/a.md'), /仅支持本机或局域网文件路径/);
    assert.throws(() => resolveLocalFilePath('file://8.8.8.8/share/a.md', { platform: 'win32' }), /仅支持本机或局域网文件路径/);
    assert.throws(() => resolveLocalFilePath('file://192.168.1.10/share/a.md', { platform: 'darwin' }), /仅支持本机或局域网文件路径/);
    assert.equal(resolveLocalFilePath('file://192.168.1.10/share/%E4%BA%AE%E5%BA%A6%20%E5%AF%B9%E6%AF%94%E5%BA%A6.png', { platform: 'win32' }), '\\\\192.168.1.10\\share\\亮度 对比度.png');
    assert.equal(resolveLocalFilePath('file:////192.168.1.10/share/shot.png', { platform: 'win32' }), '\\\\192.168.1.10\\share\\shot.png');
    assert.equal(resolveLocalFilePath('file://100.64.1.2/media/clip.mp4', { platform: 'win32' }), '\\\\100.64.1.2\\media\\clip.mp4');
    assert.equal(resolveLocalFilePath('file://wsl.localhost/Ubuntu-24.04/home/dev/a.txt', { platform: 'win32' }), '\\\\wsl.localhost\\Ubuntu-24.04\\home\\dev\\a.txt');
    assert.equal(resolveLocalFilePath('file://wsl$/Ubuntu-24.04/home/dev/a.txt', { platform: 'win32' }), '\\\\wsl$\\Ubuntu-24.04\\home\\dev\\a.txt');
    assert.throws(() => resolveLocalFilePath(''), /文件路径无效/);

    // Async DNS-before-SMB verification allows any hostname resolving strictly to non-global IPs (custom split-DNS, Tailscale MagicDNS, NetBIOS)
    const dnsCalls = [];
    const fakeLookup = async host => {
      dnsCalls.push(host);
      if (host === 'nas') return [{ address: '192.168.1.20', family: 4 }];
      if (host === 'nas.mycompany.com') return [{ address: '10.20.30.40', family: 4 }];
      if (host === 'synology.tail1a2b.ts.net') return [{ address: '100.64.2.9', family: 4 }, { address: 'fd7a:115c:a1e0::1', family: 6 }];
      if (host === 'evil.example') return [{ address: '93.184.216.34', family: 4 }];
      if (host === 'dual.example') return [{ address: '192.168.1.10', family: 4 }, { address: '8.8.8.8', family: 4 }];
      throw new Error('ENOTFOUND');
    };
    assert.equal(await resolveVerifiedLocalFilePath('file://192.168.1.10/share/a.png', { platform: 'win32', lookup: fakeLookup }), '\\\\192.168.1.10\\share\\a.png');
    assert.equal(dnsCalls.length, 0); // Literal IPs skip DNS completely
    assert.equal(await resolveVerifiedLocalFilePath('file://nas/photos/test.png', { platform: 'win32', lookup: fakeLookup }), '\\\\nas\\photos\\test.png');
    assert.equal(await resolveVerifiedLocalFilePath('file://nas.mycompany.com/share/doc.pdf', { platform: 'win32', lookup: fakeLookup }), '\\\\nas.mycompany.com\\share\\doc.pdf');
    assert.equal(await resolveVerifiedLocalFilePath('file://synology.tail1a2b.ts.net/media/a.png', { platform: 'win32', lookup: fakeLookup }), '\\\\synology.tail1a2b.ts.net\\media\\a.png');
    await assert.rejects(() => resolveVerifiedLocalFilePath('file://evil.example/share/a.md', { platform: 'win32', lookup: fakeLookup }), /仅支持本机或局域网文件路径/);
    await assert.rejects(() => resolveVerifiedLocalFilePath('file://dual.example/share/a.md', { platform: 'win32', lookup: fakeLookup }), /仅支持本机或局域网文件路径/);
    await assert.rejects(() => resolveVerifiedLocalFilePath('file://unknown-host/share/a.md', { platform: 'win32', lookup: fakeLookup }), /无法解析局域网主机路径/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('openLocalFile dispatches platform commands and blocks runnable Windows files on open', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-open-file-'));
  try {
    const doc = join(dir, 'notes.md');
    const commaFile = join(dir, 'a,b.txt');
    const script = join(dir, 'run.js');
    writeFileSync(doc, '# hi', 'utf8');
    writeFileSync(commaFile, 'x', 'utf8');
    writeFileSync(script, 'console.log(1)', 'utf8');
    const calls = [];
    const fakeSpawn = (cmd, args, opts) => {
      assert.equal(opts.env?.ELECTRON_RUN_AS_NODE, undefined);
      const { env: _env, ...restOpts } = opts;
      calls.push({ cmd, args, opts: restOpts });
      return { unref() {} };
    };

    await openLocalFile(pathToFileURL(doc).href, { action: 'open', platform: 'win32', spawnProcess: fakeSpawn });
    await openLocalFile(pathToFileURL(doc).href, { action: 'reveal', platform: 'win32', spawnProcess: fakeSpawn });
    await openLocalFile(pathToFileURL(commaFile).href, { action: 'reveal', platform: 'win32', spawnProcess: fakeSpawn });
    await openLocalFile(pathToFileURL(doc).href, { action: 'reveal', platform: 'darwin', spawnProcess: fakeSpawn });
    await openLocalFile(pathToFileURL(doc).href, { action: 'reveal', platform: 'linux', spawnProcess: fakeSpawn });
    await openLocalFile(pathToFileURL(script).href, { action: 'reveal', platform: 'win32', spawnProcess: fakeSpawn });

    assert.deepEqual(calls[0], { cmd: 'explorer.exe', args: [doc], opts: { detached: true, stdio: 'ignore' } });
    assert.deepEqual(calls[1], { cmd: 'explorer.exe', args: [`/select,"${doc}"`], opts: { detached: true, stdio: 'ignore', windowsVerbatimArguments: true } });
    assert.deepEqual(calls[2], { cmd: 'explorer.exe', args: [`/select,"${commaFile}"`], opts: { detached: true, stdio: 'ignore', windowsVerbatimArguments: true } });
    assert.deepEqual(calls[3], { cmd: 'open', args: ['-R', doc], opts: { detached: true, stdio: 'ignore' } });
    assert.deepEqual(calls[4], { cmd: 'xdg-open', args: [dir], opts: { detached: true, stdio: 'ignore' } });
    assert.deepEqual(calls[5], { cmd: 'explorer.exe', args: [`/select,"${script}"`], opts: { detached: true, stdio: 'ignore', windowsVerbatimArguments: true } });

    // Windows local drive paths with spaces and Unicode quote only the path after /select,
    await openLocalFile('file:///D:/work/2026%20%E9%A1%B9%E7%9B%AE%E5%BD%92%E6%A1%A3/demo-%E5%8E%9F%E5%9B%BE.gif', {
      action: 'reveal',
      platform: 'win32',
      spawnProcess: fakeSpawn,
      exists: () => true,
      stat: () => ({ isDirectory: () => false })
    });
    assert.deepEqual(calls[6], {
      cmd: 'explorer.exe',
      args: ['/select,"D:\\work\\2026 项目归档\\demo-原图.gif"'],
      opts: { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }
    });

    // Windows LAN UNC paths with spaces quote cleanly for explorer /select
    await openLocalFile('file://192.168.1.10/share/a%20b.png', {
      action: 'reveal',
      platform: 'win32',
      spawnProcess: fakeSpawn,
      exists: () => true,
      stat: () => ({ isDirectory: () => false })
    });
    assert.deepEqual(calls[7], {
      cmd: 'explorer.exe',
      args: ['/select,"\\\\192.168.1.10\\share\\a b.png"'],
      opts: { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }
    });

    // Drive roots open directly without /select
    await openLocalFile('file:///D:/', {
      action: 'reveal',
      platform: 'win32',
      spawnProcess: fakeSpawn,
      exists: () => true,
      stat: () => ({ isDirectory: () => true })
    });
    assert.deepEqual(calls[8], {
      cmd: 'explorer.exe',
      args: ['D:\\'],
      opts: { detached: true, stdio: 'ignore' }
    });

    assert.equal(isWindowsRunnableFile(script), true);
    assert.equal(isWindowsRunnableFile(doc), false);
    await assert.rejects(() => openLocalFile(pathToFileURL(script).href, { action: 'open', platform: 'win32', spawnProcess: fakeSpawn }), /可能直接执行/);
    await assert.rejects(() => openLocalFile(pathToFileURL(doc).href, { action: 'delete', spawnProcess: fakeSpawn }), /不支持的文件操作/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('copyLocalFile runs asynchronously across platforms with safe URI encoding', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-copy-file-'));
  try {
    const file = join(dir, 'shot #1.png');
    writeFileSync(file, 'png', 'utf8');
    const fileUri = pathToFileURL(file).href;
    const calls = [];
    const fakeSpawn = (cmd, args, opts) => {
      const child = new EventEmitter();
      child.stderr = new EventEmitter();
      let written = '';
      child.stdin = { on() {}, end(chunk) { written += String(chunk || ''); } };
      child.kill = () => {};
      const entry = { cmd, args, opts, get stdin() { return written; } };
      calls.push(entry);
      queueMicrotask(() => {
        if (cmd === 'wl-copy') child.emit('error', new Error('ENOENT'));
        else child.emit('close', 0);
      });
      return child;
    };

    await copyLocalFile(fileUri, { platform: 'win32', spawnProcess: fakeSpawn, env: {} });
    await copyLocalFile(fileUri, { platform: 'darwin', spawnProcess: fakeSpawn, env: {} });
    await copyLocalFile(fileUri, { platform: 'linux', spawnProcess: fakeSpawn, env: {} });

    assert.equal(calls[0].cmd, 'powershell.exe');
    assert.equal(calls[0].args.includes('-WindowStyle'), false);
    assert.equal(calls[0].args.includes('-ExecutionPolicy'), false);
    assert.equal(calls[0].opts.env.AGY_CLIPBOARD_PATH, file);
    assert.equal(calls[1].cmd, 'osascript');
    assert.equal(calls[1].opts.env.AGY_CLIPBOARD_PATH, file);
    assert.equal(calls[2].cmd, 'wl-copy');
    assert.equal(calls[3].cmd, 'xclip');
    assert.equal(calls[3].stdin, `${pathToFileURL(file).href}\n`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('isRemoteSshEnvironment detects headless SSH remote hosts without false positives on local desktop', () => {
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { SSH_CONNECTION: '1.2.3.4 22', ANTIGRAVITY_VSCODE_HOST: '1' } }), true);
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { ANTIGRAVITY_VSCODE_HOST: '1' } }), true);
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { SSH_CONNECTION: '1.2.3.4 22', DISPLAY: ':0' } }), false);
  assert.equal(isRemoteSshEnvironment({ platform: 'linux', env: { WAYLAND_DISPLAY: 'wayland-0' } }), false);
  const html = renderAuxPaneHtml({ version: '2.12.8', language: 'zh-CN' });
  assert.ok(html.includes('当前处于 SSH 远端模式'));
});

test('readLocalFileForAttach returns base64 media for images/PDFs, mentions for code/folders/oversized, and rejects missing or remote URIs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-attach-'));
  try {
    const imgPath = join(dir, 'sample.png');
    const imgBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    writeFileSync(imgPath, imgBytes);
    const pdfPath = join(dir, 'spec.pdf');
    writeFileSync(pdfPath, Buffer.from('%PDF-1.7\n'));
    const codePath = join(dir, 'index.mjs');
    writeFileSync(codePath, 'export const ok = true;\n');
    const subDir = join(dir, 'folder');
    mkdirSync(subDir);

    const imgRes = await readLocalFileForAttach(pathToFileURL(imgPath).href);
    assert.equal(imgRes.mode, 'media');
    assert.equal(imgRes.mimeType, 'image/png');
    assert.equal(imgRes.name, 'sample.png');
    assert.equal(imgRes.base64, imgBytes.toString('base64'));

    const pdfRes = await readLocalFileForAttach(pathToFileURL(pdfPath).href);
    assert.equal(pdfRes.mode, 'media');
    assert.equal(pdfRes.mimeType, 'application/pdf');

    const oversizedRes = await readLocalFileForAttach(pathToFileURL(imgPath).href, { maxMediaBytes: 4 });
    assert.equal(oversizedRes.mode, 'mention');
    assert.equal(oversizedRes.oversized, true);
    assert.equal(oversizedRes.base64, undefined);

    const codeRes = await readLocalFileForAttach(pathToFileURL(codePath).href);
    assert.equal(codeRes.mode, 'mention');
    assert.equal(codeRes.kind, 'file');
    assert.equal(codeRes.isDirectory, false);

    const dirRes = await readLocalFileForAttach(pathToFileURL(subDir).href);
    assert.equal(dirRes.mode, 'mention');
    assert.equal(dirRes.kind, 'directory');
    assert.equal(dirRes.isDirectory, true);

    await assert.rejects(() => readLocalFileForAttach(pathToFileURL(join(dir, 'missing.png')).href), /不存在/);
    await assert.rejects(() => readLocalFileForAttach('https://example.com/a.png'), /仅支持本地文件/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseFileUriAnchor, discoverOpenWithApps, and openFileWithApp detect installed local apps, jump to exact lines, open terminals in parent dir, and guard Windows .cmd', async () => {
  assert.deepEqual(parseFileUriAnchor('file:///repo/a.js#L42'), { line: 42, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///repo/a.js#L18C7-L25'), { line: 18, column: 7 });
  assert.deepEqual(parseFileUriAnchor('file:///repo/a.js#L9:3'), { line: 9, column: 3 });
  assert.deepEqual(parseFileUriAnchor('file:///repo/README.md#overview'), { line: null, column: null });
  // PR #98: trailing :line[:col] suffixes and %3A-encoded suffixes
  assert.deepEqual(parseFileUriAnchor('file:///repo/get_search_suggest.go:371'), { line: 371, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///repo/get_search_suggest.go:2386-2446'), { line: 2386, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///repo/get_search_suggest.go:371:12'), { line: 371, column: 12 });
  assert.deepEqual(parseFileUriAnchor('file:///repo/get_search_suggest.go:10:2-20:5'), { line: 10, column: 2 });
  assert.deepEqual(parseFileUriAnchor('file:///repo/get_search_suggest.go%3A371'), { line: 371, column: null });
  assert.equal(resolveLocalFilePath('file:///repo/get_search_suggest.go:371', { platform: 'darwin' }), '/repo/get_search_suggest.go');
  assert.equal(resolveLocalFilePath('file:///repo/get_search_suggest.go:2386-2446', { platform: 'darwin' }), '/repo/get_search_suggest.go');
  assert.equal(resolveLocalFilePath('file:///repo/get_search_suggest.go:371:12', { platform: 'darwin' }), '/repo/get_search_suggest.go');
  assert.equal(resolveLocalFilePath('file:///C:/repo/a.go:371:8', { platform: 'win32' }), 'C:\\repo\\a.go');
  // Edge Case 1: '#' in directory names & :line + #heading & #L precedence
  assert.equal(resolveLocalFilePath('file:///dir/project-C#/app.go:42:3', { platform: 'linux' }), '/dir/project-C#/app.go');
  assert.deepEqual(parseFileUriAnchor('file:///dir/project-C#/app.go:42:3'), { line: 42, column: 3 });
  assert.equal(resolveLocalFilePath('file:///dir/project-C#%2Fapp.go:42:3', { platform: 'linux' }), '/dir/project-C#/app.go');
  assert.deepEqual(parseFileUriAnchor('file:///dir/project-C#%2Fapp.go:42:3'), { line: 42, column: 3 });
  assert.equal(resolveLocalFilePath('file:///dir/README.md:10#heading', { platform: 'linux' }), '/dir/README.md');
  assert.deepEqual(parseFileUriAnchor('file:///dir/README.md:10#heading'), { line: 10, column: null });
  assert.equal(resolveLocalFilePath('file:///dir/project-C#/README.md:10#heading', { platform: 'linux' }), '/dir/project-C#/README.md');
  assert.deepEqual(parseFileUriAnchor('file:///dir/project-C#/README.md:10#heading'), { line: 10, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///dir/app.go:5#L10'), { line: 10, column: null });
  // Edge Case 3: invalid :0 / col === 0 / endLine === 0 / endCol === 0 is NOT stripped, and #L anchor skips colon stripping
  assert.equal(resolveLocalFilePath('file:///dir/app.go:0', { platform: 'linux' }), '/dir/app.go:0');
  assert.equal(resolveLocalFilePath('file:///dir/app.go:0:4', { platform: 'linux' }), '/dir/app.go:0:4');
  assert.equal(resolveLocalFilePath('file:///dir/log:12:00', { platform: 'linux' }), '/dir/log:12:00');
  assert.equal(resolveLocalFilePath('file:///dir/file:12-0', { platform: 'linux' }), '/dir/file:12-0');
  assert.equal(resolveLocalFilePath('file:///dir/file:12:1-15:0', { platform: 'linux' }), '/dir/file:12:1-15:0');
  assert.equal(resolveLocalFilePath('file:///dir/server:8080#L10', { platform: 'linux' }), '/dir/server:8080');
  assert.deepEqual(parseFileUriAnchor('file:///dir/app.go:0'), { line: null, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///dir/app.go:0:4'), { line: null, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///dir/log:12:00'), { line: null, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///dir/file:12-0'), { line: null, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///dir/file:12:1-15:0'), { line: null, column: null });
  assert.deepEqual(parseFileUriAnchor('file:///dir/server:8080#L10'), { line: 10, column: null });

  const encodedWinDrive = resolveLocalFilePath('file:///d%3A/repo/lib/launcher.mjs', { platform: 'win32' });
  assert.equal(encodedWinDrive, 'd:\\repo\\lib\\launcher.mjs');

  const dir = mkdtempSync(join(tmpdir(), 'agy-editor-'));
  try {
    const posixBin = '/mock/bin';
    const cursorBin = join(posixBin, 'cursor');
    const zedBin = join(posixBin, 'zed');
    const kittyBin = join(posixBin, 'kitty');
    const posixFile = '/workspace/main.mjs';
    const linuxExists = p => p === posixFile || p === cursorBin || p === zedBin || p === kittyBin;

    const linuxApps = discoverOpenWithApps({ platform: 'linux', env: { PATH: posixBin }, home: '/mock/home', exists: linuxExists, readdir: () => [] });
    assert.deepEqual(linuxApps.map(a => a.id), ['cursor', 'zed', 'default', 'explorer', 'kitty']);

    const calls = [];
    const fakeSpawn = (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      return { on() {}, unref() {} };
    };

    const uriWithLine = 'file:///workspace/main.mjs#L27C4';
    const resCursor = await openFileWithApp(uriWithLine, 'cursor', {
      platform: 'linux',
      env: { PATH: posixBin },
      home: '/mock/home',
      exists: linuxExists,
      readdir: () => [],
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(resCursor.appId, 'cursor');
    assert.equal(resCursor.line, 27);
    assert.equal(resCursor.column, 4);
    assert.deepEqual(calls[0].args, ['-g', `${posixFile}:27:4`]);

    const resZed = await openFileWithApp(uriWithLine, 'zed', {
      platform: 'linux',
      env: { PATH: posixBin },
      home: '/mock/home',
      exists: linuxExists,
      readdir: () => [],
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(resZed.appId, 'zed');
    assert.deepEqual(calls[1].args, [`${posixFile}:27:4`]);

    const golandBin = join(posixBin, 'goland');
    const resGoland = await openFileWithApp('file:///workspace/main.mjs:371:12', 'goland', {
      platform: 'linux',
      env: { PATH: posixBin },
      home: '/mock/home',
      exists: p => linuxExists(p) || p === golandBin,
      readdir: () => [],
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(resGoland.appId, 'goland');
    assert.equal(resGoland.path, posixFile);
    assert.equal(resGoland.line, 371);
    assert.equal(resGoland.column, 12);
    assert.deepEqual(calls[2].args, ['--line', '371', '--column', '12', posixFile]);

    // Edge Case 2: POSIX filename legitimately containing :digit (e.g. /workspace/backup-12:30) is preserved untouched and colon anchor suppressed
    const literalColonFile = '/workspace/backup-12:30';
    const literalRes = await openFileWithApp('file:///workspace/backup-12:30', 'goland', {
      platform: 'linux',
      env: { PATH: posixBin },
      home: '/mock/home',
      exists: p => p === literalColonFile || p === golandBin,
      readdir: () => [],
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(literalRes.path, literalColonFile);
    assert.equal(literalRes.line, null);
    assert.equal(literalRes.column, null);
    assert.deepEqual(calls[3].args, [literalColonFile]);

    // Hash anchor #L7 still works on a literal :digit filename
    const literalHashRes = await openFileWithApp('file:///workspace/backup-12:30#L7', 'goland', {
      platform: 'linux',
      env: { PATH: posixBin },
      home: '/mock/home',
      exists: p => p === literalColonFile || p === golandBin,
      readdir: () => [],
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(literalHashRes.path, literalColonFile);
    assert.equal(literalHashRes.line, 7);
    assert.deepEqual(calls[4].args, ['--line', '7', literalColonFile]);

    // FS-aware openLocalFile, copyLocalFile, and readLocalFileForAttach preserve literal :digit filenames on POSIX
    const openLiteral = await openLocalFile('file:///workspace/backup-12:30', {
      action: 'open',
      platform: 'linux',
      exists: p => p === literalColonFile,
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(openLiteral.path, literalColonFile);
    const attachLiteral = await readLocalFileForAttach('file:///workspace/backup-12:30', {
      platform: 'linux',
      exists: p => p === literalColonFile,
      stat: () => ({ isDirectory: () => false, size: 12 })
    });
    assert.equal(attachLiteral.path, literalColonFile);
    const copyCalls = [];
    const copyLiteral = await copyLocalFile('file:///workspace/backup-12:30', {
      platform: 'darwin',
      exists: p => p === literalColonFile,
      spawnProcess: (cmd, args, opts) => {
        const child = new EventEmitter();
        child.stderr = new EventEmitter();
        child.kill = () => {};
        copyCalls.push({ cmd, args, env: opts.env });
        queueMicrotask(() => child.emit('close', 0));
        return child;
      },
      env: {}
    });
    assert.equal(copyLiteral.path, literalColonFile);
    assert.equal(copyCalls[0].env.AGY_CLIPBOARD_PATH, literalColonFile);

    await openFileWithApp(uriWithLine, 'kitty', {
      platform: 'linux',
      env: { PATH: posixBin },
      home: '/mock/home',
      exists: linuxExists,
      readdir: () => [],
      stat: () => ({ isDirectory: () => false }),
      spawnProcess: fakeSpawn
    });
    assert.equal(calls[6].opts.cwd, '/workspace');

    await assert.rejects(
      () => openFileWithApp(uriWithLine, 'windsurf', {
        platform: 'linux',
        env: { PATH: posixBin },
        home: '/mock/home',
        exists: linuxExists,
        readdir: () => [],
        stat: () => ({ isDirectory: () => false }),
        spawnProcess: fakeSpawn
      }),
      /未在本机检测到/
    );

    // Windows .cmd fallback blocks shell metacharacters (&, |, %, etc.) to prevent cmd.exe injection
    const binDir = join(dir, 'bin');
    mkdirSync(binDir);
    const winCmd = join(binDir, 'code.cmd');
    writeFileSync(winCmd, '@echo off\r\n');
    const unsafeFile = join(dir, 'a&calc.js');
    writeFileSync(unsafeFile, '');
    await assert.rejects(
      () => openFileWithApp(pathToFileURL(unsafeFile).href, 'vscode', {
        platform: 'win32',
        env: { PATH: binDir },
        home: dir,
        exists: p => p === winCmd || p === unsafeFile,
        readdir: () => [],
        stat: () => ({ isDirectory: () => false }),
        spawnProcess: fakeSpawn
      }),
      /敏感字符/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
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
      enabled: true, macAutoRelaunch: true, now: 1_000_000, relaunch: fakeRelaunch
    });
    assert.equal(r1.relaunched, true);
    recordDebugPortReady({ dataDir });

    // Reopening 20 seconds later (< 120s cooldown) with a new LS address MUST still auto-relaunch!
    const r2 = maybeAutoRelaunchMac({
      dataDir, home: root, platform: 'darwin',
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51002' },
      enabled: true, macAutoRelaunch: true, now: 1_020_000, relaunch: fakeRelaunch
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
    const first = coord.attemptMac({ enabled: true, macAutoRelaunch: true });
    assert.equal(first.relaunched, true);
    assert.equal(coord.isScheduled(), true);
    const second = coord.attemptMac({ enabled: true, macAutoRelaunch: true });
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
      onSetSettings: async () => { sideEffects++; return { macAutoRelaunch: false }; },
      onRelaunch: async () => { sideEffects++; return { scheduled: true }; },
      onInstallUpdate: async () => { sideEffects++; return { status: 'preparing' }; },
      onUpdateStatus: async () => ({ status: 'idle' })
    });
    try {
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/preload.js`)).status, 200);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/status`)).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/status?token=`)).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/update/status`)).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-sidecar-token': '' },
        body: JSON.stringify({ macAutoRelaunch: false })
      })).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/relaunch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      })).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${freePort}/api/update/install`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: '2.18.0' })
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

test('Issue #151: startSidecarWebUi maps RATE_LIMITED to HTTP 429 and renderAuxPaneHtml uses localized rateLimited copy', async () => {
  const freePort = await new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
  const token = 'rate-limit-test-token';
  const makeRateErr = () => Object.assign(new Error('检查次数过多，请稍后重试'), { code: 'RATE_LIMITED' });
  const close = await startSidecarWebUi({
    port: freePort,
    token,
    version: '2.17.2',
    getStatus: async () => ({ healthy: false, enabled: true, language: 'en' }),
    onCheckUpdate: async () => { throw makeRateErr(); },
    onInstallUpdate: async () => { throw makeRateErr(); },
    onUpdateStatus: async () => ({ status: 'idle' })
  });
  try {
    const installRes = await fetch(`http://127.0.0.1:${freePort}/api/update/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sidecar-token': token },
      body: JSON.stringify({ version: '2.18.0' })
    });
    assert.equal(installRes.status, 429);
    const installBody = await installRes.json();
    assert.equal(installBody.code, 'RATE_LIMITED');
    assert.equal(installBody.status, 'rate-limited');

    const checkRes = await fetch(`http://127.0.0.1:${freePort}/api/update/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sidecar-token': token },
      body: '{}'
    });
    assert.equal(checkRes.status, 429);
    const checkBody = await checkRes.json();
    assert.equal(checkBody.code, 'RATE_LIMITED');
    assert.equal(checkBody.status, 'rate-limited');

    const html = renderAuxPaneHtml({ version: '2.17.2', language: 'en' });
    assert.ok(html.includes("rateLimited: 'Too many checks. Try again later.'"));
    assert.ok(html.includes("data?.code === 'RATE_LIMITED' || data?.status === 'rate-limited' || res.status === 429"));
    assert.ok(html.includes('updateFeedback.textContent = t.rateLimited;'));
  } finally {
    await close();
  }
});

test('openLocalFile and openFileWithApp sanitize Electron and Antigravity env vars (#394)', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-open-env-'));
  try {
    const file = join(root, 'notes.md');
    const vsCodeDir = join(root, 'Programs', 'Microsoft VS Code');
    mkdirSync(vsCodeDir, { recursive: true });
    const editor = join(vsCodeDir, 'Code.exe');
    writeFileSync(file, '# hello\n');
    writeFileSync(editor, '');
    const dirtyEnv = {
      PATH: root,
      USER_KEEP: '1',
      ELECTRON_RUN_AS_NODE: '1',
      NODE_OPTIONS: '--max-old-space-size=4096',
      ANTIGRAVITY_CSRF_TOKEN: 'secret-token',
      ANTIGRAVITY_SIDECAR_TOKEN: 'sidecar-secret',
      AGY_POWERTOOLS_VERSION: '2.20.0'
    };

    const seen = [];
    await openLocalFile(pathToFileURL(file).href, {
      platform: 'win32',
      env: dirtyEnv,
      exists: p => p === file,
      stat: () => ({ isDirectory: () => false }),
      spawnProcess(cmd, args, opts) { seen.push({ cmd, args, env: opts.env }); }
    });
    await openFileWithApp(pathToFileURL(file).href, 'vscode', {
      home: root,
      platform: 'win32',
      env: { ...dirtyEnv, LOCALAPPDATA: root },
      exists: p => p === file || p === editor,
      spawnProcess(cmd, args, opts) { seen.push({ cmd, args, env: opts.env }); }
    });
    assert.equal(seen.length, 2);
    for (const call of seen) {
      assert.equal(call.env.USER_KEEP, '1');
      assert.equal(call.env.ELECTRON_RUN_AS_NODE, undefined);
      assert.equal(call.env.NODE_OPTIONS, undefined);
      assert.equal(call.env.ANTIGRAVITY_CSRF_TOKEN, undefined);
      assert.equal(call.env.ANTIGRAVITY_SIDECAR_TOKEN, undefined);
      assert.equal(call.env.AGY_POWERTOOLS_VERSION, undefined);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Issues #444 & #453: inspector sidecar timestamps status logs and skips launcher healing when enabled is false', () => {
  const mainSrc = readFileSync(join(process.cwd(), 'sidecars', 'inspector', 'main.mjs'), 'utf8');
  assert.match(mainSrc, /onStatus:\s*message\s*=>\s*console\.log\(`\[\$\{new Date\(\)\.toISOString\(\)\}\] \$\{message\}`\)/);
  assert.match(mainSrc, /const run = \(\) => \{\s*if \(settings\.get\(\)\.enabled === false\) return;/);
  assert.match(mainSrc, /onMissingDebugPort\(\) \{\s*if \(remoteSsh \|\| everConnectedDebugPort\) return;\s*const current = settings\.get\(\);\s*if \(current\.enabled === false\) return;\s*missingPortPolls\+\+;\s*scheduleHealLaunchers\(\);/);
});
