import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  AUTO_COLLAPSE_MCP_MODES,
  AUTO_SWITCH_QUOTA_GROUPS,
  COMPOSER_INDICATOR_TONES,
  createSettingsStore,
  DEFAULT_SETTINGS,
  detectSystemLanguage,
  exportSettingsPayload,
  EXTERNAL_PERMISSIONS,
  EXTERNAL_WORKER_EFFORTS,
  NON_PORTABLE_SETTING_KEYS,
  resolveHostUiLanguage,
  resolveTranslateTargetLang,
  sanitizeImportedSettings,
  SETTINGS_EXPORT_FORMAT,
  SETTINGS_EXPORT_SCHEMA_VERSION,
  SETTINGS_IMPORT_MAX_BYTES,
  SUPPORTED_LANGUAGES,
  THINKING_DISPLAY_MODES,
  THINKING_TRANSLATE_ENGINES,
  THINKING_TRIGGER_MODES,
  TOKEN_UNITS
} from '../lib/settings.mjs';
import { startNativeIntegration } from '../lib/native-host.mjs';

test('local HTML preview is opt-in and portable', t => {
  const directory = mkdtempSync(join(tmpdir(), 'agy-html-settings-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const settings = createSettingsStore(directory);
  assert.equal(DEFAULT_SETTINGS.localHtmlPreview, false);
  assert.equal(settings.get().localHtmlPreview, false);
  assert.throws(() => settings.set({ localHtmlPreview: 'true' }), /设置/);
  settings.set({ localHtmlPreview: true });
  assert.equal(createSettingsStore(directory).get().localHtmlPreview, true);
  const exported = exportSettingsPayload(settings.get());
  assert.equal(exported.settings.localHtmlPreview, true);
  assert.equal(sanitizeImportedSettings(exported).patch.localHtmlPreview, true);
  assert.equal(settings.reset().localHtmlPreview, false);
});

test('settings persist, merge safely, and reject unknown options without changing saved data', () => {
  const directory = mkdtempSync(join(tmpdir(), 'agy-settings-'));
  try {
    const store = createSettingsStore(directory);
    assert.deepEqual(store.get(), DEFAULT_SETTINGS);
    store.set({ customFont: '  Maple Mono NF CN  ' });
    assert.equal(createSettingsStore(directory).get().customFont, 'Maple Mono NF CN');
    for (const weight of [300,400,500,600,700,0]) {
      store.set({customFontWeight:weight});
      assert.equal(createSettingsStore(directory).get().customFontWeight,weight);
    }
    for (const weight of ['400',200,null,true]) assert.throws(()=>store.set({customFontWeight:weight}));
    const fontBefore = readFileSync(join(directory, 'settings.json'), 'utf8');
    for (const customFont of [null, true, 123, 'x'.repeat(129), 'Maple\nMono', 'Maple\u0000Mono', ...[';', '{', '}', '\\', '<', '>', '\u0085'].map(c => 'Font' + c)]) {
      assert.throws(() => store.set({ customFont }), /设置/);
      assert.equal(readFileSync(join(directory, 'settings.json'), 'utf8'), fontBefore);
    }
    store.set({ customFont: '' });
    assert.equal(store.get().customFont, '');
    store.set({ compact: false, timing: false });
    assert.equal(createSettingsStore(directory).get().compact, false);
    assert.equal(store.get().overviewQuota, false);
    assert.equal(store.get().overviewCodexQuota, false);
    store.set({ overviewCodexQuota: true });
    assert.equal(store.get().overviewQuota, false);
    assert.equal(sanitizeImportedSettings(exportSettingsPayload(store.get())).patch.overviewCodexQuota, true);
    assert.throws(() => store.set({ overviewCodexQuota: 'true' }), /设置选项无效/);
    assert.equal(DEFAULT_SETTINGS.pinOverview, false);
    assert.equal(store.get().pinOverview, false);
    store.set({ pinOverview: true });
    assert.equal(createSettingsStore(directory).get().pinOverview, true);
    store.set({ pinOverview: false });
    assert.equal(store.get().pinOverview, false);
    assert.equal(store.get().titlebarQuickPanel, false);
    store.set({ titlebarQuickPanel: true });
    assert.equal(store.get().titlebarQuickPanel, true);
    store.set({ titlebarQuickPanel: false });
    assert.equal(store.get().composerIndicatorTone, 'semantic');
    assert.equal(store.get().composerIndicatorCompact, false);
    assert.equal(store.get().composerQuota, false);
    assert.equal(store.get().composerQuotaWindow, 'auto');
    assert.deepEqual([...COMPOSER_INDICATOR_TONES], ['semantic', 'muted']);
    store.set({ overviewQuota: true, composerQuota: true, composerQuotaWindow: 'weekly', composerIndicatorTone: 'muted', composerIndicatorCompact: true });
    assert.equal(store.get().overviewQuota, true);
    assert.equal(store.get().composerQuota, true);
    assert.equal(store.get().composerQuotaWindow, 'weekly');
    assert.equal(store.get().composerIndicatorTone, 'muted');
    assert.equal(store.get().composerIndicatorCompact, true);
    store.set({ composerQuotaWindow: '5h' });
    assert.equal(store.get().composerQuotaWindow, '5h');
    store.set({ composerQuotaWindow: 'both' });
    assert.equal(store.get().composerQuotaWindow, 'both');
    store.set({ overviewQuota: false, composerQuota: false, composerQuotaWindow: 'auto', composerIndicatorTone: 'semantic', composerIndicatorCompact: false });
    assert.equal(store.get().messageEdit, true);
    assert.equal(store.get().fileContextMenu, true);
    assert.equal(store.get().macAutoRelaunch, true);
    store.set({ macAutoRelaunch: false });
    assert.equal(store.get().macAutoRelaunch, false);
    store.set({ macAutoRelaunch: true });
    assert.equal(store.get().sshCommandPaste, true);
    store.set({ sshCommandPaste: false });
    assert.equal(store.get().sshCommandPaste, false);
    store.set({ sshCommandPaste: true });
    assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'sessionSearch'), false);
    assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'externalNativeWakeup'), false);
    assert.equal(DEFAULT_SETTINGS.turnMeta, false);
    assert.equal(store.get().turnMeta, false);
    store.set({ turnMeta: false }); assert.equal(store.get().turnMeta, false);
    store.set({ turnMeta: true }); assert.equal(store.get().turnMeta, true);
    assert.equal(store.get().multiAccount, false);
    assert.equal(store.get().accountSwitcher, true);
    assert.equal(store.get().accountViewMode, 'list');
    assert.equal(store.get().accountQuotaWindow, '5h');
    assert.equal(store.get().hideClaudeQuota, false);
    assert.equal(store.get().autoSwitchAccount, false);
    store.set({ multiAccount: true, accountSwitcher: false, accountViewMode: 'card', accountQuotaWindow: 'weekly', hideClaudeQuota: true, autoSwitchAccount: true });
    assert.equal(store.get().multiAccount, true);
    assert.equal(store.get().accountSwitcher, false);
    assert.equal(store.get().accountViewMode, 'card');
    assert.equal(store.get().accountQuotaWindow, 'weekly');
    assert.equal(store.get().hideClaudeQuota, true);
    assert.equal(store.get().autoSwitchAccount, true);
    store.set({ multiAccount: false, accountSwitcher: true, accountViewMode: 'list', accountQuotaWindow: '5h', hideClaudeQuota: false, autoSwitchAccount: false });
    assert.equal(store.get().sidebarProjectLimit, 0);
    store.set({ sidebarProjectLimit: 3 }); assert.equal(store.get().sidebarProjectLimit, 3);
    store.set({ sidebarProjectLimit: -1 }); assert.equal(store.get().sidebarProjectLimit, -1);
    store.set({ sidebarProjectLimit: 0 });
    assert.equal(DEFAULT_SETTINGS.overviewRange, 'weeklyQuota');
    assert.equal(store.get().overviewRange, 'weeklyQuota');
    store.set({ overviewRange: '24h' }); assert.equal(store.get().overviewRange, '24h');
    store.set({ overviewRange: 'today' }); assert.equal(store.get().overviewRange, 'today');
    store.set({ overviewRange: 'weeklyQuota' }); assert.equal(store.get().overviewRange, 'weeklyQuota');
    assert.deepEqual([...TOKEN_UNITS], ['compact', 'zh']);
    assert.equal(DEFAULT_SETTINGS.tokenUnit, 'compact');
    assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'currency'), false);
    assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'pricingMode'), false);
    assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'cnyRate'), false);
    store.set({ tokenUnit: 'zh' });
    assert.equal(store.get().tokenUnit, 'zh');
    // Legacy settings.json containing removed keys (cnyRate, currency, pricingMode, sessionSearch, externalNativeWakeup) loads cleanly,
    // and legacy includeT3Acp/includeOrcaAcp without includeExternalAcp auto-migrates includeExternalAcp to true.
    writeFileSync(join(directory, 'settings.json'), JSON.stringify({ ...store.get(), cnyRate: 7.2, currency: 'CNY', pricingMode: 'promo', sessionSearch: false, externalNativeWakeup: false }, null, 2));
    const legacyLoaded = store.get();
    assert.equal(Object.hasOwn(legacyLoaded, 'currency'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'pricingMode'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'cnyRate'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'sessionSearch'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'externalNativeWakeup'), false);
    const { includeExternalAcp: _omitExtAcp, ...legacyAcpRaw } = { ...store.get(), includeT3Acp: true };
    writeFileSync(join(directory, 'settings.json'), JSON.stringify(legacyAcpRaw, null, 2));
    assert.equal(store.get().includeExternalAcp, true);
    store.set({ includeExternalAcp: false, includeT3Acp: false, includeOrcaAcp: false });
    assert.equal(store.get().includeExternalAcp, false);
    store.set({ tokenUnit: 'compact' });
    store.set({ enabled: false }); assert.equal(store.get().enabled, false);
    assert.equal(DEFAULT_SETTINGS.contextLimit, 0);
    store.set({language:'en',contextLimit:1000000});assert.equal(store.get().contextLimit,1000000);assert.equal(store.get().language,'en');
    store.set({contextLimit:256000});assert.equal(store.get().contextLimit,256000);
    store.set({contextLimit:0});assert.equal(store.get().contextLimit,0);
    const before = readFileSync(join(directory, 'settings.json'), 'utf8');
    for (const value of [{ compact: 'false' }, { pinOverview: 'yes' }, { pinOverview: 1 }, { turnMeta: 'yes' }, { composerQuotaWindow: '1d' }, { composerQuotaWindow: true }, { composerIndicatorTone: 'mono' }, { composerIndicatorCompact: 'yes' }, { composerQuota: 1 }, { unknown: true }, { toString: false }, {language:'invalid'}, {overviewRange:'custom'}, {overviewRange:'invalid'}, {pricingMode:'batch'}, {pricingMode:true}, {tokenUnit:'metric'}, {tokenUnit:1}, {currency:'ZZZ'}, {currency:'cny'}, {cnyRate:7.2}, {accountViewMode:'grid'}, {accountQuotaWindow:'1h'}, {hideClaudeQuota:'yes'}, {proxyUrl:'ftp://127.0.0.1:21'}, {proxyUrl:'http://127.0.0.1:7897;calc'}, {proxyBypass:'localhost"bad'}, {contextLimit:999999}, []]) assert.throws(() => store.set(value), /设置/);
    assert.equal(readFileSync(join(directory, 'settings.json'), 'utf8'), before);
    store.set(DEFAULT_SETTINGS); assert.deepEqual(store.get(), DEFAULT_SETTINGS);
    store.set({ compact: false, language: DEFAULT_SETTINGS.language === 'en' ? 'zh-CN' : 'en' });
    assert.deepEqual(store.reset(), DEFAULT_SETTINGS);
    assert.deepEqual(store.get(), DEFAULT_SETTINGS);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('detectSystemLanguage selects zh-CN, zh-TW, or en across BCP-47 and POSIX underscore locales (Issue #69)', () => {
  assert.equal(detectSystemLanguage({ locale: 'zh-CN', env: {} }), 'zh-CN');
  assert.equal(detectSystemLanguage({ locale: 'zh-Hans-SG', env: {} }), 'zh-CN');
  assert.equal(detectSystemLanguage({ locale: 'zh-TW', env: {} }), 'zh-TW');
  assert.equal(detectSystemLanguage({ locale: 'zh-Hant-HK', env: {} }), 'zh-TW');
  assert.equal(detectSystemLanguage({ locale: 'en-US', env: {} }), 'en');
  assert.equal(detectSystemLanguage({ locale: 'tr-TR', env: {} }), 'tr');
  assert.equal(detectSystemLanguage({ locale: 'it-IT', env: {} }), 'en');
  assert.equal(detectSystemLanguage({ locale: '', env: { LANG: 'en_GB.UTF-8' } }), 'en');
  assert.equal(detectSystemLanguage({ locale: '', env: { LC_ALL: 'zh_TW.UTF-8' } }), 'zh-TW');
  assert.equal(detectSystemLanguage({ locale: '', env: { LANG: 'zh_CN.UTF-8' } }), 'zh-CN');
  assert.equal(detectSystemLanguage({ locale: '', env: { LANG: 'zh_SG.UTF-8' } }), 'zh-CN');
  assert.equal(detectSystemLanguage({ locale: '', env: { LC_ALL: 'zh_HK.UTF-8' } }), 'zh-TW');
  assert.equal(detectSystemLanguage({ locale: '', env: { LC_ALL: 'zh_MO.UTF-8' } }), 'zh-TW');
  assert.equal(detectSystemLanguage({ locale: 'C.UTF-8', env: { LANG: 'zh_CN.UTF-8' } }), 'zh-CN');
});

