import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createCustomCssTheme, listCustomCssThemes, saveThemeCss } from '../lib/custom-css-themes.mjs';
import { getWebdavMessages, SUPPORTED_LANGUAGES } from '../lib/locales/index.mjs';
import { createSettingsStore, DEFAULT_SETTINGS, exportSettingsPayload, NON_PORTABLE_SETTING_KEYS, WEBDAV_DEFAULTS } from '../lib/settings.mjs';
import { SNAPSHOT_MAX_BYTES } from '../lib/webdav-client.mjs';
import { createWebdavKeyring } from '../lib/webdav-keyring.mjs';
import { decodeWebdavSnapshot, encodeWebdavSnapshot, portableSettings, scanWebdavText } from '../lib/webdav-snapshot.mjs';
import { createWebdavSync } from '../lib/webdav-sync.mjs';

const origin = 'http://localhost:8080';
const nextOrigin = 'https://next.example';
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const store = (path, value) => writeFileSync(path, JSON.stringify(value));

function fixture(t, { prefs = {}, accountWrite } = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-webdav-test-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const settings = createSettingsStore(dataDir);
  settings.set({ updateChannel: 'beta', webdavEnabled: true, webdavUrl: origin, webdavUsername: 'webdav-user', ...prefs });
  // 多账号功能已移除，这里只用最小桩提供 WebDAV 账号元数据区段所需的读写接口。
  const accountFile = join(dataDir, 'accounts.json');
  const accounts = {
    readSyncMetadata: () => { try { return JSON.parse(readFileSync(accountFile, 'utf8')).accounts || []; } catch { return []; } },
    writeSyncMetadata: accountWrite || (() => {})
  };
  const calls = [];
  const passwords = new Map();
  const failures = new Set();
  const keyring = {};
  for (const op of ['read', 'write', 'delete']) keyring[op] = (address, value) => {
    calls.push([op, address]);
    if (failures.has(op)) throw new Error(`secret store ${op} failure`);
    if (op === 'read') return passwords.get(address) || '';
    if (op === 'write') passwords.set(address, value);
    if (op === 'delete' && !failures.has('silent-delete')) passwords.delete(address);
  };
  const puts = new Map();
  const network = [];
  const fetchImpl = async (url, init) => {
    network.push([url.href, init.method]);
    if (init.method === 'MKCOL') return new Response(null, { status: 405 });
    const basename = url.pathname.split('/').at(-1);
    if (init.method === 'PUT') {
      assert.equal(init.headers['If-None-Match'], '*');
      if (puts.has(basename)) return new Response(null, { status: 412 });
      puts.set(basename, init.body);
      return new Response(null, { status: 201 });
    }
    if (init.method === 'GET') return new Response(puts.get(basename) || '', { status: puts.has(basename) ? 200 : 404 });
    const rows = [...puts].map(([file, body]) => `<d:response><d:href>${url.pathname}${file}</d:href><d:propstat><d:prop><d:getcontentlength>${body.length}</d:getcontentlength></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`);
    return new Response(`<d:multistatus xmlns:d="DAV:">${rows.join('')}</d:multistatus>`, { status: 207 });
  };
  let time = 100;
  const service = createWebdavSync({ dataDir, settings, accounts, keyring, device: 'Office PC', fetchImpl, now: () => time });
  const publish = content => {
    const { bytes, fingerprint } = encodeWebdavSnapshot(content);
    const file = `agy-v1-${fingerprint}-other.json.gz`;
    puts.set(file, bytes);
    return file;
  };
  const preview = async (file, owner) => {
    await service.dispatch('list');
    return service.dispatch('preview', { file }, owner);
  };
  return { dataDir, settings, accounts, service, calls, failures, passwords, puts, network, publish, preview, advance: ms => { time += ms; } };
}

const remoteSettings = { settings: { compact: false } };
const reject = (promise, code) => assert.rejects(promise, { code });

test('disabled and stable status and operations perform zero local, credential and network I/O', async () => {
  for (const [webdavEnabled, updateChannel] of [[false, 'beta'], [true, 'stable']]) {
    const unexpected = () => { throw new Error('I/O attempted'); };
    const service = createWebdavSync({
      dataDir: 'unused', device: 'test',
      settings: { peek: () => ({ enabled: true, webdavEnabled, updateChannel }), get: unexpected },
      keyring: { read: unexpected }, accounts: { readSyncMetadata: unexpected }, fetchImpl: unexpected
    });
    assert.deepEqual(await service.dispatch('status'), { enabled: false, passwordSaved: false });
    for (const action of ['list', 'test', 'upload', 'preview', 'apply', 'password']) await reject(service.dispatch(action), 'webdavDisabled');
  }
  assert.equal(DEFAULT_SETTINGS.webdavEnabled, false);
});

