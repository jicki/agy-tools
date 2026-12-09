import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAppDataDir, listRecentConversations, resolveConversationId, parseSessionData, exportTranscript } from '../../lib/session-parser.mjs';
import { flushPendingAnalyticsWrites } from '../../lib/analytics.mjs';
import { startNativeIntegration } from '../../lib/native-host.mjs';
import { serveRuntime } from '../../lib/runtime-control.mjs';
import { installationPaths } from '../../lib/lifecycle.mjs';
import { createSettingsStore } from '../../lib/settings.mjs';
import { configureLaunchers, createColdStartRelaunchCoordinator, isRemoteSshEnvironment, manualLaunchCommand, maybePromptPostUpdateRelaunch, recordDebugPortReady, scheduleRelaunchWithDebugPort, verifyRelaunchStarted } from '../../lib/launcher.mjs';
import { startSidecarWebUi } from '../../lib/sidecar-ui.mjs';

export { getAppDataDir, listRecentConversations, resolveConversationId, parseSessionData, exportTranscript };

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  const norm = p => {
    let resolved = p;
    try { resolved = realpathSync(p); } catch {}
    return resolved;
  };
  return norm(fileURLToPath(import.meta.url)) === norm(process.argv[1]);
})();

if (isDirectRun) {
  const paths = installationPaths();
  const settings = createSettingsStore(paths.data);
  const remoteSsh = isRemoteSshEnvironment();
  let missingPortPolls = 0, shortcutsHealed = false, everConnectedDebugPort = false;
  const relaunchCoordinator = createColdStartRelaunchCoordinator({
    dataDir: paths.data,
    home: paths.home
  });
  const scheduleHealLaunchers = () => {
    if (shortcutsHealed) return;
    shortcutsHealed = true;
    const run = () => {
      if (settings.get().enabled === false) return;
      if (relaunchCoordinator.isScheduled()) return;
      try { configureLaunchers({ home: paths.home, dataDir: paths.data }); } catch {}
    };
    const t = setTimeout(run, 0);
    t.unref?.();
  };
  const stop = startNativeIntegration({
    parseSessionData,
    settings,
    dataDir: paths.data,
    home: paths.home,
    onStatus: message => console.log(`[${new Date().toISOString()}] ${message}`),
    onDebugPortReady() {
      const wasConnected = everConnectedDebugPort;
      everConnectedDebugPort = true;
      missingPortPolls = 0;
      if (!wasConnected) {
        try { recordDebugPortReady({ dataDir: paths.data }); } catch {}
      }
    },
    onMissingDebugPort() {
      if (remoteSsh || everConnectedDebugPort) return;
      const current = settings.get();
      if (current.enabled === false) return;
      missingPortPolls++;
      scheduleHealLaunchers();
      if (current.enabled !== false && missingPortPolls >= 2) {
        if (process.platform === 'darwin') {
          const autoRes = relaunchCoordinator.attemptMac({
            enabled: current.enabled !== false
          });
          if (autoRes.relaunched || autoRes.reason === 'already-attempted-session' || autoRes.reason === 'cooldown') return;
        }
        maybePromptPostUpdateRelaunch({
          dataDir: paths.data,
          installDir: paths.installed,
          language: 'zh-CN',
          home: paths.home
        });
      }
    }
  });
  const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;
  const closeWebUi = await startSidecarWebUi({
    version,
    getStatus: async () => {
      const health = await stop.health();
      const current = settings.get();
      return {
        healthy: health.healthy,
        compatibilityError: health.compatibilityError || '',
        clientVersion: health.clientVersion || '',
        connected: Boolean(health.connected),
        enabled: current.enabled !== false,
        language: 'zh-CN',
        platform: process.platform,
        mode: remoteSsh ? 'ssh-remote' : 'local',
        manualCommand: remoteSsh ? '' : manualLaunchCommand({ home: paths.home })
      };
    },
    onRelaunch: async () => {
      if (remoteSsh) return { scheduled: false, reason: 'ssh-remote' };
      const scheduled = scheduleRelaunchWithDebugPort({ dataDir: paths.data, home: paths.home });
      return verifyRelaunchStarted(scheduled, { dataDir: paths.data });
    },
    onSetSettings: patch => {
      const nextPatch = patch && typeof patch === 'object' && !Array.isArray(patch) ? { ...patch } : patch;
      return settings.set(nextPatch);
    },
    getAllowedWorkspaceRoots: () => remoteSsh ? [] : stop.getAllowedWorkspaceRoots()
  }).catch(() => async () => {});
  sidecarOrigin = closeWebUi.origin || '';
  const stopWithFlush = async opts => {
    try {
      await stop(opts);
    } finally {
      await flushPendingAnalyticsWrites({ timeoutMs: 2000 });
    }
  };
  const close = await serveRuntime({
    directory: join(paths.data, 'runtime'),
    version,
    stop: stopWithFlush,
    health: () => stop.health()
  });
  let shuttingDown = false;
  for (const event of ['SIGINT', 'SIGTERM']) {
    process.on(event, async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      try {
        await stopWithFlush();
        await closeWebUi();
        await close();
      } finally {
        process.exit(0);
      }
    });
  }
}
