#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DEBUG_FLAG,
  macDirectLauncherPath,
  resolveAntigravityExecutable,
  resolveMacSourceApp
} from '../lib/launcher.mjs';

const MAC_OPEN_BIN = '/usr/bin/open';
const SCRUB_ENV_EXACT = new Set([
  'ELECTRON_RUN_AS_NODE',
  'NODE_OPTIONS',
  'NODE_USE_ENV_PROXY',
  'ANTIGRAVITY_LS_ADDRESS',
  'ANTIGRAVITY_CSRF_TOKEN',
  'ANTIGRAVITY_AGENTAPI_EXE'
]);
const SCRUB_ENV_PREFIXES = [
  'ANTIGRAVITY_SIDECAR_',
  'AGY_PROXY_',
  'AGY_RELAUNCH_',
  'AGY_ONBOARDING_'
];
export function buildMacTargetEnv(baseEnv = process.env) {
  const env = { ...(baseEnv || {}) };
  for (const key of Object.keys(env)) {
    const upper = key.toUpperCase();
    if (SCRUB_ENV_EXACT.has(upper) || SCRUB_ENV_PREFIXES.some(prefix => upper.startsWith(prefix))) {
      delete env[key];
    }
  }
  return env;
}

export function buildMacDirectLaunchPlan({
  platform = process.platform,
  env = process.env,
  home = homedir(),
  execPath = process.execPath,
  sandbox = false,
  dataDir,
  sourceApp,
  resolveApp,
  extraArgs = [],
  newInstance = false
} = {}) {
  if (platform !== 'darwin') {
    throw new Error('This launcher requires macOS.');
  }

  const wrapperPath = resolve(macDirectLauncherPath({ home }));
  let app = '';
  if (typeof sourceApp === 'string' && sourceApp.trim()) {
    app = sourceApp.trim();
  } else if (typeof resolveApp === 'function') {
    app = resolveApp({ platform, env, home, execPath, sandbox, excludeAppDir: wrapperPath }) || '';
  } else {
    app = resolveMacSourceApp({ home, env, execPath, sandbox, excludeAppDir: wrapperPath })
      || resolveAntigravityExecutable({ platform, env, home, execPath })
      || '';
  }
  if (app && resolve(app) === wrapperPath) {
    app = '';
  }
  if (!app) {
    throw new Error('Antigravity.app was not found in /Applications or ~/Applications.');
  }

  const resolvedDataDir = dataDir || join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  const targetEnv = buildMacTargetEnv(env);
  const forwardedArgs = (Array.isArray(extraArgs) ? extraArgs : [])
    .filter(arg => typeof arg === 'string' && arg.length > 0 && !/^-psn_/i.test(arg));
  const appArgs = [DEBUG_FLAG, ...forwardedArgs];
  const primaryArgs = [...(newInstance ? ['-n'] : []), '-a', app, '--args', ...appArgs];

  return {
    command: MAC_OPEN_BIN,
    app,
    dataDir: resolvedDataDir,
    env: targetEnv,
    appArgs,
    primaryArgs
  };
}

export function sanitizeLaunchPlanForOutput(plan) {
  return {
    command: plan.command,
    app: plan.app,
    dataDir: plan.dataDir,
    appArgs: [...(plan?.appArgs || [])],
    primaryArgs: [...(plan?.primaryArgs || [])]
  };
}

export function launchMacDirect({
  platform = process.platform,
  env = process.env,
  home = homedir(),
  execPath = process.execPath,
  sandbox = false,
  dataDir,
  sourceApp,
  resolveApp,
  extraArgs = [],
  newInstance = false,
  dryRun = false,
  run = spawnSync
} = {}) {
  const plan = buildMacDirectLaunchPlan({
    platform,
    env,
    home,
    execPath,
    sandbox,
    dataDir,
    sourceApp,
    resolveApp,
    extraArgs,
    newInstance
  });

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      launched: false,
      command: plan.command,
      args: plan.primaryArgs,
      plan
    };
  }

  const spawnOpts = { env: plan.env, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' };
  const primary = run(plan.command, plan.primaryArgs, spawnOpts);
  if (!primary?.error && primary?.status === 0) {
    return {
      ok: true,
      dryRun: false,
      launched: true,
      command: plan.command,
      args: plan.primaryArgs,
      plan
    };
  }

  const detail = String(primary?.stderr || primary?.error?.message || '').trim();
  throw new Error(detail ? `macOS could not open Antigravity.app: ${detail}` : 'macOS could not open Antigravity.app.');
}

export function parseMacLaunchCliArgs(argv = process.argv.slice(2)) {
  const result = {
    dryRun: false,
    json: false,
    newInstance: false,
    help: false,
    dataDir: '',
    extraArgs: []
  };
  let passthrough = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = String(argv[i] ?? '');
    if (passthrough) {
      if (arg && !/^-psn_/i.test(arg)) result.extraArgs.push(arg);
      continue;
    }
    if (/^-psn_/i.test(arg)) continue;
    if (arg === '--') {
      passthrough = true;
      continue;
    }
    if (arg === '--dry-run') {
      result.dryRun = true;
      continue;
    }
    if (arg === '--json') {
      result.json = true;
      continue;
    }
    if (arg === '-n' || arg === '--new-instance') {
      result.newInstance = true;
      continue;
    }
    if (arg === '-h' || arg === '--help') {
      result.help = true;
      continue;
    }
    if (arg === '--data-dir') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --data-dir');
      result.dataDir = next;
      continue;
    }
    if (arg.startsWith('--data-dir=')) {
      const val = arg.slice('--data-dir='.length);
      if (!val) throw new Error('Missing value for --data-dir');
      result.dataDir = val;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    }
    if (arg) result.extraArgs.push(arg);
  }
  return result;
}

function isSameModulePath(a, b) {
  if (!a || !b) return false;
  let ra = resolve(a);
  let rb = resolve(b);
  try { ra = realpathSync(ra); } catch {}
  try { rb = realpathSync(rb); } catch {}
  return ra === rb;
}

if (isSameModulePath(process.argv[1], fileURLToPath(import.meta.url))) {
  let wantsJson = process.argv.includes('--json');
  try {
    const cli = parseMacLaunchCliArgs(process.argv.slice(2));
    wantsJson = cli.json;
    if (cli.help) {
      console.log('Usage: node launch-macos.mjs [--dry-run] [--json] [--new-instance] [--data-dir <dir>] [-- <app args...>]');
    } else {
      const outcome = launchMacDirect({
        dataDir: cli.dataDir || undefined,
        extraArgs: cli.extraArgs,
        newInstance: cli.newInstance,
        dryRun: cli.dryRun
      });
      const safePlan = sanitizeLaunchPlanForOutput(outcome.plan);
      if (cli.json) {
        console.log(JSON.stringify({
          ok: outcome.ok,
          dryRun: outcome.dryRun,
          launched: outcome.launched,
          plan: safePlan
        }, null, 2));
      } else if (cli.dryRun) {
        console.log(`Command: ${safePlan.command} ${safePlan.primaryArgs.join(' ')}`);
        console.log(`App: ${safePlan.app}`);
      }
    }
  } catch (error) {
    if (wantsJson) {
      console.error(JSON.stringify({ ok: false, error: error.message }));
    } else {
      console.error(error.message);
    }
    process.exitCode = 1;
  }
}
