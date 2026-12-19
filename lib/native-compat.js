// 客户端版本门禁（软门禁）：已验证区间外不再直接停用，而是照常解析宿主组件；
// 核心组件都在就按兼容模式运行并提示「未验证」，核心组件缺失才停用并报出原因。
// 这样宿主小版本升级不必等改代码放宽上限，也不会在不兼容时反复重注入。

export const SUPPORTED_CLIENT_MIN = '2.33.0';
export const SUPPORTED_CLIENT_MAX = '2.42.99';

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

// detail：导致停用的具体原因（通常是核心组件指纹缺失）
export function unsupportedReason(version, detail = '') {
  const value = String(version || '').trim();
  const cause = detail ? `，且${String(detail).replace(/^Antigravity compatibility:\s*/, '核心组件缺失：')}` : '';
  if (!value) return `无法识别当前客户端版本${cause}，界面增强已停用`;
  return `当前客户端 ${value} 不在已验证范围 ${SUPPORTED_CLIENT_MIN}–${SUPPORTED_CLIENT_MAX}${cause}，界面增强已停用`;
}

export function unverifiedWarning(version) {
  return `当前客户端 ${version} 未经验证（已验证 ${SUPPORTED_CLIENT_MIN}–${SUPPORTED_CLIENT_MAX}），按兼容模式运行`;
}

// supported 恒为 true（软门禁只提示不拦截）；verified 表示是否落在已验证区间。
// 读不到版本号按已验证处理：UA 解析失败无法说明客户端有变化。
export function evaluateClientGate(ua = '', force = false) {
  const clientVersion = parseClientVersion(ua);
  const verified = force === true || isClientSupported(clientVersion);
  return { clientVersion, supported: true, verified, warning: verified ? '' : unverifiedWarning(clientVersion) };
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

// 逃生阀：视为已验证版本，去掉「未验证」提示，且核心组件缺失时不挂停用占位（便于排查）。
export function isGateBypassed(env = {}) {
  return String(env?.AGY_TOOLS_FORCE_UI || '') === '1';
}
