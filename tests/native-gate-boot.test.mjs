import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { nativeSource, restoreCheckExpression, nativeBundleHash } from '../lib/native-host.mjs';
import { evaluateClientGate, createUnsupportedStub } from '../lib/native-compat.js';
import { readFileSync } from 'node:fs';

const pluginVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

const origin = 'http://127.0.0.1:5000';
const ua = version => `Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Antigravity/${version} Chrome/152.0 Electron/44.9.1 Safari/537.36`;

// 宿主已就绪（React、路由工厂都在），但没有任何可匹配的原生组件：
// 一旦进入指纹解析，必然得到 "Antigravity compatibility: ..." 错误。
function bootIn(version) {
  const warnings = [];
  const ctx = {
    location: { origin },
    navigator: { userAgent: ua(version) },
    console: { warn: (...a) => warnings.push(a.join(' ')), error() {}, log() {} },
    setTimeout: () => 0,
    clearTimeout() {},
    document: { head: {}, body: {}, readyState: 'complete' },
    ReactDOM: { createRoot() {} },
    React: {},
    createFileRoute: () => opts => opts
  };
  ctx.window = ctx;
  ctx.top = ctx;
  vm.createContext(ctx);
  vm.runInContext(nativeSource(origin, []), ctx);
  return { ctx, warnings };
}

test('软门禁：越界版本照常解析，核心组件缺失时挂停用占位并说明两层原因', () => {
  const { ctx, warnings } = bootIn('2.99.0');
  assert.equal(ctx.__agyPowertools?.supported, false, '停用占位使巡检不再反复重注入');
  assert.equal(ctx.__agyPowertools.status.healthy, false);
  assert.match(ctx.__agyPowertools.status.error, /2\.99\.0 不在已验证范围.*，且核心组件缺失：\w+ \(missing\).*界面增强已停用/);
  assert.equal(ctx.__agyPowertools.bundleHash, nativeBundleHash());
  assert.equal(ctx.__agyCompatibilityError, undefined, '原因已并入占位对象');
  assert.equal(ctx.__agyNativeBootPending, undefined);
  assert.equal(ctx.__agyClientGate, undefined);
  assert.equal(ctx.__agyClientWarning, '当前客户端 2.99.0 未经验证（已验证 2.33.0–2.42.99），按兼容模式运行');
  assert.ok(warnings.some(w => w.includes('未经验证')));
  assert.ok(warnings.some(w => w.includes('界面增强已停用')));
});

test('区间内版本核心组件缺失：保持原有兼容性报错，不挂占位（对照组）', () => {
  const { ctx } = bootIn('2.42.0');
  assert.equal(ctx.__agyPowertools, undefined);
  assert.equal(ctx.__agyClientWarning, undefined);
  assert.match(String(ctx.__agyCompatibilityError || ''), /^Antigravity compatibility:/);
});

test('AGY_TOOLS_FORCE_UI 视为已验证：无提示，失败时报原始兼容性错误便于排查', () => {
  const warnings = [];
  const ctx = {
    location: { origin }, navigator: { userAgent: ua('2.99.0') },
    console: { warn: (...a) => warnings.push(a.join(' ')), error() {}, log() {} },
    setTimeout: () => 0, clearTimeout() {}, document: { head: {}, body: {}, readyState: 'complete' },
    ReactDOM: { createRoot() {} }, React: {}, createFileRoute: () => opts => opts
  };
  ctx.window = ctx; ctx.top = ctx;
  vm.createContext(ctx);
  const src = nativeSource(origin, []).replace('globalThis.__agyForceUi=false', 'globalThis.__agyForceUi=true');
  assert.ok(src.includes('globalThis.__agyForceUi=true'));
  vm.runInContext(src, ctx);
  assert.equal(ctx.__agyPowertools, undefined);
  assert.equal(ctx.__agyClientWarning, undefined);
  assert.match(String(ctx.__agyCompatibilityError || ''), /^Antigravity compatibility:/);
});

test('重新注入判断：门禁占位对象不触发重复注入，真实故障仍会恢复', () => {
  const version = pluginVersion, hash = 'abc123';
  const restore = powertools => {
    const ctx = { location: { origin }, document: { readyState: 'complete' }, __agyPowertools: powertools };
    vm.createContext(ctx);
    return vm.runInContext(restoreCheckExpression(origin, version, hash), ctx)?.restore;
  };
  const stub = createUnsupportedStub({ version, bundleHash: hash, clientVersion: '2.99.0', reason: 'x' });
  assert.equal(restore(stub), false, '门禁停用是预期状态，不应每轮巡检重注入');
  assert.equal(restore(undefined), true, '实例丢失要恢复');
  assert.equal(restore({ version, bundleHash: 'old', status: { healthy: true } }), true, '旧 bundle 要替换');
  assert.equal(restore({ version, bundleHash: hash, status: { healthy: false } }), true, '运行失败仍要恢复');
  assert.equal(restore({ version, bundleHash: hash, status: { healthy: true } }), false);
  assert.equal(restore({ ...stub, bundleHash: 'old' }), true, '插件升级后占位对象也要被新 bundle 替换');
});

test('nativeSource 入口守卫与巡检使用同一判断', () => {
  const src = nativeSource(origin, []);
  const ctx = {
    location: { origin },
    navigator: { userAgent: ua('2.99.0') },
    console: { warn() {}, error() {} },
    setTimeout: () => 0,
    document: { head: {}, body: {}, readyState: 'complete' },
    __agyPowertools: createUnsupportedStub({ version: pluginVersion, bundleHash: nativeBundleHash(), clientVersion: '2.99.0', reason: 'x' })
  };
  ctx.window = ctx; ctx.top = ctx;
  vm.createContext(ctx);
  const before = ctx.__agyPowertools;
  vm.runInContext(src, ctx);
  assert.equal(ctx.__agyPowertools, before, '已有同版本占位对象时整段注入应直接跳过');
  assert.equal(ctx.__agyBundleHash, undefined);
});

test('evaluateClientGate：软门禁只提示不拦截', () => {
  assert.deepEqual(evaluateClientGate(ua('2.42.0')), { clientVersion: '2.42.0', supported: true, verified: true, warning: '' });
  const out = evaluateClientGate(ua('2.99.0'));
  assert.equal(out.supported, true, '越界也继续尝试');
  assert.equal(out.verified, false);
  assert.match(out.warning, /2\.99\.0 未经验证/);
  assert.equal(evaluateClientGate(ua('2.99.0'), true).verified, true, 'AGY_TOOLS_FORCE_UI 视为已验证');
  assert.equal(evaluateClientGate('').verified, true, '读不到版本时不提示');
});
