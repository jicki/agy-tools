import { existsSync, readFileSync, unlinkSync, statSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { atomicWriteJson } from './atomic-fs.mjs';

export const DEBUG_FLAG = '--remote-debugging-port=0';
const HAS_DEBUG_RE = /(?:^|\s)--remote-debugging-port(?:=\S+|\s+\d+|\b)/;
const STRIP_DEBUG_RE = /(?:^|\s+)--remote-debugging-port=0(?=\s|$)/g;
const PROMPT_COOLDOWN_MS = 10 * 60 * 1000;
const FRESH_INSTALL_GRACE_MS = 120 * 1000;

export function injectDebugArg(args = '') {
  const trimmed = String(args || '').trim();
  if (HAS_DEBUG_RE.test(trimmed)) return trimmed;
  return trimmed ? `${trimmed} ${DEBUG_FLAG}` : DEBUG_FLAG;
}

export function removeDebugArg(args = '') {
  return String(args || '').replace(STRIP_DEBUG_RE, ' ').replace(/\s{2,}/g, ' ').trim();
}

function readJson(path, fallback = {}) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; }
}

function writeJson(path, value) {
  try {
    atomicWriteJson(path, value, { mode: 0o600 });
  } catch {}
}

// 旧版直启 .app 的固定名称：仅用于识别并清理历史残留，不再创建。
export const MAC_DIRECT_LAUNCHER_NAME = 'Antigravity (Powertools).app';
function isMacDirectLauncherBundleName(filePath) {
  return basename(String(filePath || '')).toLowerCase() === MAC_DIRECT_LAUNCHER_NAME.toLowerCase();
}

function isMacHelperAppBundle(candidate) {
  if (!candidate) return false;
  const value = String(candidate);
  return /helper/i.test(basename(value)) || /[\\/]Contents[\\/]Frameworks[\\/]/i.test(value);
}

export function macDirectLauncherPath({ home = homedir() } = {}) {
  return join(home, 'Applications', MAC_DIRECT_LAUNCHER_NAME);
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
      upper === 'AGY_TOOLS_VERSION'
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
    // 等整个 .app/Contents/ 进程树退出后再升级清理残留进程，最后用 -n 强制以新实例打开：
    // 旧进程刚退出时 LaunchServices 仍可能把 open -a 路由到旧会话并丢弃 --args，导致新实例没有调试端口。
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
      '/usr/bin/open -n -a "$target" --args --remote-debugging-port=0 >/dev/null 2>&1'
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
  if (!env.ANTIGRAVITY_LS_ADDRESS || env.ELECTRON_OZONE_PLATFORM_HINT === 'headless' || env.AGY_TOOLS_NO_PROMPT === '1') {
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
  const message = [text('检测到 Antigravity 已升级，请重启以重新启用 agy-tools 插件。','Antigravity was updated. Restart to re-enable the agy-tools plugin?'),
    text('是否现在立即重启客户端？（当前会话记录会自动保留）','Your open conversations will be preserved.')].join('\n\n');

  if (platform === 'darwin') {
    const btnLater = text('稍后','Later');
    const btnNow = text('立即重启','Restart Now');
    const script = `display dialog ${JSON.stringify(message)} with title "agy-tools" buttons {${JSON.stringify(btnLater)}, ${JSON.stringify(btnNow)}} default button ${JSON.stringify(btnNow)}`;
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
// 冷启动时端口文件可能比 sidecar 晚就绪：无法确认主进程命令行或主进程已带调试参数时，
// 连续缺失 30 秒才判定，避免在端口刚起来之前白重启；
// 若已直接确认运行中的主进程未携带 --remote-debugging-port，则 1.5 秒复核后即可立刻重启。
export const MISSING_DEBUG_PORT_GRACE_MS = 30 * 1000;
export const CONFIRMED_MISSING_DEBUG_PORT_GRACE_MS = 1500;

export function inspectMainProcessDebugFlag({
  platform = process.platform,
  env = process.env,
  home = homedir(),
  execPath = process.execPath,
  listProcesses
} = {}) {
  if (platform !== 'darwin') return 'unknown';
  const target = resolveAntigravityExecutable({ platform, env, home, execPath });
  if (!target) return 'unknown';
  const prefix = `${target.replace(/\/+$/, '')}/Contents/MacOS/`.toLowerCase();
  let output;
  try {
    output = typeof listProcesses === 'function'
      ? String(listProcesses() || '')
      : execFileSync('/bin/ps', ['-axww', '-o', 'args='], {
          encoding: 'utf8',
          timeout: 1500,
          stdio: ['ignore', 'pipe', 'ignore']
        });
  } catch {
    return 'unknown';
  }
  const matches = [];
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.toLowerCase().startsWith(prefix)) matches.push(line);
  }
  if (!matches.length) return 'unknown';
  return matches.some(cmd => HAS_DEBUG_RE.test(cmd)) ? 'present' : 'absent';
}

export function missingPortGraceElapsed({ since = 0, now = Date.now(), graceMs, debugFlagState = 'unknown' } = {}) {
  if (!since) return false;
  const effectiveGrace = graceMs !== undefined
    ? graceMs
    : (debugFlagState === 'absent' ? CONFIRMED_MISSING_DEBUG_PORT_GRACE_MS : MISSING_DEBUG_PORT_GRACE_MS);
  return now - since >= Math.max(0, Number(effectiveGrace) || 0);
}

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
  if (!env.ANTIGRAVITY_LS_ADDRESS || env.ELECTRON_OZONE_PLATFORM_HINT === 'headless' || env.AGY_TOOLS_NO_PROMPT === '1') {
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
