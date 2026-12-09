import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { randomUUID } from 'node:crypto';
import { basename, dirname, isAbsolute, join, relative, resolve, win32 } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NONCE_RE = /^[a-f0-9-]{16,64}$/i;
const JOB_TTL_MS = 60_000;
const TARGET_BASENAME_RE = /^antigravity\.exe$/i;
const ALLOWED_ARG_PATTERNS = [
  /^--remote-debugging-port=0$/
];
const SCRUB_ENV_EXACT = new Set([
  'ELECTRON_RUN_AS_NODE',
  'AGY_RELAUNCH_FROM_CMD',
  'AGY_RELAUNCH_DETACH_SELF',
  'AGY_UPDATE_FROM_CMD',
  'AGY_UPDATE_DETACH_SELF',
  'NODE_OPTIONS',
  'ANTIGRAVITY_LS_ADDRESS',
  'ANTIGRAVITY_CSRF_TOKEN',
  'ANTIGRAVITY_AGENTAPI_EXE'
]);
function sleep(ms) {
  return new Promise(resolvePromise => setTimeout(resolvePromise, Math.max(0, ms)));
}

export function samePath(a, b) {
  const ra = resolve(a);
  const rb = resolve(b);
  return process.platform === 'win32' ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}

function localFileExists(path) {
  try {
    // No reparse point or directory is safe for these leaf files.
    if (!lstatSync(path).isFile()) throw new Error('not-a-regular-file');
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') return false;
    throw error;
  }
}

function isInsideDir(baseDir, candidatePath) {
  if (typeof candidatePath !== 'string' || !candidatePath.length || candidatePath.length > 512 || !isAbsolute(candidatePath) ||
      /^[\\/]{2}|[\x00-\x1f\x7f]/.test(candidatePath) || candidatePath.split(/[\\/]/).includes('..')) return false;
  try {
    const base = realpathSync.native(baseDir);
    const parent = realpathSync.native(dirname(candidatePath));
    const rel = relative(base, parent);
    if (isAbsolute(rel) || rel === '..' || rel.split(/[\\/]/).includes('..')) return false;
    localFileExists(candidatePath);
    return true;
  } catch {
    return false;
  }
}

function validReceiptPath(jobPath, path) {
  // 无效 job 只能写诊断回执，不能通过伪造的输出路径覆盖自身请求文件。
  if (!isInsideDir(dirname(resolve(jobPath)), path)) return false;
  try {
    const parent = realpathSync.native(dirname(path));
    const jobDir = realpathSync.native(dirname(resolve(jobPath)));
    return !samePath(join(jobDir, basename(jobPath)), join(parent, basename(path)));
  } catch { return false; }
}

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const SLEEP_BUFFER = new Int32Array(new SharedArrayBuffer(4));

function atomicWriteStandalone(filePath, content, opts = {}) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  let renamed = false;
  try {
    writeFileSync(tmpPath, content, { encoding: 'utf8', flag: 'wx', ...opts });
    const maxAttempts = process.platform === 'win32' ? 4 : 1;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        renameSync(tmpPath, filePath);
        renamed = true;
        break;
      } catch (err) {
        if (attempt < maxAttempts && RETRYABLE_RENAME_CODES.has(err?.code)) {
          try { Atomics.wait(SLEEP_BUFFER, 0, 0, 15 * attempt); } catch {}
          continue;
        }
        throw err;
      }
    }
  } finally {
    if (!renamed) {
      try { unlinkSync(tmpPath); } catch {}
    }
  }
}

function atomicWriteJson(filePath, value) {
  atomicWriteStandalone(filePath, JSON.stringify(value) + '\n', { mode: 0o600 });
}

