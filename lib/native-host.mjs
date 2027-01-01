import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { devToolsPortFile } from './paths.mjs';
import {
  conversationStateFilesStamp,
  getAppDataDir,
  isValidConversationId,
  parseSessionData as defaultParseSessionData,
  resolveIntentTurns,
  sessionFileSnapshot
} from './session-parser.mjs';
import { isStreamStallError } from './progress.mjs';
import { createNativeDeclarationCache } from './native-cache.mjs';
import { exportClosedBundleScope, installClosedBundleHooks } from './native-scope-bridge.mjs';
export { declaredNativeNames } from './native-cache.mjs';
import { createSettingsStore, DEFAULT_SETTINGS, resolveHostUiLanguage } from './settings.mjs';
import { usageDashboard } from './analytics.mjs';
import { shortModelName } from './context.mjs';
import { encodeCompactRows, extractAccountSwitchTimestamps, requestRetryErrors, isBufferedTailFlush, modelIdentity, summarizeResponseModels } from './dashboard.mjs';
import { createQuotaTracker } from './quota.mjs';
import { installationPaths } from './lifecycle.mjs';
import { createUpdateChecker } from './update-check.mjs';

// 远端 SSH 窗口没有本地调试接口可接管，这里只识别窗口标题以便拒绝本地专属功能。
function parseSshWindowTitle(title = '') {
  const clean = String(title || '').replace(/^\(\d+\)\s+/, '').trim();
  const match = clean.match(/\((?:SSH|ssh):\s*([^)]+)\)\s*$/) || clean.match(/\[(?:SSH|ssh):\s*([^\]]+)\]\s*$/);
  return match ? match[1].trim() : '';
}

const isAuxSessionRequest = r => r?.kind === 'compaction' || r?.role === 'compaction' || r?.kind === 'checkpoint' || r?.role === 'checkpoint';

const SAFE_CONVERSATION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
const normalizeConversationId = raw => {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  return SAFE_CONVERSATION_ID_RE.test(clean) ? clean : '';
};

function buildSessionModelBreakdown(requests = []) {
  const nonAux = (Array.isArray(requests) ? requests : []).filter(r => r && !isAuxSessionRequest(r));
  const groups = new Map();
  for (const r of nonAux) {
    const rawModel = typeof r.model === 'string' ? r.model.trim() : '';
    if (!rawModel) continue;
    const identity = modelIdentity(rawModel).id || rawModel.toLowerCase();
    let entry = groups.get(identity);
    if (!entry) {
      entry = {
        id: identity,
        modelName: rawModel,
        shortName: shortModelName(rawModel),
        requests: [],
        requestCount: 0,
        totalTokens: 0,
        streamOut: 0,
        streamDur: 0,
        wholeOut: 0,
        wholeDur: 0,
        tpsSum: 0,
        tpsCount: 0
      };
      groups.set(identity, entry);
    }
    entry.modelName = rawModel;
    entry.requests.push(r);
    entry.requestCount += 1;
    const inTok = Number.isFinite(Number(r.inputTokens)) && Number(r.inputTokens) > 0 ? Number(r.inputTokens) : 0;
    const cacheTok = Number.isFinite(Number(r.cacheReadTokens)) && Number(r.cacheReadTokens) > 0 ? Number(r.cacheReadTokens) : 0;
    const outTok = Number.isFinite(Number(r.outputTokens)) && Number(r.outputTokens) > 0 ? Number(r.outputTokens) : 0;
    entry.totalTokens += inTok + cacheTok + outTok;
    if (outTok > 0) {
      const fullDuration = Number.isFinite(r.durationMs) && r.durationMs > 0
        ? r.durationMs
        : (Number.isFinite(r.ttftMs) && Number.isFinite(r.streamingMs) && (r.ttftMs + r.streamingMs) > 0 ? r.ttftMs + r.streamingMs : null);
      const streamMode = r.tpsMode === 'stream' || (r.tpsMode == null && r.streamingMs > 0 && r.tpsDurationMs === r.streamingMs);
      const bufferedTail = streamMode && isBufferedTailFlush(outTok, r.streamingMs, fullDuration);
      const isStream = streamMode && !bufferedTail;
      const duration = bufferedTail
        ? fullDuration
        : (r.tpsDurationMs > 0 ? r.tpsDurationMs : (isStream && r.streamingMs > 0 ? r.streamingMs : fullDuration));
      if (duration > 0) {
        if (isStream) {
          entry.streamOut += outTok;
          entry.streamDur += duration;
        } else {
          entry.wholeOut += outTok;
          entry.wholeDur += duration;
        }
      }
    }
    if (Number.isFinite(Number(r.tps)) && Number(r.tps) > 0) {
      entry.tpsSum += Number(r.tps);
      entry.tpsCount += 1;
    }
  }
  if (groups.size <= 1) return [];
  const shortCounts = new Map();
  for (const entry of groups.values()) {
    shortCounts.set(entry.shortName, (shortCounts.get(entry.shortName) || 0) + 1);
  }
  return [...groups.values()].map(entry => {
    const shortName = shortCounts.get(entry.shortName) > 1
      ? entry.modelName.replace(/\s*\((?:low|medium|high|xhigh|extra\s+high|max|minimal|thinking)\)\s*/gi, ' ').trim()
      : entry.shortName;
    const weightedDur = entry.streamDur > 0 ? entry.streamDur : entry.wholeDur;
    const weightedOut = entry.streamDur > 0 ? entry.streamOut : entry.wholeOut;
    const avgTps = weightedDur > 0
      ? Number((weightedOut * 1000 / weightedDur).toFixed(1))
      : (entry.tpsCount > 0 ? Number((entry.tpsSum / entry.tpsCount).toFixed(1)) : null);
    const respSummary = summarizeResponseModels(entry.requests);
    return {
      id: entry.id,
      modelName: entry.modelName,
      shortName,
      ...(respSummary.models.length ? { responseModels: respSummary.models } : {}),
      requestCount: entry.requestCount,
      totalTokens: entry.totalTokens,
      avgTps
    };
  }).sort((a, b) => b.totalTokens - a.totalTokens || b.requestCount - a.requestCount || a.shortName.localeCompare(b.shortName));
}

export function buildSessionPayload(parsed, settings) {
  const modelBreakdown = buildSessionModelBreakdown(parsed.requests || []);
  return { ...parsed, modelBreakdown, settings };
}

export const STATE_RECENT_SPEED_LIMIT = 14;
export const FAST_POLL_INTERVAL_MS = 500;
export const STEADY_POLL_INTERVAL_MS = 4000;

const finiteNumber = value => (
  typeof value === 'number'
    ? (Number.isFinite(value) ? value : null)
    : (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null)
);

function requestRetryCountForSummary(r) {
  const n = Number(r?.retries);
  if (Number.isInteger(n) && n > 0) return n;
  const errs = Array.isArray(r?.retryErrors)
    ? r.retryErrors.filter(e => typeof e === 'string' && e.trim() && e !== r?.error)
    : [];
  return errs.length;
}

