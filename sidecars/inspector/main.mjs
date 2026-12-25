import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAppDataDir, listRecentConversations, resolveConversationId, parseSessionData, exportTranscript } from '../../lib/session-parser.mjs';
import { flushPendingAnalyticsWrites } from '../../lib/analytics.mjs';
import { startNativeIntegration } from '../../lib/native-host.mjs';
import { serveRuntime } from '../../lib/runtime-control.mjs';
import { installationPaths } from '../../lib/lifecycle.mjs';
import { createSettingsStore } from '../../lib/settings.mjs';
import { createColdStartRelaunchCoordinator, inspectMainProcessDebugFlag, manualLaunchCommand, maybePromptPostUpdateRelaunch, missingPortGraceElapsed, recordDebugPortReady, scheduleRelaunchWithDebugPort, verifyRelaunchStarted } from '../../lib/launcher.mjs';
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
  let missingPortPolls = 0, missingPortSince = 0, everConnectedDebugPort = false;
  let lastDebugFlagCheckAt = 0, lastDebugFlagState = 'unknown';
  const relaunchCoordinator = createColdStartRelaunchCoordinator({
    dataDir: paths.data,
    home: paths.home
  });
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
      missingPortSince = 0;
      lastDebugFlagCheckAt = 0;
      lastDebugFlagState = 'unknown';
      if (!wasConnected) {
        try { recordDebugPortReady({ dataDir: paths.data }); } catch {}
      }
    },
    onMissingDebugPort() {
      if (everConnectedDebugPort) return;
      const current = settings.get();
      if (current.enabled === false) return;
      missingPortPolls++;
      const now = Date.now();
      if (!missingPortSince) missingPortSince = now;
      if (process.platform === 'darwin' && (!lastDebugFlagCheckAt || now - lastDebugFlagCheckAt >= 2000)) {
        lastDebugFlagCheckAt = now;
        lastDebugFlagState = inspectMainProcessDebugFlag({ home: paths.home });
      }
      if (current.enabled !== false && missingPortGraceElapsed({ since: missingPortSince, now, debugFlagState: lastDebugFlagState })) {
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
        clientWarning: health.clientWarning || '',
        connected: Boolean(health.connected),
        enabled: current.enabled !== false,
        language: 'zh-CN',
        platform: process.platform,
        manualCommand: manualLaunchCommand({ home: paths.home })
      };
    },
    onRelaunch: async () => {
      const scheduled = scheduleRelaunchWithDebugPort({ dataDir: paths.data, home: paths.home });
      return verifyRelaunchStarted(scheduled, { dataDir: paths.data });
    },
    onSetSettings: patch => {
      const nextPatch = patch && typeof patch === 'object' && !Array.isArray(patch) ? { ...patch } : patch;
      return settings.set(nextPatch);
    },
    getAllowedWorkspaceRoots: () => stop.getAllowedWorkspaceRoots()
  }).catch(() => async () => {});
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
