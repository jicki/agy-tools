import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, unlinkSync, renameSync, chmodSync, statSync, lstatSync, copyFileSync, utimesSync, realpathSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { atomicWriteJson } from './atomic-fs.mjs';

export const DEBUG_FLAG = '--remote-debugging-port=0';
const HAS_DEBUG_RE = /(?:^|\s)--remote-debugging-port(?:=\S+|\s+\d+|\b)/;
const STRIP_DEBUG_RE = /(?:^|\s+)--remote-debugging-port=0(?=\s|$)/g;
const PROMPT_COOLDOWN_MS = 10 * 60 * 1000;
const FRESH_INSTALL_GRACE_MS = 120 * 1000;

export function isRemoteSshEnvironment({ env = process.env } = {}) {
  if (env.DISPLAY || env.WAYLAND_DISPLAY) return false;
  return Boolean(
    env.ANTIGRAVITY_VSCODE_HOST === '1' ||
    env.SSH_CONNECTION ||
    env.SSH_CLIENT ||
    env.SSH_TTY
  );
}

export function injectDebugArg(args = '') {
  const trimmed = String(args || '').trim();
  if (HAS_DEBUG_RE.test(trimmed)) return trimmed;
  return trimmed ? `${trimmed} ${DEBUG_FLAG}` : DEBUG_FLAG;
}

export function removeDebugArg(args = '') {
  return String(args || '').replace(STRIP_DEBUG_RE, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function patchDesktopEntry(content) {
  let changed = false;
  const lines = String(content || '').split(/\r?\n/).map(line => {
    if (!/^Exec\s*=/.test(line) || HAS_DEBUG_RE.test(line)) return line;
    const eq = line.indexOf('=');
    const prefix = line.slice(0, eq + 1);
    const cmd = line.slice(eq + 1).trim();
    if (!/antigravity/i.test(cmd)) return line;
    const match = cmd.match(/^("[^"]+"|\S+)([\s\S]*)$/);
    if (!match) return line;
    changed = true;
    const rest = match[2].trim();
    return `${prefix}${match[1]} ${DEBUG_FLAG}${rest ? ` ${rest}` : ''}`;
  });
  return { content: lines.join('\n'), changed };
}

export function unpatchDesktopEntry(content) {
  let changed = false;
  const lines = String(content || '').split(/\r?\n/).map(line => {
    if (!/^Exec\s*=/.test(line) || !line.includes(DEBUG_FLAG)) return line;
    const next = line.replace(STRIP_DEBUG_RE, ' ').replace(/^(Exec\s*=\s*)/, '$1').replace(/\s{2,}/g, ' ').trimEnd();
    if (next !== line) changed = true;
    return next;
  });
  return { content: lines.join('\n'), changed };
}

function readJson(path, fallback = {}) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; }
}

function writeJson(path, value) {
  try {
    atomicWriteJson(path, value, { mode: 0o600 });
  } catch {}
}

export const MAC_DIRECT_LAUNCHER_NAME = 'Antigravity (Powertools).app';
export const MAC_DIRECT_LAUNCHER_BUNDLE_ID = 'com.whitebr1ck.agy-powertools.launcher';
const MAC_DIRECT_LAUNCHER_DISPLAY_NAME = 'Antigravity (Powertools)';
const MAC_DIRECT_LAUNCHER_MARKER = '.agy-powertools-launcher';
const MAC_LSREGISTER_PATH = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';
const MAC_MDIMPORT_PATH = '/usr/bin/mdimport';
const MAC_OPEN_PATH = '/usr/bin/open';

function isStrictChildPath(parentDir, targetPath) {
  if (!parentDir || !targetPath) return false;
  const base = resolve(parentDir);
  const target = resolve(targetPath);
  const cmpBase = process.platform === 'win32' ? base.toLowerCase() : base;
  const cmpTarget = process.platform === 'win32' ? target.toLowerCase() : target;
  const rel = relative(cmpBase, cmpTarget);
  if (!rel || isAbsolute(rel)) return false;
  const parts = rel.split(/[\\/]+/);
  return parts.length > 0 && parts.every(part => part && part !== '.' && part !== '..');
}

function isSymlinkPath(filePath) {
  try { return lstatSync(filePath).isSymbolicLink(); } catch { return false; }
}

function isMacDirectLauncherBundleName(filePath) {
  return basename(String(filePath || '')).toLowerCase() === MAC_DIRECT_LAUNCHER_NAME.toLowerCase();
}

function isMacHelperAppBundle(candidate) {
  if (!candidate) return false;
  const value = String(candidate);
  return /helper/i.test(basename(value)) || /[\\/]Contents[\\/]Frameworks[\\/]/i.test(value);
}

function isOwnedMacDirectLauncher(appPath) {
  if (!appPath || !existsSync(appPath) || isSymlinkPath(appPath)) return false;
  const markerPath = join(appPath, 'Contents', 'Resources', MAC_DIRECT_LAUNCHER_MARKER);
  try {
    if (existsSync(markerPath) && readFileSync(markerPath, 'utf8').trim() === MAC_DIRECT_LAUNCHER_BUNDLE_ID) {
      return true;
    }
  } catch {}
  const plistPath = join(appPath, 'Contents', 'Info.plist');
  try {
    if (existsSync(plistPath)) {
      const plist = readFileSync(plistPath, 'utf8');
      if (/<key>\s*CFBundleIdentifier\s*<\/key>\s*<string>\s*com\.whitebr1ck\.agy-powertools\.launcher\s*<\/string>/.test(plist)) {
        return true;
      }
    }
  } catch {}
  return false;
}

function isRemovableMacLauncher(home, appPath) {
  if (typeof appPath !== 'string' || !isAbsolute(appPath) || resolve(appPath) !== appPath) return false;
  const appsDir = join(resolve(home), 'Applications');
  return isStrictChildPath(appsDir, appPath)
    && dirname(appPath) === appsDir
    && isMacDirectLauncherBundleName(appPath)
    && !isSymlinkPath(appsDir)
    && isOwnedMacDirectLauncher(appPath);
}

function macIconSignature(iconPath) {
  if (!iconPath || !existsSync(iconPath)) return '';
  try {
    const st = statSync(iconPath);
    return `${Math.trunc(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function defaultRunCommand(cmd, args = [], options = {}) {
  try {
    return spawnSync(cmd, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 10000,
      ...options
    });
  } catch (error) {
    return { status: -1, error, stdout: '', stderr: '' };
  }
}

function runMacSystemTool(cmd, args, { runCommand, sandbox = false } = {}) {
  if (typeof runCommand === 'function') {
    try {
      return runCommand(cmd, args, { stdio: 'ignore', timeout: 5000 });
    } catch (error) {
      return { status: -1, error };
    }
  }
  if (!sandbox && process.platform === 'darwin' && existsSync(cmd)) {
    return defaultRunCommand(cmd, args, { stdio: 'ignore', timeout: 5000 });
  }
  return null;
}

function shSingleQuote(value) {
  return `'${String(value || '').replace(/'/g, "'\\''")}'`;
}