test('credential presence coalesces and survives same-origin configuration saves', async t => {
  const { service, calls, passwords } = fixture(t);
  passwords.set(origin, 'local-password');
  const first = service.dispatch('status');
  const second = service.dispatch('status');
  assert.equal(second, first);
  assert.deepEqual(await first, { enabled: true, passwordSaved: true });
  await service.configure({ webdavUrl: origin + '/dav', webdavUsername: 'updated', webdavRemoteDir: 'snapshots', webdavSyncThemes: false });
  assert.deepEqual(await service.dispatch('status'), { enabled: true, passwordSaved: true });
  assert.deepEqual(calls, [['read', origin]]);
  await service.configure({ webdavUrl: nextOrigin });
  assert.deepEqual(await service.dispatch('status'), { enabled: true, passwordSaved: false });
  assert.equal(passwords.has(origin), false);
});

test('keyring write, delete and verification failures surface with unchanged origin and no leaked credentials', async t => {
  const { service, settings, calls, failures, passwords, publish, preview } = fixture(t);
  failures.add('write');
  await reject(service.dispatch('password', { password: 'local-password' }), 'webdavKeyring');
  failures.delete('write');
  assert.deepEqual(await service.dispatch('password', { password: 'local-password' }), { passwordSaved: true });
  assert.deepEqual(await service.dispatch('status'), { enabled: true, passwordSaved: true });
  assert(!JSON.stringify(settings.get()).includes('local-password'));
  const file = publish(remoteSettings);
  const { previewToken } = await preview(file);
  failures.add('delete');
  await reject(service.dispatch('password', { clear: true }), 'webdavKeyring');
  await reject(service.configure({ webdavUrl: nextOrigin }), 'webdavKeyring');
  assert.equal(settings.get().webdavUrl, origin);
  failures.delete('delete');
  failures.add('silent-delete');
  await reject(service.configure({ webdavUrl: nextOrigin }), 'webdavKeyring');
  failures.delete('silent-delete');
  await service.configure({ webdavUrl: 'http://LOCALHOST:8080/dav' });
  assert.equal(calls.filter(([op]) => op === 'delete').length, 3);
  const fresh = await preview(file);
  await service.configure({ webdavUrl: nextOrigin });
  assert.equal(passwords.has(origin), false);
  assert.deepEqual(await service.dispatch('status'), { enabled: true, passwordSaved: false });
  for (const token of [previewToken, fresh.previewToken]) await reject(service.dispatch('apply', { file, mode: 'merge', previewToken: token }), 'webdavStale');
  assert(calls.every(([, address]) => [origin, nextOrigin].includes(address)));
});

test('portable allowlist rejects nested values and never exports WebDAV, proxy, paths or AI keys', () => {
  const raw = { ...DEFAULT_SETTINGS, webdavUrl: origin, customFont: '/local/fonts', proxyUrl: 'http://account:private@proxy:8000', syncDir: '/private/data', apiKey: 'sk-super-secret', nested: { password: 'secret' }, updateChannel: 'beta' };
  const portable = portableSettings(raw);
  for (const key of ['customFont', 'proxyUrl', 'syncDir', 'apiKey', 'nested', 'updateChannel', ...Object.keys(WEBDAV_DEFAULTS)]) assert(!Object.hasOwn(portable, key), key);
  for (const key of Object.keys(WEBDAV_DEFAULTS)) {
    assert(NON_PORTABLE_SETTING_KEYS.has(key));
    assert(!Object.hasOwn(exportSettingsPayload(raw).settings, key));
  }
  assert.throws(() => portableSettings({ compact: { value: true } }, { strict: true }), { code: 'webdavSnapshot' });
  assert.throws(() => portableSettings({ proxyEnabled: true }, { strict: true }), { code: 'webdavSnapshot' });
  assert.throws(() => portableSettings({ composerWorkingBeamThickness: 10 }, { strict: true }), { code: 'webdavSnapshot' });
  assert.equal(portableSettings({ composerWorkingBeamThickness: 60 }, { strict: true }).composerWorkingBeamThickness, 60);
  assert.equal(portable.compact, DEFAULT_SETTINGS.compact);
});

test('possible leaked credentials abort snapshot upload before contacting the server', async t => {
  const { service, dataDir, network } = fixture(t);
  for (const token of ['sk-proj-abcd1234', 'AIza123456789012', 'ya29.abcdefghi', 'ghp_abcdefgh1234', 'Bearer abcdefg', '-----BEGIN OPENSSH PRIVATE KEY-----']) {
    assert.throws(() => scanWebdavText(token), { code: 'webdavSecret' });
  }
  saveThemeCss(dataDir, 'default', '/* sk-proj-abcd1234 */');
  await reject(service.dispatch('upload'), 'webdavSecret');
  saveThemeCss(dataDir, 'default', '');
  store(join(dataDir, 'custom-i18n.json'), { en: { Hint: 'Bearer abcd12345' } });
  await reject(service.dispatch('upload'), 'webdavSecret');
  store(join(dataDir, 'custom-i18n.json'), {});
  assert.deepEqual(network, []);
});