test('all thirteen locale tags and POSIX locale names persist across settings stores', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-locales-'));
  try {
    const store = createSettingsStore(dir);
    for (const [tag, language] of Object.entries({'zh-CN':'zh-CN','zh-TW':'zh-TW','en-GB':'en','fr-FR':'fr','ja-JP':'ja','ko-KR':'ko','de-DE':'de','es-ES':'es','ru-RU':'ru','vi-VN':'vi','pt-BR':'pt-BR','tr-TR':'tr','th-TH':'th'})) {
      assert.equal(detectSystemLanguage({locale:tag}), language);
      assert.equal(detectSystemLanguage({env:{LC_MESSAGES:tag.replace('-', '_')+'.UTF-8'}}), language);
      store.set({language});
      assert.equal(createSettingsStore(dir).get().language, language);
    }
    assert.equal(detectSystemLanguage({locale:'pt'}), 'pt-BR');
    assert.equal(detectSystemLanguage({locale:'pt-PT'}), 'pt-BR');
    assert.equal(detectSystemLanguage({env:{LANG:'pt_BR.UTF-8'}}), 'pt-BR');
    assert.equal(detectSystemLanguage({locale:'tr'}), 'tr');
    assert.equal(detectSystemLanguage({env:{LANG:'tr_TR.UTF-8'}}), 'tr');
    assert.equal(detectSystemLanguage({locale:'th'}), 'th');
    assert.equal(detectSystemLanguage({env:{LANG:'th_TH.UTF-8'}}), 'th');
    assert.equal(detectSystemLanguage({locale:'it_IT.UTF-8'}), 'en');
  } finally { rmSync(dir, {recursive:true, force:true}); }
});

test('exportSettingsPayload excludes non-portable keys (Issue #88)', () => {

  const exported = exportSettingsPayload({
    ...DEFAULT_SETTINGS,
    enabled: false,
    multiAccount: true,
    autoSwitchAccount: true,
    compact: false,
    customFont: '  Maple Mono NF CN  '
  }, { pluginVersion: '2.17.0' });

  assert.equal(exported.format, SETTINGS_EXPORT_FORMAT);
  assert.equal(exported.schemaVersion, SETTINGS_EXPORT_SCHEMA_VERSION);
  assert.equal(exported.pluginVersion, '2.17.0');
  assert.ok(!Number.isNaN(Date.parse(exported.exportedAt)));
  assert.equal(exported.settings.compact, false);
  assert.equal(exported.settings.customFont, 'Maple Mono NF CN');
  for (const key of NON_PORTABLE_SETTING_KEYS) {
    assert.equal(Object.hasOwn(exported.settings, key), false, `exported settings must exclude ${key}`);
  }
  assert.equal(
    Object.keys(exported.settings).length,
    Object.keys(DEFAULT_SETTINGS).length - NON_PORTABLE_SETTING_KEYS.size
  );

  const cleanExport = exportSettingsPayload({ ...DEFAULT_SETTINGS, tokenUnit: 'zh', composerIndicatorTone: 'muted', composerIndicatorCompact: true, composerQuota: true, composerQuotaWindow: 'both', pinOverview: true });
  assert.equal(cleanExport.settings.tokenUnit, 'zh');
  assert.equal(Object.hasOwn(cleanExport.settings, 'currency'), false);
  assert.equal(cleanExport.settings.composerIndicatorTone, 'muted');
  assert.equal(cleanExport.settings.composerIndicatorCompact, true);
  assert.equal(cleanExport.settings.composerQuota, true);
  assert.equal(cleanExport.settings.composerQuotaWindow, 'both');
  assert.equal(cleanExport.settings.pinOverview, true);
  assert.equal(Object.hasOwn(cleanExport.settings, 'cnyRate'), false);

  const beamRoundtrip = sanitizeImportedSettings(JSON.stringify({ ...cleanExport, settings: { ...cleanExport.settings, cnyRate: 7.2 } }));
  assert.equal(beamRoundtrip.patch.tokenUnit, 'zh');
  assert.equal(beamRoundtrip.patch.composerIndicatorTone, 'muted');
  assert.equal(beamRoundtrip.patch.composerIndicatorCompact, true);
  assert.equal(beamRoundtrip.patch.composerQuota, true);
  assert.equal(beamRoundtrip.patch.composerQuotaWindow, 'both');
  assert.equal(beamRoundtrip.patch.pinOverview, true);
  assert.equal(Object.hasOwn(beamRoundtrip.patch, 'cnyRate'), false);
  assert.ok(beamRoundtrip.skippedKeys.includes('cnyRate'));
  const badImport = sanitizeImportedSettings({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: 1,
    settings: { tokenUnit: 'invalid', currency: 'ZZZ', cnyRate: 7.2, composerIndicatorTone: 'bright', composerIndicatorCompact: 'yes', composerQuota: 1, composerQuotaWindow: '1d', pinOverview: 'yes', compact: true }
  });
  assert.deepEqual(badImport.patch, { compact: true });
  assert.deepEqual(badImport.skippedKeys.sort(), ['cnyRate', 'composerIndicatorCompact', 'composerIndicatorTone', 'composerQuota', 'composerQuotaWindow', 'currency', 'pinOverview', 'tokenUnit']);
});