const MAC_APP_RUNTIME_RE = /\.app[\\/]+Contents[\\/]+(?:MacOS|Frameworks)[\\/]/i;

function isUsableMacNodeBinary(candidate) {
  if (typeof candidate !== 'string') return false;
  const trimmed = candidate.trim();
  if (!trimmed || /\.exe$/i.test(trimmed)) return false;
  if (MAC_APP_RUNTIME_RE.test(trimmed)) return false;
  return /(?:^|[\\/])(?:node|agy-node)(?:\d+(?:\.\d+)*)?$/i.test(trimmed);
}

function defaultPluginDirForHome(home, sandbox, scriptName = 'launch-macos.mjs') {
  const installed = join(home, '.gemini', 'config', 'plugins', 'agy-powertools');
  if (sandbox || existsSync(join(installed, 'scripts', scriptName))) {
    return installed;
  }
  return dirname(dirname(fileURLToPath(import.meta.url)));
}

function buildMacDirectLauncherPlist() {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    '  <key>CFBundleExecutable</key>',
    '  <string>launcher</string>',
    '  <key>CFBundleIdentifier</key>',
    `  <string>${MAC_DIRECT_LAUNCHER_BUNDLE_ID}</string>`,
    '  <key>CFBundleName</key>',
    `  <string>${MAC_DIRECT_LAUNCHER_DISPLAY_NAME}</string>`,
    '  <key>CFBundleDisplayName</key>',
    `  <string>${MAC_DIRECT_LAUNCHER_DISPLAY_NAME}</string>`,
    '  <key>CFBundlePackageType</key>',
    '  <string>APPL</string>',
    '  <key>CFBundleIconFile</key>',
    '  <string>icon</string>',
    '  <key>LSUIElement</key>',
    '  <true/>',
    '</dict>',
    '</plist>'
  ].join('\n') + '\n';
}

function buildMacDirectLauncherScript({ recordedNode = '', pluginDir, sourceApp }) {
  return [
    '#!/bin/sh',
    `RECORDED_NODE=${shSingleQuote(recordedNode)}`,
    `PLUGIN_DIR=${shSingleQuote(pluginDir)}`,
    `SOURCE_APP=${shSingleQuote(sourceApp)}`,
    'LAUNCH_SCRIPT="$PLUGIN_DIR/scripts/launch-macos.mjs"',
    '',
    'if [ ! -f "$LAUNCH_SCRIPT" ]; then',
    '  exec /usr/bin/open -a "$SOURCE_APP"',
    'fi',
    '',
    'NODE_BIN=""',
    'for candidate in \\',
    '  "$RECORDED_NODE" \\',
    '  "$HOME/Library/Application Support/Antigravity/bin/agy-node" \\',
    '  "/opt/homebrew/bin/node" \\',
    '  "/usr/local/bin/node"',
    'do',
    '  if [ -n "$candidate" ] && [ -x "$candidate" ]; then',
    '    NODE_BIN="$candidate"',
    '    break',
    '  fi',
    'done',
    '',
    'if [ -z "$NODE_BIN" ]; then',
    '  NODE_BIN="$(PATH="${PATH:-/usr/bin:/bin}:/opt/homebrew/bin:/usr/local/bin" command -v node 2>/dev/null || true)"',
    'fi',
    '',
    'if [ -n "$NODE_BIN" ] && [ -x "$NODE_BIN" ]; then',
    '  exec "$NODE_BIN" "$LAUNCH_SCRIPT" "$@"',
    'fi',
    '',
    'exec /usr/bin/open -a "$SOURCE_APP" --args --remote-debugging-port=0'
  ].join('\n') + '\n';
}

function clearLegacyMacLauncherAppRuntime(appPath) {
  const launcher = join(appPath, 'Contents', 'MacOS', 'launcher');
  try {
    if (!lstatSync(launcher).isFile() || !isStrictChildPath(realpathSync(appPath), realpathSync(launcher))) return false;
    const script = readFileSync(launcher, 'utf8');
    const recorded = script.match(/^#!\/bin\/sh\nRECORDED_NODE='((?:[^'\n]|'\\'')*)'\nPLUGIN_DIR=/);
    if (!recorded || !MAC_APP_RUNTIME_RE.test(recorded[1])) return false;
    // Keep the saved app and plugin paths, and let the existing Node lookup run.
    const updated = script.replace(/^RECORDED_NODE=.*$/m, "RECORDED_NODE=''");
    const temp = `${launcher}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temp, updated, { encoding: 'utf8', mode: 0o755, flag: 'wx' });
      try { chmodSync(temp, 0o755); } catch {}
      renameSync(temp, launcher);
    } finally {
      try { unlinkSync(temp); } catch {}
    }
    return true;
  } catch {
    return false;
  }
}

export function macDirectLauncherPath({ home = homedir() } = {}) {
  return join(home, 'Applications', MAC_DIRECT_LAUNCHER_NAME);
}

export function macDirectLauncherCliCommand({ pluginDir, home = homedir() } = {}) {
  const stdPluginDir = join(home, '.gemini', 'config', 'plugins', 'agy-powertools');
  if (!pluginDir || resolve(pluginDir) === resolve(stdPluginDir)) {
    return 'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"';
  }
  const scriptPath = join(pluginDir, 'scripts', 'launch-macos.mjs').replace(/(["\\$`])/g, '\\$1');
  return `node "${scriptPath}"`;
}