export function compactStateForRenderer(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  const rawTurns = Array.isArray(payload.turns) ? payload.turns : null;
  const turns = rawTurns
    ? rawTurns.map(turn => {
        if (!turn || typeof turn !== 'object') return turn;
        const { toolCalls, toolGroups: _omitToolGroups, ...rest } = turn;
        const toolCallCount = Number.isInteger(turn.toolCallCount)
          ? turn.toolCallCount
          : (Array.isArray(toolCalls) ? toolCalls.length : 0);
        return { ...rest, toolCallCount };
      })
    : payload.turns;

  const rawReqs = Array.isArray(payload.requests) ? payload.requests : null;
  if (!rawReqs || (payload.requestSummary && typeof payload.requestSummary === 'object')) {
    return rawTurns ? { ...payload, turns } : payload;
  }

  let totalRetries = 0;
  let streamStallCount = 0;
  const retryErrorSamples = [];
  const seenRetryErrors = new Set();
  const speedPoints = [];

  for (let i = 0; i < rawReqs.length; i++) {
    const r = rawReqs[i];
    const retries = requestRetryCountForSummary(r);
    totalRetries += retries;
    const finalErrNorm = String(r?.error || '').trim().replace(/\s+/g, ' ');
    let countedFinalErr = false;
    if (Array.isArray(r?.retryErrors)) {
      for (const rawErr of r.retryErrors) {
        const cleaned = String(rawErr || '').trim().replace(/\s+/g, ' ');
        if (!cleaned) continue;
        if (isStreamStallError(cleaned)) {
          streamStallCount += 1;
          if (cleaned === finalErrNorm) countedFinalErr = true;
        }
        if (seenRetryErrors.has(cleaned)) continue;
        seenRetryErrors.add(cleaned);
        retryErrorSamples.push(cleaned);
      }
    }
    if (!countedFinalErr && isStreamStallError(finalErrNorm)) streamStallCount += 1;

    const v = finiteNumber(r?.tps);
    if (!isAuxSessionRequest(r) && v !== null && v > 0) {
      const tsMs = finiteNumber(r?.timestampMs);
      const inTok = finiteNumber(r?.inputTokens);
      const cacheTok = finiteNumber(r?.cacheReadTokens);
      const cacheHit = finiteNumber(r?.cacheHitPercent);
      const outTok = finiteNumber(r?.outputTokens);
      const thinkTok = finiteNumber(r?.thinkingTokens);
      speedPoints.push({
        requestIndex: Number.isInteger(r?.requestIndex) && r.requestIndex > 0 ? r.requestIndex : i + 1,
        ...(r?.id ? { id: r.id } : {}),
        ...(typeof r?.model === 'string' && r.model.trim() ? { model: r.model.trim() } : {}),
        ...(tsMs !== null ? { timestampMs: tsMs } : {}),
        ...(inTok !== null ? { inputTokens: inTok } : {}),
        ...(cacheTok !== null ? { cacheReadTokens: cacheTok } : {}),
        ...(cacheHit !== null ? { cacheHitPercent: cacheHit } : {}),
        ...(outTok !== null ? { outputTokens: outTok } : {}),
        ...(thinkTok !== null && thinkTok > 0 ? { thinkingTokens: thinkTok } : {}),
        ...(r?.ttftMs != null ? { ttftMs: r.ttftMs } : {}),
        tps: v,
        ...(r?.tpsMode === 'stream' || r?.tpsMode === 'whole' ? { tpsMode: r.tpsMode } : {}),
        ...(r?.tpsDurationMs != null ? { tpsDurationMs: r.tpsDurationMs } : {}),
        ...(r?.durationMs != null ? { durationMs: r.durationMs } : {}),
        ...(retries > 0 ? { retries } : {})
      });
    }
  }

  const lastReq = rawReqs.at(-1) || null;
  const latestRetrySamples = retryErrorSamples
    .slice(-3)
    .reverse()
    .map(msg => msg.length > 140 ? `${msg.slice(0, 139)}…` : msg);
  const requests = speedPoints.slice(-STATE_RECENT_SPEED_LIMIT);
  const requestSummary = {
    totalCount: rawReqs.length,
    retryTotal: totalRetries,
    streamStallCount,
    latestRetrySamples,
    lastRequestId: lastReq?.id || '',
    lastRequestTimestampMs: finiteNumber(lastReq?.timestampMs),
    lastRequestCacheHitPercent: finiteNumber(lastReq?.cacheHitPercent),
    lastRequestInputTokens: finiteNumber(lastReq?.inputTokens),
    lastRequestCacheReadTokens: finiteNumber(lastReq?.cacheReadTokens)
  };

  return { ...payload, ...(rawTurns ? { turns } : {}), requests, requestSummary };
}

const scriptPath = join(dirname(fileURLToPath(import.meta.url)), 'native-ui.js');
const defaultPluginDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HUB_TITLE_RE = /(?:(?:^| - |\(\d+\) )Antigravity(?:\s*(?:\([^)]+\)|\[[^\]]+\]))?|(?:\s|^)(?:\((?:SSH|WSL):\s*[^)]+\)|\[(?:SSH|WSL):\s*[^\]]+\]))$/;
const CONVERSATION_PANE_TOKEN_RE = /^(?:[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}|_new|_view:[A-Za-z0-9_-]{1,512})$/;
const HUB_PATH_RE = /^\/(?:agy-tools|customizations|automations|sidecars|plugins|feeds|view\/[^/]+|battle\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}|forked\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,127})(?:\/|$)/;
const AUTH_SCREEN_PATH_RE = /^\/(?:onboarding|login|signin|welcome)(?:\/|$)/;
const SWARM_TARGET_RE = /^plugin:\/\/swarm--swarm_board-/i;
const SWARM_SYNC_TIMEOUT_MS = 3000;
function isHubPathname(pathname) {
  if (HUB_PATH_RE.test(pathname) || AUTH_SCREEN_PATH_RE.test(pathname)) return true;
  const convMatch = pathname.match(/^\/c\/([^/]+)(?:\/|$)/);
  if (!convMatch) return false;
  let decoded = convMatch[1];
  try { decoded = decodeURIComponent(decoded); } catch {}
  const parts = decoded.split('+').filter(Boolean);
  return parts.length > 0 && parts.every(part => CONVERSATION_PANE_TOKEN_RE.test(part));
}
const isLoopbackPage = target => {
  try {
    const url = new URL(target.url);
    return target.type === 'page' && (url.protocol === 'https:' || url.protocol === 'http:') && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  } catch { return false; }
};
export const isHubTarget = target => {
  if (!isLoopbackPage(target)) return false;
  try {
    const pathname = new URL(target.url).pathname;
    return HUB_TITLE_RE.test(target.title || '') || isHubPathname(pathname);
  } catch { return false; }
};
export const isSwarmTarget = target => target?.type === 'iframe' && SWARM_TARGET_RE.test(target?.url || '');

