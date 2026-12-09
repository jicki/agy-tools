import { getLocalePack } from './locales/index.mjs';
import { toZhTw } from './zh-tw.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, unlinkSync, renameSync, chmodSync, statSync, lstatSync, copyFileSync, utimesSync, realpathSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { fileURLToPath, pathToFileURL } from 'node:url';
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

  const entries = getLocalePack(language);
  const text = (zh,en) => language === 'zh-CN' ? zh : language === 'zh-TW' ? toZhTw(zh) : entries?.uiEntries[en] || entries?.entries[en] || en;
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
  macAutoRelaunch = true,
  now = Date.now()
} = {}) {
  if (platform !== 'darwin') return { relaunch: false, reason: 'not-darwin' };
  if (!enabled || !macAutoRelaunch) return { relaunch: false, reason: 'disabled' };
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
  macAutoRelaunch = true,
  now = Date.now(),
  relaunch = scheduleRelaunchWithDebugPort
} = {}) {
  const decision = shouldAutoRelaunchMac({ dataDir, platform, env, enabled, macAutoRelaunch, now });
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

  const attemptMac = ({ enabled = true, macAutoRelaunch = true } = {}) => {
    if (relaunchScheduled) return { relaunched: false, reason: 'already-attempted-session' };
    const res = maybeAutoRelaunchMac({
      dataDir,
      home,
      platform,
      env,
      enabled,
      macAutoRelaunch,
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

const WINDOWS_RUNNABLE_EXTENSIONS = new Set([
  '.exe', '.com', '.bat', '.cmd', '.ps1', '.psm1', '.psd1',
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.hta',
  '.msi', '.msp', '.scr', '.pif', '.reg', '.msc', '.cpl', '.lnk', '.url', '.jar'
]);

export function isWindowsRunnableFile(filePath) {
  const withoutDrive = String(filePath || '').replace(/^(?:\\\\\?\\)?[a-z]:/i, '');
  if (withoutDrive.includes(':')) return true; // Refuse NTFS alternate data streams.
  return WINDOWS_RUNNABLE_EXTENSIONS.has(win32.extname(withoutDrive.replace(/[. ]+$/, '')).toLowerCase());
}

function isNonGlobalIpv4(host) {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some(n => n < 0 || n > 255)) return false;
  if (a === 10 || a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isNonGlobalIp(address) {
  const addr = String(address || '').trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  const ver = isIP(addr);
  if (ver === 4) return isNonGlobalIpv4(addr);
  if (ver === 6) {
    if (addr === '::1') return true;
    const mapped = addr.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mapped) return isNonGlobalIpv4(mapped[1]);
    return /^f[cd][0-9a-f]{2}:/.test(addr) || /^fe[89ab][0-9a-f]:/.test(addr);
  }
  return false;
}

function isLoopbackOrKernelHost(hostname, platform) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (platform === 'win32' && host === 'wsl$') return true;
  return false;
}

const COLON_LINE_SUFFIX_RE = /(?::|%3a)(\d+)(?:(?::|%3a)(\d+))?(?:-(\d+)(?:(?::|%3a)(\d+))?)?$/i;
const HASH_LINE_ANCHOR_RE = /^(?:L(\d+)(?:(?:C|:)(\d+))?(?:-L?\d+(?:(?:C|:)\d+)?)?|(\d+)(?:-\d+)?)$/i;
const TRAILING_HASH_LINE_ANCHOR_RE = /(?:#|%23)(?:L(\d+)(?:(?:C|:|%3a)(\d+))?(?:-L?\d+(?:(?:C|:|%3a)\d+)?)?|(\d+)(?:-\d+)?)$/i;

function splitTrailingColonLineSuffix(uriWithoutFragment) {
  const queryIdx = uriWithoutFragment.indexOf('?');
  const pathPart = queryIdx >= 0 ? uriWithoutFragment.slice(0, queryIdx) : uriWithoutFragment;
  const queryPart = queryIdx >= 0 ? uriWithoutFragment.slice(queryIdx) : '';
  const slashIdx = Math.max(pathPart.lastIndexOf('/'), pathPart.lastIndexOf('\\'));
  const dirPart = slashIdx >= 0 ? pathPart.slice(0, slashIdx + 1) : '';
  const basePart = slashIdx >= 0 ? pathPart.slice(slashIdx + 1) : pathPart;
  const match = basePart.match(COLON_LINE_SUFFIX_RE);
  if (!match || match.index <= 0) {
    return { uri: uriWithoutFragment, line: null, column: null };
  }
  const line = Number(match[1]);
  const col = match[2] !== undefined ? Number(match[2]) : null;
  const endLine = match[3] !== undefined ? Number(match[3]) : null;
  const endCol = match[4] !== undefined ? Number(match[4]) : null;
  if (!(Number.isInteger(line) && line > 0)) {
    return { uri: uriWithoutFragment, line: null, column: null };
  }
  if (col !== null && !(Number.isInteger(col) && col > 0)) {
    return { uri: uriWithoutFragment, line: null, column: null };
  }
  if (endLine !== null && !(Number.isInteger(endLine) && endLine > 0)) {
    return { uri: uriWithoutFragment, line: null, column: null };
  }
  if (endCol !== null && !(Number.isInteger(endCol) && endCol > 0)) {
    return { uri: uriWithoutFragment, line: null, column: null };
  }
  const strippedBase = basePart.slice(0, match.index);
  return {
    uri: `${dirPart}${strippedBase}${queryPart}`,
    line,
    column: col
  };
}

function parseHashLineMatch(match) {
  if (!match) return { line: null, column: null };
  const line = Number(match[1] || match[3]);
  const col = match[2] ? Number(match[2]) : null;
  return {
    line: Number.isInteger(line) && line > 0 ? line : null,
    column: Number.isInteger(col) && col > 0 ? col : null
  };
}

function normalizeFileUriHash(uri) {
  let s = String(uri || '').trim();
  // RFC 8089 Appendix E.3.2: normalize 4-slash UNC URIs (file:////host/share/...) to file://host/share/...
  s = s.replace(/^file:\/\/\/\/([^/\\]+)/i, 'file://$1');
  s = s.replace(/^file:\/\/\/(?:\\\\|%5c%5c)([^/\\]+)/i, 'file://$1');
  let hashAnchor = { line: null, column: null };
  const hashIdx = s.indexOf('#');
  if (hashIdx >= 0) {
    const before = s.slice(0, hashIdx);
    const rawFrag = s.slice(hashIdx + 1);
    const decodedFragSep = rawFrag.replace(/%2f/gi, '/').replace(/%5c/gi, '/');
    let decodedForAnchor = rawFrag;
    try { decodedForAnchor = decodeURIComponent(rawFrag); } catch { /* Keep raw fragment. */ }
    const directLineMatch = decodedFragSep.match(HASH_LINE_ANCHOR_RE) || decodedForAnchor.match(HASH_LINE_ANCHOR_RE);
    const beforeWithoutColon = splitTrailingColonLineSuffix(before).uri;
    const isDocHeading = /\.(?:md|markdown|html?|rst|adoc|pdf)$/i.test(beforeWithoutColon) && /^[^/\\#?.]+$/.test(decodedFragSep);
    if (directLineMatch) {
      hashAnchor = parseHashLineMatch(directLineMatch);
      s = before;
    } else if (isDocHeading) {
      s = before;
    } else {
      let tail = decodedFragSep;
      const trailingLineMatch = tail.match(TRAILING_HASH_LINE_ANCHOR_RE);
      if (trailingLineMatch) {
        hashAnchor = parseHashLineMatch(trailingLineMatch);
        tail = tail.slice(0, trailingLineMatch.index);
      } else {
        tail = tail.replace(/(\.(?:md|markdown|html?|rst|adoc|pdf)(?:(?::|%3a)\d+(?:(?::|%3a)\d+)?(?:-\d+(?:(?::|%3a)\d+)?)?)?)(?:#|%23)[^/\\#?.]+$/i, '$1');
      }
      s = `${before}%23${tail.replaceAll('#', '%23')}`;
    }
  }
  return { uriWithoutHash: s, hashAnchor };
}

function normalizeFileUri(uri, { stripColonLine = true } = {}) {
  const { uriWithoutHash, hashAnchor } = normalizeFileUriHash(uri);
  return stripColonLine && hashAnchor.line === null
    ? splitTrailingColonLineSuffix(uriWithoutHash).uri
    : uriWithoutHash;
}

export function parseFileUriAnchor(uri) {
  const { uriWithoutHash, hashAnchor } = normalizeFileUriHash(uri);
  if (hashAnchor.line !== null) return hashAnchor;
  const colon = splitTrailingColonLineSuffix(uriWithoutHash);
  return { line: colon.line, column: colon.column };
}

function parseFileUri(uri, platform = process.platform, { stripColonLine = true } = {}) {
  if (typeof uri !== 'string' || !uri.trim()) throw new Error('文件路径无效');
  let parsed;
  try {
    parsed = new URL(normalizeFileUri(uri, { stripColonLine }));
  } catch {
    throw new Error('文件路径格式无效');
  }
  if (parsed.protocol !== 'file:') throw new Error('仅支持本地文件链接');
  parsed.hash = '';
  parsed.search = '';
  return { parsed, hostname: parsed.hostname || '' };
}

function toPlatformFilePath(parsed, platform) {
  const hasWindowsDriveOrHost = Boolean(parsed.hostname) || /^\/[a-zA-Z](?::|%3[aA])(?:\/|$)/.test(parsed.pathname);
  if (hasWindowsDriveOrHost && (platform === 'win32' || process.platform === 'win32')) {
    return fileURLToPath(parsed, { windows: true });
  }
  return fileURLToPath(parsed, { windows: false });
}

export function resolveLocalFilePath(uri, { platform = process.platform, stripColonLine = true } = {}) {
  const { parsed, hostname } = parseFileUri(uri, platform, { stripColonLine });
  if (isLoopbackOrKernelHost(hostname, platform)) return toPlatformFilePath(parsed, platform);
  if (platform === 'win32' && isNonGlobalIp(hostname)) return toPlatformFilePath(parsed, platform);
  throw new Error('仅支持本机或局域网文件路径');
}

export async function resolveVerifiedLocalFilePath(
  uri,
  { platform = process.platform, lookup = dnsLookup, timeoutMs = 2000, stripColonLine = true } = {}
) {
  const { parsed, hostname } = parseFileUri(uri, platform, { stripColonLine });
  if (isLoopbackOrKernelHost(hostname, platform)) return toPlatformFilePath(parsed, platform);
  if (platform !== 'win32') throw new Error('仅支持本机或局域网文件路径');
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (isIP(host)) {
    if (isNonGlobalIp(host)) return toPlatformFilePath(parsed, platform);
    throw new Error('仅支持本机或局域网文件路径');
  }
  let timer;
  let records;
  try {
    const query = Promise.resolve(lookup(host, { all: true }));
    records = await (timeoutMs > 0
      ? Promise.race([
          query,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('局域网主机解析超时')), timeoutMs);
          })
        ])
      : query);
  } catch {
    throw new Error('无法解析局域网主机路径');
  } finally {
    clearTimeout(timer);
  }
  const list = Array.isArray(records) ? records : (records ? [records] : []);
  if (!list.length || !list.every(entry => isNonGlobalIp(typeof entry === 'string' ? entry : entry?.address))) {
    throw new Error('仅支持本机或局域网文件路径');
  }
  return toPlatformFilePath(parsed, platform);
}

async function resolveExistingLocalFile(uri, { platform = process.platform, lookup = dnsLookup, exists = existsSync } = {}) {
  const { uriWithoutHash, hashAnchor } = normalizeFileUriHash(uri);
  const colon = hashAnchor.line === null
    ? splitTrailingColonLineSuffix(uriWithoutHash)
    : { uri: uriWithoutHash, line: null, column: null };
  if (platform !== 'win32' && colon.line !== null) {
    const rawPath = await resolveVerifiedLocalFilePath(uri, { platform, lookup, stripColonLine: false });
    if (exists(rawPath)) {
      return { filePath: rawPath, anchor: hashAnchor };
    }
  }
  const filePath = await resolveVerifiedLocalFilePath(uri, { platform, lookup, stripColonLine: true });
  if (!exists(filePath)) throw new Error('文件或文件夹不存在');
  const anchor = hashAnchor.line !== null ? hashAnchor : { line: colon.line, column: colon.column };
  return { filePath, anchor };
}

export async function openLocalFile(
  uri,
  { action = 'open', platform = process.platform, env = process.env, spawnProcess = spawn, exists = existsSync, stat = statSync, lookup = dnsLookup } = {}
) {
  if (action !== 'open' && action !== 'reveal') throw new Error('不支持的文件操作');
  const { filePath } = await resolveExistingLocalFile(uri, { platform, lookup, exists });
  let isDir = false;
  try { isDir = Boolean(stat(filePath)?.isDirectory?.()); } catch { /* Best effort. */ }
  if (action === 'open' && platform === 'win32' && !isDir && isWindowsRunnableFile(filePath)) {
    throw new Error('该文件类型在 Windows 下可能直接执行，已拦截；请使用“打开所在文件夹”或“复制路径”');
  }

  let command;
  let args;
  const spawnOptions = { detached: true, stdio: 'ignore', env: cleanGuiEnv(env) };
  if (platform === 'win32') {
    command = 'explorer.exe';
    const normalized = /^[a-zA-Z]:[\\/]/.test(filePath) ? filePath.replace(/\//g, '\\') : filePath;
    if (action === 'reveal') {
      if (/^[a-zA-Z]:\\?$/.test(normalized)) {
        args = [normalized.endsWith('\\') ? normalized : `${normalized}\\`];
      } else {
        const clean = normalized.replace(/\\+$/, '').replace(/"/g, '');
        args = [`/select,"${clean}"`];
        spawnOptions.windowsVerbatimArguments = true;
      }
    } else {
      args = [normalized];
    }
  } else if (platform === 'darwin') {
    command = 'open';
    args = action === 'reveal' ? ['-R', filePath] : [filePath];
  } else {
    command = 'xdg-open';
    args = [action === 'reveal' ? (isDir ? filePath : dirname(filePath)) : filePath];
  }

  const child = spawnProcess(command, args, spawnOptions);
  child?.unref?.();
  return { ok: true, path: filePath };
}

const WIN_CMD_UNSAFE_RE = /[\r\n"&|<>^%!]/;

function firstExisting(paths, exists) {
  for (const p of paths) {
    if (p && exists(p)) return p;
  }
  return '';
}

function findInPath(cliNames, { platform, env, exists, winExeName = '' }) {
  const pathSep = platform === 'win32' ? ';' : ':';
  const rawPath = String(env?.PATH || env?.Path || '');
  const pathDirs = rawPath.split(pathSep).map(s => s.trim()).filter(Boolean);
  let cmdFallback = '';
  for (const dir of pathDirs) {
    for (const cli of cliNames) {
      if (platform === 'win32') {
        const exePath = join(dir, `${cli}.exe`);
        if (exists(exePath)) return exePath;
        const cmdPath = firstExisting([join(dir, `${cli}.cmd`), join(dir, `${cli}.bat`)], exists);
        if (cmdPath) {
          const parentExe = winExeName
            ? firstExisting([join(dir, '..', winExeName), join(dir, '..', '..', '..', winExeName)], exists)
            : '';
          if (parentExe) return parentExe;
          if (!cmdFallback) cmdFallback = cmdPath;
        }
      } else {
        const p = join(dir, cli);
        if (exists(p)) return p;
      }
    }
  }
  return cmdFallback;
}

function scanWinVisualStudio(env, exists, readdir) {
  const bases = [env.PROGRAMFILES, env['PROGRAMFILES(X86)']].filter(Boolean).map(p => join(p, 'Microsoft Visual Studio'));
  for (const base of bases) {
    if (!exists(base)) continue;
    let years = [];
    try { years = readdir(base).sort().reverse(); } catch { continue; }
    for (const yr of years) {
      const yrDir = join(base, yr);
      let editions = [];
      try { editions = readdir(yrDir); } catch { continue; }
      for (const ed of editions) {
        const devenv = join(yrDir, ed, 'Common7', 'IDE', 'devenv.exe');
        if (exists(devenv)) return devenv;
      }
    }
  }
  return '';
}

function scanWinJetBrains(env, exists, readdir) {
  const specs = [
    ['idea', 'IntelliJ IDEA', 'idea64.exe', /intellij\s*idea/i],
    ['pycharm', 'PyCharm', 'pycharm64.exe', /pycharm/i],
    ['webstorm', 'WebStorm', 'webstorm64.exe', /webstorm/i],
    ['goland', 'GoLand', 'goland64.exe', /goland/i],
    ['rider', 'Rider', 'rider64.exe', /rider/i],
    ['clion', 'CLion', 'clion64.exe', /clion/i],
    ['phpstorm', 'PhpStorm', 'phpstorm64.exe', /phpstorm/i],
    ['datagrip', 'DataGrip', 'datagrip64.exe', /datagrip/i]
  ];
  const roots = [
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs'),
    env.PROGRAMFILES && join(env.PROGRAMFILES, 'JetBrains')
  ].filter(Boolean);
  const found = [];
  const seen = new Set();
  for (const root of roots) {
    if (!exists(root)) continue;
    let entries = [];
    try { entries = readdir(root); } catch { continue; }
    for (const entry of entries) {
      for (const [id, label, exe, re] of specs) {
        if (seen.has(id) || !re.test(entry)) continue;
        const bin = join(root, entry, 'bin', exe);
        if (exists(bin)) {
          seen.add(id);
          found.push({ id, label, kind: 'editor', icon: 'jetbrains', style: 'jetbrains', command: bin });
        }
      }
    }
  }
  return found;
}

function scanMacApplications(home, exists, readdir) {
  const dirs = ['/Applications', join(home, 'Applications')];
  const catalog = [
    { id: 'vscode', label: 'VS Code', icon: 'vscode', kind: 'editor', re: /^Visual Studio Code\.app$/i, cli: 'Contents/Resources/app/bin/code', style: 'vscode' },
    { id: 'vscode-insiders', label: 'VS Code Insiders', icon: 'vscode', kind: 'editor', re: /^Visual Studio Code - Insiders\.app$/i, cli: 'Contents/Resources/app/bin/code', style: 'vscode' },
    { id: 'cursor', label: 'Cursor', icon: 'cursor', kind: 'editor', re: /^Cursor\.app$/i, cli: 'Contents/Resources/app/bin/cursor', style: 'vscode' },
    { id: 'windsurf', label: 'Windsurf', icon: 'windsurf', kind: 'editor', re: /^Windsurf\.app$/i, cli: 'Contents/Resources/app/bin/windsurf', style: 'vscode' },
    { id: 'trae', label: 'Trae', icon: 'editor', kind: 'editor', re: /^Trae\.app$/i, cli: 'Contents/Resources/app/bin/marscode', style: 'vscode' },
    { id: 'zed', label: 'Zed', icon: 'zed', kind: 'editor', re: /^Zed\.app$/i, cli: 'Contents/MacOS/cli', style: 'zed' },
    { id: 'antigravity', label: 'Antigravity', icon: 'antigravity', kind: 'editor', re: /^Antigravity\.app$/i, cli: 'Contents/Resources/app/bin/antigravity', style: 'vscode' },
    { id: 'xcode', label: 'Xcode', icon: 'editor', kind: 'editor', re: /^Xcode\.app$/i, cli: '', style: 'mac-app' },
    { id: 'sublime', label: 'Sublime Text', icon: 'sublime', kind: 'editor', re: /^Sublime Text\.app$/i, cli: 'Contents/SharedSupport/bin/subl', style: 'sublime' },
    { id: 'idea', label: 'IntelliJ IDEA', icon: 'jetbrains', kind: 'editor', re: /^IntelliJ IDEA.*\.app$/i, cli: 'Contents/MacOS/idea', style: 'jetbrains' },
    { id: 'pycharm', label: 'PyCharm', icon: 'jetbrains', kind: 'editor', re: /^PyCharm.*\.app$/i, cli: 'Contents/MacOS/pycharm', style: 'jetbrains' },
    { id: 'webstorm', label: 'WebStorm', icon: 'jetbrains', kind: 'editor', re: /^WebStorm.*\.app$/i, cli: 'Contents/MacOS/webstorm', style: 'jetbrains' },
    { id: 'goland', label: 'GoLand', icon: 'jetbrains', kind: 'editor', re: /^GoLand.*\.app$/i, cli: 'Contents/MacOS/goland', style: 'jetbrains' },
    { id: 'rider', label: 'Rider', icon: 'jetbrains', kind: 'editor', re: /^Rider.*\.app$/i, cli: 'Contents/MacOS/rider', style: 'jetbrains' },
    { id: 'clion', label: 'CLion', icon: 'jetbrains', kind: 'editor', re: /^CLion.*\.app$/i, cli: 'Contents/MacOS/clion', style: 'jetbrains' },
    { id: 'android-studio', label: 'Android Studio', icon: 'jetbrains', kind: 'editor', re: /^Android Studio.*\.app$/i, cli: 'Contents/MacOS/studio', style: 'jetbrains' },
    { id: 'iterm', label: 'iTerm', icon: 'terminal', kind: 'terminal', re: /^iTerm\.app$/i, cli: '', style: 'terminal-mac' },
    { id: 'ghostty', label: 'Ghostty', icon: 'terminal', kind: 'terminal', re: /^Ghostty\.app$/i, cli: '', style: 'terminal-mac' },
    { id: 'warp', label: 'Warp', icon: 'terminal', kind: 'terminal', re: /^Warp\.app$/i, cli: '', style: 'terminal-mac' },
    { id: 'wezterm', label: 'WezTerm', icon: 'terminal', kind: 'terminal', re: /^WezTerm\.app$/i, cli: '', style: 'terminal-mac' },
    { id: 'kitty', label: 'Kitty', icon: 'terminal', kind: 'terminal', re: /^kitty\.app$/i, cli: '', style: 'terminal-mac' },
    { id: 'alacritty', label: 'Alacritty', icon: 'terminal', kind: 'terminal', re: /^Alacritty\.app$/i, cli: '', style: 'terminal-mac' }
  ];
  const found = new Map();
  for (const dir of dirs) {
    if (!exists(dir)) continue;
    let items = [];
    try { items = readdir(dir); } catch { continue; }
    for (const item of items) {
      for (const spec of catalog) {
        if (found.has(spec.id) || !spec.re.test(item)) continue;
        const appPath = join(dir, item);
        const cliPath = spec.cli ? join(appPath, spec.cli) : '';
        const hasCli = Boolean(cliPath && exists(cliPath));
        found.set(spec.id, {
          id: spec.id,
          label: spec.label,
          kind: spec.kind,
          icon: spec.icon,
          style: hasCli ? spec.style : (spec.kind === 'terminal' ? 'terminal-mac' : 'mac-app'),
          command: hasCli ? cliPath : appPath
        });
      }
    }
  }
  const ordered = catalog.map(c => found.get(c.id)).filter(Boolean);
  const sysTerminal = '/System/Applications/Utilities/Terminal.app';
  if (exists(sysTerminal)) {
    ordered.push({ id: 'terminal', label: 'Terminal', kind: 'terminal', icon: 'terminal', style: 'terminal-mac', command: sysTerminal });
  }
  return ordered;
}

export function discoverOpenWithApps({
  platform = process.platform,
  env = process.env,
  home = homedir(),
  exists = existsSync,
  readdir = readdirSync
} = {}) {
  const editors = [];
  const terminals = [];
  const seen = new Set();
  const push = (list, item) => {
    if (!item || !item.id || seen.has(item.id)) return;
    seen.add(item.id);
    list.push(item);
  };

  if (platform === 'win32') {
    const e = env || {};
    const winEditors = [
      { id: 'vscode', label: 'VS Code', icon: 'vscode', style: 'vscode', winExeName: 'Code.exe', cliNames: ['code'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Microsoft VS Code', 'Code.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'Microsoft VS Code', 'Code.exe')] },
      { id: 'vscode-insiders', label: 'VS Code Insiders', icon: 'vscode', style: 'vscode', winExeName: 'Code - Insiders.exe', cliNames: ['code-insiders'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Microsoft VS Code Insiders', 'Code - Insiders.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'Microsoft VS Code Insiders', 'Code - Insiders.exe')] },
      { id: 'cursor', label: 'Cursor', icon: 'cursor', style: 'vscode', winExeName: 'Cursor.exe', cliNames: ['cursor'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'cursor', 'Cursor.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'cursor', 'Cursor.exe')] },
      { id: 'windsurf', label: 'Windsurf', icon: 'windsurf', style: 'vscode', winExeName: 'Windsurf.exe', cliNames: ['windsurf'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Windsurf', 'Windsurf.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'Windsurf', 'Windsurf.exe')] },
      { id: 'trae', label: 'Trae', icon: 'editor', style: 'vscode', winExeName: 'Trae.exe', cliNames: ['trae'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Trae', 'Trae.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'Trae', 'Trae.exe')] },
      { id: 'zed', label: 'Zed', icon: 'zed', style: 'zed', winExeName: 'Zed.exe', cliNames: ['zed'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Zed', 'Zed.exe'), e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Zed', 'bin', 'zed.exe')] },
      { id: 'antigravity', label: 'Antigravity', icon: 'antigravity', style: 'vscode', winExeName: 'Antigravity.exe', cliNames: ['antigravity'], paths: [e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Antigravity', 'Antigravity.exe'), e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'antigravity', 'Antigravity.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'Antigravity', 'Antigravity.exe')] },
      { id: 'sublime', label: 'Sublime Text', icon: 'sublime', style: 'sublime', winExeName: 'sublime_text.exe', cliNames: ['subl'], paths: [e.PROGRAMFILES && join(e.PROGRAMFILES, 'Sublime Text', 'sublime_text.exe'), e.PROGRAMFILES && join(e.PROGRAMFILES, 'Sublime Text 3', 'sublime_text.exe')] },
      { id: 'notepadpp', label: 'Notepad++', icon: 'editor', style: 'notepadpp', winExeName: 'notepad++.exe', cliNames: ['notepad++'], paths: [e.PROGRAMFILES && join(e.PROGRAMFILES, 'Notepad++', 'notepad++.exe'), e['PROGRAMFILES(X86)'] && join(e['PROGRAMFILES(X86)'], 'Notepad++', 'notepad++.exe')] }
    ];
    for (const spec of winEditors) {
      const cmd = firstExisting(spec.paths, exists) || findInPath(spec.cliNames, { platform, env: e, exists, winExeName: spec.winExeName });
      if (cmd) push(editors, { id: spec.id, label: spec.label, kind: 'editor', icon: spec.icon, style: spec.style, command: cmd });
    }
    const vsCmd = scanWinVisualStudio(e, exists, readdir);
    if (vsCmd) push(editors, { id: 'visualstudio', label: 'Visual Studio', kind: 'editor', icon: 'visualstudio', style: 'vs', command: vsCmd });
    for (const jb of scanWinJetBrains(e, exists, readdir)) push(editors, jb);

    const winAppsDir = e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Microsoft', 'WindowsApps');
    let wtCmd = firstExisting([winAppsDir && join(winAppsDir, 'wt.exe')], exists) || findInPath(['wt'], { platform, env: e, exists });
    if (!wtCmd && winAppsDir) {
      try {
        if (readdir(winAppsDir).some(n => String(n).toLowerCase() === 'wt.exe')) wtCmd = join(winAppsDir, 'wt.exe');
      } catch { /* WindowsApps may not be readable. */ }
    }
    if (wtCmd) push(terminals, { id: 'terminal', label: 'Terminal', kind: 'terminal', icon: 'terminal', style: 'terminal-wt', command: wtCmd });
    const gitBash = firstExisting([
      e.PROGRAMFILES && join(e.PROGRAMFILES, 'Git', 'git-bash.exe'),
      e['PROGRAMFILES(X86)'] && join(e['PROGRAMFILES(X86)'], 'Git', 'git-bash.exe'),
      e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Programs', 'Git', 'git-bash.exe')
    ], exists);
    if (gitBash) push(terminals, { id: 'git-bash', label: 'Git Bash', kind: 'terminal', icon: 'gitbash', style: 'terminal-gitbash', command: gitBash });
    const wslCmd = firstExisting([join(e.SystemRoot || 'C:\\Windows', 'System32', 'wsl.exe')], exists);
    if (wslCmd) push(terminals, { id: 'wsl', label: 'WSL', kind: 'terminal', icon: 'wsl', style: 'terminal-wsl', command: wslCmd });
  } else if (platform === 'darwin') {
    for (const item of scanMacApplications(home, exists, readdir)) {
      push(item.kind === 'terminal' ? terminals : editors, item);
    }
  } else {
    const linuxEditors = [
      { id: 'vscode', label: 'VS Code', icon: 'vscode', style: 'vscode', cliNames: ['code'], paths: [join(home, '.local', 'bin', 'code'), '/usr/bin/code', '/usr/local/bin/code', '/snap/bin/code'] },
      { id: 'vscode-insiders', label: 'VS Code Insiders', icon: 'vscode', style: 'vscode', cliNames: ['code-insiders'], paths: ['/usr/bin/code-insiders', '/snap/bin/code-insiders'] },
      { id: 'cursor', label: 'Cursor', icon: 'cursor', style: 'vscode', cliNames: ['cursor'], paths: [join(home, '.local', 'bin', 'cursor'), '/usr/local/bin/cursor', '/usr/bin/cursor'] },
      { id: 'windsurf', label: 'Windsurf', icon: 'windsurf', style: 'vscode', cliNames: ['windsurf'], paths: [join(home, '.local', 'bin', 'windsurf'), '/usr/local/bin/windsurf', '/usr/bin/windsurf'] },
      { id: 'trae', label: 'Trae', icon: 'editor', style: 'vscode', cliNames: ['trae'], paths: [join(home, '.local', 'bin', 'trae'), '/usr/local/bin/trae', '/usr/bin/trae'] },
      { id: 'zed', label: 'Zed', icon: 'zed', style: 'zed', cliNames: ['zed', 'zeditor'], paths: [join(home, '.local', 'bin', 'zed'), '/usr/local/bin/zed', '/usr/bin/zed', '/usr/bin/zeditor'] },
      { id: 'antigravity', label: 'Antigravity', icon: 'antigravity', style: 'vscode', cliNames: ['antigravity'], paths: ['/usr/bin/antigravity', '/usr/local/bin/antigravity'] },
      { id: 'sublime', label: 'Sublime Text', icon: 'sublime', style: 'sublime', cliNames: ['subl'], paths: ['/usr/bin/subl', '/usr/local/bin/subl', '/snap/bin/subl'] },
      { id: 'idea', label: 'IntelliJ IDEA', icon: 'jetbrains', style: 'jetbrains', cliNames: ['idea'], paths: [join(home, '.local', 'bin', 'idea'), '/usr/local/bin/idea'] },
      { id: 'pycharm', label: 'PyCharm', icon: 'jetbrains', style: 'jetbrains', cliNames: ['pycharm'], paths: [join(home, '.local', 'bin', 'pycharm'), '/usr/local/bin/pycharm'] },
      { id: 'webstorm', label: 'WebStorm', icon: 'jetbrains', style: 'jetbrains', cliNames: ['webstorm'], paths: [join(home, '.local', 'bin', 'webstorm'), '/usr/local/bin/webstorm'] },
      { id: 'goland', label: 'GoLand', icon: 'jetbrains', style: 'jetbrains', cliNames: ['goland'], paths: [join(home, '.local', 'bin', 'goland'), '/usr/local/bin/goland'] }
    ];
    for (const spec of linuxEditors) {
      const cmd = firstExisting(spec.paths, exists) || findInPath(spec.cliNames, { platform, env, exists });
      if (cmd) push(editors, { id: spec.id, label: spec.label, kind: 'editor', icon: spec.icon, style: spec.style, command: cmd });
    }
    const linuxTerminals = [
      { id: 'ghostty', label: 'Ghostty', cliNames: ['ghostty'] },
      { id: 'wezterm', label: 'WezTerm', cliNames: ['wezterm'] },
      { id: 'kitty', label: 'Kitty', cliNames: ['kitty'] },
      { id: 'alacritty', label: 'Alacritty', cliNames: ['alacritty'] },
      { id: 'gnome-terminal', label: 'Terminal', cliNames: ['gnome-terminal', 'konsole', 'xfce4-terminal', 'x-terminal-emulator'] }
    ];
    for (const spec of linuxTerminals) {
      const cmd = findInPath(spec.cliNames, { platform, env, exists });
      if (cmd) push(terminals, { id: spec.id, label: spec.label, kind: 'terminal', icon: 'terminal', style: 'terminal-linux', command: cmd });
    }
  }

  const systemItems = [
    { id: 'default', label: 'Default app', kind: 'system', icon: 'default', style: 'default', command: '' },
    { id: 'explorer', label: platform === 'darwin' ? 'Finder' : platform === 'win32' ? 'File Explorer' : 'File Manager', kind: 'system', icon: 'explorer', style: 'explorer', command: '' }
  ];

  return [...editors, ...systemItems, ...terminals];
}

export async function openFileWithApp(
  uri,
  appId,
  {
    line = null,
    column = null,
    platform = process.platform,
    env = process.env,
    home = homedir(),
    spawnProcess = spawn,
    exists = existsSync,
    readdir = readdirSync,
    stat = statSync,
    lookup = dnsLookup
  } = {}
) {
  const id = String(appId || '').trim();
  if (!id || id === 'default') {
    const res = await openLocalFile(uri, { action: 'open', platform, env, spawnProcess, exists, stat, lookup });
    return { ...res, appId: 'default', label: 'Default app' };
  }
  if (id === 'explorer') {
    const res = await openLocalFile(uri, { action: 'reveal', platform, env, spawnProcess, exists, stat, lookup });
    return { ...res, appId: 'explorer', label: platform === 'darwin' ? 'Finder' : platform === 'win32' ? 'File Explorer' : 'File Manager' };
  }

  const apps = discoverOpenWithApps({ platform, env, home, exists, readdir });
  const app = apps.find(a => a.id === id);
  if (!app || !app.command) throw new Error('未在本机检测到所选应用');

  const { filePath, anchor } = await resolveExistingLocalFile(uri, { platform, lookup, exists });
  const targetLine = Number.isInteger(Number(line)) && Number(line) > 0 ? Number(line) : anchor.line;
  const targetCol = Number.isInteger(Number(column)) && Number(column) > 0 ? Number(column) : anchor.column;
  let isDir = false;
  try { isDir = Boolean(stat(filePath)?.isDirectory?.()); } catch { /* Best effort. */ }
  const targetDir = isDir ? filePath : dirname(filePath);

  let command = app.command;
  let args = [filePath];
  const spawnOptions = { detached: true, stdio: 'ignore', windowsHide: app.kind !== 'terminal', env: cleanGuiEnv(env) };

  if (app.style === 'vscode') {
    args = isDir ? [filePath] : (targetLine ? ['-g', `${filePath}:${targetLine}:${targetCol || 1}`] : [filePath]);
  } else if (app.style === 'zed' || app.style === 'sublime') {
    args = isDir ? [filePath] : [targetLine ? `${filePath}:${targetLine}${targetCol ? `:${targetCol}` : ''}` : filePath];
  } else if (app.style === 'notepadpp') {
    args = isDir ? [filePath] : [...(targetLine ? [`-n${targetLine}`, ...(targetCol ? [`-c${targetCol}`] : [])] : []), filePath];
  } else if (app.style === 'jetbrains') {
    args = isDir ? [filePath] : [...(targetLine ? ['--line', String(targetLine), ...(targetCol ? ['--column', String(targetCol)] : [])] : []), filePath];
  } else if (app.style === 'vs') {
    args = isDir ? [filePath] : ['/Edit', filePath];
  } else if (app.style === 'mac-app') {
    command = 'open';
    args = ['-a', app.command, filePath];
  } else if (app.style === 'terminal-wt') {
    args = ['-d', targetDir];
  } else if (app.style === 'terminal-gitbash') {
    args = [`--cd=${targetDir}`];
  } else if (app.style === 'terminal-wsl') {
    args = ['--cd', targetDir];
  } else if (app.style === 'terminal-mac') {
    command = 'open';
    args = ['-a', app.command, targetDir];
  } else if (app.style === 'terminal-linux') {
    spawnOptions.cwd = targetDir;
    args = [];
  }

  if (platform === 'win32' && /\.(?:cmd|bat)$/i.test(command)) {
    if (WIN_CMD_UNSAFE_RE.test(command) || args.some(a => WIN_CMD_UNSAFE_RE.test(a))) {
      throw new Error('当前文件路径包含 Windows 批处理敏感字符，已拦截 .cmd 启动；请使用可执行程序或“打开所在文件夹”');
    }
    const commandLine = [command, ...args].map(arg => `"${arg}"`).join(' ');
    args = ['/d', '/s', '/c', `"${commandLine}"`];
    command = env?.ComSpec || 'cmd.exe';
    spawnOptions.windowsVerbatimArguments = true;
  }

  const child = spawnProcess(command, args, spawnOptions);
  child?.on?.('error', () => {});
  child?.unref?.();
  return { ok: true, path: filePath, appId: app.id, label: app.label, line: targetLine, column: targetCol };
}

function runProcessAsync(spawnProcess, command, args, options = {}, { input, timeoutMs = 8000 } = {}) {
  return new Promise(resolvePromise => {
    let settled = false;
    let stderr = '';
    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise(result);
    };
    let child;
    try {
      child = spawnProcess(command, args, {
        ...options,
        stdio: [input != null ? 'pipe' : 'ignore', 'ignore', 'pipe']
      });
    } catch (error) {
      return finish({ status: -1, error, stderr: '' });
    }
    const timer = setTimeout(() => {
      try { child?.kill?.(); } catch { /* Best effort. */ }
      finish({ status: -1, error: new Error('操作超时'), stderr });
    }, timeoutMs);
    child?.stderr?.on?.('data', chunk => {
      if (stderr.length < 2048) stderr += String(chunk);
    });
    child?.on?.('error', error => finish({ status: -1, error, stderr }));
    child?.on?.('close', code => finish({ status: code ?? 0, error: null, stderr }));
    if (input != null && child?.stdin) {
      child.stdin.on?.('error', () => {});
      child.stdin.end(input);
    }
  });
}

export async function copyLocalFile(
  uri,
  { platform = process.platform, spawnProcess = spawn, exists = existsSync, env = process.env, timeoutMs = 8000, lookup = dnsLookup } = {}
) {
  const { filePath } = await resolveExistingLocalFile(uri, { platform, lookup, exists });

  let result;
  if (platform === 'win32') {
    result = await runProcessAsync(
      spawnProcess,
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -LiteralPath $env:AGY_CLIPBOARD_PATH'],
      { windowsHide: true, env: { ...env, AGY_CLIPBOARD_PATH: filePath } },
      { timeoutMs }
    );
  } else if (platform === 'darwin') {
    result = await runProcessAsync(
      spawnProcess,
      'osascript',
      ['-e', 'set the clipboard to (POSIX file (system attribute "AGY_CLIPBOARD_PATH"))'],
      { env: { ...env, AGY_CLIPBOARD_PATH: filePath } },
      { timeoutMs }
    );
  } else {
    const fileUri = `${pathToFileURL(filePath).href}\n`;
    result = await runProcessAsync(
      spawnProcess,
      'wl-copy',
      ['--type', 'text/uri-list'],
      { env },
      { input: fileUri, timeoutMs }
    );
    if (result.error || result.status !== 0) {
      result = await runProcessAsync(
        spawnProcess,
        'xclip',
        ['-selection', 'clipboard', '-t', 'text/uri-list'],
        { env },
        { input: fileUri, timeoutMs }
      );
    }
  }

  if (result?.error || result?.status !== 0) {
    throw new Error(result?.stderr?.trim() || result?.error?.message || '复制文件失败');
  }
  return { ok: true, path: filePath };
}

const ATTACH_MEDIA_MIME = new Map([
  ['.png', { mimeType: 'image/png', kind: 'media' }],
  ['.jpg', { mimeType: 'image/jpeg', kind: 'media' }],
  ['.jpeg', { mimeType: 'image/jpeg', kind: 'media' }],
  ['.gif', { mimeType: 'image/gif', kind: 'media' }],
  ['.webp', { mimeType: 'image/webp', kind: 'media' }],
  ['.bmp', { mimeType: 'image/bmp', kind: 'media' }],
  ['.pdf', { mimeType: 'application/pdf', kind: 'doc' }],
  ['.docx', { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'doc' }],
  ['.doc', { mimeType: 'application/msword', kind: 'doc' }],
  ['.xlsx', { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', kind: 'doc' }],
  ['.xls', { mimeType: 'application/vnd.ms-excel', kind: 'doc' }],
  ['.pptx', { mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', kind: 'doc' }],
  ['.ppt', { mimeType: 'application/vnd.ms-powerpoint', kind: 'doc' }],
  ['.odt', { mimeType: 'application/vnd.oasis.opendocument.text', kind: 'doc' }],
  ['.ods', { mimeType: 'application/vnd.oasis.opendocument.spreadsheet', kind: 'doc' }],
  ['.odp', { mimeType: 'application/vnd.oasis.opendocument.presentation', kind: 'doc' }],
  ['.rtf', { mimeType: 'application/rtf', kind: 'doc' }],
  ['.zip', { mimeType: 'application/zip', kind: 'media' }],
  ['.mp4', { mimeType: 'video/mp4', kind: 'media' }],
  ['.webm', { mimeType: 'video/webm', kind: 'media' }],
  ['.wav', { mimeType: 'audio/wav', kind: 'media' }],
  ['.mp3', { mimeType: 'audio/mp3', kind: 'media' }],
  ['.m4a', { mimeType: 'audio/m4a', kind: 'media' }],
  ['.aac', { mimeType: 'audio/aac', kind: 'media' }],
  ['.ogg', { mimeType: 'audio/ogg', kind: 'media' }],
  ['.flac', { mimeType: 'audio/flac', kind: 'media' }],
  ['.opus', { mimeType: 'audio/opus', kind: 'media' }],
  ['.weba', { mimeType: 'audio/webm', kind: 'media' }]
]);

export async function readLocalFileForAttach(
  uri,
  {
    platform = process.platform,
    exists = existsSync,
    stat = statSync,
    readFile = readFileSync,
    lookup = dnsLookup,
    maxMediaBytes = 10 * 1024 * 1024,
    maxDocBytes = 10 * 1024 * 1024
  } = {}
) {
  const { filePath } = await resolveExistingLocalFile(uri, { platform, lookup, exists });
  const info = stat(filePath);
  const name = basename(filePath) || filePath;
  const normalizedUri = pathToFileURL(filePath).href;
  if (info?.isDirectory?.()) {
    return { ok: true, mode: 'mention', kind: 'directory', uri: normalizedUri, path: filePath, name, isDirectory: true };
  }
  const spec = ATTACH_MEDIA_MIME.get(extname(filePath).toLowerCase());
  const size = Number(info?.size || 0);
  const limit = spec?.kind === 'doc' ? maxDocBytes : maxMediaBytes;
  if (spec && size >= 0 && size <= limit) {
    const buffer = readFile(filePath);
    return {
      ok: true,
      mode: 'media',
      kind: 'file',
      uri: normalizedUri,
      path: filePath,
      name,
      mimeType: spec.mimeType,
      size: buffer.length,
      base64: buffer.toString('base64'),
      isDirectory: false
    };
  }
  return {
    ok: true,
    mode: 'mention',
    kind: 'file',
    uri: normalizedUri,
    path: filePath,
    name,
    size,
    oversized: Boolean(spec && size > limit),
    isDirectory: false
  };
}