export function resolveMacSourceApp({ home = homedir(), env = process.env, execPath = process.execPath, sandbox = false, excludeAppDir = '', macSourceApp } = {}) {
  if (typeof macSourceApp === 'string') return macSourceApp;
  const resolvedHome = resolve(home);
  const excluded = excludeAppDir ? resolve(excludeAppDir) : '';
  const isUsableApp = candidate => {
    if (!candidate || !existsSync(candidate)) return false;
    if (isMacDirectLauncherBundleName(candidate)) return false;
    if (isMacHelperAppBundle(candidate)) return false;
    const resolved = resolve(candidate);
    if (resolved === excluded) return false;
    if (sandbox && !resolved.startsWith(resolvedHome + sep)) return false;
    return true;
  };
  for (const seed of [env.ANTIGRAVITY_AGENTAPI_EXE, execPath].filter(Boolean)) {
    for (let cur = dirname(seed); cur && cur !== dirname(cur); cur = dirname(cur)) {
      if (/Antigravity.*\.app$/i.test(basename(cur)) && isUsableApp(cur)) return cur;
    }
  }
  const candidates = [join(home, 'Applications', 'Antigravity.app')];
  if (!sandbox) candidates.unshift('/Applications/Antigravity.app');
  for (const candidate of candidates) {
    if (isUsableApp(candidate)) return candidate;
  }
  return '';
}

export function resolveMacAppIcon(sourceApp) {
  if (!sourceApp) return '';
  const resourcesDir = join(sourceApp, 'Contents', 'Resources');
  if (!existsSync(resourcesDir)) return '';
  let declared = '';
  try {
    const plist = readFileSync(join(sourceApp, 'Contents', 'Info.plist'), 'utf8');
    const raw = (plist.match(/<key>\s*CFBundleIconFile\s*<\/key>\s*<string>([^<]+)<\/string>/)?.[1] || '').trim();
    declared = raw ? basename(raw) : '';
  } catch {}
  const candidates = [
    declared && declared.toLowerCase().endsWith('.icns') ? declared : '',
    declared && !declared.toLowerCase().endsWith('.icns') ? `${declared}.icns` : '',
    'icon.icns',
    'Antigravity.icns',
    'app.icns',
    'electron.icns'
  ].filter(Boolean);
  for (const name of candidates) {
    const candidate = join(resourcesDir, name);
    if (existsSync(candidate)) return candidate;
  }
  try {
    const fallback = readdirSync(resourcesDir).sort().find(name => name.toLowerCase().endsWith('.icns'));
    if (fallback) return join(resourcesDir, fallback);
  } catch {}
  return '';
}

export function inspectMacDirectLauncher({
  home = homedir(),
  dataDir,
  pluginDir,
  env = process.env,
  execPath = process.execPath,
  platform = process.platform,
  sandbox = resolve(home) !== resolve(homedir()),
  macSourceApp
} = {}) {
  const supported = platform === 'darwin';
  const appPath = macDirectLauncherPath({ home });
  const cliCommand = macDirectLauncherCliCommand({ pluginDir, home });
  if (!supported) {
    return {
      supported: false,
      exists: false,
      optIn: false,
      appPath,
      cliCommand,
      sourceApp: '',
      iconUpToDate: false
    };
  }
  const resolvedDataDir = dataDir || join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  const stateFile = join(resolvedDataDir, 'launcher-state.json');
  const state = readJson(stateFile, {});
  const exists = isOwnedMacDirectLauncher(appPath);
  const optIn = Boolean(state?.macDirectLauncherOptIn);
  const sourceApp = resolveMacSourceApp({ home, env, execPath, sandbox, excludeAppDir: appPath, macSourceApp });
  let iconUpToDate = false;
  if (exists) {
    const sourceIcon = resolveMacAppIcon(sourceApp);
    if (!sourceIcon) {
      iconUpToDate = true;
    } else {
      const targetIcon = join(appPath, 'Contents', 'Resources', 'icon.icns');
      const currentSig = macIconSignature(sourceIcon);
      iconUpToDate = Boolean(existsSync(targetIcon) && currentSig && state?.macDirectLauncherIconSig === currentSig);
    }
  }
  return {
    supported: true,
    exists,
    optIn,
    appPath,
    cliCommand,
    sourceApp,
    iconUpToDate
  };
}

export function createMacDirectLauncher({
  home = homedir(),
  dataDir,
  pluginDir,
  nodePath,
  env = process.env,
  execPath = process.execPath,
  platform = process.platform,
  sandbox = resolve(home) !== resolve(homedir()),
  macSourceApp,
  runCommand
} = {}) {
  if (platform !== 'darwin') {
    throw new Error('macOS direct launcher is only supported on macOS.');
  }
  const appsDir = join(home, 'Applications');
  const appPath = macDirectLauncherPath({ home });
  if (!isStrictChildPath(appsDir, appPath) || isSymlinkPath(appPath)) {
    throw new Error('Invalid macOS launcher destination path.');
  }
  const sourceApp = resolveMacSourceApp({ home, env, execPath, sandbox, excludeAppDir: appPath, macSourceApp });
  if (!sourceApp) {
    throw new Error('Antigravity.app was not found in /Applications or ~/Applications.');
  }

  const resolvedPluginDir = pluginDir || defaultPluginDirForHome(home, sandbox);
  const candidateNode = typeof nodePath === 'string' ? nodePath : execPath;
  const recordedNode = isUsableMacNodeBinary(candidateNode) ? candidateNode.trim() : '';
  const macosDir = join(appPath, 'Contents', 'MacOS');
  const resourcesDir = join(appPath, 'Contents', 'Resources');
  const plistPath = join(appPath, 'Contents', 'Info.plist');
  const launcherPath = join(macosDir, 'launcher');
  const markerPath = join(resourcesDir, MAC_DIRECT_LAUNCHER_MARKER);
  const iconTargetPath = join(resourcesDir, 'icon.icns');

  mkdirSync(macosDir, { recursive: true });
  mkdirSync(resourcesDir, { recursive: true });

  const iconSource = resolveMacAppIcon(sourceApp);
  let iconConfigured = false;
  let iconSig = '';
  if (iconSource) {
    copyFileSync(iconSource, iconTargetPath);
    iconConfigured = true;
    iconSig = macIconSignature(iconSource);
  } else if (existsSync(iconTargetPath)) {
    try { unlinkSync(iconTargetPath); } catch {}
  }

  writeFileSync(plistPath, buildMacDirectLauncherPlist(), 'utf8');
  writeFileSync(markerPath, `${MAC_DIRECT_LAUNCHER_BUNDLE_ID}\n`, 'utf8');
  writeFileSync(
    launcherPath,
    buildMacDirectLauncherScript({ recordedNode, pluginDir: resolvedPluginDir, sourceApp }),
    { encoding: 'utf8', mode: 0o755 }
  );
  try { chmodSync(launcherPath, 0o755); } catch {}

  try {
    const now = new Date();
    utimesSync(appPath, now, now);
  } catch {}
  runMacSystemTool(MAC_LSREGISTER_PATH, ['-f', appPath], { runCommand, sandbox });
  runMacSystemTool(MAC_MDIMPORT_PATH, [appPath], { runCommand, sandbox });

  const resolvedDataDir = dataDir || join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  const stateFile = join(resolvedDataDir, 'launcher-state.json');
  const prevState = readJson(stateFile, { shortcuts: [], desktopEntries: [], macApps: [] });
  const nextMacApps = [...new Set([...(Array.isArray(prevState.macApps) ? prevState.macApps : []), appPath])];
  writeJson(stateFile, {
    ...prevState,
    macApps: nextMacApps,
    macDirectLauncherOptIn: true,
    macDirectLauncherIconSig: iconSig,
    macDirectLauncherAppPath: appPath
  });

  return {
    ok: true,
    supported: true,
    created: true,
    exists: true,
    optIn: true,
    appPath,
    sourceApp,
    iconConfigured,
    iconUpToDate: true,
    iconSig,
    cliCommand: macDirectLauncherCliCommand({ pluginDir: resolvedPluginDir, home })
  };
}