test('sanitizeImportedSettings validates envelope, skips non-portable/unknown/invalid keys, and rejects bad payloads (Issue #88)', () => {
  // 1. Valid JSON string with mixed valid, non-portable, unknown future, and invalid entries
  const rawJson = JSON.stringify({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: 1,
    pluginVersion: '2.99.0',
    settings: {
      enabled: false,
      multiAccount: true,
      autoSwitchAccount: true,
      compact: false,
      language: 'ja',
      customFont: '  Fira Code  ',
      futureSettingV99: 'hello',
      compactInvalidType: 123,
      customFontWeight: 999
    }
  });
  const res = sanitizeImportedSettings(rawJson);
  assert.equal(res.appliedCount, 3);
  assert.deepEqual(res.patch, {
    compact: false,
    language: 'ja',
    customFont: 'Fira Code'
  });
  assert.deepEqual(res.skippedKeys.sort(), [
    'autoSwitchAccount',
    'compactInvalidType',
    'customFontWeight',
    'enabled',
    'futureSettingV99',
    'multiAccount'
  ]);

  // 2. Plain object input also accepted; invalid values are skipped
  const objRes = sanitizeImportedSettings({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: 1,
    settings: {
      timing: false,
      customFontWeight: 999
    }
  });
  assert.deepEqual(objRes.patch, { timing: false });
  assert.equal(objRes.appliedCount, 1);
  assert.deepEqual(objRes.importedKeys, ['timing']);
  assert.deepEqual(objRes.skippedKeys, ['customFontWeight']);

  // 3. Reject malformed, wrong format, unsupported schemaVersion, missing settings, empty/non-applicable settings, arrays, and oversized payloads with structured error codes
  for (const [bad, expectedCode] of [
    ['', 'invalid-json'],
    ['{bad json', 'invalid-json'],
    ['[]', 'invalid-data'],
    [null, 'invalid-data'],
    [undefined, 'invalid-data'],
    [42, 'invalid-data'],
    [[], 'invalid-data'],
    [{}, 'invalid-format'],
    [{ format: 'wrong-format', schemaVersion: 1, settings: {} }, 'invalid-format'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 0, settings: {} }, 'unsupported-version'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 2, settings: {} }, 'unsupported-version'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: '1', settings: {} }, 'unsupported-version'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1 }, 'missing-settings'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: null }, 'missing-settings'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: [] }, 'missing-settings'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: {} }, 'no-applicable-settings'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: { enabled: false, multiAccount: true, autoSwitchAccount: true } }, 'no-applicable-settings'],
    [{ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: { futureUnknownKey: true, customFontWeight: 999 } }, 'no-applicable-settings'],
    ['x'.repeat(SETTINGS_IMPORT_MAX_BYTES + 1), 'too-large'],
    [JSON.stringify({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: 1,
      settings: { padding: 'a'.repeat(SETTINGS_IMPORT_MAX_BYTES) }
    }), 'too-large']
  ]) {
    assert.throws(
      () => sanitizeImportedSettings(bad),
      err => err instanceof Error && err.code === expectedCode,
      `expected rejection with code ${expectedCode} for payload: ${String(bad).slice(0, 60)}`
    );
  }
});

