import { chmodSync, mkdirSync, promises as fsp, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const SLEEP_BUFFER = new Int32Array(new SharedArrayBuffer(4));

export function syncWaitMs(ms) {
  if (!(ms > 0)) return;
  try {
    Atomics.wait(SLEEP_BUFFER, 0, 0, ms);
  } catch {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      // Fallback wait when Atomics.wait is unavailable.
    }
  }
}

export function atomicWriteFile(filePath, content, { encoding = 'utf8', mode, dirMode } = {}) {
  const dir = dirname(filePath);
  mkdirSync(dir, dirMode != null ? { recursive: true, mode: dirMode } : { recursive: true });
  const temp = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  let renamed = false;
  try {
    const isBinary = Buffer.isBuffer(content) || ArrayBuffer.isView(content);
    const writeOpts = {
      flag: 'wx',
      ...(isBinary ? {} : { encoding }),
      ...(mode != null ? { mode } : {})
    };
    writeFileSync(temp, content, writeOpts);
    if (mode != null) {
      try { chmodSync(temp, mode); } catch {}
    }
    renameSync(temp, filePath);
    renamed = true;
    if (mode != null) {
      try { chmodSync(filePath, mode); } catch {}
    }
  } finally {
    if (!renamed) {
      try { unlinkSync(temp); } catch {}
    }
  }
}

// 取消检查放在 chmod 前后：调用方在写入期间被新一轮写入取代时，不应再覆盖目标文件。
export async function atomicRenameAsync(tempPath, targetPath, {
  shouldAbort = null,
  renameFn = fsp.rename,
  chmodFn = fsp.chmod,
  mode
} = {}) {
  if (shouldAbort?.()) return { renamed: false, aborted: true };
  if (mode != null) {
    try { await chmodFn(tempPath, mode); } catch {}
    if (shouldAbort?.()) return { renamed: false, aborted: true };
  }
  await renameFn(tempPath, targetPath);
  return { renamed: true, aborted: false };
}

export function atomicWriteJson(filePath, data, opts = {}) {
  const { pretty = true, ...writeOpts } = opts || {};
  const serialized = (pretty === false ? JSON.stringify(data) : JSON.stringify(data, null, 2)) + '\n';
  return atomicWriteFile(filePath, serialized, { encoding: 'utf8', ...writeOpts });
}