export function removeMacDirectLauncher({
  home = homedir(),
  dataDir,
  platform = process.platform,
  sandbox = resolve(home) !== resolve(homedir()),
  runCommand
} = {}) {
  if (platform !== 'darwin') {
    throw new Error('macOS direct launcher is only supported on macOS.');
  }
  const appsDir = join(home, 'Applications');
  const appPath = macDirectLauncherPath({ home });
  if (!isStrictChildPath(appsDir, appPath)) {
    throw new Error('Refusing to remove launcher outside ~/Applications.');
  }

  let removed = false;
  if (existsSync(appPath) || isSymlinkPath(appPath)) {
    if (isSymlinkPath(appPath)) {
      throw new Error('Refusing to remove symlinked launcher app.');
    }
    if (!isOwnedMacDirectLauncher(appPath)) {
      throw new Error('Refusing to remove unrecognized app bundle (missing Powertools bundle identifier/marker).');
    }
    runMacSystemTool(MAC_LSREGISTER_PATH, ['-u', appPath], { runCommand, sandbox });
    rmSync(appPath, { recursive: true, force: true });
    removed = true;
  }

  const resolvedDataDir = dataDir || join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  const stateFile = join(resolvedDataDir, 'launcher-state.json');
  if (existsSync(stateFile) || removed) {
    const prevState = readJson(stateFile, { shortcuts: [], desktopEntries: [], macApps: [] });
    const nextMacApps = (Array.isArray(prevState.macApps) ? prevState.macApps : []).filter(p => resolve(p) !== resolve(appPath));
    writeJson(stateFile, {
      ...prevState,
      macApps: nextMacApps,
      macDirectLauncherOptIn: false,
      macDirectLauncherIconSig: '',
      macDirectLauncherAppPath: ''
    });
  }

  return {
    ok: true,
    supported: true,
    removed,
    exists: false,
    optIn: false,
    appPath
  };
}

export function revealMacDirectLauncher({
  home = homedir(),
  platform = process.platform,
  runCommand
} = {}) {
  const appPath = macDirectLauncherPath({ home });
  if (platform !== 'darwin') {
    return { ok: false, supported: false, revealed: false, exists: false, appPath, reason: 'not-darwin' };
  }
  if (!existsSync(appPath)) {
    return { ok: false, supported: true, revealed: false, exists: false, appPath, reason: 'not-found' };
  }
  const runner = typeof runCommand === 'function' ? runCommand : defaultRunCommand;
  const res = runner(MAC_OPEN_PATH, ['-R', appPath], { stdio: 'ignore', timeout: 5000 });
  const ok = !res?.error && res?.status === 0;
  return {
    ok,
    supported: true,
    revealed: ok,
    exists: true,
    appPath,
    ...(ok ? {} : { reason: res?.error?.message || 'reveal-failed' })
  };
}

export function configureLaunchers({
  home = homedir(),
  dataDir,
  platform = process.platform,
  env = process.env,
  execPath = process.execPath,
  sandbox = resolve(home) !== resolve(homedir()),
  systemApplicationsDir = sandbox ? '' : '/usr/share/applications',
  runCommand,
  macSourceApp
} = {}) {
  const stateFile = dataDir ? join(dataDir, 'launcher-state.json') : '';
  const state = stateFile ? readJson(stateFile, { shortcuts: [], desktopEntries: [], macApps: [] }) : { shortcuts: [], desktopEntries: [], macApps: [] };
  const updated = [];
  let stateChanged = false;

  if (platform === 'linux') {
    const appsDir = join(sandbox ? join(home, '.local', 'share') : (env.XDG_DATA_HOME || join(home, '.local', 'share')), 'applications');
    const userDesktop = join(appsDir, 'antigravity.desktop');
    const systemDesktop = systemApplicationsDir ? join(systemApplicationsDir, 'antigravity.desktop') : '';
    if (existsSync(userDesktop)) {
      const patched = patchDesktopEntry(readFileSync(userDesktop, 'utf8'));
      if (patched.changed) {
        writeFileSync(userDesktop, patched.content, 'utf8');
        updated.push(userDesktop);
        if (!state.desktopEntries.some(e => e.path === userDesktop)) state.desktopEntries.push({ path: userDesktop, mode: 'patched' });
      }
    } else if (systemDesktop && existsSync(systemDesktop)) {
      const patched = patchDesktopEntry(readFileSync(systemDesktop, 'utf8'));
      if (patched.changed) {
        mkdirSync(appsDir, { recursive: true });
        writeFileSync(userDesktop, patched.content, 'utf8');
        updated.push(userDesktop);
        state.desktopEntries = [...state.desktopEntries.filter(e => e.path !== userDesktop), { path: userDesktop, mode: 'created' }];
      }
    }
  } else if (platform === 'darwin') {
    const optInApp = macDirectLauncherPath({ home });
    if (state.macDirectLauncherOptIn === true) {
      let iconRefreshed = false;
      const preservedMacDirectLauncher = isOwnedMacDirectLauncher(optInApp);
      if (preservedMacDirectLauncher) {
        const launcherRepaired = clearLegacyMacLauncherAppRuntime(optInApp);
        const sourceApp = resolveMacSourceApp({ home, env, execPath, sandbox, excludeAppDir: optInApp, macSourceApp });
        const iconSource = resolveMacAppIcon(sourceApp);
        const iconTarget = join(optInApp, 'Contents', 'Resources', 'icon.icns');
        const currentIconSig = macIconSignature(iconSource);
        if (iconSource && (!existsSync(iconTarget) || state.macDirectLauncherIconSig !== currentIconSig)) {
          try {
            mkdirSync(join(optInApp, 'Contents', 'Resources'), { recursive: true });
            copyFileSync(iconSource, iconTarget);
            const now = new Date();
            utimesSync(optInApp, now, now);
            runMacSystemTool(MAC_LSREGISTER_PATH, ['-f', optInApp], { runCommand, sandbox });
            state.macDirectLauncherIconSig = currentIconSig;
            state.macDirectLauncherAppPath = optInApp;
            if (!Array.isArray(state.macApps)) state.macApps = [];
            if (!state.macApps.includes(optInApp)) state.macApps.push(optInApp);
            iconRefreshed = true;
            if (stateFile) writeJson(stateFile, state);
          } catch {}
        }
        if (launcherRepaired || iconRefreshed) updated.push(optInApp);
      }
      return { updated, removedLegacyMacApps: [], preservedMacDirectLauncher, iconRefreshed };
    }

    // No longer auto-create a duplicate "Antigravity (Powertools).app" wrapper on macOS unless opted in;
    // clean up any legacy wrapper app left over from older plugin versions.
    const legacyTargets = [...new Set([...(Array.isArray(state.macApps) ? state.macApps : []), optInApp])];
    const removedLegacyMacApps = [];
    for (const appDir of legacyTargets) {
      if (isRemovableMacLauncher(home, appDir)) {
        try {
          runMacSystemTool(MAC_LSREGISTER_PATH, ['-u', appDir], { runCommand, sandbox });
          rmSync(appDir, { recursive: true, force: true });
          removedLegacyMacApps.push(appDir);
        } catch {}
      }
    }
    state.macApps = [];
    if (stateFile && (removedLegacyMacApps.length || existsSync(stateFile))) writeJson(stateFile, state);
    return { updated, removedLegacyMacApps };
  }

  if (stateFile && (updated.length || stateChanged || existsSync(stateFile))) writeJson(stateFile, state);
  return { updated };
}