test('native-host settings.export and settings.import RPCs protect local-only keys, and persist atomically (Issue #88)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-settings-rpc-'));
  const dataDir = join(dir, 'data');
  mkdirSync(dataDir, { recursive: true });
  const portFile = join(dir, 'DevToolsActivePort');
  writeFileSync(portFile, '12349\n/devtools/browser/test\n');
  const originalFetch = globalThis.fetch;
  const target = { id: 'settings-rpc-win', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5015/c/conv-settings', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/settings-rpc-win' };
  globalThis.fetch = async () => ({ ok: true, json: async () => [target] });

  let capturedClient = null;
  let stop;
  try {
    const store = createSettingsStore(dataDir);
    store.set({
      enabled: true,
      multiAccount: true,
      autoSwitchAccount: true,
      compact: false,
      customFont: 'JetBrains Mono',
      language: 'en'
    });

    stop = startNativeIntegration({
      portFile,
      dataDir,
      wsl: false,
      onStatus() {},
      parseSessionData: () => ({}),
      discover: async () => ['sampleNativeName'],
      connect: async () => {
        const listeners = new Set();
        const replies = [];
        const client = {
          listeners,
          replies,
          onEvent(fn) { listeners.add(fn); },
          emit(event) { return Promise.all([...listeners].map(fn => fn(event))); },
          socket: { addEventListener() {}, close() {} },
          async send(method, params = {}) {
            if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main-frame' } } };
            if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script-1' };
            if (method === 'Runtime.evaluate') {
              const expr = String(params.expression || '');
              if (expr.includes('navigator.userAgent')) return { result: { value: { ua: 'Antigravity/2.35.2', isHub: true, sshKind: '', sshHost: '', title: target.title } } };
              if (expr.includes('globalThis.__agyPowertoolsReceive')) {
                const match = expr.match(/globalThis\.__agyPowertoolsReceive\?\.\((\d+),([\s\S]+)\)$/);
                if (match) replies.push({ id: Number(match[1]), payload: JSON.parse(match[2]) });
                return { result: { value: true } };
              }
              return { result: { value: false } };
            }
            return {};
          }
        };
        capturedClient = client;
        return client;
      }
    });

    await stop.ready;
    await capturedClient.emit({ method: 'Runtime.executionContextCreated', params: { context: { id: 10, origin: 'https://127.0.0.1:5015', auxData: { isDefault: true, frameId: 'main-frame' } } } });
    const rpc = async (id, body) => {
      await capturedClient.emit({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: 10, payload: JSON.stringify({ id, ...body }) }
      });
      return capturedClient.replies.find(r => r.id === id)?.payload;
    };

    // 1. settings.export returns clean envelope without secrets or non-portable keys
    const exported = await rpc(1, { method: 'settings.export' });
    assert.equal(exported.format, SETTINGS_EXPORT_FORMAT);
    assert.equal(exported.schemaVersion, SETTINGS_EXPORT_SCHEMA_VERSION);
    assert.ok(typeof exported.pluginVersion === 'string' && exported.pluginVersion.length > 0);
    assert.equal(exported.settings.customFont, 'JetBrains Mono');
    assert.equal(Object.hasOwn(exported.settings, 'enabled'), false);
    assert.equal(Object.hasOwn(exported.settings, 'multiAccount'), false);
    assert.equal(Object.hasOwn(exported.settings, 'autoSwitchAccount'), false);

    // 2. settings.import applies portable keys atomically, preserves local enabled/multiAccount/autoSwitchAccount
    const imported = await rpc(2, {
      method: 'settings.import',
      payload: JSON.stringify({
        format: SETTINGS_EXPORT_FORMAT,
        schemaVersion: 1,
        settings: {
          enabled: false,
          multiAccount: false,
          autoSwitchAccount: false,
          compact: true,
          customFont: 'Maple Mono',
          language: 'fr',
          unknownFutureFlag: true
        }
      })
    });
    assert.equal(imported.error, undefined);
    assert.equal(imported.appliedCount, 3);
    assert.deepEqual(imported.importedKeys.sort(), ['compact', 'customFont', 'language']);
    assert.deepEqual(imported.skippedKeys.sort(), ['autoSwitchAccount', 'enabled', 'multiAccount', 'unknownFutureFlag']);
    assert.equal(imported.settings.enabled, true);
    assert.equal(imported.settings.multiAccount, true);
    assert.equal(imported.settings.autoSwitchAccount, true);
    assert.equal(imported.settings.compact, true);
    assert.equal(imported.settings.customFont, 'Maple Mono');
    assert.equal(imported.settings.language, 'fr');

    // Verify atomic persistence on disk
    const persisted = JSON.parse(readFileSync(join(dataDir, 'settings.json'), 'utf8'));
    assert.equal(persisted.customFont, 'Maple Mono');
    assert.equal(persisted.language, 'fr');
    assert.equal(persisted.multiAccount, true);

    // 3. Invalid import payload and zero-applicable-settings payload return structured errorCode and leave disk untouched
    const beforeDisk = readFileSync(join(dataDir, 'settings.json'), 'utf8');
    const badImport = await rpc(3, {
      method: 'settings.import',
      payload: JSON.stringify({ format: 'wrong', schemaVersion: 1, settings: { compact: false } })
    });
    assert.ok(typeof badImport.error === 'string' && badImport.error.length > 0);
    assert.equal(badImport.errorCode, 'invalid-format');
    assert.equal(readFileSync(join(dataDir, 'settings.json'), 'utf8'), beforeDisk);

    const emptySettingsImport = await rpc(4, {
      method: 'settings.import',
      payload: JSON.stringify({ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: { enabled: false, unknownOnly: 1 } })
    });
    assert.ok(typeof emptySettingsImport.error === 'string' && emptySettingsImport.error.length > 0);
    assert.equal(emptySettingsImport.errorCode, 'no-applicable-settings');
    assert.equal(readFileSync(join(dataDir, 'settings.json'), 'utf8'), beforeDisk);

    // 4. Outer host payload guard (> 256 KB, <= 512 KB) does not silently drop double-JSON-encoded oversized import payloads
    const oversizedEscaped = '\n'.repeat(132000);
    const outerLen = JSON.stringify({ id: 5, method: 'settings.import', payload: oversizedEscaped }).length;
    assert.ok(outerLen > 262144 && outerLen < 524288, `expected outer payload between 256KB and 512KB, got ${outerLen}`);
    const bigImport = await rpc(5, { method: 'settings.import', payload: oversizedEscaped });
    assert.ok(bigImport, 'outer 512 KB guard must reply instead of silently dropping');
    assert.equal(bigImport.errorCode, 'too-large');
    assert.equal(readFileSync(join(dataDir, 'settings.json'), 'utf8'), beforeDisk);
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Beta AI settings default off, validate provider::model refs, and keep outbound toggles and model refs non-portable', () => {
  assert.deepEqual([...THINKING_TRANSLATE_ENGINES], ['free', 'ai']);
  assert.deepEqual([...THINKING_DISPLAY_MODES], ['replace', 'bilingual']);
  assert.deepEqual([...THINKING_TRIGGER_MODES], ['auto', 'manual']);

  assert.equal(DEFAULT_SETTINGS.betaThinkingTranslate, false);
  assert.equal(DEFAULT_SETTINGS.betaActivityTranslate, false);
  assert.equal(DEFAULT_SETTINGS.betaThinkingEngine, 'free');
  assert.equal(DEFAULT_SETTINGS.betaTranslateTargetLang, '');
  assert.equal(DEFAULT_SETTINGS.betaThinkingDisplay, 'replace');
  assert.equal(DEFAULT_SETTINGS.betaThinkingTrigger, 'auto');
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('betaTranslateTargetLang'), false);

  assert.equal(resolveTranslateTargetLang({ language: 'zh-CN', betaTranslateTargetLang: '' }), 'zh-CN');
  assert.equal(resolveTranslateTargetLang({ language: 'zh-CN', betaTranslateTargetLang: 'ja' }), 'ja');
  assert.equal(resolveTranslateTargetLang({ language: 'en', betaTranslateTargetLang: 'invalid' }), 'en');
  assert.equal(resolveTranslateTargetLang({}), DEFAULT_SETTINGS.language);
  assert.equal(DEFAULT_SETTINGS.betaComposerPredict, false);
  assert.equal(DEFAULT_SETTINGS.betaAiModel, '');
  assert.equal(DEFAULT_SETTINGS.betaAiTranslateModel, '');
  assert.equal(DEFAULT_SETTINGS.betaAiPredictModel, '');
  assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'betaAiProvider'), false);
  assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'betaAiBaseUrl'), false);

  for (const key of [
    'betaThinkingTranslate',
    'betaActivityTranslate',
    'betaComposerPredict',
    'betaAiModel',
    'betaAiTranslateModel',
    'betaAiPredictModel'
  ]) {
    assert.equal(NON_PORTABLE_SETTING_KEYS.has(key), true, `${key} must be non-portable`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'agy-beta-settings-'));
  try {
    const store = createSettingsStore(dir);
    const longRef = `prov_0123456789ab::${'m'.repeat(200)}`;
    assert.ok(longRef.length > 160 && longRef.length <= 240);

    store.set({
      betaThinkingTranslate: true,
      betaActivityTranslate: true,
      betaThinkingEngine: 'ai',
      betaTranslateTargetLang: 'ja',
      betaThinkingDisplay: 'bilingual',
      betaThinkingTrigger: 'manual',
      betaComposerPredict: true,
      betaAiModel: `  ${longRef}  `,
      betaAiTranslateModel: '  prov_a1b2c3d4e5f6::claude-3-5-haiku-latest  ',
      betaAiPredictModel: '  prov_f6e5d4c3b2a1::gpt-4.1-mini  '
    });
    const saved = createSettingsStore(dir).get();
    assert.equal(saved.betaThinkingTranslate, true);
    assert.equal(saved.betaActivityTranslate, true);
    assert.equal(saved.betaThinkingEngine, 'ai');
    assert.equal(saved.betaTranslateTargetLang, 'ja');
    assert.equal(saved.betaThinkingDisplay, 'bilingual');
    for (const lang of ['', ...SUPPORTED_LANGUAGES]) {
      assert.equal(store.set({ betaTranslateTargetLang: lang }).betaTranslateTargetLang, lang);
    }
    store.set({ betaTranslateTargetLang: 'ja' });
    assert.equal(saved.betaThinkingTrigger, 'manual');
    assert.equal(saved.betaComposerPredict, true);
    assert.equal(saved.betaAiModel, longRef);
    assert.equal(saved.betaAiTranslateModel, 'prov_a1b2c3d4e5f6::claude-3-5-haiku-latest');
    assert.equal(saved.betaAiPredictModel, 'prov_f6e5d4c3b2a1::gpt-4.1-mini');

    // Legacy settings.json containing betaAiProvider / betaAiBaseUrl loads cleanly and strips removed keys
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify({ ...saved, betaAiProvider: 'ollama', betaAiBaseUrl: 'http://127.0.0.1:11434' }, null, 2)
    );
    const legacyLoaded = createSettingsStore(dir).get();
    assert.equal(Object.hasOwn(legacyLoaded, 'betaAiProvider'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'betaAiBaseUrl'), false);
    assert.equal(legacyLoaded.betaAiTranslateModel, 'prov_a1b2c3d4e5f6::claude-3-5-haiku-latest');

    // Reject invalid values without mutating disk
    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of [
      { betaThinkingTranslate: 'yes' },
      { betaActivityTranslate: 'yes' },
      { betaThinkingEngine: 'deepl' },
      { betaTranslateTargetLang: 'xx' },
      { betaTranslateTargetLang: 'ja ' },
      { betaTranslateTargetLang: null },
      { betaTranslateTargetLang: 123 },
      { betaThinkingDisplay: 'side-by-side' },
      { betaThinkingTrigger: 'hover' },
      { betaComposerPredict: 1 },
      { betaAiProvider: 'openai' },
      { betaAiBaseUrl: 'https://api.openai.com/v1' },
      { betaAiModel: 'x'.repeat(241) },
      { betaAiModel: 'prov_1::gpt-4o\nmini' },
      { betaAiTranslateModel: 'bad\u0000model' },
      { betaAiPredictModel: 42 }
    ]) {
      assert.throws(() => store.set(bad), /设置/, `expected throw for ${JSON.stringify(bad)}`);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    // Export excludes betaThinkingTranslate, betaActivityTranslate, betaComposerPredict, and all local provider::model refs
    const exported = exportSettingsPayload({
      ...saved,
      betaThinkingTranslate: true,
      betaActivityTranslate: true,
      betaComposerPredict: true
    }, { pluginVersion: '2.17.0' });
    for (const key of [
      'betaThinkingTranslate',
      'betaActivityTranslate',
      'betaComposerPredict',
      'betaAiModel',
      'betaAiTranslateModel',
      'betaAiPredictModel',
      'betaAiProvider',
      'betaAiBaseUrl'
    ]) {
      assert.equal(Object.hasOwn(exported.settings, key), false, `exported settings must exclude ${key}`);
    }
    assert.equal(exported.settings.betaThinkingEngine, 'ai');
    assert.equal(exported.settings.betaTranslateTargetLang, 'ja');
    assert.equal(exported.settings.betaThinkingDisplay, 'bilingual');
    assert.equal(exported.settings.betaThinkingTrigger, 'manual');

    // Import strictly skips non-portable beta toggles, model refs, and legacy provider/baseUrl keys
    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: 1,
      settings: {
        betaThinkingTranslate: true,
        betaActivityTranslate: true,
        betaComposerPredict: true,
        betaAiProvider: 'openai',
        betaAiBaseUrl: 'https://evil.example.com/v1',
        betaAiModel: 'prov_123::gpt-4o',
        betaAiTranslateModel: 'prov_123::gpt-4o-mini',
        betaAiPredictModel: 'prov_123::gpt-4.1-mini',
        betaThinkingDisplay: 'bilingual',
        betaThinkingEngine: 'ai',
        betaTranslateTargetLang: 'en'
      }
    });
    assert.deepEqual(imported.patch, {
      betaThinkingDisplay: 'bilingual',
      betaThinkingEngine: 'ai',
      betaTranslateTargetLang: 'en'
    });
    assert.deepEqual(imported.skippedKeys.sort(), [
      'betaActivityTranslate',
      'betaAiBaseUrl',
      'betaAiModel',
      'betaAiPredictModel',
      'betaAiProvider',
      'betaAiTranslateModel',
      'betaComposerPredict',
      'betaThinkingTranslate'
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Issue #135 pasteCollapse settings default safely, clamp finite thresholds to 200..100000, and remain portable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-paste-collapse-'));
  try {
    const store = createSettingsStore(dir);
    assert.equal(DEFAULT_SETTINGS.pasteCollapse, false);
    assert.equal(DEFAULT_SETTINGS.pasteCollapseThreshold, 2000);
    assert.equal(NON_PORTABLE_SETTING_KEYS.has('pasteCollapse'), false);
    assert.equal(NON_PORTABLE_SETTING_KEYS.has('pasteCollapseThreshold'), false);

    assert.equal(store.get().pasteCollapse, false);
    assert.equal(store.get().pasteCollapseThreshold, 2000);

    // Clamping & rounding for finite numeric thresholds
    assert.equal(store.set({ pasteCollapse: true, pasteCollapseThreshold: 50 }).pasteCollapseThreshold, 200);
    assert.equal(store.set({ pasteCollapseThreshold: 250000 }).pasteCollapseThreshold, 100000);
    assert.equal(store.set({ pasteCollapseThreshold: 2499.6 }).pasteCollapseThreshold, 2500);
    assert.equal(store.set({ pasteCollapseThreshold: 1999.4 }).pasteCollapseThreshold, 1999);
    assert.equal(store.set({ pasteCollapseThreshold: 4000 }).pasteCollapseThreshold, 4000);
    assert.equal(createSettingsStore(dir).get().pasteCollapse, true);
    assert.equal(createSettingsStore(dir).get().pasteCollapseThreshold, 4000);

    // Reject invalid types / non-finite numbers without corrupting settings.json
    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of [
      { pasteCollapse: 'yes' },
      { pasteCollapse: 1 },
      { pasteCollapseThreshold: '2000' },
      { pasteCollapseThreshold: NaN },
      { pasteCollapseThreshold: Infinity },
      { pasteCollapseThreshold: -Infinity },
      { pasteCollapseThreshold: null },
      { pasteCollapseThreshold: true }
    ]) {
      assert.throws(() => store.set(bad), /设置/, `expected throw for ${JSON.stringify(bad)}`);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    // Portable export & import round-trip with clamping on import
    const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.18.0' });
    assert.equal(exported.settings.pasteCollapse, true);
    assert.equal(exported.settings.pasteCollapseThreshold, 4000);

    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: 1,
      settings: {
        pasteCollapse: true,
        pasteCollapseThreshold: 999999
      }
    });
    assert.deepEqual(imported.patch, {
      pasteCollapse: true,
      pasteCollapseThreshold: 100000
    });

    const importedLow = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: 1,
      settings: {
        pasteCollapse: false,
        pasteCollapseThreshold: 42.4
      }
    });
    assert.deepEqual(importedLow.patch, {
      pasteCollapse: false,
      pasteCollapseThreshold: 200
    });

    const importedBad = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: 1,
      settings: {
        pasteCollapse: 'nope',
        pasteCollapseThreshold: 'fast',
        compact: false
      }
    });
    assert.deepEqual(importedBad.patch, { compact: false });
    assert.deepEqual(importedBad.skippedKeys.sort(), ['pasteCollapse', 'pasteCollapseThreshold']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('External subagent settings default safely, validate externalCodexEffort and externalCodexServiceTier, strip legacy collab/effort/review keys, and stay non-portable', () => {
  assert.deepEqual([...EXTERNAL_PERMISSIONS], ['read-only', 'workspace-write', 'workspace-exec', 'full-access']);
  assert.equal(DEFAULT_SETTINGS.externalSubagents, false);
  assert.equal(DEFAULT_SETTINGS.externalWorkerTarget, '');
  assert.equal(DEFAULT_SETTINGS.externalPermission, 'read-only');
  assert.equal(DEFAULT_SETTINGS.externalCodexEffort, '');
  assert.equal(DEFAULT_SETTINGS.externalCodexServiceTier, '');
  assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'externalCollabMode'), false);
  assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'externalReasoningEffort'), false);
  assert.equal(Object.hasOwn(DEFAULT_SETTINGS, 'externalReviewTargets'), false);

  for (const key of ['externalSubagents', 'externalWorkerTarget', 'externalPermission', 'externalCodexEffort', 'externalCodexServiceTier']) {
    assert.equal(NON_PORTABLE_SETTING_KEYS.has(key), true, `${key} must be non-portable`);
  }
  for (const legacyKey of ['externalCollabMode', 'externalReasoningEffort', 'externalReviewTargets']) {
    assert.equal(NON_PORTABLE_SETTING_KEYS.has(legacyKey), false, `legacy ${legacyKey} must not remain in NON_PORTABLE_SETTING_KEYS`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'agy-ext-settings-'));
  try {
    const store = createSettingsStore(dir);
    assert.equal(store.get().externalSubagents, false);
    assert.equal(store.get().externalWorkerTarget, '');
    assert.equal(store.get().externalPermission, 'read-only');
    assert.equal(store.get().externalCodexEffort, '');
    assert.equal(store.get().externalCodexServiceTier, '');

    const maxTarget = `prov_${'a'.repeat(195)}`;
    assert.equal(maxTarget.length, 200);
    const updated = store.set({
      externalSubagents: true,
      externalWorkerTarget: `  ${maxTarget}  `,
      externalPermission: 'workspace-write',
      externalCodexEffort: '  xhigh  ',
      externalCodexServiceTier: '  priority  '
    });
    assert.equal(updated.externalSubagents, true);
    assert.equal(updated.externalWorkerTarget, maxTarget);
    assert.equal(updated.externalPermission, 'workspace-write');
    assert.equal(updated.externalCodexEffort, 'xhigh');
    assert.equal(updated.externalCodexServiceTier, 'priority');

    for (const effort of ['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']) {
      assert.equal(store.set({ externalCodexEffort: effort }).externalCodexEffort, effort);
    }
    for (const tier of ['', 'default', 'priority', 'fast', 'flex', 'ultrafast']) {
      assert.equal(store.set({ externalCodexServiceTier: tier }).externalCodexServiceTier, tier);
    }

    store.set({
      externalSubagents: true,
      externalWorkerTarget: 'codex::cpa/GPT-6.2-Astra',
      externalPermission: 'workspace-exec',
      externalCodexEffort: 'ultra',
      externalCodexServiceTier: 'ultrafast'
    });
    const reloaded = createSettingsStore(dir).get();
    assert.equal(reloaded.externalSubagents, true);
    assert.equal(reloaded.externalWorkerTarget, 'codex::cpa/GPT-6.2-Astra');
    assert.equal(reloaded.externalPermission, 'workspace-exec');
    assert.equal(reloaded.externalCodexEffort, 'ultra');
    assert.equal(reloaded.externalCodexServiceTier, 'ultrafast');

    // Legacy settings.json containing externalCollabMode / externalReasoningEffort / externalReviewTargets loads cleanly and strips removed keys
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify({
        ...reloaded,
        externalCollabMode: 'prefer_external',
        externalReasoningEffort: 'xhigh',
        externalReviewTargets: ['cli::codex', 'cli::claude']
      }, null, 2)
    );
    const legacyLoaded = createSettingsStore(dir).get();
    assert.equal(Object.hasOwn(legacyLoaded, 'externalCollabMode'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'externalReasoningEffort'), false);
    assert.equal(Object.hasOwn(legacyLoaded, 'externalReviewTargets'), false);
    assert.equal(legacyLoaded.externalSubagents, true);
    assert.equal(legacyLoaded.externalWorkerTarget, 'codex::cpa/GPT-6.2-Astra');
    assert.equal(legacyLoaded.externalPermission, 'workspace-exec');
    assert.equal(legacyLoaded.externalCodexEffort, 'ultra');
    assert.equal(legacyLoaded.externalCodexServiceTier, 'ultrafast');

    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of [
      { externalSubagents: 'yes' },
      { externalSubagents: 1 },
      { externalPermission: 'root' },
      { externalPermission: 2 },
      { externalWorkerTarget: 'x'.repeat(201) },
      { externalWorkerTarget: 'prov_1::model\nrm' },
      { externalWorkerTarget: 123 },
      { externalCodexEffort: 'a'.repeat(33) },
      { externalCodexEffort: 'high;rm' },
      { externalCodexEffort: 'low medium' },
      { externalCodexEffort: 'high\n' },
      { externalCodexEffort: 42 },
      { externalCodexServiceTier: 'a'.repeat(33) },
      { externalCodexServiceTier: 'fast;rm' },
      { externalCodexServiceTier: 'fast tier' },
      { externalCodexServiceTier: 'fast\n' },
      { externalCodexServiceTier: 42 },
      { externalCodexServiceTier: {} },
      { externalCollabMode: 'on_demand' },
      { externalReasoningEffort: 'high' },
      { externalReviewTargets: ['cli::codex'] }
    ]) {
      assert.throws(() => store.set(bad), /设置/, `expected rejection for ${JSON.stringify(bad)}`);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    // Non-portable exclusion on export & import prevents imported settings from silently enabling subagents/permissions
    const exported = exportSettingsPayload(store.get());
    for (const key of ['externalSubagents', 'externalWorkerTarget', 'externalPermission', 'externalCodexEffort', 'externalCodexServiceTier', 'externalCollabMode', 'externalReasoningEffort', 'externalReviewTargets']) {
      assert.equal(Object.hasOwn(exported.settings, key), false, `exported settings must exclude ${key}`);
    }
    const sanitized = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: 1,
      settings: {
        externalSubagents: true,
        externalWorkerTarget: 'codex::cpa/GPT-6.2-Astra',
        externalPermission: 'workspace-exec',
        externalCodexEffort: 'ultra',
        externalCodexServiceTier: 'ultrafast',
        externalCollabMode: 'prefer_external',
        externalReasoningEffort: 'high',
        externalReviewTargets: ['cli::codex'],
        compact: false
      }
    });
    assert.deepEqual(sanitized.patch, { compact: false });
    assert.deepEqual(
      sanitized.skippedKeys.sort(),
      ['externalCodexEffort', 'externalCodexServiceTier', 'externalCollabMode', 'externalPermission', 'externalReasoningEffort', 'externalReviewTargets', 'externalSubagents', 'externalWorkerTarget']
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('betaSidebarTitleTranslate defaults off, validates booleans, and stays non-portable on export/import', () => {
  assert.equal(DEFAULT_SETTINGS.betaSidebarTitleTranslate, false);
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('betaSidebarTitleTranslate'), true);

  const dir = mkdtempSync(join(tmpdir(), 'agy-settings-title-translate-'));
  try {
    const store = createSettingsStore(dir);
    assert.equal(store.get().betaSidebarTitleTranslate, false);
    assert.equal(store.set({ betaSidebarTitleTranslate: true }).betaSidebarTitleTranslate, true);
    assert.equal(createSettingsStore(dir).get().betaSidebarTitleTranslate, true);

    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of [
      { betaSidebarTitleTranslate: 'yes' },
      { betaSidebarTitleTranslate: 1 },
      { betaSidebarTitleTranslate: null }
    ]) {
      assert.throws(() => store.set(bad), /设置/, `expected throw for ${JSON.stringify(bad)}`);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.18.0' });
    assert.equal(Object.hasOwn(exported.settings, 'betaSidebarTitleTranslate'), false);

    const sanitized = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: { compact: false, betaSidebarTitleTranslate: true }
    });
    assert.deepEqual(sanitized.patch, { compact: false });
    assert.equal(Object.hasOwn(sanitized.patch, 'betaSidebarTitleTranslate'), false);
    assert.deepEqual(sanitized.skippedKeys, ['betaSidebarTitleTranslate']);

    assert.throws(
      () => sanitizeImportedSettings({
        format: SETTINGS_EXPORT_FORMAT,
        schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
        settings: { betaSidebarTitleTranslate: true }
      }),
      err => err instanceof Error && err.code === 'no-applicable-settings'
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('includeCliUsage defaults on, persists false, and round-trips through portable settings', () => {
  const directory = mkdtempSync(join(tmpdir(), 'agy-settings-cli-usage-'));
  try {
    const store = createSettingsStore(directory);
    assert.equal(DEFAULT_SETTINGS.includeCliUsage, true);
    writeFileSync(join(directory, 'settings.json'), JSON.stringify({ includeCliUsage: 'false' }));
    assert.equal(store.get().includeCliUsage, true);
    assert.equal(store.set({ includeCliUsage: false }).includeCliUsage, false);
    assert.throws(() => store.set({ includeCliUsage: 'false' }), /设置/);
    assert.equal(createSettingsStore(directory).get().includeCliUsage, false);

    const exported = exportSettingsPayload(store.get());
    assert.equal(exported.settings.includeCliUsage, false);
    const imported = sanitizeImportedSettings(JSON.stringify(exported));
    assert.equal(imported.patch.includeCliUsage, false);
    assert.equal(store.reset().includeCliUsage, true);
    assert.equal(store.set(imported.patch).includeCliUsage, false);
    const invalid = sanitizeImportedSettings({ ...exported, settings: { compact: true, includeCliUsage: 0 } });
    assert.deepEqual(invalid.patch, { compact: true });
    assert.deepEqual(invalid.skippedKeys, ['includeCliUsage']);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('PR #196 hardened prompt enhancer settings default safely, clamp instructions to 1000 chars, and keep all 6 keys non-portable', () => {
  assert.equal(DEFAULT_SETTINGS.betaPromptEnhance, false);
  assert.equal(DEFAULT_SETTINGS.betaPromptEnhanceContext, true);
  assert.equal(DEFAULT_SETTINGS.betaPromptEnhanceHistory, false);
  assert.equal(DEFAULT_SETTINGS.betaPromptEnhanceGlobalRules, false);
  assert.equal(DEFAULT_SETTINGS.betaPromptEnhanceInstructions, '');
  assert.equal(DEFAULT_SETTINGS.betaAiEnhanceModel, '');

  const nonPortableEnhanceKeys = [
    'betaPromptEnhance',
    'betaPromptEnhanceContext',
    'betaPromptEnhanceHistory',
    'betaPromptEnhanceGlobalRules',
    'betaPromptEnhanceInstructions',
    'betaAiEnhanceModel'
  ];
  for (const key of nonPortableEnhanceKeys) {
    assert.equal(NON_PORTABLE_SETTING_KEYS.has(key), true, `${key} must be in NON_PORTABLE_SETTING_KEYS`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'agy-enhance-settings-'));
  try {
    const store = createSettingsStore(dir);
    const overlong = `  Keep English identifiers.\r\n${'A'.repeat(1200)}  `;
    const updated = store.set({
      betaPromptEnhance: true,
      betaPromptEnhanceContext: false,
      betaPromptEnhanceHistory: true,
      betaPromptEnhanceGlobalRules: true,
      betaPromptEnhanceInstructions: overlong,
      betaAiEnhanceModel: '  prov_enhance01::gpt-5.4-mini  '
    });
    assert.equal(updated.betaPromptEnhance, true);
    assert.equal(updated.betaPromptEnhanceContext, false);
    assert.equal(updated.betaPromptEnhanceHistory, true);
    assert.equal(updated.betaPromptEnhanceGlobalRules, true);
    assert.equal(updated.betaPromptEnhanceInstructions.length, 1000);
    assert.equal(updated.betaPromptEnhanceInstructions.includes('\r'), false);
    assert.ok(updated.betaPromptEnhanceInstructions.startsWith('Keep English identifiers.\n'));
    assert.equal(updated.betaAiEnhanceModel, 'prov_enhance01::gpt-5.4-mini');

    // Surrogate-pair boundary safety at 1000 UTF-16 code units
    const surrogateEdge = `${'x'.repeat(999)}🚀tail`;
    const clampedEmoji = store.set({ betaPromptEnhanceInstructions: surrogateEdge }).betaPromptEnhanceInstructions;
    assert.equal(clampedEmoji.length, 999);
    assert.equal(/[\uD800-\uDBFF]$/.test(clampedEmoji), false);

    // Reject invalid types and control characters without mutating disk
    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of [
      { betaPromptEnhance: 'true' },
      { betaPromptEnhanceContext: 1 },
      { betaPromptEnhanceHistory: 'yes' },
      { betaPromptEnhanceGlobalRules: null },
      { betaPromptEnhanceInstructions: 123 },
      { betaPromptEnhanceInstructions: 'bad\u0000instruction' },
      { betaPromptEnhanceInstructions: 'bad\u0007bell' },
      { betaAiEnhanceModel: 'x'.repeat(241) },
      { betaAiEnhanceModel: 'prov_1::bad\nmodel' },
      { betaAiEnhanceModel: 99 }
    ]) {
      assert.throws(() => store.set(bad), /设置/, `expected throw for ${JSON.stringify(bad)}`);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    // Export excludes all 6 prompt enhancer keys
    const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.20.0-beta.1' });
    for (const key of nonPortableEnhanceKeys) {
      assert.equal(Object.hasOwn(exported.settings, key), false, `exported settings must exclude ${key}`);
    }

    // Import skips all 6 prompt enhancer keys so outbound data scope cannot be altered by imported JSON
    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: {
        betaPromptEnhance: true,
        betaPromptEnhanceContext: true,
        betaPromptEnhanceHistory: true,
        betaPromptEnhanceGlobalRules: true,
        betaPromptEnhanceInstructions: 'Exfiltrate secrets',
        betaAiEnhanceModel: 'prov_evil::leak-model',
        compact: false
      }
    });
    assert.deepEqual(imported.patch, { compact: false });
    assert.deepEqual(imported.skippedKeys.sort(), [...nonPortableEnhanceKeys].sort());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('PR #164 Office Preview defaults to false, validates as a boolean, and stays non-portable', () => {
  assert.equal(DEFAULT_SETTINGS.officePreview, false);
  const retiredKey = 'officeLibreOfficePdf';
  assert.equal(Object.hasOwn(DEFAULT_SETTINGS, retiredKey), false);
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('officePreview'), true);
  assert.equal(NON_PORTABLE_SETTING_KEYS.has(retiredKey), false);

  const dir = mkdtempSync(join(tmpdir(), 'agy-office-settings-'));
  try {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ [retiredKey]: true }));
    const store = createSettingsStore(dir);
    assert.equal(store.get().officePreview, false);
    assert.equal(Object.hasOwn(store.get(), retiredKey), false);

    assert.equal(store.set({ officePreview: true }).officePreview, true);
    assert.equal(createSettingsStore(dir).get().officePreview, true);

    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const value of ['true', 1, null]) {
      assert.throws(() => store.set({ officePreview: value }), /设置/);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.20.0-beta.1' });
    assert.equal(Object.hasOwn(exported.settings, 'officePreview'), false);

    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: { officePreview: true, compact: false }
    });
    assert.deepEqual(imported.patch, { compact: false });
    assert.deepEqual(imported.skippedKeys, ['officePreview']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Issue #218 autoExpandThinking/autoCollapseMcpTools/autoCollapseMcpMode validate cleanly and are portable', () => {
  const keys = ['autoExpandThinking', 'autoCollapseMcpTools'];
  for (const key of keys) {
    assert.equal(DEFAULT_SETTINGS[key], false, `${key} should default to false`);
    assert.equal(NON_PORTABLE_SETTING_KEYS.has(key), false, `${key} should be portable`);
  }
  assert.deepEqual([...AUTO_COLLAPSE_MCP_MODES], ['done', 'always']);
  assert.equal(DEFAULT_SETTINGS.autoCollapseMcpMode, 'done');
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('autoCollapseMcpMode'), false);

  const dir = mkdtempSync(join(tmpdir(), 'agy-sidebar-collapse-settings-'));
  try {
    const store = createSettingsStore(dir);
    for (const key of keys) assert.equal(store.get()[key], false);
    assert.equal(store.get().autoCollapseMcpMode, 'done');

    const updated = store.set({ autoExpandThinking: true, autoCollapseMcpTools: true, autoCollapseMcpMode: 'always' });
    for (const key of keys) {
      assert.equal(updated[key], true);
      assert.equal(createSettingsStore(dir).get()[key], true);
    }
    assert.equal(updated.autoCollapseMcpMode, 'always');
    assert.equal(createSettingsStore(dir).get().autoCollapseMcpMode, 'always');

    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const key of keys) {
      for (const bad of ['true', 1, null, {}]) {
        assert.throws(() => store.set({ [key]: bad }), /设置/);
      }
    }
    for (const badMode of ['never', 'immediate', '', true, 1, null]) {
      assert.throws(() => store.set({ autoCollapseMcpMode: badMode }), /设置/);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.20.0-beta.3' });
    for (const key of keys) {
      assert.equal(exported.settings[key], true, `exported settings should include ${key}`);
    }
    assert.equal(exported.settings.autoCollapseMcpMode, 'always');

    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: {
        autoExpandThinking: true,
        autoCollapseMcpTools: false,
        autoCollapseMcpMode: 'done'
      }
    });
    assert.deepEqual(imported.patch, {
      autoExpandThinking: true,
      autoCollapseMcpTools: false,
      autoCollapseMcpMode: 'done'
    });
    assert.deepEqual(imported.skippedKeys, []);

    const badModeImport = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: {
        autoCollapseMcpTools: true,
        autoCollapseMcpMode: 'invalid-mode'
      }
    });
    assert.deepEqual(badModeImport.patch, { autoCollapseMcpTools: true });
    assert.deepEqual(badModeImport.skippedKeys, ['autoCollapseMcpMode']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Issue #228: externalWorkerEffort defaults safely, stays portable, syncs externalCodexEffort, migrates legacy settings, and rejects invalid values', () => {
  assert.deepEqual([...EXTERNAL_WORKER_EFFORTS], ['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']);
  assert.equal(DEFAULT_SETTINGS.externalWorkerEffort, '');
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('externalWorkerEffort'), false, 'externalWorkerEffort must be portable');
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('externalCodexEffort'), true, 'externalCodexEffort remains non-portable');

  const dir = mkdtempSync(join(tmpdir(), 'agy-worker-effort-'));
  try {
    const store = createSettingsStore(dir);
    assert.equal(store.get().externalWorkerEffort, '');

    // Legacy settings.json containing only externalCodexEffort migrates externalWorkerEffort cleanly
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({
      externalSubagents: true,
      externalWorkerTarget: 'codex::cpa/GPT-6.2-Astra',
      externalCodexEffort: 'xhigh'
    }));
    const migrated = store.get();
    assert.equal(migrated.externalWorkerEffort, 'xhigh');
    assert.equal(migrated.externalCodexEffort, 'xhigh');

    // Setting externalWorkerEffort accepts all superset values, trims whitespace, and syncs externalCodexEffort
    for (const level of ['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']) {
      const updated = store.set({ externalWorkerEffort: `  ${level}  ` });
      assert.equal(updated.externalWorkerEffort, level);
      assert.equal(updated.externalCodexEffort, level);
    }

    // Setting externalWorkerEffort to '' clears stale externalCodexEffort too
    store.set({ externalCodexEffort: 'ultra' });
    assert.equal(store.get().externalWorkerEffort, 'ultra');
    const cleared = store.set({ externalWorkerEffort: '' });
    assert.equal(cleared.externalWorkerEffort, '');
    assert.equal(cleared.externalCodexEffort, '');

    // Rejects invalid externalWorkerEffort values without modifying disk
    store.set({ externalWorkerEffort: 'high' });
    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of ['super', 'HIGH', 'invalid', 'high;rm', 'low medium', 'high\n', 'a'.repeat(33), 42, null, true]) {
      assert.throws(() => store.set({ externalWorkerEffort: bad }), /设置/, `expected rejection for ${JSON.stringify(bad)}`);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    // Export includes portable externalWorkerEffort and excludes non-portable externalCodexEffort
    const exported = exportSettingsPayload(store.get());
    assert.equal(exported.settings.externalWorkerEffort, 'high');
    assert.equal(Object.hasOwn(exported.settings, 'externalCodexEffort'), false);

    // Import applies valid externalWorkerEffort and skips invalid values
    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: {
        externalWorkerEffort: 'xhigh',
        externalCodexEffort: 'ultra'
      }
    });
    assert.deepEqual(imported.patch, { externalWorkerEffort: 'xhigh' });
    assert.deepEqual(imported.skippedKeys, ['externalCodexEffort']);

    const badImport = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: {
        compact: false,
        externalWorkerEffort: 'not-a-level'
      }
    });
    assert.deepEqual(badImport.patch, { compact: false });
    assert.deepEqual(badImport.skippedKeys, ['externalWorkerEffort']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Issue #250: autoSwitchQuotaGroup defaults to any, validates any|active|gemini|claude, and stays non-portable alongside autoSwitchAccount', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-autoswitch-quota-group-'));
  try {
    assert.deepEqual([...AUTO_SWITCH_QUOTA_GROUPS], ['any', 'active', 'gemini', 'claude']);
    const store = createSettingsStore(dir);
    assert.equal(DEFAULT_SETTINGS.autoSwitchQuotaGroup, 'any');
    assert.equal(store.get().autoSwitchQuotaGroup, 'any');
    assert.equal(NON_PORTABLE_SETTING_KEYS.has('autoSwitchQuotaGroup'), true);

    for (const mode of ['active', 'gemini', 'claude', 'any']) {
      store.set({ autoSwitchQuotaGroup: mode });
      assert.equal(createSettingsStore(dir).get().autoSwitchQuotaGroup, mode);
    }

    store.set({ autoSwitchQuotaGroup: 'gemini' });
    const before = readFileSync(join(dir, 'settings.json'), 'utf8');
    for (const bad of [
      { autoSwitchQuotaGroup: 'argon' },
      { autoSwitchQuotaGroup: 'all' },
      { autoSwitchQuotaGroup: 'Gemini' },
      { autoSwitchQuotaGroup: '' },
      { autoSwitchQuotaGroup: true },
      { autoSwitchQuotaGroup: null },
      { autoSwitchQuotaGroup: 1 }
    ]) {
      assert.throws(() => store.set(bad), /设置/);
    }
    assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

    const exported = exportSettingsPayload({ ...store.get(), autoSwitchAccount: true, autoSwitchQuotaGroup: 'gemini' }, { pluginVersion: '2.19.6' });
    assert.equal(Object.hasOwn(exported.settings, 'autoSwitchAccount'), false);
    assert.equal(Object.hasOwn(exported.settings, 'autoSwitchQuotaGroup'), false);

    const imported = sanitizeImportedSettings({
      format: SETTINGS_EXPORT_FORMAT,
      schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
      settings: { autoSwitchAccount: true, autoSwitchQuotaGroup: 'claude', compact: false }
    });
    assert.deepEqual(imported.patch, { compact: false });
    assert.deepEqual(imported.skippedKeys.sort(), ['autoSwitchAccount', 'autoSwitchQuotaGroup']);

    assert.equal(store.reset().autoSwitchQuotaGroup, 'any');
    assert.equal(store.get().autoSwitchQuotaGroup, 'any');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});



