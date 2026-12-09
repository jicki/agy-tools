import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { pathToFileURL } from 'node:url';
import {
  validateRelaunchJob,
  parseTasklistPids,
  listWindowsImagePids,
  buildCleanTargetEnv,
  runRelaunchJob,
  runRelaunchWorkerCli
} from '../scripts/relaunch-worker.mjs';
import {
  waitForRelaunchAck,
  recordRelaunchBlocked,
  verifyRelaunchStarted,
  recordDebugPortReady
} from '../lib/launcher.mjs';

test('validateRelaunchJob enforces strict allowlists to prevent LOLBin abuse', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-worker-validate-'));
  try {
    const jobDir = join(root, 'data');
    mkdirSync(jobDir, { recursive: true });
    const target = join(root, 'Antigravity.exe');
    const badExe = join(root, 'cmd.exe');
    writeFileSync(target, '');
    writeFileSync(badExe, '');
    const jobPath = join(jobDir, 'relaunch-job.json');
    const ackPath = join(jobDir, 'relaunch-ack.json');
    const logPath = join(jobDir, 'relaunch-antigravity.log');
    const now = 1_750_000_000_000;

    const validJob = {
      format: 1,
      nonce: '01234567-89ab-cdef-0123-456789abcdef',
      requestedAt: now - 1000,
      target,
      args: ['--remote-debugging-port=0'],
      ackPath,
      logPath
    };

    assert.equal(validateRelaunchJob(validJob, { jobPath, now: () => now }).valid, true);

    // Reject bad format & nonce
    assert.equal(validateRelaunchJob({ ...validJob, format: 2 }, { jobPath, now: () => now }).valid, false);
    assert.equal(validateRelaunchJob({ ...validJob, nonce: 'too-short' }, { jobPath, now: () => now }).valid, false);
    assert.equal(validateRelaunchJob({ ...validJob, nonce: '0123456789abcdef;calc' }, { jobPath, now: () => now }).valid, false);

    // Reject expired or far-future requestedAt (> 60s TTL)
    assert.equal(validateRelaunchJob({ ...validJob, requestedAt: now - 61_000 }, { jobPath, now: () => now }).reason, 'expired-job');
    assert.equal(validateRelaunchJob({ ...validJob, requestedAt: now + 61_000 }, { jobPath, now: () => now }).reason, 'expired-job');

    // Reject non-Antigravity.exe targets and missing targets (even if JSON attempts to inject allowAnyTargetForTest)
    assert.equal(validateRelaunchJob({ ...validJob, target: badExe, allowAnyTargetForTest: true }, { jobPath, now: () => now }).reason, 'disallowed-target');
    assert.equal(validateRelaunchJob({ ...validJob, target: join(root, 'missing', 'Antigravity.exe') }, { jobPath, now: () => now }).reason, 'target-not-found');

    // Reject disallowed args & shell injection attempts
    for (const badArg of [
      '--remote-debugging-port=9222',
      '--eval=process.exit()',
      '--proxy-server=http://127.0.0.1:8080',
      '--wsl-distro=Ubuntu',
      '-c'
    ]) {
      assert.equal(validateRelaunchJob({ ...validJob, args: [badArg] }, { jobPath, now: () => now }).reason, 'disallowed-arg');
    }

    // Reject path-traversal ackPath / logPath
    assert.equal(validateRelaunchJob({ ...validJob, ackPath: join(root, 'escape-ack.json') }, { jobPath, now: () => now }).reason, 'ack-path-traversal');
    assert.equal(validateRelaunchJob({ ...validJob, ackPath: join(jobDir, '..', 'escape.json') }, { jobPath, now: () => now }).reason, 'ack-path-traversal');
    assert.equal(validateRelaunchJob({ ...validJob, logPath: join(root, 'escape.log') }, { jobPath, now: () => now }).reason, 'log-path-traversal');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('parseTasklistPids excludes self/parent PIDs, buildCleanTargetEnv scrubs runtime vars, and runRelaunchJob escalates lingering PIDs safely', async () => {
  const sampleCsv = [
    `"Antigravity.exe","${process.pid}","Console","1","120,000 K"`,
    `"Antigravity.exe","${process.ppid}","Console","1","80,000 K"`,
    '"Antigravity.exe","41001","Console","1","220,000 K"',
    '"Antigravity.exe","41002","Console","1","90,000 K"',
    '"node.exe","41003","Console","1","40,000 K"',
    'INFO: No tasks are running which match the specified criteria.'
  ].join('\r\n');
  const parsed = parseTasklistPids(sampleCsv, { excludePids: new Set([process.pid, process.ppid]) });
  assert.deepEqual(parsed, [41001, 41002]);
  assert.deepEqual(parseTasklistPids('信息: 没有运行的任务匹配指定标准。'), []);

  // Env scrubbing: Electron/sidecar runtime vars are removed, user proxy vars are preserved
  const dirtyBase = {
    PATH: 'C:\\Windows',
    ELECTRON_RUN_AS_NODE: '1',
    AGY_RELAUNCH_FROM_CMD: '1',
    AGY_RELAUNCH_DETACH_SELF: '1',
    NODE_OPTIONS: '--inspect',
    ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:1234',
    ANTIGRAVITY_CSRF_TOKEN: 'tok',
    ANTIGRAVITY_AGENTAPI_EXE: 'C:\\ls.exe',
    ANTIGRAVITY_SIDECAR_TOKEN: 'secret',
    HTTP_PROXY: 'http://corp:8080'
  };
  const cleanEnv = buildCleanTargetEnv(dirtyBase);
  assert.equal(cleanEnv.ELECTRON_RUN_AS_NODE, undefined);
  assert.equal(cleanEnv.AGY_RELAUNCH_FROM_CMD, undefined);
  assert.equal(cleanEnv.AGY_RELAUNCH_DETACH_SELF, undefined);
  assert.equal(cleanEnv.NODE_OPTIONS, undefined);
  assert.equal(cleanEnv.ANTIGRAVITY_LS_ADDRESS, undefined);
  assert.equal(cleanEnv.ANTIGRAVITY_SIDECAR_TOKEN, undefined);
  assert.equal(cleanEnv.HTTP_PROXY, 'http://corp:8080');
  assert.equal(cleanEnv.PATH, 'C:\\Windows');

  // Escalation test: self/ppid excluded, lingering PID escalated from gracefulClosePid to forceKillPid
  const root = mkdtempSync(join(tmpdir(), 'agy-worker-kill-'));
  try {
    const target = join(root, 'Antigravity.exe');
    writeFileSync(target, '');
    const jobPath = join(root, 'relaunch-job.json');
    const ackPath = join(root, 'relaunch-ack.json');
    const logPath = join(root, 'relaunch-antigravity.log');
    const nonce = '11111111-2222-3333-4444-555555555555';
    writeFileSync(jobPath, JSON.stringify({
      format: 1,
      nonce,
      requestedAt: Date.now(),
      target,
      args: ['--remote-debugging-port=0'],
      ackPath,
      logPath
    }));

    let phase = 'initial';
    const gracefulCalls = [];
    const forceCalls = [];
    const spawnedCalls = [];
    const res = await runRelaunchJob(jobPath, {
      listTargetPids: () => {
        if (phase === 'initial') return [process.pid, process.ppid, 55001, 55002];
        if (phase === 'after-graceful') return [process.pid, 55002];
        if (phase === 'after-force') return [process.pid];
        return [55999];
      },
      gracefulClosePid: pid => {
        gracefulCalls.push(pid);
        phase = 'after-graceful';
      },
      forceKillPid: pid => {
        forceCalls.push(pid);
        phase = 'after-force';
      },
      spawnProcess: (cmd, args, opts) => {
        spawnedCalls.push({ cmd, args, opts });
        phase = 'spawned';
        return { pid: process.pid, on() {}, unref() {} };
      },
      settleMs: 10,
      gracefulTimeoutMs: 60,
      forceTimeoutMs: 60,
      postExitSettleMs: 10,
      verifyDelayMs: 10,
      pollMs: 15
    });

    assert.equal(res.ok, true);
    assert.deepEqual(gracefulCalls, [55001, 55002]);
    assert.deepEqual(forceCalls, [55002]);
    assert.equal(spawnedCalls.length, 1);
    assert.equal(spawnedCalls[0].opts.detached, true);
    assert.equal(spawnedCalls[0].opts.stdio, 'ignore');
    assert.equal(spawnedCalls[0].opts.windowsHide, false);
    assert.equal(existsSync(jobPath), false);
    const ack = JSON.parse(readFileSync(ackPath, 'utf8'));
    assert.equal(ack.nonce, nonce);
    assert.equal(ack.state, 'launched');
    assert.equal(ack.ok, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Windows relaunch CLI started by cmd detaches itself and exits before running inline', async t => {
  const scriptPath = resolve('scripts/relaunch-worker.mjs');
  const jobPath = resolve('relaunch-job.json');
  const env = { AGY_RELAUNCH_FROM_CMD: '1', ELECTRON_RUN_AS_NODE: '1' };
  const unref = t.mock.fn();
  const spawnProcess = t.mock.fn(() => ({ pid: 1234, unref }));
  const runJob = t.mock.fn();
  const exitProcess = t.mock.fn();

  await runRelaunchWorkerCli(scriptPath, {
    jobPath, platform: 'win32', env, execPath: process.execPath, spawnProcess, runJob, exitProcess
  });

  assert.deepEqual(spawnProcess.mock.calls.map(call => call.arguments), [
    [process.execPath, [scriptPath, jobPath], {
      detached: true, stdio: 'ignore', windowsHide: true, env: { ELECTRON_RUN_AS_NODE: '1' }
    }]
  ]);
  assert.equal(env.AGY_RELAUNCH_FROM_CMD, '1');
  assert.equal(unref.mock.callCount(), 1);
  assert.deepEqual(exitProcess.mock.calls.map(call => call.arguments), [[0]]);
  assert.equal(runJob.mock.callCount(), 0);
});

test('relaunch CLI runs inline when the cmd marker, Windows platform, or job path is absent', async t => {
  const scriptPath = resolve('scripts/relaunch-worker.mjs');
  const jobPath = resolve('relaunch-job.json');
  const cmdEnv = { AGY_RELAUNCH_FROM_CMD: '1' };
  const spawnProcess = t.mock.fn();
  const exitProcess = t.mock.fn();
  const runJob = t.mock.fn(async path => ({ ok: Boolean(path) }));
  for (const options of [
    { platform: 'win32', env: {}, jobPath },
    { platform: 'linux', env: cmdEnv, jobPath },
    { platform: 'win32', env: cmdEnv, jobPath: '' }
  ]) {
    assert.equal(await runRelaunchWorkerCli(scriptPath, { ...options, spawnProcess, runJob, exitProcess }), options.jobPath ? 0 : 1);
  }
  assert.deepEqual(runJob.mock.calls.map(call => call.arguments), [[jobPath], [jobPath], ['']]);
  assert.equal(spawnProcess.mock.callCount(), 0);
  assert.equal(exitProcess.mock.callCount(), 0);
});

test('Windows relaunch CLI falls back inline when the detached spawn throws or returns no PID', async t => {
  const scriptPath = resolve('scripts/relaunch-worker.mjs');
  const jobPath = resolve('relaunch-job.json');
  const failedChild = new EventEmitter();
  const spawnProcess = t.mock.fn(() => { throw new Error('spawn failed'); });
  const runJob = t.mock.fn(async () => ({ ok: true }));
  const exitProcess = t.mock.fn();
  const options = { platform: 'win32', env: { AGY_RELAUNCH_FROM_CMD: '1' }, jobPath, runJob, exitProcess };

  assert.equal(await runRelaunchWorkerCli(scriptPath, { ...options, spawnProcess }), 0);
  assert.equal(spawnProcess.mock.callCount(), 1);
  assert.equal(await runRelaunchWorkerCli(scriptPath, { ...options, spawnProcess: () => failedChild }), 0);
  assert.equal(failedChild.emit('error', new Error('spawn ENOENT')), true);
  assert.deepEqual(runJob.mock.calls.map(call => call.arguments), [[jobPath], [jobPath]]);
  assert.equal(exitProcess.mock.callCount(), 0);
});

test('Windows relaunch CLI with AGY_RELAUNCH_DETACH_SELF double-forks to survive Antigravity 2.38+ taskkill /T /F (Issue #399)', async t => {
  const scriptPath = resolve('scripts/relaunch-worker.mjs');
  const jobPath = resolve('relaunch-job.json');
  const env = { AGY_RELAUNCH_DETACH_SELF: '1', ELECTRON_RUN_AS_NODE: '1' };
  const unref = t.mock.fn();
  const spawnProcess = t.mock.fn(() => ({ pid: 5678, unref }));
  const runJob = t.mock.fn();
  const exitProcess = t.mock.fn();

  await runRelaunchWorkerCli(scriptPath, {
    jobPath, platform: 'win32', env, execPath: process.execPath, spawnProcess, runJob, exitProcess
  });

  assert.deepEqual(spawnProcess.mock.calls.map(call => call.arguments), [
    [process.execPath, [scriptPath, jobPath], {
      detached: true, stdio: 'ignore', windowsHide: true, env: { ELECTRON_RUN_AS_NODE: '1' }
    }]
  ]);
  assert.equal(unref.mock.callCount(), 1);
  assert.deepEqual(exitProcess.mock.calls.map(call => call.arguments), [[0]]);
  assert.equal(runJob.mock.callCount(), 0);
});

test('live Windows double-forked relaunch grandchild survives ancestor taskkill /T /F (Issue #399)', { skip: process.platform !== 'win32' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-399-'));
  let grandchildPid = 0;
  try {
    const pidFile = join(root, 'grandchild.pid');
    const doneFile = join(root, 'grandchild.done');
    const workerStub = join(root, 'worker-stub.mjs');
    const workerUrl = new URL('../lib/relaunch-worker.mjs', import.meta.url).href;
    writeFileSync(workerStub, `
      import { writeFileSync } from 'node:fs';
      import { fileURLToPath } from 'node:url';
      import { runRelaunchWorkerCli } from ${JSON.stringify(workerUrl)};
      await runRelaunchWorkerCli(fileURLToPath(import.meta.url), {
        jobPath: ${JSON.stringify(pidFile)},
        runJob: async () => {
          writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
          await new Promise(r => setTimeout(r, 900));
          writeFileSync(${JSON.stringify(doneFile)}, 'survived');
          return { ok: true };
        }
      });
    `);
    const ancestor = spawn(process.execPath, ['-e', `
      const { spawn } = require('node:child_process');
      const child = spawn(process.execPath, [${JSON.stringify(workerStub)}, ${JSON.stringify(pidFile)}], {
        detached: true, stdio: 'ignore', windowsHide: true,
        env: { ...process.env, AGY_RELAUNCH_DETACH_SELF: '1' }
      });
      child.unref();
      setInterval(() => {}, 1000);
    `], { stdio: 'ignore', windowsHide: true });
    try {
      const deadline = Date.now() + 6000;
      while (!existsSync(pidFile) && Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 40));
      }
      assert.equal(existsSync(pidFile), true, 'grandchild should start and write its pid');
      grandchildPid = Number(readFileSync(pidFile, 'utf8').trim());
      assert.ok(Number.isInteger(grandchildPid) && grandchildPid > 0);
      // Wait briefly so intermediate child finishes exiting, then kill ancestor tree exactly like Antigravity 2.38.0
      await new Promise(r => setTimeout(r, 150));
      spawnSync('taskkill', ['/PID', String(ancestor.pid), '/T', '/F'], { windowsHide: true });
      const doneDeadline = Date.now() + 6000;
      while (!existsSync(doneFile) && Date.now() < doneDeadline) {
        await new Promise(r => setTimeout(r, 50));
      }
      assert.equal(existsSync(doneFile), true, 'double-forked grandchild must survive ancestor taskkill /T /F');
      assert.equal(readFileSync(doneFile, 'utf8'), 'survived');
    } finally {
      try { process.kill(ancestor.pid); } catch {}
      if (grandchildPid) try { process.kill(grandchildPid); } catch {}
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('verifyRelaunchStarted confirms valid ACK, fails closed on timeout with lastRelaunchBlockedAt, and clears the blocked marker once the debug port is ready', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-ack-verify-'));
  try {
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });
    const ackPath = join(dataDir, 'relaunch-ack.json');
    const jobPath = join(dataDir, 'relaunch-job.json');
    const nonce = 'abcdef01-2345-6789-abcd-ef0123456789';

    // 1. Confirmed when ACK appears asynchronously with matching nonce
    writeFileSync(jobPath, '{"format":1}');
    setTimeout(() => {
      writeFileSync(ackPath, JSON.stringify({ nonce, pid: 99123, state: 'ready', at: Date.now() }));
    }, 40);
    const okRes = await verifyRelaunchStarted(
      { scheduled: true, jobPath, ackPath, nonce, target: 'C:\\Antigravity.exe' },
      { dataDir, timeoutMs: 800, pollIntervalMs: 25 }
    );
    assert.equal(okRes.scheduled, true);
    assert.equal(okRes.confirmed, true);
    assert.equal(okRes.manualRestartRequired, false);
    assert.equal(okRes.workerPid, 99123);

    // 2. Mismatched nonce or missing ACK times out -> deletes stale job JSON, clears lastRelaunchAt, records lastRelaunchBlockedAt, returns manualRestartRequired
    writeFileSync(join(dataDir, 'relaunch-state.json'), JSON.stringify({ lastRelaunchAt: 1_759_999_999_000 }));
    writeFileSync(jobPath, JSON.stringify({ format: 1, nonce }));
    writeFileSync(ackPath, JSON.stringify({ nonce: 'wrong-nonce-value-1234', pid: 111 }));
    const blockedNow = 1_760_000_000_000;
    const blockedRes = await verifyRelaunchStarted(
      { scheduled: true, jobPath, ackPath, nonce, target: 'C:\\Antigravity.exe' },
      { dataDir, timeoutMs: 90, pollIntervalMs: 20, now: blockedNow }
    );
    assert.equal(blockedRes.scheduled, false);
    assert.equal(blockedRes.confirmed, false);
    assert.equal(blockedRes.manualRestartRequired, true);
    assert.equal(blockedRes.reason, 'relaunch-blocked');
    assert.equal(existsSync(jobPath), false);
    const savedState = JSON.parse(readFileSync(join(dataDir, 'relaunch-state.json'), 'utf8'));
    assert.equal(savedState.lastRelaunchBlockedAt, blockedNow);
    assert.equal(savedState.lastRelaunchAt, 0);

    // recordDebugPortReady also clears lastRelaunchBlockedAt
    recordRelaunchBlocked({ dataDir, now: blockedNow + 4000_000 });
    recordDebugPortReady({ dataDir });
    const clearedState = JSON.parse(readFileSync(join(dataDir, 'relaunch-state.json'), 'utf8'));
    assert.equal(clearedState.lastRelaunchBlockedAt, 0);

    // Direct waitForRelaunchAck returns null immediately when inputs missing
    assert.equal(await waitForRelaunchAck({}), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('relaunch-worker lives in lib/ with zero static relative imports and scripts/relaunch-worker.mjs is a thin CLI wrapper', () => {
  const libWorkerSrc = readFileSync(resolve('lib/relaunch-worker.mjs'), 'utf8');
  const scriptWorkerSrc = readFileSync(resolve('scripts/relaunch-worker.mjs'), 'utf8');
  assert.doesNotMatch(libWorkerSrc, /^\s*import\s[\s\S]*?from\s+['"]\./m, 'lib/relaunch-worker.mjs must remain standalone');
  assert.match(scriptWorkerSrc, /from\s+['"]\.\.\/lib\/relaunch-worker\.mjs['"]/);
});