export function restoreLaunchers({
  home = homedir(),
  dataDir,
  platform = process.platform,
  env = process.env,
  sandbox = resolve(home) !== resolve(homedir()),
  runCommand
} = {}) {
  const stateFile = dataDir ? join(dataDir, 'launcher-state.json') : '';
  const state = stateFile ? readJson(stateFile, { shortcuts: [], desktopEntries: [], macApps: [] }) : { shortcuts: [], desktopEntries: [], macApps: [] };
  const restored = [];

  if (platform === 'linux') {
    const fallbackPath = join(sandbox ? join(home, '.local', 'share') : (env.XDG_DATA_HOME || join(home, '.local', 'share')), 'applications', 'antigravity.desktop');
    const entries = state.desktopEntries?.length ? state.desktopEntries : [{ path: fallbackPath, mode: 'patched' }];
    for (const entry of entries) {
      if (!entry?.path || !existsSync(entry.path)) continue;
      if (entry.mode === 'created' && resolve(entry.path).startsWith(resolve(home))) {
        try { unlinkSync(entry.path); restored.push(entry.path); } catch {}
      } else {
        const unpatched = unpatchDesktopEntry(readFileSync(entry.path, 'utf8'));
        if (unpatched.changed) {
          writeFileSync(entry.path, unpatched.content, 'utf8');
          restored.push(entry.path);
        }
      }
    }
  } else if (platform === 'darwin') {
    const targets = [...new Set([
      ...(Array.isArray(state.macApps) ? state.macApps : []),
      state.macDirectLauncherAppPath,
      macDirectLauncherPath({ home })
    ].filter(Boolean))];
    for (const appDir of targets) {
      if (isRemovableMacLauncher(home, appDir)) {
        try {
          runMacSystemTool(MAC_LSREGISTER_PATH, ['-u', appDir], { runCommand, sandbox });
          rmSync(appDir, { recursive: true, force: true });
          restored.push(appDir);
        } catch {}
      }
    }
    state.macApps = [];
    state.macDirectLauncherOptIn = false;
    state.macDirectLauncherIconSig = '';
    state.macDirectLauncherAppPath = '';
  }

  if (stateFile && existsSync(stateFile)) {
    try { unlinkSync(stateFile); } catch { writeJson(stateFile, state); }
  }
  return { restored };
}

export function resolveAntigravityExecutable({ platform = process.platform, env = process.env, home = homedir(), execPath = process.execPath } = {}) {
  const agentExe = env.ANTIGRAVITY_AGENTAPI_EXE || '';
  if (platform === 'darwin') {
    for (const seed of [agentExe, execPath].filter(Boolean)) {
      for (let cur = dirname(seed); cur && cur !== dirname(cur); cur = dirname(cur)) {
        if (/Antigravity.*\.app$/i.test(basename(cur)) && !isMacDirectLauncherBundleName(cur) && !isMacHelperAppBundle(cur) && existsSync(cur)) return cur;
      }
    }
    for (const candidate of ['/Applications/Antigravity.app', join(home, 'Applications', 'Antigravity.app')]) {
      if (existsSync(candidate)) return candidate;
    }
    return '';
  }
  if (env.APPIMAGE && existsSync(env.APPIMAGE)) return env.APPIMAGE;
  if (agentExe) {
    const candidate = join(dirname(dirname(dirname(agentExe))), 'antigravity');
    if (existsSync(candidate)) return candidate;
  }
  if (execPath && /^antigravity$/i.test(basename(execPath)) && existsSync(execPath)) {
    return execPath;
  }
  for (const candidate of ['/usr/share/antigravity/antigravity', '/opt/Antigravity/antigravity', '/usr/bin/antigravity']) {
    if (existsSync(candidate)) return candidate;
  }
  return '';
}

export function manualLaunchCommand({ platform = process.platform, env = process.env, home = homedir(), execPath = process.execPath } = {}) {
  const target = resolveAntigravityExecutable({ platform, env, home, execPath });
  if (!target) return '';
  if (platform === 'darwin') return `open -n -a "${target}" --args ${DEBUG_FLAG}`;
  return `"${target}" ${DEBUG_FLAG}`;
}

