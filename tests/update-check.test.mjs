import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  UPDATE_CHECK_URL,
  UPDATE_REPO_URL,
  normalizeSemver,
  compareSemver,
  parseRemotePackageVersion,
  createUpdateChecker
} from '../lib/update-check.mjs';

test('normalizeSemver / compareSemver / parseRemotePackageVersion 严格解析与比较', () => {
  assert.equal(normalizeSemver('v3.1.4'), '3.1.4');
  assert.equal(normalizeSemver('3.10.0'), '3.10.0');
  assert.equal(normalizeSemver('3.1'), '');
  assert.equal(compareSemver('3.2.0', '3.1.9'), 1);
  assert.equal(compareSemver('3.1.3', '3.1.3'), 0);
  assert.equal(compareSemver('3.1.2', '3.1.3'), -1);

  assert.equal(parseRemotePackageVersion(JSON.stringify({ name: 'agy-tools', version: '3.2.0' })), '3.2.0');
  assert.equal(parseRemotePackageVersion(JSON.stringify({ name: 'other-pkg', version: '9.9.9' })), '');
  assert.equal(parseRemotePackageVersion(JSON.stringify({ name: 'agy-tools', version: 'invalid' })), '');
  assert.equal(parseRemotePackageVersion('<!doctype html>'), '');
});

test('createUpdateChecker 支持新版本检测、ETag 304、TTL 缓存、忽略与升级后恢复提醒', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-update-check-'));
  try {
    let clock = 1_000_000;
    const calls = [];
    let nextResp = () => ({
      status: 200,
      ok: true,
      headers: new Headers({ etag: '"abc123"' }),
      text: async () => JSON.stringify({ name: 'agy-tools', version: '3.2.0' })
    });
    const fetchImpl = async (url, opts) => {
      calls.push({ url, opts });
      return nextResp();
    };

    const checker = createUpdateChecker({
      dataDir: dir,
      currentVersion: '3.1.3',
      fetchImpl,
      ttlMs: 60_000,
      errorBackoffMs: 10_000,
      now: () => clock
    });

    const first = await checker.check();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, UPDATE_CHECK_URL);
    assert.equal(calls[0].opts.redirect, 'error');
    assert.equal(first.hasUpdate, true);
    assert.equal(first.latestVersion, '3.2.0');
    assert.equal(first.dismissed, false);
    assert.equal(first.checking, false);
    assert.equal(first.repoUrl, UPDATE_REPO_URL);

    // TTL 内再次自动检查直接命中缓存，不发外网请求
    clock += 10_000;
    const cached = await checker.check();
    assert.equal(calls.length, 1);
    assert.equal(cached.latestVersion, '3.2.0');

    // 忽略 3.2.0 并持久化
    const dismissed = checker.dismiss('3.2.0');
    assert.equal(dismissed.hasUpdate, true);
    assert.equal(dismissed.dismissed, true);

    // 新实例从磁盘加载应保留缓存与忽略状态
    const reloaded = createUpdateChecker({ dataDir: dir, currentVersion: '3.1.3', fetchImpl, ttlMs: 60_000, now: () => clock });
    assert.equal(reloaded.getState().latestVersion, '3.2.0');
    assert.equal(reloaded.getState().dismissed, true);

    // TTL 过期后走 If-None-Match 收到 304 保持状态不变
    clock += 65_000;
    nextResp = () => ({ status: 304, ok: false, headers: new Headers(), text: async () => '' });
    const notMod = await reloaded.check();
    assert.equal(calls.length, 2);
    assert.equal(calls[1].opts.headers['If-None-Match'], '"abc123"');
    assert.equal(notMod.latestVersion, '3.2.0');
    assert.equal(notMod.dismissed, true);
    assert.equal(notMod.error, '');

    // 远端发布更高版本 3.2.1 后，之前的 3.2.0 忽略失效，重新提醒
    nextResp = () => ({
      status: 200,
      ok: true,
      headers: new Headers({ etag: '"def456"' }),
      text: async () => JSON.stringify({ name: 'agy-tools', version: '3.2.1' })
    });
    const newer = await reloaded.check({ force: true });
    assert.equal(calls.length, 3);
    assert.equal(newer.latestVersion, '3.2.1');
    assert.equal(newer.hasUpdate, true);
    assert.equal(newer.dismissed, false);

    // 本地升级到 3.2.1 后不再提示更新
    const upgraded = createUpdateChecker({ dataDir: dir, currentVersion: '3.2.1', fetchImpl, ttlMs: 60_000, now: () => clock });
    assert.equal(upgraded.getState().hasUpdate, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('createUpdateChecker 网络失败记录错误并退避，不抛异常也不清空已知版本', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-update-err-'));
  try {
    let clock = 2_000_000;
    let calls = 0;
    const checker = createUpdateChecker({
      dataDir: dir,
      currentVersion: '3.1.3',
      fetchImpl: async () => { calls += 1; throw new Error('network down'); },
      errorBackoffMs: 30_000,
      now: () => clock
    });

    const failed = await checker.check();
    assert.equal(calls, 1);
    assert.equal(failed.hasUpdate, false);
    assert.equal(failed.checking, false);
    assert.match(failed.error, /network down/);

    // 退避期内非强制检查不重复请求
    clock += 5_000;
    await checker.check();
    assert.equal(calls, 1);

    // 强制手动检查可穿透退避
    await checker.check({ force: true });
    assert.equal(calls, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
