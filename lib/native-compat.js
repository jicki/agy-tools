// 客户端版本门禁：宿主大版本升级后，界面注入很可能整体失效。
// 与其静默失灵，不如在进入未知版本时主动停用界面增强，并把原因明确报出去。

export const SUPPORTED_CLIENT_MIN = '2.33.0';
export const SUPPORTED_CLIENT_MAX = '2.41.99';

export function parseClientVersion(ua = '') {
  const match = /Antigravity\/(\d+(?:\.\d+){0,3})/.exec(String(ua || ''));
  return match ? match[1] : '';
}

function parts(version) {
  return String(version || '').split('.').map(value => Number(value) || 0);
}

export function compareVersion(a, b) {
  const left = parts(a), right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const diff = (left[i] || 0) - (right[i] || 0);
    if (diff) return diff > 0 ? 1 : -1;
  }
  return 0;
}

// 拿不到版本号时放行：UA 解析失败无法说明客户端是否变更，此时宁可沿用原有锚点降级，
// 也不要因为读不到字符串就把整个插件停掉。只有解析出明确版本且越界才停用。
export function isClientSupported(version) {
  const value = String(version || '').trim();
  if (!value) return true;
  if (!/^\d+(?:\.\d+){0,3}$/.test(value)) return false;
  return compareVersion(value, SUPPORTED_CLIENT_MIN) >= 0
    && compareVersion(value, SUPPORTED_CLIENT_MAX) <= 0;
}

export function unsupportedReason(version) {
  const value = String(version || '').trim();
  if (!value) return '无法识别当前客户端版本，界面增强已停用';
  return `当前客户端 ${value} 不在已验证范围 ${SUPPORTED_CLIENT_MIN}–${SUPPORTED_CLIENT_MAX}，界面增强已停用`;
}

export function evaluateClientGate(ua = '', force = false) {
  const clientVersion = parseClientVersion(ua);
  const supported = force === true || isClientSupported(clientVersion);
  return { clientVersion, supported, reason: supported ? '' : unsupportedReason(clientVersion) };
}

// 停用时挂在页面上的占位对象：版本与 bundleHash 照常上报，使宿主不再重复注入；
// supported:false 让健康检查把门禁原因当作兼容性错误报出去。
export function createUnsupportedStub({ version = '', bundleHash = '', clientVersion = '', reason = '', settings = {} } = {}) {
  return {
    version,
    bundleHash,
    clientVersion,
    supported: false,
    status: { healthy: false, supported: false, clientVersion, mounted: 0, conversationId: '', anchors: [], error: reason },
    settings: { ...settings },
    syncSettings() { return Promise.resolve(); },
    get account() { return null; },
    get dashboard() { return null; },
    fork() { return Promise.reject(new Error(reason)); },
    dispose() { try { delete globalThis.__agyPowertools; } catch {} }
  };
}

// 逃生阀：确认界面在新区间仍然可用时，用环境变量临时放行，不必改代码重装。
export function isGateBypassed(env = {}) {
  return String(env?.AGY_TOOLS_FORCE_UI || '') === '1';
}