export function cleanGuiEnv(env) {
  const copy = { ...env };
  for (const key of Object.keys(copy)) {
    const upper = key.toUpperCase();
    if (
      upper === 'ELECTRON_RUN_AS_NODE' ||
      upper === 'NODE_OPTIONS' ||
      upper === 'NODE_USE_ENV_PROXY' ||
      upper.startsWith('ANTIGRAVITY_SIDECAR_') ||
      upper === 'ANTIGRAVITY_LS_ADDRESS' ||
      upper === 'ANTIGRAVITY_CSRF_TOKEN' ||
      upper === 'ANTIGRAVITY_AGENTAPI_EXE' ||
      upper.startsWith('AGY_PROXY_') ||
      upper.startsWith('AGY_RELAUNCH_') ||
      upper.startsWith('AGY_UPDATE_') ||
      upper.startsWith('AGY_ONBOARDING_') ||
      upper === 'AGY_POWERTOOLS_VERSION'
    ) {
      delete copy[key];
    }
  }
  return copy;
}

export function scheduleRelaunchWithDebugPort({
  dataDir,
  home = homedir(),
  platform = process.platform,
  env = process.env,
  execPath = process.execPath,
  spawnProcess = spawn
} = {}) {
  const target = resolveAntigravityExecutable({ platform, env, home, execPath });
  if (!target) throw new Error('未找到 Antigravity 启动程序');
  if (dataDir) {
    const stateFile = join(dataDir, 'relaunch-state.json');
    const prev = readJson(stateFile, {});
    writeJson(stateFile, { ...prev, lastRelaunchAt: Date.now(), lastPromptLsAddress: env.ANTIGRAVITY_LS_ADDRESS || '' });
  }
  const childEnv = { ...cleanGuiEnv(env), AGY_RELAUNCH_TARGET: target };

  if (platform === 'darwin') {
    // 只向主 Electron 进程发 SIGTERM（避免 osascript 触发 macOS Automation 授权弹窗），
    // 让 Electron 自行刷新 Cookies/LevelDB/Keychain 并关闭 Helper 与 language_server；
    // 等整个 .app/Contents/ 进程树退出后再升级清理残留进程，最后不带 -n 重新打开。
    const drainAndLaunchScript = [
      'bundle_pids() { /bin/ps -axww -o pid=,comm= | /usr/bin/awk -v self="$$" -v p="$1" \'BEGIN { lp = tolower(p) } { pid=$1; sub(/^ *[0-9]+ +/, ""); if (pid != self && index(tolower($0), lp) == 1) print pid }\'; }',
      'bundle_alive() { /bin/ps -axww -o pid=,comm= | /usr/bin/awk -v self="$$" -v p="$AGY_RELAUNCH_TARGET/Contents/" \'BEGIN { lp = tolower(p) } { pid=$1; sub(/^ *[0-9]+ +/, ""); if (pid != self && index(tolower($0), lp) == 1) found=1 } END { exit !found }\'; }',
      'main_pids=$(bundle_pids "$AGY_RELAUNCH_TARGET/Contents/MacOS/")',
      'if [ -n "$main_pids" ]; then kill -TERM $main_pids >/dev/null 2>&1 || true; fi',
      'i=0; while [ $i -lt 40 ] && bundle_alive; do sleep 0.25; i=$((i+1)); done',
      'pids=$(bundle_pids "$AGY_RELAUNCH_TARGET/Contents/")',
      'if [ -n "$pids" ]; then kill -TERM $pids >/dev/null 2>&1 || true; i=0; while [ $i -lt 8 ] && bundle_alive; do sleep 0.25; i=$((i+1)); done; pids=$(bundle_pids "$AGY_RELAUNCH_TARGET/Contents/"); if [ -n "$pids" ]; then kill -KILL $pids >/dev/null 2>&1 || true; i=0; while [ $i -lt 15 ] && bundle_alive; do sleep 0.2; i=$((i+1)); done; fi; fi',
      'sleep 1.0',
      'target="$AGY_RELAUNCH_TARGET"; unset AGY_RELAUNCH_TARGET',
      '/usr/bin/open -a "$target" --args --remote-debugging-port=0 >/dev/null 2>&1'
    ].join('\n');
    // 双重 fork：让重启子 shell 被 launchd 接管，避免 Antigravity 退出时连带杀掉 sidecar 子进程树。
    const script = `trap '' HUP TERM\n(\n${drainAndLaunchScript}\n) </dev/null >/dev/null 2>&1 &`;
    const child = spawnProcess('sh', ['-c', script], { detached: true, stdio: 'ignore', env: childEnv });
    child.unref?.();
    return { scheduled: true, target };
  }

  let targetReal = target;
  try { targetReal = realpathSync(target); } catch {}
  const script = [
    "trap '' HUP TERM",
    'main_pids=$(ps -eo pid=,args= | awk -v p="$AGY_RELAUNCH_TARGET" -v r="$AGY_RELAUNCH_REAL" \'{ pid=$1; sub(/^ *[0-9]+ +/, ""); m=($0 == p || index($0, p " ") == 1 || (r != "" && ($0 == r || index($0, r " ") == 1))); if (m && index($0, " --type=") == 0 && index($0, " --import=") == 0) print pid }\')',
    'if [ -n "$main_pids" ]; then kill -TERM $main_pids >/dev/null 2>&1 || true; else pids=$(ps -eo pid=,args= | awk -v p="$AGY_RELAUNCH_TARGET" -v r="$AGY_RELAUNCH_REAL" \'{ pid=$1; sub(/^ *[0-9]+ +/, ""); if ($0 == p || index($0, p " ") == 1 || (r != "" && ($0 == r || index($0, r " ") == 1))) print pid }\'); if [ -n "$pids" ]; then kill -TERM $pids >/dev/null 2>&1 || true; fi; fi',
    'i=0; while [ $i -lt 25 ] && ps -eo args= | awk -v p="$AGY_RELAUNCH_TARGET" -v r="$AGY_RELAUNCH_REAL" \'{ sub(/^ +/, ""); if ($0 == p || index($0, p " ") == 1 || (r != "" && ($0 == r || index($0, r " ") == 1))) found=1 } END { exit !found }\'; do sleep 0.3; i=$((i+1)); done',
    'rem_pids=$(ps -eo pid=,args= | awk -v p="$AGY_RELAUNCH_TARGET" -v r="$AGY_RELAUNCH_REAL" \'{ pid=$1; sub(/^ *[0-9]+ +/, ""); if ($0 == p || index($0, p " ") == 1 || (r != "" && ($0 == r || index($0, r " ") == 1))) print pid }\')',
    'if [ -n "$rem_pids" ]; then kill -TERM $rem_pids >/dev/null 2>&1 || true; sleep 0.8; rem_pids=$(ps -eo pid=,args= | awk -v p="$AGY_RELAUNCH_TARGET" -v r="$AGY_RELAUNCH_REAL" \'{ pid=$1; sub(/^ *[0-9]+ +/, ""); if ($0 == p || index($0, p " ") == 1 || (r != "" && ($0 == r || index($0, r " ") == 1))) print pid }\'); if [ -n "$rem_pids" ]; then kill -KILL $rem_pids >/dev/null 2>&1 || true; i=0; while [ $i -lt 15 ] && ps -eo args= | awk -v p="$AGY_RELAUNCH_TARGET" -v r="$AGY_RELAUNCH_REAL" \'{ sub(/^ +/, ""); if ($0 == p || index($0, p " ") == 1 || (r != "" && ($0 == r || index($0, r " ") == 1))) found=1 } END { exit !found }\'; do sleep 0.2; i=$((i+1)); done; fi; fi',
    'sleep 0.6',
    'target="$AGY_RELAUNCH_TARGET"; unset AGY_RELAUNCH_TARGET AGY_RELAUNCH_REAL',
    'nohup "$target" --remote-debugging-port=0 >/dev/null 2>&1 &'
  ].join('\n');
  const child = spawnProcess('sh', ['-c', script], { detached: true, stdio: 'ignore', env: { ...childEnv, AGY_RELAUNCH_REAL: targetReal } });
  child.unref?.();
  return { scheduled: true, target };
}