function formatTimestamp(date = new Date()) {
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

export function validateRelaunchJob(
  job,
  { jobPath = '', now = Date.now, exists = existsSync, allowAnyTargetForTest = false } = {}
) {
  if (!job || typeof job !== 'object' || Array.isArray(job)) {
    return { valid: false, reason: 'invalid-job-object' };
  }
  if (job.format !== 1) {
    return { valid: false, reason: 'invalid-format' };
  }
  if (typeof job.nonce !== 'string' || !NONCE_RE.test(job.nonce)) {
    return { valid: false, reason: 'invalid-nonce' };
  }
  const nowMs = typeof now === 'function' ? now() : Number(now);
  if (!Number.isFinite(job.requestedAt) || !Number.isFinite(nowMs) || Math.abs(nowMs - job.requestedAt) > JOB_TTL_MS) {
    return { valid: false, reason: 'expired-job' };
  }
  if (typeof job.target !== 'string' || !job.target.trim() || job.target.length > 512 || /[\x00-\x1f\x7f]/.test(job.target)) {
    return { valid: false, reason: 'invalid-target' };
  }
  if (!allowAnyTargetForTest && !TARGET_BASENAME_RE.test(win32.basename(job.target))) {
    return { valid: false, reason: 'disallowed-target' };
  }
  if (!exists(job.target)) {
    return { valid: false, reason: 'target-not-found' };
  }
  if (!Array.isArray(job.args) || job.args.length > 10) {
    return { valid: false, reason: 'invalid-args' };
  }
  for (const arg of job.args) {
    if (typeof arg !== 'string' || !ALLOWED_ARG_PATTERNS.some(re => re.test(arg))) {
      return { valid: false, reason: 'disallowed-arg' };
    }
  }
  if (typeof job.ackPath !== 'string' || !job.ackPath.trim()) {
    return { valid: false, reason: 'invalid-ack-path' };
  }
  if (jobPath && !validReceiptPath(jobPath, job.ackPath)) {
    return { valid: false, reason: 'ack-path-traversal' };
  }
  if (job.logPath !== undefined && job.logPath !== null && job.logPath !== '') {
    if (typeof job.logPath !== 'string' || (jobPath && !validReceiptPath(jobPath, job.logPath))) {
      return { valid: false, reason: 'log-path-traversal' };
    }
  }
  return { valid: true };
}

export function parseTasklistPids(stdout, { excludePids = new Set(), imageNames = ['antigravity.exe'] } = {}) {
  const allowed = new Set(
    (Array.isArray(imageNames) ? imageNames : [imageNames])
      .map(name => String(name || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const pids = [];
  const seen = new Set();
  for (const rawLine of String(stdout || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.match(/^"([^"]+)","(\d+)"/);
    if (!match || !allowed.has(match[1].toLowerCase())) continue;
    const pid = Number(match[2]);
    if (!Number.isInteger(pid) || pid <= 0 || excludePids.has(pid) || seen.has(pid)) continue;
    seen.add(pid);
    pids.push(pid);
  }
  return pids;
}

export function buildCleanTargetEnv(baseEnv) {
  const env = { ...(baseEnv || {}) };
  for (const key of Object.keys(env)) {
    const upper = key.toUpperCase();
    if (SCRUB_ENV_EXACT.has(upper) || upper.startsWith('ANTIGRAVITY_SIDECAR_')) delete env[key];
  }
  return env;
}

const SAFE_WINDOWS_USERNAME_RE = /^[\w .-]{1,64}$/;

export function listWindowsImagePids(imageName, { excludePids = new Set(), env = process.env, runCommand = spawnSync } = {}) {
  const runTasklist = username => {
    const args = ['/FI', `IMAGENAME eq ${imageName}`];
    if (username) args.push('/FI', `USERNAME eq ${username}`);
    args.push('/FO', 'CSV', '/NH');
    return runCommand('tasklist.exe', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
      timeout: 8000
    });
  };
  const rawUser = typeof env?.USERNAME === 'string' ? env.USERNAME.trim() : '';
  const safeUser = SAFE_WINDOWS_USERNAME_RE.test(rawUser) ? rawUser : '';
  if (safeUser) {
    const filtered = runTasklist(safeUser);
    if (!filtered?.error && filtered?.status === 0 && String(filtered.stdout || '').trim()) {
      return parseTasklistPids(filtered.stdout, { excludePids, imageNames: [imageName.toLowerCase()] });
    }
  }
  const res = runTasklist('');
  if (!res || res.error || res.status !== 0) return [];
  return parseTasklistPids(res.stdout, { excludePids, imageNames: [imageName.toLowerCase()] });
}

function defaultListAntigravityPids(excludePids, env = process.env) {
  return listWindowsImagePids('Antigravity.exe', { excludePids, env });
}

function defaultListLanguageServerPids(excludePids, env = process.env) {
  return listWindowsImagePids('language_server.exe', { excludePids, env });
}

function defaultGracefulClosePids(pids) {
  if (!pids?.length) return;
  try {
    spawnSync('taskkill.exe', pids.flatMap(pid => ['/PID', String(pid)]), {
      stdio: 'ignore',
      windowsHide: true,
      timeout: 5000
    });
  } catch {}
}

function defaultGracefulClosePid(pid) {
  defaultGracefulClosePids([pid]);
}

function defaultForceKillPid(pid) {
  try {
    process.kill(pid);
  } catch {}
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

export async function runRelaunchJob(jobPath, deps = {}) {
  if (!jobPath || typeof jobPath !== 'string') {
    return { ok: false, reason: 'job-not-found' };
  }
  let job;
  try {
    jobPath = join(realpathSync.native(dirname(resolve(jobPath))), basename(jobPath));
    if (!localFileExists(jobPath)) return { ok: false, reason: 'job-not-found' };
    job = JSON.parse(readFileSync(jobPath, 'utf8'));
  } catch {
    return { ok: false, reason: 'job-parse-error' };
  }

  const now = deps.now || Date.now;
  const exists = deps.exists || existsSync;
  const allowAnyTargetForTest = Boolean(deps.allowAnyTargetForTest);
  const validation = validateRelaunchJob(job, { jobPath, now, exists, allowAnyTargetForTest });
  if (!validation.valid) {
    if (typeof job?.nonce === 'string' && NONCE_RE.test(job.nonce) && typeof job.ackPath === 'string' &&
        /^(?:agy-powertools-)?relaunch-ack\.json$/i.test(basename(job.ackPath)) && validReceiptPath(jobPath, job.ackPath, job.wslMode === true)) {
      try {
        atomicWriteJson(job.ackPath, { nonce: job.nonce, state: 'failed', ok: false, reason: validation.reason, at: Date.now() });
      } catch {}
    }
    return { ok: false, reason: validation.reason };
  }

  // Explorer may launch late and more than one transport can pick up the same job.
  // Canonicalize before claiming so the short path and the junction share the lock.
  const claimPath = join(dirname(jobPath), `.${basename(jobPath).toLowerCase()}.${job.nonce}.claim`);
  try { mkdirSync(claimPath); } catch (error) {
    return { ok: false, reason: error?.code === 'EEXIST' ? 'job-already-claimed' : 'job-claim-failed' };
  }
  const stillCurrentJob = () => {
    try { return JSON.parse(readFileSync(jobPath, 'utf8')).nonce === job.nonce; } catch { return false; }
  };
  try {
    if (!stillCurrentJob()) return { ok: false, reason: 'job-cancelled' };
    for (const key of ['ackPath', 'logPath']) {
      if (job[key]) job[key] = join(realpathSync.native(dirname(job[key])), basename(job[key]));
    }
    return await executeRelaunchJob(job, jobPath, deps, stillCurrentJob);
  } finally {
    try { rmdirSync(claimPath); } catch {}
  }
}

async function executeRelaunchJob(job, jobPath, deps, stillCurrentJob) {
  const allowAnyTargetForTest = Boolean(deps.allowAnyTargetForTest);
  const excludePids = new Set([process.pid, process.ppid].filter(n => Number.isInteger(n) && n > 0));
  const baseEnv = deps.env || process.env;
  const listTargetPids = deps.listTargetPids || (() => defaultListAntigravityPids(excludePids, baseEnv));
  const listLanguageServerPids = deps.listLanguageServerPids || (deps.listTargetPids ? () => [] : () => defaultListLanguageServerPids(excludePids, baseEnv));
  const gracefulClosePid = deps.gracefulClosePid || defaultGracefulClosePid;
  const forceKillPid = deps.forceKillPid || defaultForceKillPid;
  const spawnProcess = deps.spawnProcess || spawn;
  const settleMs = deps.settleMs ?? 350;
  const gracefulTimeoutMs = deps.gracefulTimeoutMs ?? 3000;
  const forceTimeoutMs = deps.forceTimeoutMs ?? 6000;
  const postExitSettleMs = deps.postExitSettleMs ?? 450;
  const verifyDelayMs = deps.verifyDelayMs ?? 1200;
  const pollMs = deps.pollMs ?? 250;
  const leadingArgsForTest = Array.isArray(deps.leadingArgsForTest) ? deps.leadingArgsForTest : [];

  const appendLog = message => {
    if (!job.logPath) return;
    try {
      mkdirSync(dirname(job.logPath), { recursive: true });
      appendFileSync(job.logPath, `${formatTimestamp()} ${message}\n`, 'utf8');
    } catch {}
  };

  const cleanupOwnJobFile = () => {
    try { if (stillCurrentJob()) unlinkSync(jobPath); } catch {}
  };

  const finishFailed = (reason, { preClose = false } = {}) => {
    try {
      atomicWriteJson(job.ackPath, {
        nonce: job.nonce,
        pid: process.pid,
        childPid: null,
        state: preClose ? 'failed' : 'launched',
        ok: false,
        reason,
        at: Date.now()
      });
    } catch {}
    cleanupOwnJobFile();
    return { ok: false, childPid: null, verified: false, reason };
  };

  // 1. Immediately write ACK JSON atomically so the caller confirms AV/EDR did not block launch
  try {
    atomicWriteJson(job.ackPath, {
      nonce: job.nonce,
      pid: process.pid,
      state: 'ready',
      at: Date.now()
    });
  } catch {
    appendLog('ack-write-failed');
    return finishFailed('ack-write-failed', { preClose: true });
  }
  appendLog(`worker started pid=${process.pid} ppid=${process.ppid}`);

  // 2. Brief settle pause so caller reads ACK before Antigravity begins closing
  await sleep(settleMs);
  if (!stillCurrentJob()) return { ok: false, reason: 'job-cancelled' };

  let appCloseAttempted = false;
  async function stopProcesses(list, graceMs, label) {
    const current = () => list().filter(pid => !excludePids.has(pid));
    const wait = async timeout => {
      let pids = current();
      const deadline = Date.now() + timeout;
      while (pids.length && Date.now() < deadline) {
        await sleep(pollMs);
        pids = current();
      }
      return pids;
    };
    let pids = current();
    if (!pids.length) return pids;
    if (label === 'Antigravity') appCloseAttempted = true;
    appendLog('graceful close ' + label + ' pids=' + pids.join(','));
    if (deps.gracefulClosePid) pids.forEach(gracefulClosePid);
    else defaultGracefulClosePids(pids);
    pids = await wait(graceMs);
    if (!pids.length) return pids;
    appendLog('force kill ' + label + ' pids=' + pids.join(','));
    pids.forEach(forceKillPid);
    return wait(forceTimeoutMs);
  }

  let appExited = false;
  try {
    const stuckAppPids = await stopProcesses(listTargetPids, gracefulTimeoutMs, 'Antigravity');
    if (stuckAppPids.length) return finishFailed('elevated-process-running');
    appExited = true;
    const stuckLsPids = await stopProcesses(listLanguageServerPids, Math.min(gracefulTimeoutMs, 1500), 'language_server');
    if (stuckLsPids.length) appendLog('warn: elevated language_server still running');
  } catch {
    appendLog('process-list-unavailable');
    if (!appExited && !appCloseAttempted) return finishFailed('process-list-unavailable', { preClose: true });
  }

  await sleep(postExitSettleMs);

  // 7. Build clean target env (scrubbing Electron/sidecar vars)
  const targetEnv = buildCleanTargetEnv(baseEnv);

  // 8. Spawn Antigravity.exe detached with NUL stdio so Windows Terminal / ConPTY never attaches
  const spawnArgs = [...leadingArgsForTest, ...job.args];
  appendLog('starting Antigravity');
  let child = null;
  let spawnError = null;
  try {
    child = spawnProcess(job.target, spawnArgs, {
      cwd: dirname(job.target),
      env: targetEnv,
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
    child?.on?.('error', err => { spawnError = err; });
    child?.unref?.();
  } catch (err) {
    spawnError = err;
  }

  // 9. Verify launch, write final ACK JSON, append log, and delete ONLY our relaunch-job.json
  await sleep(verifyDelayMs);
  let verified = false;
  if (!spawnError) {
    if (child?.pid && isPidAlive(child.pid)) {
      verified = true;
    } else if (!allowAnyTargetForTest) {
      try { verified = listTargetPids().some(pid => !excludePids.has(pid)); } catch {}
    } else if (child?.pid) {
      verified = true;
    }
  }

  const reason = verified ? '' : 'launch-failed';
  try {
    if (stillCurrentJob()) atomicWriteJson(job.ackPath, {
      nonce: job.nonce,
      pid: process.pid,
      childPid: child?.pid || null,
      state: 'launched',
      ok: verified,
      ...(reason ? { reason } : {}),
      at: Date.now()
    });
  } catch {}
  appendLog('done verified=' + verified + (reason ? ' reason=' + reason : ''));

  cleanupOwnJobFile();

  return {
    ok: verified,
    childPid: child?.pid || null,
    verified,
    ...(reason ? { reason } : {})
  };
}

export function isSameModulePath(a, b) {
  if (!a || !b) return false;
  let ra = resolve(a);
  let rb = resolve(b);
  try { ra = realpathSync.native(ra); } catch {}
  try { rb = realpathSync.native(rb); } catch {}
  return process.platform === 'win32' ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}

export async function runRelaunchWorkerCli(scriptPath, {
  jobPath = process.argv[2],
  platform = process.platform,
  env = process.env,
  execPath = process.execPath,
  spawnProcess = spawn,
  runJob = runRelaunchJob,
  exitProcess = process.exit
} = {}) {
  if (platform === 'win32' && (env.AGY_RELAUNCH_FROM_CMD === '1' || env.AGY_RELAUNCH_DETACH_SELF === '1') && jobPath) {
    const childEnv = { ...env };
    delete childEnv.AGY_RELAUNCH_FROM_CMD;
    delete childEnv.AGY_RELAUNCH_DETACH_SELF;
    let child;
    try {
      // Detach into a grandchild so cmd's console closes and Antigravity 2.38+ taskkill /T /F cannot kill the worker mid-relaunch.
      child = spawnProcess(execPath, [scriptPath, jobPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: childEnv
      });
    } catch {}
    child?.once?.('error', () => {}); // A failed spawn can report its error after returning without a PID.
    if (child?.pid > 0) {
      child.unref?.();
      return exitProcess(0);
    }
  }

  try {
    const result = await runJob(jobPath);
    return result?.ok ? 0 : 1;
  } catch {
    return 1;
  }
}

const cliPath = fileURLToPath(import.meta.url);
if (isSameModulePath(process.argv[1], cliPath)) {
  runRelaunchWorkerCli(cliPath).then(code => { process.exitCode = code; });
}
