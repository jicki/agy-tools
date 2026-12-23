import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { extractFingerprints, checkBundle, renameHints, runCheck, isLoopbackPageUrl, fetchMainBundleDirect } from '../scripts/compat-check.mjs';

const bindingsSource = readFileSync(new URL('../lib/native-bindings.js', import.meta.url), 'utf8');
const fingerprints = extractFingerprints(bindingsSource);
const byKey = Object.fromEntries(fingerprints.map(fp => [fp.key, fp]));
// 用提取结果拼出一份“全部片段都在”的最小 main.js（每组取第一个候选）
const fullBundle = fingerprints.flatMap(fp => fp.groups.map(group => group[0])).join(';');

test('从真实指纹谓词中提取片段：区分核心/可降级，或条件成组，取反条件不计入', () => {
  assert.equal(byKey.HC.level, 'core');
  assert.equal(byKey.Sy.level, 'degradable');
  assert.equal(byKey.markdown.level, 'optional');
  assert.deepEqual(byKey.JC.groups.at(-1), ['scrollContainerClassName:', 'collisionAvoidance:', 'contentRef.current=']);
  assert.ok(!byKey.KC.groups.flat().includes('openOnMouseDown:'), '取反条件只排除候选，不应要求出现');
  assert.deepEqual(byKey.Sy.groups, [['displayName="CompactTooltipBaseUi"', 'displayName="CompactTooltip"']]);
  for (const key of ['HC', 'IC', 'JC', 'Uy', 'dq']) assert.equal(byKey[key].level, 'core', key);
});

test('片段齐全时全部通过；缺失时报出所属功能并给出改名线索', () => {
  assert.ok(checkBundle(fullBundle, fingerprints).every(fp => fp.ok));
  const renamed = fullBundle.replace('displayName="CompactTooltipBaseUi"', 'displayName="CompactTooltipV3"').replace('arrowNavigable:', 'arrowKeyNavigable:');
  const result = Object.fromEntries(checkBundle(renamed, fingerprints).map(fp => [fp.key, fp]));
  assert.equal(result.Sy.ok, false);
  assert.ok(result.Sy.missing[0].hints.includes('CompactTooltipV3'));
  assert.equal(result.JC.ok, false);
  assert.equal(result.JC.level, 'core');
  assert.equal(result.HC.ok, true);
});

test('改名线索只在足够具体的标识符上给出', () => {
  assert.deepEqual(renameHints('pad:1,padding:2', 'pad:'), [], '过短的片段不猜');
  assert.deepEqual(renameHints('onRevertClick:1,onRestoreClicked:2', 'onRestoreClick:'), ['onRestoreClicked']);
});

test('--file 模式只做静态检查，不触碰运行中的客户端', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-compat-'));
  try {
    const file = join(dir, 'main.js');
    writeFileSync(file, fullBundle);
    const report = await runCheck({ file, home: join(dir, 'no-home') });
    assert.equal(report.source, 'file');
    assert.equal(report.health, null);
    assert.equal(report.page, null);
    assert.equal(report.ok, true);
    writeFileSync(file, fullBundle.replace('disableMobileSheet:', ''));
    assert.equal((await runCheck({ file })).ok, false, '核心指纹缺失要判为需要适配');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('直连读取 main.js 严格校验 127.0.0.1 地址、禁止重定向并拒绝 HTML 错误页', async () => {
  assert.equal(isLoopbackPageUrl('http://127.0.0.1:54447/c/abc'), true);
  assert.equal(isLoopbackPageUrl('http://127.0.0.1.example.com/c/abc'), false);
  assert.equal(isLoopbackPageUrl('file:///etc/passwd'), false);

  let called = false;
  assert.equal(await fetchMainBundleDirect('http://127.0.0.1.example.com/c/abc', async () => { called = true; }), '');
  assert.equal(called, false, '非 127.0.0.1 主机不应发起请求');

  const htmlResp = await fetchMainBundleDirect('http://127.0.0.1:54447/c/abc', async () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
    text: async () => '<!doctype html><html></html>'
  }));
  assert.equal(htmlResp, '', 'HTML 响应应拒绝并交由页面回退');

  const htmlBodyWithJsType = await fetchMainBundleDirect('http://127.0.0.1:54447/c/abc', async () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'application/javascript' }),
    text: async () => '  <!doctype html>'
  }));
  assert.equal(htmlBodyWithJsType, '', '以 < 开头的错误页正文应拒绝');

  let seenOpts = null;
  const okResp = await fetchMainBundleDirect('http://127.0.0.1:54447/c/abc', async (_url, opts) => {
    seenOpts = opts;
    return {
      ok: true,
      headers: new Headers({ 'content-type': 'application/javascript; charset=utf-8' }),
      text: async () => 'var x=1;'
    };
  });
  assert.equal(seenOpts?.redirect, 'error', '必须禁止自动重定向');
  assert.equal(okResp, 'var x=1;');
});