export function shouldPromptPostUpdate({
  dataDir,
  installDir,
  env = process.env,
  now = Date.now()
} = {}) {
  if (!env.ANTIGRAVITY_LS_ADDRESS || env.ELECTRON_OZONE_PLATFORM_HINT === 'headless' || env.AGY_POWERTOOLS_NO_PROMPT === '1') {
    return { prompt: false, reason: 'non-interactive' };
  }
  if (installDir) {
    try {
      const mtimeMs = statSync(join(installDir, '.agy-install.json')).mtimeMs;
      if (Number.isFinite(mtimeMs) && now - mtimeMs > -5000 && now - mtimeMs < FRESH_INSTALL_GRACE_MS) {
        return { prompt: false, reason: 'fresh-install' };
      }
    } catch {}
  }
  if (dataDir) {
    const state = readJson(join(dataDir, 'relaunch-state.json'), {});
    if (state.lastPromptLsAddress && state.lastPromptLsAddress === env.ANTIGRAVITY_LS_ADDRESS) {
      return { prompt: false, reason: 'already-prompted-session' };
    }
    if ((state.lastPromptAt && now - state.lastPromptAt < PROMPT_COOLDOWN_MS) ||
        (state.lastRelaunchAt && now - state.lastRelaunchAt < PROMPT_COOLDOWN_MS)) {
      return { prompt: false, reason: 'cooldown' };
    }
  }
  return { prompt: true, reason: 'ready' };
}