export function connectCdp(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const pending = new Map();
    let sequence = 0;
    const listeners = new Set();
    const timeout = setTimeout(() => { socket.close(); reject(new Error('调试接口连接超时')); }, 4000);
    const close = () => {
      for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('调试接口已断开')); }
      pending.clear();
    };
    socket.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('调试接口不可用')); });
    socket.addEventListener('close', close);
    socket.addEventListener('message', event => {
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      const p = pending.get(message.id);
      if (p) {
        clearTimeout(p.timer); pending.delete(message.id);
        if (message.error) p.reject(new Error(message.error.message)); else p.resolve(message.result);
      } else for (const listener of listeners) listener(message);
    });
    socket.addEventListener('open', () => {
      clearTimeout(timeout);
      resolve({
        socket,
        onEvent: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
        send(method, params = {}) {
          if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('调试接口已断开'));
          return new Promise((resolve, reject) => {
            const id = ++sequence;
            const timeoutMs = ['Page.captureScreenshot', 'Runtime.evaluate', 'Runtime.getProperties', 'Runtime.callFunctionOn', 'Debugger.evaluateOnCallFrame'].includes(method) ? 15000 : 5000;
            const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} 超时`)); }, timeoutMs);
            pending.set(id, { resolve, reject, timer });
            socket.send(JSON.stringify({ id, method, params }));
          });
        }
      });
    });
  });
}

export const CDP_REPLY_CHUNK_CHARS = 4 * 1024 * 1024;
export const COMPACT_DASHBOARD_MIN_ROWS = 256;

export async function sendHostReply(client, contextId, requestId, reply, { chunkChars = CDP_REPLY_CHUNK_CHARS } = {}) {
  const idJson = JSON.stringify(requestId);
  const limit = Number.isInteger(chunkChars) && chunkChars > 0 ? chunkChars : CDP_REPLY_CHUNK_CHARS;
  let serialized;
  try {
    serialized = JSON.stringify(reply);
  } catch (error) {
    serialized = JSON.stringify({ error: error?.message || '响应序列化失败' });
  }
  if (serialized === undefined) serialized = 'undefined';
  if (serialized.length <= limit) {
    await client.send('Runtime.evaluate', {
      expression: `globalThis.__agyPowertoolsReceive?.(${idJson},${serialized})`,
      contextId
    });
    return { chunked: false, chunks: 1, aborted: false };
  }
  const chunks = [];
  for (let offset = 0; offset < serialized.length; ) {
    let end = Math.min(offset + limit, serialized.length);
    if (end < serialized.length) {
      const lastCode = serialized.charCodeAt(end - 1);
      const nextCode = serialized.charCodeAt(end);
      if (lastCode >= 0xD800 && lastCode <= 0xDBFF && nextCode >= 0xDC00 && nextCode <= 0xDFFF) end += 1;
    }
    chunks.push(serialized.slice(offset, end));
    offset = end;
  }
  let sentAny = false;
  try {
    for (let i = 0; i < chunks.length; i += 1) {
      const res = await client.send('Runtime.evaluate', {
        expression: `globalThis.__agyPowertoolsReceiveChunk?.(${idJson},${i},${chunks.length},${JSON.stringify(chunks[i])})`,
        contextId,
        returnByValue: true
      });
      sentAny = true;
      if (res?.result?.value === 'abort') return { chunked: true, chunks: i + 1, aborted: true };
    }
    return { chunked: true, chunks: chunks.length, aborted: false };
  } catch (error) {
    if (sentAny) {
      try {
        await client.send('Runtime.evaluate', {
          expression: `globalThis.__agyPowertoolsReceiveChunk?.(${idJson},-1,0,"")`,
          contextId
        });
      } catch { /* Best-effort cleanup if the context or socket is already gone. */ }
    }
    throw error;
  }
}

export function findIdentifier(result, keys = ['conversationId', 'conversation_id', 'cascadeId', 'cascade_id']) {
  if (!result || typeof result !== 'object') return null;
  for (const key of keys) if (typeof result[key] === 'string' && result[key]) return result[key];
  for (const value of Object.values(result)) {
    if (value && typeof value === 'object') { const id = findIdentifier(value, keys); if (id) return id; }
  }
  return null;
}

const nativeDeclarations=createNativeDeclarationCache();
const pluginVersion=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const CUSTOM_I18N_MAX_BYTES = 512 * 1024;
const CUSTOM_I18N_MAX_ENTRIES = 2000;
const CUSTOM_I18N_MAX_ENTRY_CHARS = 2000;

export function loadCustomI18n(dataDir = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-tools'), language = 'zh-CN') {
  const filePath = join(dataDir, 'custom-i18n.json');
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size <= 0 || st.size > CUSTOM_I18N_MAX_BYTES) return [];
    const raw = JSON.parse(readFileSync(filePath, 'utf8'));
    const builtIn = language === 'zh-CN';
    const parsed = raw?.[language] || (builtIn ? raw : {});
    const pairs = [];
    const pushPair = (k, v) => {
      if (pairs.length >= CUSTOM_I18N_MAX_ENTRIES) return;
      if (typeof k !== 'string' || typeof v !== 'string') return;
      const cleanK = k.trim(), cleanV = v.trim();
      if (!cleanK || !cleanV || cleanK.length > CUSTOM_I18N_MAX_ENTRY_CHARS || cleanV.length > CUSTOM_I18N_MAX_ENTRY_CHARS) return;
      pairs.push([cleanK, cleanV]);
    };
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (Array.isArray(item)) pushPair(item[0], item[1]);
      }
    } else if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) pushPair(k, v);
    }
    return pairs;
  } catch {
    return [];
  }
}

export { conversationStateFilesStamp };

function statStamp(filePath) {
  try {
    const st = statSync(filePath);
    return `${Math.trunc(st.mtimeMs)}:${st.size}`;
  } catch {
    return '0:0';
  }
}

function stableExecutionForCache(execution) {
  if (!execution || typeof execution !== 'object') return null;
  if (execution.live && typeof execution.live === 'object' && 'lastActivityAtMs' in execution.live) {
    const { lastActivityAtMs, ...restLive } = execution.live;
    return { ...execution, live: { ...restLive, hasLastActivity: Number.isFinite(lastActivityAtMs) } };
  }
  return execution;
}

function applyLocalSilentActivity(progress, execution, now) {
  const actMs = execution?.live?.lastActivityAtMs;
  if (
    !Number.isFinite(actMs) ||
    actMs > now + 5000 ||
    progress?.status !== 'running' ||
    (progress.phase !== 'streaming' && progress.phase !== 'thinking') ||
    (!Number.isFinite(progress.silentSinceMs) && !Number.isFinite(progress.silentMs))
  ) {
    return progress;
  }
  const nextSilentMs = Math.max(0, now - actMs);
  if (progress.silentSinceMs === actMs && progress.silentMs === nextSilentMs) return progress;
  return { ...progress, silentSinceMs: actMs, silentMs: nextSilentMs };
}

function quotaObserveSinceMs(groups, now) {
  const HOUR_MS = 3600_000;
  const FIVE_H_MS = 5 * HOUR_MS;
  const SEVEN_D_MS = 7 * 24 * HOUR_MS;
  const SKEW_MARGIN_MS = 24 * HOUR_MS;
  const MAX_LOOKBACK_MS = 14 * 24 * HOUR_MS;
  let earliest = Math.floor((now - HOUR_MS) / HOUR_MS) * HOUR_MS;
  for (const item of (Array.isArray(groups) ? groups : [])) {
    if (!item || typeof item !== 'object') continue;
    const buckets = Array.isArray(item.buckets) ? item.buckets : [item];
    for (const bucket of buckets) {
      if (!bucket || typeof bucket !== 'object' || bucket.disabled) continue;
      if (typeof bucket.remainingFraction !== 'number' || bucket.remainingFraction >= 1) continue;
      const isWeekly = bucket.window === 'weekly' || /weekly/i.test(bucket.bucketId || '');
      const winMs = isWeekly ? SEVEN_D_MS : FIVE_H_MS;
      const resetStart = Number.isFinite(bucket.resetTimeMs) ? bucket.resetTimeMs - winMs : now - winMs;
      const base = Math.min(resetStart, now - winMs) - SKEW_MARGIN_MS;
      const clamped = Math.max(base, now - MAX_LOOKBACK_MS);
      const candidate = Math.floor(clamped / HOUR_MS) * HOUR_MS;
      if (candidate < earliest) earliest = candidate;
    }
  }
  return Math.max(0, earliest);
}

function loadNativeBundle() {
  const dir = dirname(scriptPath);
  const dashboard = readFileSync(join(dir, 'dashboard.mjs'), 'utf8').replaceAll('export function', 'function');
  const cache = readFileSync(join(dir, 'cache.mjs'), 'utf8').replaceAll('export function', 'function');
  const accountHelpers = readFileSync(join(dir, 'account-helpers.mjs'), 'utf8').replaceAll('export function', 'function');
  const bindings = readFileSync(join(dir, 'native-bindings.js'), 'utf8');
  const fonts = readFileSync(join(dir, 'native-fonts.js'), 'utf8')
    .replaceAll('export const', 'const')
    .replaceAll('export function', 'function');
  const anchors = readFileSync(join(dir, 'native-anchors.js'), 'utf8')
    .replaceAll('export const', 'const')
    .replaceAll('export function', 'function');
  const compat = readFileSync(join(dir, 'native-compat.js'), 'utf8')
    .replaceAll('export const', 'const')
    .replaceAll('export function', 'function');
  const sidebarMonitor = readFileSync(join(dir, 'native-sidebar-monitor.js'), 'utf8')
    .replaceAll('export const', 'const')
    .replaceAll('export function', 'function');
  const composerBeam = readFileSync(join(dir, 'native-composer-beam.js'), 'utf8')
    .replaceAll('export const', 'const')
    .replaceAll('export function', 'function');
  const scripts = [
    readFileSync(join(dir, 'native-client.js'), 'utf8'),
    readFileSync(join(dir, 'native-i18n.js'), 'utf8'),
    fonts,
    anchors,
    compat,
    sidebarMonitor,
    composerBeam,
    readFileSync(join(dir, 'native-panels.js'), 'utf8'),
    readFileSync(join(dir, 'native-ui.js'), 'utf8')
  ].join('\n');
  const bundleHash = createHash('sha256').update([pluginVersion, dashboard, cache, accountHelpers, bindings, fonts, anchors, compat, sidebarMonitor, composerBeam, scripts].join('\n')).digest('hex').slice(0, 16);
  return { dashboard, cache, accountHelpers, bindings, compat, scripts, bundleHash };
}

// 页面上的插件实例过期、缺失或运行失败时才需要重新注入；门禁停用(supported:false)是预期状态，
// 不应被当作故障反复重注入。
export function needsInjectionExpression(version, bundleHash) {
  const p = 'globalThis.__agyPowertools';
  return `(${p}?.version!==${JSON.stringify(version)}||${p}?.bundleHash!==${JSON.stringify(bundleHash)}||(${p}?.status?.healthy===false&&${p}?.supported!==false))`;
}

export function restoreCheckExpression(origin, version, bundleHash) {
  return `location.origin===${JSON.stringify(origin)} ? ({restore:${needsInjectionExpression(version, bundleHash)} && !globalThis.__agyNativeBootPending && !globalThis.__agyPowertoolsPending && document.readyState!=='loading'}) : null`;
}

export function nativeBundleHash() {
  return loadNativeBundle().bundleHash;
}

export function nativeSource(origin,declaredNames=[],{dataDir=join(homedir(),'.gemini','antigravity','plugin_data','agy-tools'), settingsObj=createSettingsStore(dataDir).get(), bundle}={}) {
  const { dashboard, cache, accountHelpers, bindings, compat, scripts, bundleHash } = bundle || loadNativeBundle();
  const aliases=['B','HC','IC','JC','KC','GC','Uy','XP','UP','TP','VP','dq','k0','Sy','kT','lT','mT','nT','um','HU','I','Wb','VD','YF','createProjectMsg'];
  const hostLang=resolveHostUiLanguage(settingsObj);
  const customI18n=loadCustomI18n(dataDir,hostLang);
  const i18n=readFileSync(join(dirname(scriptPath),'native-i18n.js'),'utf8');
  return `if(location.origin===${JSON.stringify(origin)} && window===window.top && ${needsInjectionExpression(pluginVersion,bundleHash)} && !globalThis.__agyNativeBootPending){
globalThis.__agyBundleHash=${JSON.stringify(bundleHash)};
globalThis.__agyVersion=${JSON.stringify(pluginVersion)};
globalThis.__agyDefaultSettings=${JSON.stringify(DEFAULT_SETTINGS)};
globalThis.__agyInitialSettings=${JSON.stringify(settingsObj)};
globalThis.__agyCustomI18n=${JSON.stringify(customI18n)};
globalThis.__agyProject=${JSON.stringify(projectInfo())};\nglobalThis.__agyPlatform=${JSON.stringify(process.platform)};\nglobalThis.__agyForceUi=${JSON.stringify(process.env.AGY_TOOLS_FORCE_UI === '1')};\n(()=>{${dashboard}\n${cache}\n${accountHelpers}\nglobalThis.__agyDashboard={modelIdentity,timestampToMs,resolveWeeklyQuotaWindow,dateRange,summarizeRequests,overviewSummaryRangeKey,subscriptionIdentity,cacheObservation,distributionModels,summarizeDevices,distributionDevices,projectIdentity,summarizeProjects,distributionProjects,annotateCacheAnomalies,isBufferedTailFlush,resolveRequestSpeed,robustPeakTps,classifyModelRouting,extractAccountSwitchTimestamps,annotateModelRoutingSwitches,summarizeResponseModels,summarizeModelVariants,encodeCompactRows,decodeCompactRows};\nglobalThis.__agyAccounts={resolveCurrentAccount,quotaGroupMeta,accountBucketStatus,summarizeAccountQuota,formatRelativeTime,formatResetCountdown,weeklyPaceSummary,buildBurnCurveSparkline,formatBurnSpan};\nglobalThis.__agyQuota={weeklyPaceSummary};})();\n(()=>{${compat}\nconst gate=evaluateClientGate(globalThis.navigator?.userAgent||'',globalThis.__agyForceUi===true);globalThis.__agyClientGate={...gate,stub:detail=>createUnsupportedStub({version:${JSON.stringify(pluginVersion)},bundleHash:${JSON.stringify(bundleHash)},clientVersion:gate.clientVersion,reason:unsupportedReason(gate.clientVersion,detail),settings:{...globalThis.__agyDefaultSettings,...globalThis.__agyInitialSettings}})};})();\nif(typeof MutationObserver!=='undefined'){${i18n}\nglobalThis.__agyLocalization?.apply(${JSON.stringify(hostLang)},false);}\n${bindings}\nglobalThis.__agyNativeBootPending=true;\n(function boot(){if(!document.head||!document.body||!globalThis.ReactDOM?.createRoot||!globalThis.createFileRoute){setTimeout(boot,100);return;}const gate=globalThis.__agyClientGate;delete globalThis.__agyClientGate;const gateOff=detail=>{if(!gate||gate.verified)return false;try{globalThis.__agyPowertools?.dispose?.();}catch{}globalThis.__agyPowertools=gate.stub(detail);delete globalThis.__agyCompatibilityError;try{console.warn('[agy-tools] '+globalThis.__agyPowertools.status.error);}catch{}return true;};if(gate?.warning){globalThis.__agyClientWarning=gate.warning;try{console.warn('[agy-tools] '+gate.warning);}catch{}}else delete globalThis.__agyClientWarning;const finish=resolved=>{globalThis.__agyPowertools?.dispose?.();globalThis.__agyNativeBindings=resolved.bindings;globalThis.__agyNativeBindingNames=resolved.names;globalThis.__agyNativeDegraded=Array.isArray(resolved.degraded)?resolved.degraded:[];delete globalThis.__agyCompatibilityError;try{delete globalThis.__agyScopeExports;}catch{}(function({${aliases.join(',')}}){\n${scripts}\n})(resolved.bindings);};const isStale=()=>{const cur=globalThis.__agyPowertools;return Boolean(cur&&(cur.version!==${JSON.stringify(pluginVersion)}||cur.bundleHash!==${JSON.stringify(bundleHash)}));};const tryResolve=()=>{if(isStale())globalThis.__agyPowertools?.dispose?.();return globalThis.__agyResolveNativeBindings(${JSON.stringify(declaredNames)});};const callBootHost=(method,extra={})=>new Promise((resolve,reject)=>{if(typeof globalThis.__agyPowertoolsHost!=='function'){reject(new Error('host unavailable'));return;}const reqId=-Math.floor(Math.random()*1e9+1);const prevRecv=globalThis.__agyPowertoolsReceive;let done=false;const cleanup=()=>{clearTimeout(timer);if(globalThis.__agyPowertoolsReceive===bootRecv)globalThis.__agyPowertoolsReceive=prevRecv;};const bootRecv=(id,payload)=>{if(id===reqId){if(done)return;done=true;cleanup();if(payload?.error)reject(new Error(payload.error));else resolve(payload);return;}if(typeof prevRecv==='function')return prevRecv(id,payload);};const timer=setTimeout(()=>{if(!done){done=true;cleanup();reject(new Error(method+' timeout'));}},15000);globalThis.__agyPowertoolsReceive=bootRecv;try{globalThis.__agyPowertoolsHost(JSON.stringify({id:reqId,method,...extra}));}catch(err){if(!done){done=true;cleanup();reject(err);}}});let directResolved=null;try{directResolved=tryResolve();}catch(firstError){if(typeof globalThis.__agyPowertoolsHost!=='function'){if(!gateOff(firstError.message)){globalThis.__agyCompatibilityError=firstError.message;console.error(firstError);}delete globalThis.__agyNativeBootPending;return;}callBootHost('native.bridgeScope').then(async()=>{const resolved=tryResolve();const hookVars=[resolved.names.menu].filter(Boolean);if(hookVars.length){try{await callBootHost('native.installScopeHooks',{names:hookVars});}catch(hookErr){console.warn('[agy-tools] scope hook install skipped:',hookErr?.message||hookErr);}}try{finish(resolved);}catch(runErr){console.error('[agy-tools] boot init failed:',runErr);}}).catch(err=>{try{delete globalThis.__agyScopeExports;}catch{}const detail=(err&&String(err.message||'').startsWith('Antigravity compatibility:'))?err.message:firstError.message;if(!gateOff(detail)){globalThis.__agyCompatibilityError=detail;console.error(firstError,err);}}).finally(()=>{delete globalThis.__agyNativeBootPending;});return;}try{finish(directResolved);}catch(runErr){console.error('[agy-tools] boot init failed:',runErr);}finally{delete globalThis.__agyNativeBootPending;}})();\n}`;
}

export function swarmI18nSource(settingsObj, { dataDir = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-tools') } = {}) {
  settingsObj ??= createSettingsStore(dataDir).get();
  const i18n = readFileSync(join(dirname(scriptPath), 'native-i18n.js'), 'utf8');
  const initial = {
    enabled: settingsObj?.enabled !== false,
    language: 'zh-CN',
    localizeHostUi: settingsObj?.localizeHostUi !== false
  };
  const hostLang = resolveHostUiLanguage(initial);
  const customI18n = loadCustomI18n(dataDir,hostLang);
  return `if(${SWARM_TARGET_RE}.test(location.href)){
globalThis.__agyInitialSettings=${JSON.stringify(initial)};
globalThis.__agyCustomI18n=${JSON.stringify(customI18n)};
${i18n}\nglobalThis.__agyLocalization?.apply(${JSON.stringify(hostLang)},false);\n}`;
}

const isTransientTimeoutError = error => {
  const name = error?.name || '';
  const code = error?.code || error?.cause?.code || '';
  return name === 'TimeoutError' || name === 'AbortError' || code === 'ABORT_ERR' || code === 'UND_ERR_HEADERS_TIMEOUT' || code === 'UND_ERR_BODY_TIMEOUT';
};

function isNonLocalSshKind(kind) {
  const k = String(kind || '').trim().toLowerCase();
  return Boolean(k && k !== 'local');
}

function projectInfo() {
  let config = {};
  try { config = JSON.parse(readFileSync(new URL('../project.json', import.meta.url), 'utf8')) || {}; } catch {}
  return { name: typeof config.name === 'string' && config.name.trim() ? config.name.trim().slice(0, 80) : 'agy-tools', githubUrl: '', subscriptionUrl: '' };
}

export function startNativeIntegration({ parseSessionData = defaultParseSessionData, portFile, dataDir = join(homedir(),'.gemini','antigravity','plugin_data','agy-tools'), onStatus = console.log, onMissingDebugPort, onDebugPortReady, connect=connectCdp,discover=nativeDeclarations, settings = createSettingsStore(dataDir), fxStore, dashboardSource: dashboardSourceOverride, updateChecker: updateCheckerOverride, getAllowedWorkspaceRoots: getAllowedWorkspaceRootsOverride, platform = process.platform, home, env = process.env, pluginDir = defaultPluginDir, forceReload = false }) {
  const bootBundle = loadNativeBundle();
  const expectedBundleHash = bootBundle.bundleHash;
  const resolvedHome = home || installationPaths().home;
  const quota = createQuotaTracker(dataDir);
  const updateChecker = updateCheckerOverride ?? createUpdateChecker({ dataDir, currentVersion: pluginVersion });
  const sessionFileSnapshots = new Map();
  const sessionReads = new Map();
  function peekSessionSnapshot(id, stamp, appDataDir = getAppDataDir()) {
    if (!stamp || parseSessionData !== defaultParseSessionData) return null;
    const cached = sessionFileSnapshots.get(JSON.stringify([appDataDir, id]));
    return cached?.stamp === stamp ? cached.resolve : null;
  }
  async function loadSessionSnapshot(id, stamp, appDataDir = getAppDataDir()) {
    if (parseSessionData !== defaultParseSessionData) {
      return execution => parseSessionData(id, { includeSessions: false, strict: true, includeToolDetails: false, appDataDir, ...(execution === undefined ? {} : { execution }) });
    }
    const key = JSON.stringify([appDataDir, id]);
    const cached = sessionFileSnapshots.get(key);
    if (stamp && cached?.stamp === stamp) return cached.resolve;
    const readKey = JSON.stringify([key, stamp]);
    if (sessionReads.has(readKey)) return sessionReads.get(readKey);
    const reading = Promise.resolve().then(() => {
      const resolve = sessionFileSnapshot(id, { includeSessions: false, strict: true, includeToolDetails: false, appDataDir });
      if (stamp && conversationStateFilesStamp(id, appDataDir) === stamp) {
        sessionFileSnapshots.delete(key);
        if (sessionFileSnapshots.size >= 24) sessionFileSnapshots.delete(sessionFileSnapshots.keys().next().value);
        sessionFileSnapshots.set(key, { stamp, resolve });
      }
      return resolve;
    }).finally(() => sessionReads.delete(readKey));
    sessionReads.set(readKey, reading);
    return reading;
  }
  const dashboardResponses = new Map();
  let dashboardDataVersion = 0;
  const dashboardSource = dashboardSourceOverride ?? {
    mergedDashboard: ({ force = false, maxAgeMs } = {}) => {
      const appDataDir = env.ANTIGRAVITY_APP_DATA_DIR || join(resolvedHome, '.gemini', 'antigravity');
      return usageDashboard(appDataDir, {
        env,
        includeCli: true,
        maxAgeMs,
        refreshActive: force === true
      });
    }
  };
  const activePortFile = devToolsPortFile({ portFile, platform, env, home: resolvedHome });
  const clients = new Map();
  const swarmClients = new Map();
  const knownHubOrigins = new Set();
  const rejectedFallbackTargets = new Map();
  const localStateCache = new Map();
  let stateRevSeq = 0;
  const customI18nPath = join(dataDir, 'custom-i18n.json');
  const isClientRemoteOrUnknown = async (client, target, contextId) => {
    if (!client?.probeResolved && typeof client?.probeHostFn === 'function') {
      await client.probeHostFn(contextId).catch(() => undefined);
    }
    const windowSshTitle = parseSshWindowTitle(target?.title || '');
    const isRemoteSsh = Boolean(
      client?.sshHost ||
      client?.sshKind === 'ssh' ||
      windowSshTitle
    );
    const remoteUnknown = Boolean(
      !client?.probeResolved ||
      isNonLocalSshKind(client?.sshKind)
    );
    return isRemoteSsh || remoteUnknown;
  };
  const resolveClientWorkspaceRoots = async (client, target) => {
    if (await isClientRemoteOrUnknown(client, target)) return [];
    if (typeof getAllowedWorkspaceRootsOverride === 'function') {
      const custom = await getAllowedWorkspaceRootsOverride({ client, target });
      return Array.isArray(custom) ? custom : [];
    }
    const roots = new Set();
    const addWorkspaceForCid = cid => {
      const cleanCid = normalizeConversationId(cid);
      if (!cleanCid) return;
      const cachedPath = localStateCache.get(cleanCid)?.payload?.workspace?.path;
      if (typeof cachedPath === 'string' && cachedPath.trim()) {
        roots.add(cachedPath.trim());
        return;
      }
      if (typeof parseSessionData === 'function') {
        try {
          const parsed = parseSessionData(cleanCid, { includeSessions: false, strict: true, includeToolDetails: false });
          if (typeof parsed?.workspace?.path === 'string' && parsed.workspace.path.trim()) {
            roots.add(parsed.workspace.path.trim());
          }
        } catch { /* Conversation DB may not exist yet for brand-new chats. */ }
      }
    };
    try {
      const evalRes = await client.send('Runtime.evaluate', {
        expression: `(()=>{try{const ad=globalThis.__agyNativeAdapter;const uris=typeof ad?.workspaceUris==='function'?ad.workspaceUris():[];const single=(!uris?.length&&typeof ad?.workspaceUri==='function')?ad.workspaceUri():'';const cid=(typeof ad?.parseActiveConversationId==='function'?ad.parseActiveConversationId(location.pathname,location.search):((/^\\/c\\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,127})(?:\\/|$)/.exec(String(location.pathname||''))||[])[1]||''))||String(ad?.overview?.()?.cascadeId||'');return{cid,uris:Array.isArray(uris)&&uris.length?uris:(single?[single]:[])};}catch{return{cid:'',uris:[]};}})()`,
        returnByValue: true
      });
      const val = evalRes?.result?.value;
      if (val && typeof val === 'object') {
        if (typeof val.cid === 'string' && val.cid.trim()) addWorkspaceForCid(val.cid.trim());
        if (Array.isArray(val.uris)) {
          for (const u of val.uris) {
            if (typeof u === 'string' && u.trim().startsWith('file://')) roots.add(u.trim());
          }
        }
      }
    } catch { /* Ignore transient navigation errors. */ }
    return [...roots];
  };
  let customI18nStamp = statStamp(customI18nPath);
  let stopped = false, polling = false, lastStatus = '', debugPortReached = false, lastPageTargets = [];
  const status = message => { if (message !== lastStatus) { lastStatus = message; onStatus(`[native-ui] ${message}`); } };
  const updateSwarmNewDocumentScript = async (swarmClient, curSettings) => {
    if (!swarmClient || swarmClient.supportsNewDocScript === false) return;
    const prevId = swarmClient.scriptId;
    const source = swarmI18nSource(curSettings, { dataDir });
    const seq = (swarmClient.newDocScriptSeq || 0) + 1;
    swarmClient.newDocScriptSeq = seq;
    try {
      const installed = await swarmClient.send('Page.addScriptToEvaluateOnNewDocument', { source });
      const nextId = installed?.identifier || '';
      if (swarmClient.newDocScriptSeq !== seq) {
        if (nextId) void swarmClient.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: nextId }).catch(() => {});
        return;
      }
      swarmClient.scriptId = nextId;
      if (prevId && prevId !== nextId) {
        void swarmClient.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: prevId }).catch(() => {});
      }
    } catch { /* Some iframe targets do not support Page.addScriptToEvaluateOnNewDocument. */ }
  };
  const syncWindowSettings = prevSettings => {
    const cur = settings.get();
    const prevLang = resolveHostUiLanguage(prevSettings);
    const lang = resolveHostUiLanguage(cur);
    const uiLangSettingsChanged = cur.enabled !== prevSettings?.enabled
      || cur.localizeHostUi !== prevSettings?.localizeHostUi;
    if (uiLangSettingsChanged) {
      const patch = {
        enabled: cur.enabled,
        localizeHostUi: cur.localizeHostUi
      };
      const syncExpr = `globalThis.__agyPowertools?.syncSettings?.(${JSON.stringify(patch)})`;
      for (const client of clients.values()) {
        void client.send('Runtime.evaluate', { expression: syncExpr }).catch(() => {});
      }
    }
    const swarmNewDocChanged = lang !== prevLang || uiLangSettingsChanged;
    for (const swarmClient of swarmClients.values()) {
      void swarmClient.send('Runtime.evaluate', {
        expression: `globalThis.__agyCustomI18n=${JSON.stringify(loadCustomI18n(dataDir,lang))};globalThis.__agyLocalization?.apply(${JSON.stringify(lang)},false);`
      }).catch(() => {});
      if (swarmNewDocChanged) {
        void updateSwarmNewDocumentScript(swarmClient, cur);
      }
    }
  };
  const attachSwarm = async (target, { isAborted = () => false } = {}) => {
    const client = await connect(target.webSocketDebuggerUrl);
    if (stopped || isAborted()) {
      client.socket.close();
      return;
    }
    client.endpoint = target.webSocketDebuggerUrl;
    client.url = target.url;
    swarmClients.set(target.id, client);
    client.socket.addEventListener('close', () => { if (swarmClients.get(target.id) === client) swarmClients.delete(target.id); });
    const cur = settings.get();
    const source = swarmI18nSource(cur, {dataDir});
    try {
      await client.send('Page.enable');
      if (stopped || isAborted()) { client.socket.close(); swarmClients.delete(target.id); return; }
      const installed = await client.send('Page.addScriptToEvaluateOnNewDocument', { source });
      client.scriptId = installed?.identifier || '';
      client.supportsNewDocScript = true;
    } catch {
      client.supportsNewDocScript = false;
      /* Some iframe targets do not support Page.addScriptToEvaluateOnNewDocument. */
    }
    if (stopped || isAborted()) { client.socket.close(); swarmClients.delete(target.id); return; }
    const result = await client.send('Runtime.evaluate', { expression: source });
    if (result?.exceptionDetails) throw new Error(result.exceptionDetails.text);
  };
  const attach = async (target, { strictHubMarker = false } = {}) => {
    const client = await connect(target.webSocketDebuggerUrl);
    const origin = new URL(target.url).origin;
    const contexts = new Set();
    let mainFrame;
    let contextRevision = 0;
    let dispatchBinding;
    const invalidateProbe = () => {
      contextRevision += 1;
      client.probeResolved = false;
      if (client.sshHost) {
        client.sshKind = 'ssh';
        client.sshHost = '';
      }
    };
    client.probeResolved = false;
    // Runtime.enable emits existing contexts before its response. Track them
    // immediately and install the RPC dispatcher only after verifying the hub.
    client.onEvent(event => {
      if (event.method === 'Runtime.executionContextCreated') {
        const context = event.params.context;
        if (context.origin === origin && context.auxData?.isDefault && context.auxData.frameId === mainFrame) {
          if (contexts.size && !contexts.has(context.id)) {
            contexts.clear();
            invalidateProbe();
          }
          contexts.add(context.id);
        }
        return;
      }
      if (event.method === 'Runtime.executionContextDestroyed') {
        if (contexts.delete(event.params.executionContextId)) invalidateProbe();
        return;
      }
      if (event.method === 'Runtime.executionContextsCleared') {
        contexts.clear();
        invalidateProbe();
        return;
      }
      return dispatchBinding?.(event);
    });
    const probeHost = async (contextId = contexts.values().next().value) => {
      const revision = contextRevision;
      const hubMarkerExpr = strictHubMarker
        ? `Boolean(globalThis.electronNative||globalThis.sshRemote||globalThis.createFileRoute||globalThis.__APP_CONFIG__?.productName==='antigravity')`
        : `Boolean(/Antigravity\\//.test(ua)||globalThis.electronNative||globalThis.sshRemote||globalThis.createFileRoute||globalThis.__APP_CONFIG__?.productName==='antigravity')`;
      const agent = await client.send('Runtime.evaluate', {
        expression: `(async()=>{const ua=navigator.userAgent||'';const ssh=globalThis.sshRemote;let sshHost='';if(ssh?.kind==='ssh'&&typeof ssh.getState==='function'){try{const st=await ssh.getState();if(typeof st?.currentHost==='string')sshHost=st.currentHost.trim();}catch{}}const isHub=location.origin===${JSON.stringify(origin)}&&${hubMarkerExpr};return{ua,isHub,sshKind:ssh?.kind||'',sshHost,title:typeof document!=='undefined'?document.title||'':''};})()`,
        awaitPromise: true,
        returnByValue: true,
        ...(contextId === undefined ? {} : { contextId })
      });
      const probe = agent?.result?.value;
      if (agent?.exceptionDetails || probe?.isHub !== true || contextRevision !== revision) return;
      client.sshKind = String(probe.sshKind || '');
      client.sshHost = String(probe.sshHost || '').trim()
        || parseSshWindowTitle(probe.title)
        || parseSshWindowTitle(target.title);
      client.probeResolved = true;
      return probe;
    };
    client.probeHostFn = probeHost;
    let probe;
    try {
      mainFrame = (await client.send('Page.getFrameTree')).frameTree.frame.id;
      await client.send('Runtime.enable');
      for (let attempt = 0; attempt < 3 && !stopped; attempt += 1) {
        if (attempt) await delay(150);
        probe = await probeHost().catch(() => undefined);
        if (probe) break;
      }
    } catch (error) {
      client.socket.close();
      throw error;
    }
    if (!probe || !client.probeResolved || stopped) {
      client.socket.close();
      if (strictHubMarker && !stopped) {
        rejectedFallbackTargets.set(target.id, `${target.url || ''}|${target.title || ''}|${target.webSocketDebuggerUrl || ''}`);
      }
      return;
    }
    knownHubOrigins.add(origin);
    rejectedFallbackTargets.delete(target.id);
    const isSshWindow = () => Boolean(client.sshHost || client.sshKind === 'ssh');
    client.targetInfo = target;
    clients.set(target.id, client);
    client.socket.addEventListener('close', () => {
      if(clients.get(target.id)===client)clients.delete(target.id);
    });
    dispatchBinding = async event => {
      if (event.method !== 'Runtime.bindingCalled') return;
      if (event.params.name !== '__agyPowertoolsHost') return;
      const contextId = event.params.executionContextId;
      if (!contexts.has(contextId)) return;
      const payloadLimit = 524288;
      let request;
      try { if (event.params.payload.length > payloadLimit) return; request = JSON.parse(event.params.payload); } catch { return; }
      if (!Number.isInteger(request?.id)) return;
      let reply;
      try {
        const currentSettings = settings.get();
        if(!currentSettings.enabled&&!['native.bridgeScope','native.installScopeHooks','settings.get','settings.set','settings.reset','update.status','update.check','update.dismiss'].includes(request.method))throw new Error('agy-tools 已关闭');
        else if (request.method === 'native.bridgeScope') {
          const prev = client.scopeBridgeLock || Promise.resolve();
          const job = prev.catch(() => {}).then(() => exportClosedBundleScope(client, { contextId, declaredNames: client.declaredNames }));
          client.scopeBridgeLock = job;
          reply = await job;
        }
        else if (request.method === 'native.installScopeHooks') {
          const prev = client.scopeBridgeLock || Promise.resolve();
          const job = prev.catch(() => {}).then(() => installClosedBundleHooks(client, request.names, { contextId }));
          client.scopeBridgeLock = job;
          reply = await job;
        }
        else if (request.method === 'state') {
          if (typeof request.conversationId === 'string' && request.conversationId) {
          }
          if (isSshWindow()) throw new Error('SSH 远端窗口不支持本地会话统计');
          {
            const cid = typeof request.conversationId === 'string' ? request.conversationId : '';
            const filesStamp = conversationStateFilesStamp(cid);
            const hasRealFiles = Boolean(filesStamp && filesStamp !== '0:0|0:0|0:0|0:0|0:0|0:0');
            const ex = request.execution && typeof request.execution === 'object' ? request.execution : null;
            const execStamp = ex ? JSON.stringify(stableExecutionForCache(ex)) : '';
            const fingerprint = hasRealFiles
              ? JSON.stringify([filesStamp, execStamp])
              : '';
            const cached = hasRealFiles ? localStateCache.get(cid) : null;
            if (cached && cached.fingerprint === fingerprint) {
              const previousSettings = cached.payload.settings;
              const sameSettingValue = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));
              // Settings are normalized scalar or flat-array values. A change needs a new reply revision,
              // even when the priced session itself can be reused.
              const settingsChanged = Object.keys(previousSettings).length !== Object.keys(currentSettings).length ||
                Object.keys(currentSettings).some(key => !sameSettingValue(currentSettings[key], previousSettings[key]));
              if (settingsChanged) {
                cached.rev = ++stateRevSeq;
                cached.payload = { ...cached.payload, settings: currentSettings };
              }
              const syncedProg = applyLocalSilentActivity(cached.payload.progress, ex, Date.now());
              if (syncedProg !== cached.payload.progress) {
                cached.payload = { ...cached.payload, progress: syncedProg };
              }
              if (request.knownRev === cached.rev) {
                reply = { unchanged: true, conversationId: cid, stateRev: cached.rev };
              } else {
                reply = { ...cached.payload, settings: currentSettings, stateRev: cached.rev };
              }
            } else {
              const resolve = await loadSessionSnapshot(cid, hasRealFiles ? filesStamp : null);
              const parsed = resolve(request.execution);
              const payload = compactStateForRenderer(buildSessionPayload(parsed, currentSettings));
              // Local host and renderer share the same wall clock. Anchor the phase once per snapshot.
              if (payload.progress?.status === 'running' && Number.isFinite(payload.progress.phaseElapsedMs)) {
                payload.progress = { ...payload.progress, phaseStartedAtMs: Date.now() - payload.progress.phaseElapsedMs };
              }
              const rev = ++stateRevSeq;
              if (hasRealFiles) {
                localStateCache.delete(cid);
                localStateCache.set(cid, { fingerprint, rev, payload });
                if (localStateCache.size > 16) localStateCache.delete(localStateCache.keys().next().value);
              }
              reply = { ...payload, stateRev: rev };
            }
          }
        }
        else if (request.method === 'settings.get') reply = settings.get();
        else if (request.method === 'settings.set') {
          const prevSettings = settings.get();
          const nextPatch = request.settings && typeof request.settings === 'object' ? { ...request.settings } : request.settings;
          reply = settings.set(nextPatch);
          syncWindowSettings(prevSettings);
        }
        else if (request.method === 'settings.reset') {
          const prevSettings = settings.get();
          reply = settings.reset();
          syncWindowSettings(prevSettings);
        }
        else if (request.method === 'update.status') {
          reply = updateChecker.getState();
        }
        else if (request.method === 'update.check') {
          reply = await updateChecker.check({ force: request.force === true });
        }
        else if (request.method === 'update.dismiss') {
          reply = updateChecker.dismiss(typeof request.version === 'string' ? request.version : '');
        }
        else if (request.method === 'dashboard') {
          if (isSshWindow()) throw new Error('SSH 远端窗口不支持本地用量统计');
          const activeEmail = typeof request.accountKey === 'string' ? request.accountKey.trim().toLowerCase() : '';
          if (activeEmail) quota.recordAccount(activeEmail, Date.now());
          const force = request.force === true;
          const data = dashboardSource.mergedDashboard({ force, activeEmail });
          const resolvedActiveEmail = activeEmail;
          const attribution = JSON.stringify(quota.timeline());
          const fingerprint = JSON.stringify([attribution]);
          const cacheKey = '';
          let cached = dashboardResponses.get(cacheKey);
          if (force || cached?.requestSource !== data.requests || cached?.errorSource !== data.errors || cached?.fingerprint !== fingerprint) {
            const annotate = item => {
              return !item?.isRemotePeer
                ? { ...item, accountEmail: item.accountEmail || quota.emailAt(item.timestampMs) }
                : item;
            };
            const requests = data.requests.map(r => annotate(r));
            const errors = (data.errors || []).map(annotate);
            const accountEmails = [...new Set([...quota.accounts(), ...requests.map(r => r.accountEmail).filter(Boolean)])];
            cached = { version: ++dashboardDataVersion, requestSource: data.requests, errorSource: data.errors, fingerprint,
              requests, accountEmails, errors, days: data.days };
            dashboardResponses.delete(cacheKey);
            if (dashboardResponses.size >= 8) dashboardResponses.delete(dashboardResponses.keys().next().value);
            dashboardResponses.set(cacheKey, cached);
          }
          const {
            remoteAccountTimeline: _omitRemoteTimeline,
            accountEmails: _omitRawAccountEmails,
            requests: _omitRawRequests,
            errors: _omitRawErrors,
            days: _omitRawDays,
            ...cleanData
          } = data || {};
          const activeQuotaTracker = quota;
          const accountSwitchTimestamps = extractAccountSwitchTimestamps(quota.timeline());
          const reuseClientRows = !force && Number.isInteger(request.knownDataVersion) && request.knownDataVersion === cached.version;
          const useCompactRequests = !reuseClientRows && request.compactRows === true && cached.requests.length >= COMPACT_DASHBOARD_MIN_ROWS;
          const useCompactErrors = !reuseClientRows && request.compactRows === true && cached.errors.length >= COMPACT_DASHBOARD_MIN_ROWS;
          if (useCompactRequests && !cached.compactRequests) cached.compactRequests = encodeCompactRows(cached.requests);
          if (useCompactErrors && !cached.compactErrors) cached.compactErrors = encodeCompactRows(cached.errors);
          reply={
            ...cleanData,
            isRemoteSsh: false,
            quotaSamples:activeQuotaTracker.samples(resolvedActiveEmail),
            quotaHistory:activeQuotaTracker.allBurnHistory(),
            quotaSnapshots:activeQuotaTracker.snapshots(),
            dataVersion:cached.version,
            accountSwitchTimestamps,
            activeAccountEmail:resolvedActiveEmail,
            totalRequests:(data.totalRequests ?? data.requests.length),
            totalErrors:(data.totalErrors ?? data.errors?.length ?? 0),
            ...(reuseClientRows
              ? { unchanged: true }
              : {
                  accountEmails:cached.accountEmails,
                  ...(useCompactRequests ? { compactRequests: cached.compactRequests } : { requests: cached.requests }),
                  ...(useCompactErrors ? { compactErrors: cached.compactErrors } : { errors: cached.errors }),
                  days:cached.days
                })
          };
        }
        else if (request.method === 'quota.history') {
          reply = {
            history: quota.allBurnHistory(),
            snapshots: quota.snapshots()
          };
        }
        else if (request.method === 'quota.observe') {
          if (isSshWindow()) {
            reply = { estimates: [], skipped: true };
          } else {
            const accountKey = typeof request.accountKey === 'string' ? request.accountKey.trim().toLowerCase() : '';
            const observeNow = Date.now();
            const observed = quota.observe(
              request.groups,
              dashboardSource.mergedDashboard({
                maxAgeMs: request.force === true ? 0 : 5000,
                activeEmail: accountKey
              }).requests,
              observeNow,
              accountKey,
              { includeCli: true }
            );
            reply = {
              ...observed,
              history: quota.allBurnHistory(observeNow),
              snapshots: quota.snapshots(observeNow)
            };
          }
        }
        else throw new Error('不支持的操作');
      } catch (error) { reply = { error: error.message, ...(error?.code ? { errorCode: String(error.code) } : {}) }; }
      try {
        await sendHostReply(client, event.params.executionContextId, request.id, reply);
      } catch { /* Navigation invalidates the old context. */ }
    };
    await client.send('Runtime.addBinding', { name: '__agyPowertoolsHost' });
    const version = String(probe.ua || '').match(/Antigravity\/([0-9.]+)/)?.[1] || 'unknown';
    const fallbackFetch = async (_origin, reqHeaders = {}) => {
      const fetchInit = reqHeaders && Object.keys(reqHeaders).length ? `,${JSON.stringify({ headers: reqHeaders })}` : '';
      const fetched = await client.send('Runtime.evaluate', {
        expression: `fetch('/main.js'${fetchInit}).then(async r=>({status:r.status,source:r.ok?await r.text():'',headers:{etag:r.headers.get('etag')||undefined,'last-modified':r.headers.get('last-modified')||undefined}}))`,
        awaitPromise: true, returnByValue: true
      });
      if (fetched.exceptionDetails || !fetched.result?.value) throw new Error('页面上下文读取原生界面组件失败');
      return fetched.result.value;
    };
    const isRemoteTarget = Boolean(client.sshHost || client.sshKind === 'ssh');
    client.declaredNames = await discover(origin, {
      version,
      fallbackFetch,
      ...(isRemoteTarget ? { cacheScope: 'ssh', preferFallback: true } : {})
    });
    const curAttach = settings.get();
    const source = nativeSource(origin,client.declaredNames,{dataDir,settingsObj:curAttach,bundle:bootBundle});
    client.origin = origin;
    client.endpoint=target.webSocketDebuggerUrl;
    await client.send('Page.enable');
    const installed = await client.send('Page.addScriptToEvaluateOnNewDocument', { source });
    client.scriptId = installed.identifier;
    if (forceReload) {
      await client.send('Runtime.evaluate', { expression: 'try { delete globalThis.__agyNativeBootPending; globalThis.__agyPowertools?.dispose(); } catch {}' }).catch(() => {});
    }
    const result = await client.send('Runtime.evaluate', { expression: source });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    status('已接入原生输入框');
  };
  const poll = async () => {
    if (stopped || polling) return;
    polling = true;
    try {
      const port = Number(readFileSync(activePortFile, 'utf8').split('\n')[0]);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('调试端口不可用');
      const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) });
      if (res.ok === false) throw new Error(`调试接口返回异常 (${res.status})`);
      const targets = await res.json();
      if (!Array.isArray(targets)) throw new Error('调试接口返回格式异常');
      debugPortReached = true;
      try { onDebugPortReady?.(); } catch {}
      const swarms = targets.filter(isSwarmTarget);
      const loopbackPages = targets.filter(isLoopbackPage);
      const hubs = loopbackPages.filter(t => {
        if (isHubTarget(t)) return true;
        try {
          const origin = new URL(t.url).origin;
          return clients.get(t.id)?.origin === origin || knownHubOrigins.has(origin);
        } catch { return false; }
      });
      const fallbackHubCandidates = (!hubs.length && swarms.length > 0)
        ? loopbackPages.filter(t => {
            const sig = `${t.url || ''}|${t.title || ''}|${t.webSocketDebuggerUrl || ''}`;
            return rejectedFallbackTargets.get(t.id) !== sig;
          })
        : [];
      const activeTargetIds = new Set(targets.map(t => t.id));
      for (const id of rejectedFallbackTargets.keys()) {
        if (!activeTargetIds.has(id)) rejectedFallbackTargets.delete(id);
      }
      const matchedSet = new Set(hubs);
      for (const target of hubs) {
        let client = clients.get(target.id);
        try {
          if(client&&(client.origin!==new URL(target.url).origin||client.endpoint!==target.webSocketDebuggerUrl)){
                  client.socket.close();clients.delete(target.id);client=null;
          }
          if (!client) await attach(target);
          else {
            client.targetInfo = target;
            // A live CDP connection does not guarantee that its renderer survived.
            const result = await client.send('Runtime.evaluate', {
              expression: restoreCheckExpression(client.origin, pluginVersion, expectedBundleHash),
              returnByValue: true
            });
            const v = result.result?.value;
            const cur = settings.get();
            if (v?.restore) {
              const restored = await client.send('Runtime.evaluate', { expression: nativeSource(client.origin,client.declaredNames,{dataDir,settingsObj:cur,bundle:bootBundle}) });
              if (restored.exceptionDetails) throw new Error(restored.exceptionDetails.text);
              status('已恢复原生输入框控件');
            }
          }
        } catch (error) { abortClientBetaRequests(clients.get(target.id)); clients.get(target.id)?.socket.close(); clients.delete(target.id); status(error.message); }
      }
      for (const target of fallbackHubCandidates) {
        if (clients.has(target.id)) continue;
        try {
          await attach(target, { strictHubMarker: true });
          if (clients.has(target.id)) matchedSet.add(target);
        } catch (error) {
          abortClientBetaRequests(clients.get(target.id));
          clients.get(target.id)?.socket.close();
          clients.delete(target.id);
          status(error.message);
        }
      }
      lastPageTargets = loopbackPages.map(t => ({ title: String(t.title || ''), matched: matchedSet.has(t) }));
      const ids = new Set([...matchedSet].map(t => t.id));
      for (const [id, client] of clients) if (!ids.has(id)) { abortClientBetaRequests(client); client.socket.close(); clients.delete(id); }
      const syncSwarmTarget = async target => {
        let swarmClient = swarmClients.get(target.id);
        let timedOut = false;
        const withTimeout = promise => {
          let timer;
          const guard = new Promise((_, reject) => {
            timer = setTimeout(() => { timedOut = true; reject(new Error('Swarm 调试求值超时')); }, SWARM_SYNC_TIMEOUT_MS);
            timer.unref?.();
          });
          return Promise.race([promise, guard]).finally(() => clearTimeout(timer));
        };
        try {
          if (swarmClient && (swarmClient.url !== target.url || swarmClient.endpoint !== target.webSocketDebuggerUrl)) {
            swarmClient.socket.close(); swarmClients.delete(target.id); swarmClient = null;
          }
          if (!swarmClient) await withTimeout(attachSwarm(target, { isAborted: () => timedOut }));
          else {
            const cur = settings.get();
            const wantLang = resolveHostUiLanguage(cur);
            const check = await withTimeout(swarmClient.send('Runtime.evaluate', {
              expression: `(() => ({ready:Boolean(globalThis.__agyLocalization),lang:globalThis.__agyLocalization?.language||''}))()`,
              returnByValue: true
            }));
            const v = check?.result?.value;
            if (!v?.ready) {
              await withTimeout(swarmClient.send('Runtime.evaluate', { expression: swarmI18nSource(cur, { dataDir }) }));
            } else {
              const expression = v.lang !== wantLang ? `globalThis.__agyCustomI18n=${JSON.stringify(loadCustomI18n(dataDir,wantLang))};globalThis.__agyLocalization?.apply(${JSON.stringify(wantLang)},false);` : '';
              if (expression) await withTimeout(swarmClient.send('Runtime.evaluate', { expression }));
            }
          }
        } catch { swarmClients.get(target.id)?.socket.close(); swarmClients.delete(target.id); }
      };
      if (swarms.length) await Promise.allSettled(swarms.map(syncSwarmTarget));
      const swarmIds = new Set(swarms.map(t => t.id));
      for (const [id, swarmClient] of swarmClients) if (!swarmIds.has(id)) { swarmClient.socket.close(); swarmClients.delete(id); }
      const nextCustomStamp = statStamp(customI18nPath);
      if (nextCustomStamp !== customI18nStamp) {
        customI18nStamp = nextCustomStamp;
        const curSettings = settings.get();
        const freshCustom = loadCustomI18n(dataDir, 'zh-CN');
        const swarmLang = resolveHostUiLanguage(curSettings);
        const freshSwarmCustom = swarmLang === 'zh-CN' ? freshCustom : loadCustomI18n(dataDir, swarmLang);
        const hubExpr = `globalThis.__agyCustomI18n=${JSON.stringify(freshCustom)};globalThis.__agyLocalization?.rescan?.();`;
        const swarmExpr = `globalThis.__agyCustomI18n=${JSON.stringify(freshSwarmCustom)};globalThis.__agyLocalization?.rescan?.();`;
        for (const c of clients.values()) {
          void c.send('Runtime.evaluate', { expression: hubExpr }).catch(() => {});
        }
        for (const sc of swarmClients.values()) {
          void sc.send('Runtime.evaluate', { expression: swarmExpr }).catch(() => {});
          void updateSwarmNewDocumentScript(sc, curSettings);
        }
      }
      if (!matchedSet.size) status('等待 Antigravity 窗口');
    } catch (error) {
      status('等待 Antigravity 本地调试接口');
      if (!debugPortReached && !clients.size && !isTransientTimeoutError(error)) {
        try { onMissingDebugPort?.(); } catch {}
      }
    }
    finally {
      polling = false;
      scheduleNextPoll();
    }
  };
  let pollTimer = null;
  const scheduleNextPoll = () => {
    if (stopped) return;
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    const waitMs = clients.size > 0 ? STEADY_POLL_INTERVAL_MS : FAST_POLL_INTERVAL_MS;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      void poll();
    }, waitMs);
  };
  const initialPoll = poll();
  const stop = async ({purge=false}={}) => {
    stopped = true;
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    for (const client of clients.values()) {
      try {
        await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: client.scriptId });
        if(purge)await client.send('Runtime.evaluate',{expression:`(async()=>{if(location.pathname==='/agy-tools')await globalThis.__agyNativeAdapter?.router()?.navigate({to:'/customizations'});localStorage.removeItem('agy-powertools-language');})()`,awaitPromise:true});
        await client.send('Runtime.evaluate', { expression: 'globalThis.__agyPowertools?.dispose()' });
      } catch {}
      client.socket.close();
    }
    clients.clear();
    for (const swarmClient of swarmClients.values()) {
      try {
        if (swarmClient.scriptId) await swarmClient.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: swarmClient.scriptId });
        await swarmClient.send('Runtime.evaluate', { expression: "globalThis.__agyLocalization?.dispose()" });
      } catch {}
      swarmClient.socket.close();
    }
    swarmClients.clear();
  };
  stop.fork = async (conversationId, stepIndex = -1) => {
    for (const client of clients.values()) {
      const result = await client.send('Runtime.evaluate', {
        expression: `globalThis.__agyNativeAdapter.fork(${JSON.stringify(conversationId)},${JSON.stringify(stepIndex)})`,
        awaitPromise: true, returnByValue: true
      });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    }
    throw new Error('请先打开 Antigravity 会话窗口');
  };
  stop.getAllowedWorkspaceRoots = async () => {
    if (typeof getAllowedWorkspaceRootsOverride === 'function') {
      const custom = await getAllowedWorkspaceRootsOverride({ clients });
      return Array.isArray(custom) ? custom : [];
    }
    try { await initialPoll; } catch {}
    const roots = new Set();
    for (const [targetId, client] of clients.entries()) {
      const clientRoots = await resolveClientWorkspaceRoots(client, client.targetInfo || { id: targetId, title: '' });
      for (const r of clientRoots) roots.add(r);
    }
    return [...roots];
  };
  stop.ready=initialPoll;
  stop.check=poll;
  stop.health=async()=>{
    await initialPoll;
    let compatibilityError='',clientVersion='',clientWarning='',anyHealthy=false;
    const windows=[];
    for(const client of clients.values()){
      try{
        const result=await client.send('Runtime.evaluate',{
          expression:`({version:globalThis.__agyPowertools?.version,bundleHash:globalThis.__agyPowertools?.bundleHash||'',healthy:globalThis.__agyPowertools?.status?.healthy,mounted:globalThis.__agyPowertools?.status?.mounted,conversationId:globalThis.__agyPowertools?.status?.conversationId||'',compatibilityError:globalThis.__agyCompatibilityError||(globalThis.__agyPowertools?.supported===false?globalThis.__agyPowertools.status?.error||'':''),degraded:Array.isArray(globalThis.__agyNativeDegraded)?globalThis.__agyNativeDegraded:[],clientWarning:globalThis.__agyClientWarning||'',clientVersion:navigator.userAgent.match(/Antigravity\\/([0-9.]+)/)?.[1]||''})`,
          returnByValue:true
        });
        const v=result.result?.value;
        if(v?.clientVersion&&!clientVersion)clientVersion=String(v.clientVersion);
        if(v?.clientWarning&&!clientWarning)clientWarning=String(v.clientWarning);
        const winHealthy=Boolean(v?.version===pluginVersion&&v?.bundleHash===expectedBundleHash&&v?.healthy);
        if(winHealthy)anyHealthy=true;
        else if(v?.compatibilityError&&!compatibilityError)compatibilityError=String(v.compatibilityError);
        windows.push({
          sshHost:client.sshHost||null,
          healthy:winHealthy,
          bundleHash:String(v?.bundleHash||''),
          mounted:Number(v?.mounted)||0,
          conversationId:String(v?.conversationId||''),
          degraded:Array.isArray(v?.degraded)?v.degraded.map(d=>({key:String(d?.key||''),feature:String(d?.feature||'')})):[]
        });
      }catch{}
    }
    return{healthy:anyHealthy,bundleHash:expectedBundleHash,compatibilityError:anyHealthy?'':compatibilityError,clientVersion,clientWarning,connected:clients.size>0,windows,pageTargets:lastPageTargets};
  };
  return stop;
}