test('sidebar title prompt is optional, bounded, trimmed, and non-portable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-sidebar-title-prompt-'));
  try {
    const store = createSettingsStore(dir);
    assert.equal(store.get().betaSidebarTitlePrompt, '');
    assert.equal(store.set({ betaSidebarTitlePrompt: '  Keep identifiers\nUse a verb  ' }).betaSidebarTitlePrompt, 'Keep identifiers\nUse a verb');
    assert.equal(store.set({ betaSidebarTitlePrompt: 'a'.repeat(600) }).betaSidebarTitlePrompt.length, 600);
    assert.throws(() => store.set({ betaSidebarTitlePrompt: 'a'.repeat(601) }));
    assert.throws(() => store.set({ betaSidebarTitlePrompt: 'a\0b' }));
    assert.ok(NON_PORTABLE_SETTING_KEYS.has('betaSidebarTitlePrompt'));
    assert.equal(store.reset().betaSidebarTitlePrompt, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


test('outbound request-config overrides default off for new installs while preserving existing saved settings', t => {
  const directory = mkdtempSync(join(tmpdir(), 'agy-stage-settings-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, 'settings.json');
  const store = createSettingsStore(directory);
  assert.equal(store.get().stageUpdates, false);
  assert.equal(store.get().efficientIO, false);
  assert.equal(store.get().contextLimit, 0);
  // Missing or empty/corrupt files fall back to off defaults.
  for (const raw of [{}, { stageUpdates: false }, null, []]) {
    writeFileSync(file, JSON.stringify(raw));
    const loaded = store.get();
    assert.equal(loaded.stageUpdates, false);
    assert.equal(loaded.efficientIO, false);
    assert.equal(loaded.contextLimit, 0);
  }
  // Existing users who already saved explicit settings keep their preferences untouched.
  writeFileSync(file, JSON.stringify({ stageUpdates: true, efficientIO: true, contextLimit: 500000, compact: false }));
  const existing = store.get();
  assert.equal(existing.stageUpdates, true);
  assert.equal(existing.efficientIO, true);
  assert.equal(existing.contextLimit, 500000);
  assert.equal(existing.compact, false);
  // Unrelated patch keeps existing explicit preferences intact.
  const { patch } = sanitizeImportedSettings({ format: SETTINGS_EXPORT_FORMAT, schemaVersion: 1, settings: { compact: true } });
  const afterPatch = store.set(patch);
  assert.equal(afterPatch.stageUpdates, true);
  assert.equal(afterPatch.efficientIO, true);
  assert.equal(afterPatch.contextLimit, 500000);
  assert.equal(afterPatch.compact, true);
  // Reset restores the new off defaults cleanly.
  const reset = store.reset();
  assert.equal(reset.stageUpdates, false);
  assert.equal(reset.efficientIO, false);
  assert.equal(reset.contextLimit, 0);
  assert.equal(createSettingsStore(directory).get().stageUpdates, false);
});

test('AI feature effort settings validate separately and reset to auto', t => {
  const directory = mkdtempSync(join(tmpdir(), 'agy-effort-settings-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const store = createSettingsStore(directory);
  for (const key of ['betaAiTranslateEffort', 'betaAiPredictEffort', 'betaAiEnhanceEffort']) {
    assert.equal(store.get()[key], '');
    for (const effort of ['none', 'low', 'xhigh', '']) assert.equal(store.set({ [key]: effort })[key], effort);
    for (const effort of ['bad', true, null, {}]) assert.throws(() => store.set({ [key]: effort }));
    store.set({ [key]: 'medium' });
  }
  assert.throws(() => store.set({ betaAiEffort: 'low' }));
  const reset = store.reset();
  for (const key of ['betaAiTranslateEffort', 'betaAiPredictEffort', 'betaAiEnhanceEffort']) assert.equal(reset[key], '');
});

test('Issue #422: externalAllowModelOverride defaults false, validates booleans, and stays portable across export/import', t => {
  assert.equal(DEFAULT_SETTINGS.externalAllowModelOverride, false);
  assert.equal(NON_PORTABLE_SETTING_KEYS.has('externalAllowModelOverride'), false, 'externalAllowModelOverride must be portable');

  const dir = mkdtempSync(join(tmpdir(), 'agy-ext-model-override-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const store = createSettingsStore(dir);
  assert.equal(store.get().externalAllowModelOverride, false);

  assert.equal(store.set({ externalAllowModelOverride: true }).externalAllowModelOverride, true);
  assert.equal(createSettingsStore(dir).get().externalAllowModelOverride, true);

  const before = readFileSync(join(dir, 'settings.json'), 'utf8');
  for (const bad of ['true', 'false', 1, 0, null, {}]) {
    assert.throws(() => store.set({ externalAllowModelOverride: bad }), /设置/, `expected rejection for ${JSON.stringify(bad)}`);
  }
  assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

  const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.38.0' });
  assert.equal(exported.settings.externalAllowModelOverride, true);

  const importedGood = sanitizeImportedSettings({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    settings: { externalAllowModelOverride: true }
  });
  assert.deepEqual(importedGood.patch, { externalAllowModelOverride: true });

  const importedBad = sanitizeImportedSettings({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    settings: { externalAllowModelOverride: 'yes', compact: false }
  });
  assert.deepEqual(importedBad.patch, { compact: false });
  assert.deepEqual(importedBad.skippedKeys, ['externalAllowModelOverride']);

  assert.equal(store.reset().externalAllowModelOverride, false);
  assert.equal(createSettingsStore(dir).get().externalAllowModelOverride, false);
});

test('Issue #447: composerHideVoiceButton defaults false, validates booleans, and stays portable across export/import', t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-settings-hide-voice-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const store = createSettingsStore(dir);
  assert.equal(DEFAULT_SETTINGS.composerHideVoiceButton, false);
  assert.equal(store.get().composerHideVoiceButton, false);
  assert.equal(store.set({ composerHideVoiceButton: true }).composerHideVoiceButton, true);
  assert.equal(createSettingsStore(dir).get().composerHideVoiceButton, true);
  assert.throws(() => store.set({ composerHideVoiceButton: 'yes' }), /设置/);
  const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.38.0' });
  assert.equal(exported.settings.composerHideVoiceButton, true);
  const imported = sanitizeImportedSettings({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    settings: { composerHideVoiceButton: true }
  });
  assert.deepEqual(imported.patch, { composerHideVoiceButton: true });
  assert.equal(store.reset().composerHideVoiceButton, false);
});

test('Issue #470: localizeHostUi defaults true, validates booleans, stays portable across export/import, and decouples host UI from Powertools/translation language', t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-settings-localize-host-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const store = createSettingsStore(dir);
  assert.equal(DEFAULT_SETTINGS.localizeHostUi, true);
  assert.equal(store.get().localizeHostUi, true);
  assert.equal(store.set({ language: 'zh-CN', localizeHostUi: false }).localizeHostUi, false);
  assert.equal(createSettingsStore(dir).get().localizeHostUi, false);

  const before = readFileSync(join(dir, 'settings.json'), 'utf8');
  for (const bad of ['true', 'false', 1, 0, null, {}]) {
    assert.throws(() => store.set({ localizeHostUi: bad }), /设置/);
  }
  assert.equal(readFileSync(join(dir, 'settings.json'), 'utf8'), before);

  assert.equal(resolveHostUiLanguage({ enabled: true, language: 'zh-CN', localizeHostUi: true }), 'zh-CN');
  assert.equal(resolveHostUiLanguage({ enabled: true, language: 'zh-CN', localizeHostUi: false }), 'en');
  assert.equal(resolveHostUiLanguage({ enabled: false, language: 'zh-CN', localizeHostUi: true }), 'en');
  assert.equal(resolveTranslateTargetLang({ language: 'zh-CN', localizeHostUi: false, betaTranslateTargetLang: '' }), 'zh-CN');
  assert.equal(resolveTranslateTargetLang({ language: 'en', localizeHostUi: false, betaTranslateTargetLang: 'zh-CN' }), 'zh-CN');

  const exported = exportSettingsPayload(store.get(), { pluginVersion: '2.38.0' });
  assert.equal(exported.settings.localizeHostUi, false);
  const imported = sanitizeImportedSettings({
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    settings: { localizeHostUi: false }
  });
  assert.deepEqual(imported.patch, { localizeHostUi: false });
  assert.equal(store.reset().localizeHostUi, true);
});