test('preview tokens are bound to caller, file, mode, uploaded bytes and current local revision', async t => {
  const { service, dataDir, puts, settings, publish, preview, advance } = fixture(t);
  const file = publish(remoteSettings);
  const otherFile = publish({ settings: { compact: true } });
  const apply = (token, extra = {}, owner = 'owner') => service.dispatch('apply', { file, previewToken: token, mode: 'merge', ...extra }, owner);
  await reject(apply(undefined), 'webdavStale');
  const { previewToken } = await preview(file, 'owner');
  await reject(apply(previewToken, { file: otherFile }), 'webdavStale');
  await reject(apply(previewToken, { mode: 'unreviewed' }), 'webdavStale');
  await reject(apply(previewToken, {}, 'other-window'), 'webdavStale');
  settings.set({ compact: false });
  await reject(apply(previewToken), 'webdavStale');
  settings.set({ compact: true });
  const expired = await preview(file, 'owner');
  advance(300001);
  await reject(apply(expired.previewToken), 'webdavStale');
  const mutated = await preview(file, 'owner');
  const bytes = puts.get(file);
  puts.set(file, gzipSync(gunzipSync(bytes), { level: 1 }));
  await reject(apply(mutated.previewToken), 'webdavStale');
  puts.set(file, bytes);
  assert.equal(existsSync(join(dataDir, 'webdav-backups')), false);
  const fresh = await preview(file, 'owner');
  const outcomes = await Promise.allSettled([apply(fresh.previewToken), apply(fresh.previewToken)]);
  assert.equal(outcomes[0].status, 'fulfilled');
  assert.equal(outcomes[1].reason.code, 'webdavStale');
  assert.equal(readdirSync(join(dataDir, 'webdav-backups')).length, 1);
});

test('restore validates phase, size and non-secret schema before preview', () => {
  const { fingerprint } = encodeWebdavSnapshot(remoteSettings);
  const decode = body => decodeWebdavSnapshot(gzipSync(JSON.stringify(body)), fingerprint);
  const base = { schemaVersion: 1, phase: 1, containsSecrets: false, content: remoteSettings };
  assert.deepEqual(decode(base), remoteSettings);
  assert.throws(() => decode({ ...base, phase: 2 }), { code: 'webdavSnapshot' });
  assert.throws(() => decode({ ...base, containsSecrets: true }), { code: 'webdavSnapshot' });
  assert.throws(() => decode({ ...base, content: { settings: { proxyUrl: 'http://u:p@proxy' } } }), { code: 'webdavSnapshot' });
  assert.throws(() => decode({ ...base, content: { css: { custom: '/* ghp_abcdefghijkl */', themes: [] } } }), { code: 'webdavSecret' });
  assert.throws(() => decodeWebdavSnapshot(gzipSync(Buffer.alloc(SNAPSHOT_MAX_BYTES + 1)), fingerprint), { code: 'webdavLimit' });
});

test('all supported locales cover every WebDAV label and error without forbidden dots', () => {
  const keys = Object.keys(getWebdavMessages('en')).sort();
  assert.equal(SUPPORTED_LANGUAGES.length, 13);
  for (const language of SUPPORTED_LANGUAGES) {
    const messages = getWebdavMessages(language);
    assert.deepEqual(Object.keys(messages).sort(), keys, language);
    for (const [key, value] of Object.entries(messages)) assert(typeof value === 'string' && value.length && !/[\u00B7\u2022\u2027\u30FB]/u.test(value), `${language}/${key}`);
    if (language !== 'en') assert.notEqual(messages.upload, getWebdavMessages('en').upload, language);
  }
});

test('Issue #470: localizeHostUi round-trips through WebDAV portable settings, strict snapshots, merge/replace, and legacy snapshots', async t => {
  const portable = portableSettings({ ...DEFAULT_SETTINGS, language: 'fr', localizeHostUi: false });
  assert.equal(portable.language, 'fr');
  assert.equal(portable.localizeHostUi, false);
  assert.deepEqual(portableSettings({ language: 'fr', localizeHostUi: false }, { strict: true }), { language: 'fr', localizeHostUi: false });
  assert.throws(() => portableSettings({ localizeHostUi: 'false' }, { strict: true }), { code: 'webdavSnapshot' });

  const { service, settings, puts, publish, preview } = fixture(t);
  settings.set({ language: 'fr', localizeHostUi: false });
  assert.deepEqual(await service.dispatch('upload'), { duplicate: false });
  const [[uploadedFile]] = puts;

  settings.set({ language: 'zh-CN', localizeHostUi: true });
  const review = await preview(uploadedFile);
  assert(review.modes.merge.diff.settings.includes('localizeHostUi'));
  assert(review.modes.replace.diff.settings.includes('localizeHostUi'));
  const applied = await service.dispatch('apply', { file: uploadedFile, previewToken: review.previewToken, mode: 'merge' });
  assert.equal(applied.restored, true);
  assert.equal(settings.get().language, 'fr');
  assert.equal(settings.get().localizeHostUi, false);

  // Legacy snapshot omitting localizeHostUi remains valid and merges without failing
  const legacyFile = publish({ settings: { compact: false } });
  const legacyPreview = await preview(legacyFile);
  const legacyApplied = await service.dispatch('apply', { file: legacyFile, previewToken: legacyPreview.previewToken, mode: 'merge' });
  assert.equal(legacyApplied.restored, true);
  assert.equal(settings.get().compact, false);
  assert.equal(settings.get().localizeHostUi, false);
});