export function maybePromptPostUpdateRelaunch({
  dataDir,
  installDir,
  language = 'zh-CN',
  platform = process.platform,
  env = process.env,
  home = homedir(),
  now = Date.now(),
  relaunch = scheduleRelaunchWithDebugPort
} = {}) {
  const decision = shouldPromptPostUpdate({ dataDir, installDir, env, now });
  if (!decision.prompt) return { prompted: false, reason: decision.reason };
  const target = resolveAntigravityExecutable({ platform, env, home });
  if (!target) return { prompted: false, reason: 'executable-not-found' };

  if (dataDir) {
    const stateFile = join(dataDir, 'relaunch-state.json');
    const prev = readJson(stateFile, {});
    writeJson(stateFile, { ...prev, lastPromptAt: now, lastPromptLsAddress: env.ANTIGRAVITY_LS_ADDRESS });
  }

  const text = (zh,en) => language === 'en' ? en : zh;
  const message = [text('检测到 Antigravity 已升级，请重启以重新启用 Powertools 插件。','Antigravity was updated. Restart to re-enable the Powertools plugin?'),
    text('是否现在立即重启客户端？（当前会话记录会自动保留）','Your open conversations will be preserved.')].join('\n\n');

  if (platform === 'darwin') {
    const btnLater = text('稍后','Later');
    const btnNow = text('立即重启','Restart Now');
    const script = `display dialog ${JSON.stringify(message)} with title "Agy Powertools" buttons {${JSON.stringify(btnLater)}, ${JSON.stringify(btnNow)}} default button ${JSON.stringify(btnNow)}`;
    const child = spawn('osascript', ['-e', script], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    child.stdout?.on('data', chunk => { out += chunk; });
    child.on('exit', code => {
      if (code === 0 && out.includes(btnNow)) {
        try { relaunch({ dataDir, home, platform, env }); } catch {}
      }
    });
    child.unref?.();
    return { prompted: true };
  }

  return { prompted: false, reason: 'unsupported-dialog-platform' };
}

const AUTO_RELAUNCH_COOLDOWN_MS = 120 * 1000;
const AUTO_RELAUNCH_MAX_CONSECUTIVE = 2;

function readRelaunchAck(ackPath, nonce) {
  if (!ackPath || !nonce) return null;
  const ack = readJson(ackPath, null);
  return ack?.nonce === nonce && ['ready', 'restored', 'launched', 'failed'].includes(ack.state) ? ack : null;
}

function removeCurrentRelaunchJob({ localJobPath, jobPath, nonce }) {
  const path = localJobPath || jobPath;
  try { if (path && nonce && readJson(path, null)?.nonce === nonce) unlinkSync(path); } catch {}
}

export async function waitForRelaunchAck({ ackPath, nonce, timeoutMs = 6000, pollIntervalMs = 80 } = {}) {
  if (!ackPath || !nonce) return null;
  const deadline = Date.now() + Math.max(0, Number(timeoutMs) || 0);
  const step = Math.max(10, Number(pollIntervalMs) || 80);
  while (true) {
    const ack = readRelaunchAck(ackPath, nonce);
    if (ack) return ack;
    const remaining = deadline - Date.now();
    if (remaining <= 0) return null;
    await new Promise(resolvePromise => setTimeout(resolvePromise, Math.min(step, remaining)));
  }
}

export function recordRelaunchBlocked({ dataDir, now = Date.now(), reason = 'relaunch-blocked' } = {}) {
  if (!dataDir) return;
  const stateFile = join(dataDir, 'relaunch-state.json');
  const prev = readJson(stateFile, {});
  writeJson(stateFile, { ...prev, lastRelaunchAt: 0, lastRelaunchBlockedAt: now, lastRelaunchBlockedReason: reason });
}

export async function verifyRelaunchStarted(
  scheduleResult,
  { dataDir, timeoutMs = 6000, pollIntervalMs = 80, waitForAck = waitForRelaunchAck, now = Date.now() } = {}
) {
  if (!scheduleResult?.scheduled) {
    if (scheduleResult) removeCurrentRelaunchJob(scheduleResult);
    return {
      ...(scheduleResult || {}),
      scheduled: false,
      confirmed: false,
      manualRestartRequired: true,
      reason: scheduleResult?.reason || 'relaunch-failed'
    };
  }
  const { retryLaunch, ...result } = scheduleResult;
  if (!result.ackPath || !result.nonce) {
    return { ...result, scheduled: true, confirmed: true, manualRestartRequired: false };
  }
  let ack;
  while (true) {
    // Each transport tries the SAME job. Workers claim that nonce before issuing an ACK.
    ack = await waitForAck({ ackPath: result.ackPath, nonce: result.nonce, timeoutMs, pollIntervalMs });
    if (ack?.nonce !== result.nonce) ack = readRelaunchAck(result.ackPath, result.nonce);
    if (ack) break;
    const method = retryLaunch?.();
    if (!method) break;
    result.launchMethod = method;
  }
  if (ack) {
    if (ack.state === 'failed' || ack.ok === false || ack.restoreFailed === true) {
      removeCurrentRelaunchJob(result);
      if (dataDir) {
        const stateFile = join(dataDir, 'relaunch-state.json');
        const prev = readJson(stateFile, null);
        if (prev && typeof prev === 'object') writeJson(stateFile, { ...prev, lastRelaunchAt: 0 });
      }
      return {
        ...result,
        scheduled: false,
        confirmed: false,
        manualRestartRequired: true,
        reason: ack.reason || 'relaunch-failed',
        appliedSwitchId: ack.appliedSwitchId,
        restoreFailed: ack.restoreFailed === true,
        workerPid: ack.pid || null
      };
    }
    return { ...result, scheduled: true, confirmed: true, manualRestartRequired: false, workerPid: ack.pid || null };
  }
  removeCurrentRelaunchJob(result);
  if (dataDir) recordRelaunchBlocked({ dataDir, now, reason: 'relaunch-blocked' });
  return { ...result, scheduled: false, confirmed: false, manualRestartRequired: true, reason: 'relaunch-blocked' };
}

export function recordDebugPortReady({ dataDir } = {}) {
  if (!dataDir) return;
  const stateFile = join(dataDir, 'relaunch-state.json');
  const prev = readJson(stateFile, null);
  if (!prev) return;
  const hasBlockedToClear = Boolean(prev.lastRelaunchBlockedAt || prev.lastRelaunchBlockedReason);
  if (!prev.consecutiveAutoRelaunches && !prev.lastRelaunchAt && !prev.lastAutoRelaunchAt && !hasBlockedToClear) return;
  writeJson(stateFile, {
    ...prev,
    consecutiveAutoRelaunches: 0,
    lastRelaunchAt: 0,
    lastAutoRelaunchAt: 0,
    lastRelaunchBlockedAt: 0,
    lastRelaunchBlockedReason: ''
  });
}

export function shouldAutoRelaunchMac({
  dataDir,
  platform = process.platform,
  env = process.env,
  enabled = true,
  now = Date.now()
} = {}) {
  if (platform !== 'darwin') return { relaunch: false, reason: 'not-darwin' };
  if (!enabled) return { relaunch: false, reason: 'disabled' };
  if (!env.ANTIGRAVITY_LS_ADDRESS || env.ELECTRON_OZONE_PLATFORM_HINT === 'headless' || env.AGY_POWERTOOLS_NO_PROMPT === '1') {
    return { relaunch: false, reason: 'non-interactive' };
  }
  if (dataDir) {
    const state = readJson(join(dataDir, 'relaunch-state.json'), {});
    if (state.lastAutoRelaunchLsAddress && state.lastAutoRelaunchLsAddress === env.ANTIGRAVITY_LS_ADDRESS) {
      return { relaunch: false, reason: 'already-attempted-session' };
    }
    if ((state.lastAutoRelaunchAt && now - state.lastAutoRelaunchAt < AUTO_RELAUNCH_COOLDOWN_MS) ||
        (state.lastRelaunchAt && now - state.lastRelaunchAt < AUTO_RELAUNCH_COOLDOWN_MS)) {
      return { relaunch: false, reason: 'cooldown' };
    }
    if ((state.consecutiveAutoRelaunches || 0) >= AUTO_RELAUNCH_MAX_CONSECUTIVE) {
      return { relaunch: false, reason: 'circuit-open' };
    }
  }
  return { relaunch: true, reason: 'ready' };
}

export function maybeAutoRelaunchMac({
  dataDir,
  home = homedir(),
  platform = process.platform,
  env = process.env,
  enabled = true,
  now = Date.now(),
  relaunch = scheduleRelaunchWithDebugPort
} = {}) {
  const decision = shouldAutoRelaunchMac({ dataDir, platform, env, enabled, now });
  if (!decision.relaunch) return { relaunched: false, reason: decision.reason };
  const target = resolveAntigravityExecutable({ platform, env, home });
  if (!target) return { relaunched: false, reason: 'executable-not-found' };
  if (dataDir) {
    const stateFile = join(dataDir, 'relaunch-state.json');
    const prev = readJson(stateFile, {});
    writeJson(stateFile, {
      ...prev,
      lastAutoRelaunchAt: now,
      lastAutoRelaunchLsAddress: env.ANTIGRAVITY_LS_ADDRESS,
      consecutiveAutoRelaunches: (prev.consecutiveAutoRelaunches || 0) + 1
    });
  }
  try {
    const res = relaunch({ dataDir, home, platform, env });
    return { relaunched: Boolean(res?.scheduled), target, reason: 'scheduled' };
  } catch (error) {
    return { relaunched: false, reason: 'launch-failed', error: error.message };
  }
}

export function createColdStartRelaunchCoordinator({
  dataDir,
  home = homedir(),
  platform = process.platform,
  env = process.env,
  now = () => Date.now(),
  relaunch = scheduleRelaunchWithDebugPort
} = {}) {
  let relaunchScheduled = false;
  const currentNow = () => (typeof now === 'function' ? now() : now);

  const attemptMac = ({ enabled = true } = {}) => {
    if (relaunchScheduled) return { relaunched: false, reason: 'already-attempted-session' };
    const res = maybeAutoRelaunchMac({
      dataDir,
      home,
      platform,
      env,
      enabled,
      now: currentNow(),
      relaunch
    });
    if (res?.relaunched) relaunchScheduled = true;
    return res;
  };

  return {
    attemptMac,
    isScheduled: () => relaunchScheduled
  };
}
