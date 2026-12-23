import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_CLIENT_MIN, SUPPORTED_CLIENT_MAX,
  parseClientVersion, compareVersion, isClientSupported, unsupportedReason, isGateBypassed
} from '../lib/native-compat.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Antigravity/2.39.0 Chrome/152.0.7977.167 Electron/44.9.1 Safari/537.36';

test('从 UA 解析客户端版本', () => {
  assert.equal(parseClientVersion(UA), '2.39.0');
  assert.equal(parseClientVersion('Antigravity/2.33'), '2.33');
  assert.equal(parseClientVersion('Mozilla/5.0 Chrome/152'), '');
  assert.equal(parseClientVersion(''), '');
});

test('版本比较按数字段', () => {
  assert.equal(compareVersion('2.39.0', '2.39.0'), 0);
  assert.equal(compareVersion('2.40.0', '2.39.99'), 1);
  assert.equal(compareVersion('2.9.0', '2.10.0'), -1);
  assert.equal(compareVersion('2.39', '2.39.0'), 0);
});

test('已验证区间内放行，区间外与无法识别时停用', () => {
  assert.equal(SUPPORTED_CLIENT_MIN, '2.33.0');
  assert.equal(SUPPORTED_CLIENT_MAX, '2.43.99');
  for (const v of ['2.33.0', '2.35', '2.39.0', '2.40.0', '2.41.1', '2.42.0', '2.43.0', '2.43.99']) assert.equal(isClientSupported(v), true, v);
  for (const v of ['2.32.9', '2.44.0', '3.0.0', 'unknown', '2.x']) assert.equal(isClientSupported(v), false, v);
  // 读不到版本时放行：UA 解析失败不足以证明客户端变了
  assert.equal(isClientSupported(''), true);
});

test('停用原因区分无法识别与版本越界', () => {
  assert.match(unsupportedReason(''), /无法识别/);
  assert.match(unsupportedReason('2.44.0'), /2\.44\.0/);
  assert.match(unsupportedReason('2.44.0'), /2\.33\.0–2\.43\.99/);
});

test('应急放行开关只认 1', () => {
  assert.equal(isGateBypassed({ AGY_TOOLS_FORCE_UI: '1' }), true);
  assert.equal(isGateBypassed({ AGY_TOOLS_FORCE_UI: '0' }), false);
  assert.equal(isGateBypassed({}), false);
});

test('unsupportedReason 合并核心组件缺失原因，unverifiedWarning 说明兼容模式', async () => {
  const { unverifiedWarning } = await import('../lib/native-compat.js');
  assert.equal(unsupportedReason('2.44.0', 'Antigravity compatibility: HC (missing)'), '当前客户端 2.44.0 不在已验证范围 2.33.0–2.43.99，且核心组件缺失：HC (missing)，界面增强已停用');
  assert.equal(unverifiedWarning('2.44.0'), '当前客户端 2.44.0 未经验证（已验证 2.33.0–2.43.99），按兼容模式运行');
});
