// 兼容性体检：Antigravity 升级后先跑一遍，判断插件依赖的内部结构是否还在。
// 用法：node scripts/compat-check.mjs [--file main.js] [--json]
//   不带 --file 时通过调试端口从正在运行的客户端读取 main.js 与页面状态。
// 只读，不写任何文件；不打印 sidecar 令牌。开发自用，不随插件安装。
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runtimeRecords } from '../lib/runtime-control.mjs';
import { SUPPORTED_CLIENT_MIN, SUPPORTED_CLIENT_MAX, isClientSupported } from '../lib/native-compat.js';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const literal = /'((?:[^'\\]|\\.)*)'/g;
const includesArg = /(!?)[\w$.]*\.(?:includes|startsWith)\('((?:[^'\\]|\\.)*)'\)/g;

// 把谓词体按顶层 && 拆成合取项（跳过引号与正则字面量内的字符），遇到顶层逗号或多余右括号即结束。
function conjuncts(body) {
  const parts = [];
  let depth = 0, quote = '', start = 0, i = 0;
  for (; i < body.length; i++) {
    const c = body[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === '/' && /[(,=&|!]$/.test(body.slice(0, i).trimEnd())) { quote = '/'; continue; }
    if (c === '(') depth++;
    else if (c === ')') { if (depth === 0) break; depth--; }
    else if (c === ',' && depth === 0) break;
    else if (c === '&' && body[i + 1] === '&' && depth === 0) { parts.push(body.slice(start, i)); start = i + 2; i++; }
  }
  parts.push(body.slice(start, i));
  return parts.map(part => part.trim()).filter(Boolean);
}

// 从 native-bindings.js 的指纹谓词中提取必须出现的字符串片段。
// 取反条件忽略；`(a||b||c)` 视为任一满足；正则与长度条件无法静态判断，略过。
export function extractFingerprints(bindingsSource) {
  const lines = bindingsSource.split('\n');
  const tipLine = lines.find(line => line.includes('const tipName='));
  const tipNames = tipLine ? [...new Set([...tipLine.matchAll(literal)].map(m => m[1]))] : [];
  const out = [];
  for (const line of lines) {
    const head = line.match(/^\s*(find|soft|findOptional)\('([\w$]+)'(?:,'([^']*)')?,(.*)$/);
    if (!head) continue;
    const [, kind, key, feature = '', body] = head;
    const groups = [];
    const predicate = body.replace(/^\s*(?:\([\w$,]*\)|[\w$]+)\s*=>/, '');
    for (const part of conjuncts(predicate)) {
      if (part.startsWith('!')) continue;
      const tokens = [...part.matchAll(includesArg)].filter(m => !m[1]).map(m => m[2]);
      if (!tokens.length) continue;
      if (part.includes('||')) groups.push(tokens);
      else for (const token of tokens) groups.push([token]);
    }
    if (body.includes('tipName') && tipNames.length) groups.push(tipNames.map(name => `displayName="${name}"`));
    out.push({ key, feature, level: kind === 'find' ? 'core' : kind === 'soft' ? 'degradable' : 'optional', groups });
  }
  return out;
}

// 为缺失片段在 main.js 里找相近标识符，帮助判断是不是被改名。
export function renameHints(mainSource, token, limit = 3) {
  const core = token.replace(/^displayName="|"$/g, '').replace(/[:"=.?]+$/g, '').replace(/^[^\w$]+/, '');
  if (core.length < 5 || !/^[\w$-]+$/.test(core)) return [];
  const prefix = core.slice(0, Math.max(5, Math.ceil(core.length * 0.6)));
  const seen = new Set();
  for (const m of mainSource.matchAll(/[A-Za-z_$][\w$-]{4,}/g)) {
    const word = m[0];
    if (word !== core && (word.startsWith(prefix) || (word.length >= 6 && core.startsWith(word)))) seen.add(word);
    if (seen.size > 200) break;
  }
  return [...seen].sort((a, b) => Math.abs(a.length - core.length) - Math.abs(b.length - core.length) || a.localeCompare(b)).slice(0, limit);
}

export function checkBundle(mainSource, fingerprints) {
  return fingerprints.map(fp => {
    const missing = fp.groups.filter(group => !group.some(token => mainSource.includes(token)));
    return {
      key: fp.key, feature: fp.feature, level: fp.level, ok: missing.length === 0,
      missing: missing.map(group => ({ anyOf: group, hints: [...new Set(group.flatMap(token => renameHints(mainSource, token)))].slice(0, 3) }))
    };
  });
}

async function readHealth(home) {
  const records = runtimeRecords(join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-tools', 'runtime'));
  for (const record of records) {
    try {
      const response = await fetch(`http://127.0.0.1:${record.port}/health`, { headers: { authorization: `Bearer ${record.token}` }, signal: AbortSignal.timeout(3000) });
      const status = await response.json();
      if (status?.id === 'agy-tools') return status;
    } catch { /* 记录可能已过期，换下一条 */ }
  }
  return null;
}

export function isLoopbackPageUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export async function fetchMainBundleDirect(pageUrl, fetchImpl = fetch) {
  if (!isLoopbackPageUrl(pageUrl)) return '';
  try {
    const target = new URL('/main.js', pageUrl);
    if (!isLoopbackPageUrl(target.href)) return '';
    const response = await fetchImpl(target, { redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!response?.ok) return '';
    const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase();
    if (contentType && !contentType.includes('javascript') && !contentType.includes('ecmascript')) return '';
    const text = await response.text();
    if (!text || text.trimStart().startsWith('<')) return '';
    return text;
  } catch {
    return '';
  }
}

// 通过调试端口在页面里取 main.js 与插件自报的状态（锚点缺失以实际页面为准，testid 多为动态拼接，静态查不到）。
async function readPage(home) {
  const portFile = join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  if (!existsSync(portFile)) return { error: '未找到调试端口（Antigravity 未运行或未以调试端口启动）' };
  const port = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
  let list;
  try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(3000) })).json(); }
  catch (error) { return { error: `调试端口不可用：${error.message}` }; }
  const page = list.find(t => t.type === 'page' && isLoopbackPageUrl(t.url));
  if (!page) return { error: '没有找到 Antigravity 主窗口' };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  try {
    await new Promise((resolveOpen, rejectOpen) => { ws.onopen = resolveOpen; ws.onerror = () => rejectOpen(new Error('调试连接失败')); });
    let id = 0;
    const pending = new Map();
    ws.onmessage = event => { const msg = JSON.parse(event.data); pending.get(msg.id)?.(msg); pending.delete(msg.id); };
    const evaluate = expression => new Promise((resolveEval, rejectEval) => {
      const i = ++id;
      const timer = setTimeout(() => { pending.delete(i); rejectEval(new Error('页面求值超时')); }, 15000);
      pending.set(i, msg => { clearTimeout(timer); resolveEval(msg.result?.result?.value); });
      ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
    });
    const status = await evaluate('JSON.stringify(globalThis.__agyPowertools?.status??null)');
    const ua = await evaluate('navigator.userAgent');
    let main = await fetchMainBundleDirect(page.url);
    if (!main) main = await evaluate(`fetch('/main.js').then(r=>r.ok?r.text():'')`);
    return { status: status ? JSON.parse(status) : null, clientVersion: String(ua || '').match(/Antigravity\/([0-9.]+)/)?.[1] || '', main: main || '' };
  } catch (error) {
    return { error: error.message };
  } finally {
    ws.close();
  }
}

export async function runCheck({ home = homedir(), file, bindingsSource = readFileSync(join(repoRoot, 'lib', 'native-bindings.js'), 'utf8') } = {}) {
  const health = file ? null : await readHealth(home);
  const page = file ? null : await readPage(home);
  const main = file ? readFileSync(file, 'utf8') : page?.main || '';
  const clientVersion = page?.clientVersion || health?.clientVersion || '';
  const fingerprints = main ? checkBundle(main, extractFingerprints(bindingsSource)) : [];
  const report = {
    source: file ? 'file' : 'live',
    clientVersion,
    gate: clientVersion ? { range: `${SUPPORTED_CLIENT_MIN} – ${SUPPORTED_CLIENT_MAX}`, supported: isClientSupported(clientVersion) } : null,
    health: health ? { version: health.version, healthy: health.healthy, compatibilityError: health.compatibilityError || '', clientWarning: health.clientWarning || '', degraded: [...new Set((health.windows || []).flatMap(w => (w.degraded || []).map(d => d.feature)))] } : null,
    page: page ? (page.error ? { error: page.error } : { anchorsMissing: page.status?.anchors || [], error: page.status?.error || '' }) : null,
    bundle: main ? { size: main.length, fingerprints } : null
  };
  report.ok = Boolean(report.bundle) && fingerprints.every(fp => fp.ok || fp.level !== 'core') && (Boolean(file) || report.health?.healthy === true);
  return report;
}

export function printReport(report) {
  const line = (label, value) => console.log(`${label.padEnd(8, '　')}${value}`);
  console.log('agy-tools 兼容性体检\n');
  line('客户端', report.clientVersion || '未知');
  if (report.gate) line('版本门禁', report.gate.supported ? `在已验证范围 ${report.gate.range} 内` : `不在已验证范围 ${report.gate.range} 内（软门禁：核心组件齐全即按兼容模式运行）`);
  if (report.health) {
    line('插件', `${report.health.version} ${report.health.healthy ? '运行正常' : '未就绪'}`);
    if (report.health.compatibilityError) line('兼容错误', report.health.compatibilityError);
    if (report.health.clientWarning) line('提示', report.health.clientWarning);
    if (report.health.degraded.length) line('已降级', report.health.degraded.join('、'));
  } else if (report.source === 'live') line('插件', '未读到运行状态（sidecar 未运行？）');
  if (report.page?.error) line('页面', report.page.error);
  else if (report.page) line('页面锚点', report.page.anchorsMissing.length ? `缺失 ${report.page.anchorsMissing.join('、')}` : '齐全');
  if (!report.bundle) { console.log('\n未能读取 main.js，跳过静态指纹检查。可用 --file 指定文件。'); return; }
  const bad = report.bundle.fingerprints.filter(fp => !fp.ok);
  const tag = { core: '核心', degradable: '可降级', optional: '可选' };
  line('静态指纹', `${report.bundle.fingerprints.length - bad.length}/${report.bundle.fingerprints.length} 通过`);
  for (const fp of bad) {
    console.log(`  ✗ ${fp.key}［${tag[fp.level]}${fp.feature ? `·${fp.feature}` : ''}］`);
    for (const miss of fp.missing) console.log(`      缺少 ${miss.anyOf.join(' 或 ')}${miss.hints.length ? `，相近：${miss.hints.join('、')}` : ''}`);
  }
  const degradable = bad.filter(fp => fp.level === 'degradable').length;
  console.log(`\n结论：${report.ok ? '可用' : '需要适配'}${bad.some(fp => fp.level === 'core') ? '（核心组件指纹缺失，界面增强会整体停用）' : degradable ? `（${degradable} 项将使用替代件降级）` : ''}`);
  console.log('说明：静态指纹只检查必要片段是否存在，通过不代表一定唯一匹配；以插件实际运行状态为准。');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const fileIndex = args.indexOf('--file');
  try {
    const report = await runCheck({ file: fileIndex >= 0 ? args[fileIndex + 1] : undefined });
    if (args.includes('--json')) console.log(JSON.stringify(report, null, 2));
    else printReport(report);
    process.exitCode = report.ok ? 0 : 1;
  } catch (error) {
    console.error('体检失败：' + error.message);
    process.exitCode = 2;
  }
}
