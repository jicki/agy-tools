import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const script = new URL('../scripts/statusline-zh.sh', import.meta.url).pathname;
const hasJq = spawnSync('jq', ['--version']).status === 0;
const strip = value => value.replace(/\x1b\[[0-9;]*m/g, '');

function run(input, home) {
  const result = spawnSync('bash', [script], { input, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, TZ: 'Asia/Shanghai' }, timeout: 10000 });
  return { status: result.status, out: strip(result.stdout), err: result.stderr };
}

test('CLI 状态栏按「会话 → 上下文 → 速度 → 5 小时 → 每周」输出，进度条表示剩余', { skip: !hasJq && '本机未安装 jq' }, () => {
  const home = mkdtempSync(join(tmpdir(), 'agy-statusline-'));
  try {
    mkdirSync(join(home, '.gemini', 'antigravity-cli'), { recursive: true });
    const payload = {
      conversation_id: 'c-123', agent_state: 'working', model: { display_name: 'Gemini 4 Neon (High)' },
      workspace: { project_dir: '/tmp/demo' },
      context_window: { context_window_size: 475000, used_percentage: 66.8, total_input_tokens: 3171330, total_output_tokens: 120500 },
      quota: { 'gemini-5h': { remaining_fraction: 0.72, reset_in_seconds: 17100 }, 'gemini-weekly': { remaining_fraction: 0.15, reset_in_seconds: 302400 } },
      terminal_width: 100
    };
    const { status, out, err } = run(JSON.stringify(payload), home);
    assert.equal(status, 0, err);
    const rows = ['会话', '上下文', '速度', '5 小时', '每周'].map(label => out.split('\n').findIndex(line => line.startsWith(label)));
    assert.ok(rows.every(i => i >= 0), out);
    assert.deepEqual(rows, [...rows].sort((a, b) => a - b), '行顺序固定');
    assert.match(out, /上下文\s+━+\s+剩余 33\.2% 已用 ≈317,300 \/ 475,000/);
    assert.match(out, /5 小时\s+━+\s+剩余 72\.0% 4小时45分钟后重置/);
    assert.match(out, /每周\s+━+\s+剩余 15\.0% \d{1,2}月\d{1,2}日 \d{2}:\d{2} 重置/);
    // 速率缓存只落在自己的目录，且仅本人可读
    const cacheDir = join(home, '.gemini', 'antigravity-cli');
    for (const name of readdirSync(cacheDir)) assert.equal(statSync(join(cacheDir, name)).mode & 0o077, 0, name);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('CLI 状态栏遇到异常输入不报错退出', { skip: !hasJq && '本机未安装 jq' }, () => {
  const home = mkdtempSync(join(tmpdir(), 'agy-statusline-'));
  try {
    const bad = run('not json', home);
    assert.equal(bad.status, 0);
    assert.equal(bad.out.trim(), 'AGY | 状态数据暂不可用');
    const empty = run('{}', home);
    assert.equal(empty.status, 0);
    assert.match(empty.out, /上下文.*暂无数据/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
