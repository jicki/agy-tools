import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';

export const UPDATE_REPO = 'jicki/agy-tools';
export const UPDATE_CHECK_URL = 'https://api.github.com/repos/jicki/agy-tools/contents/package.json?ref=main';
export const UPDATE_REPO_URL = 'https://github.com/jicki/agy-tools';
export const UPDATE_CHECK_TTL_MS = 6 * 60 * 60 * 1000;
export const UPDATE_CHECK_ERROR_BACKOFF_MS = 30 * 60 * 1000;
export const UPDATE_CHECK_TIMEOUT_MS = 8000;

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)$/;

export function normalizeSemver(raw) {
  const m = SEMVER_RE.exec(String(raw || '').trim());
  return m ? `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}` : '';
}

export function compareSemver(a, b) {
  const left = normalizeSemver(a);
  const right = normalizeSemver(b);
  if (!left || !right) return 0;
  const lp = left.split('.').map(Number);
  const rp = right.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (lp[i] !== rp[i]) return lp[i] > rp[i] ? 1 : -1;
  }
  return 0;
}

export function parseRemotePackageVersion(body) {
  let parsed = body;
  if (typeof body === 'string') {
    try { parsed = JSON.parse(body); } catch { return ''; }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return '';
  if (parsed.name !== 'agy-tools') return '';
  return normalizeSemver(parsed.version);
}

function readCache(filePath) {
  try {
    const raw = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return {
      latestVersion: normalizeSemver(raw.latestVersion),
      checkedAt: Number.isFinite(Number(raw.checkedAt)) && Number(raw.checkedAt) > 0 ? Number(raw.checkedAt) : 0,
      etag: typeof raw.etag === 'string' ? raw.etag.slice(0, 200) : '',
      dismissedVersion: normalizeSemver(raw.dismissedVersion)
    };
  } catch {
    return {};
  }
}

function writeCache(filePath, value) {
  if (!filePath) return;
  try {
    atomicWriteJson(filePath, value, { mode: 0o600 });
  } catch {}
}

export function createUpdateChecker({
  dataDir = '',
  currentVersion = '0.0.0',
  fetchImpl = globalThis.fetch,
  url = UPDATE_CHECK_URL,
  repoUrl = UPDATE_REPO_URL,
  ttlMs = UPDATE_CHECK_TTL_MS,
  errorBackoffMs = UPDATE_CHECK_ERROR_BACKOFF_MS,
  timeoutMs = UPDATE_CHECK_TIMEOUT_MS,
  now = () => Date.now()
} = {}) {
  const current = normalizeSemver(currentVersion) || String(currentVersion || '');
  const cacheFile = dataDir ? join(dataDir, 'update-check.json') : '';
  const initial = cacheFile ? readCache(cacheFile) : {};
  let latestVersion = initial.latestVersion || '';
  let checkedAt = initial.checkedAt || 0;
  let etag = initial.etag || '';
  let dismissedVersion = initial.dismissedVersion || '';
  let lastErrorAt = 0;
  let lastError = '';
  let inFlight = null;

  const persist = () => {
    writeCache(cacheFile, { latestVersion, checkedAt, etag, dismissedVersion });
  };

  const getState = (checkingOverride) => {
    const hasUpdate = Boolean(latestVersion && current && compareSemver(latestVersion, current) > 0);
    const dismissed = Boolean(hasUpdate && dismissedVersion && dismissedVersion === latestVersion);
    return {
      currentVersion: current,
      latestVersion,
      hasUpdate,
      dismissed,
      dismissedVersion,
      checkedAt,
      checking: checkingOverride === undefined ? Boolean(inFlight) : Boolean(checkingOverride),
      error: lastError,
      repoUrl
    };
  };

  const check = async ({ force = false } = {}) => {
    if (inFlight) return inFlight;
    const ts = now();
    if (!force) {
      if (checkedAt && ts - checkedAt < Math.max(0, ttlMs)) return getState();
      if (lastErrorAt && ts - lastErrorAt < Math.max(0, errorBackoffMs)) return getState();
    }
    if (typeof fetchImpl !== 'function') {
      lastErrorAt = ts;
      lastError = '当前环境不支持网络请求';
      return getState();
    }
    const headers = {
      Accept: 'application/vnd.github.raw+json',
      'User-Agent': `agy-tools/${current || '0.0.0'}`
    };
    if (etag && !force) headers['If-None-Match'] = etag;
    inFlight = (async () => {
      try {
        const res = await fetchImpl(url, {
          method: 'GET',
          redirect: 'error',
          headers,
          signal: AbortSignal.timeout(Math.max(1000, timeoutMs))
        });
        if (res.status === 304) {
          checkedAt = now();
          lastError = '';
          lastErrorAt = 0;
          persist();
          return getState(false);
        }
        if (!res.ok) {
          throw new Error(`检查更新失败 (HTTP ${res.status})`);
        }
        const text = await res.text();
        const remoteVersion = parseRemotePackageVersion(text);
        if (!remoteVersion) {
          throw new Error('远端版本信息格式无效');
        }
        latestVersion = remoteVersion;
        const nextEtag = res.headers?.get?.('etag');
        if (typeof nextEtag === 'string' && nextEtag.trim()) etag = nextEtag.trim().slice(0, 200);
        checkedAt = now();
        lastError = '';
        lastErrorAt = 0;
        persist();
        return getState(false);
      } catch (err) {
        lastErrorAt = now();
        const msg = err?.name === 'TimeoutError' || err?.name === 'AbortError'
          ? '检查更新超时，请稍后重试'
          : (err?.message || '检查更新失败');
        lastError = String(msg).slice(0, 120);
        return getState(false);
      } finally {
        inFlight = null;
      }
    })();
    return inFlight;
  };

  const dismiss = version => {
    const clean = version ? normalizeSemver(version) : '';
    dismissedVersion = clean;
    persist();
    return getState();
  };

  return { getState, check, dismiss };
}
