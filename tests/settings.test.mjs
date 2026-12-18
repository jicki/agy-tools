import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createSettingsStore, DEFAULT_SETTINGS, normalizeSettings, resolveHostUiLanguage } from '../lib/settings.mjs';
import * as settingsModule from '../lib/settings.mjs';

const RETAINED_KEYS = ['enabled', 'fontSize', 'theme', 'compact', 'contextRing', 'speedStats', 'quickOverview', 'overviewQuota', 'progress', 'pinOverview', 'keepOverviewOpen', 'responseBranch', 'localizeHostUi', 'sidebarBeam', 'sidebarBeamStyle', 'sidebarBeamPalette', 'sidebarStatusPill', 'composerBeam', 'composerBeamStyle', 'composerBeamPalette'];
const NON_BOOLEAN_KEYS = ['fontSize', 'theme', 'sidebarBeamStyle', 'sidebarBeamPalette', 'composerBeamStyle', 'composerBeamPalette'];

function withStore(t, prefix = 'agy-settings-') {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return { directory, file: join(directory, 'settings.json'), store: createSettingsStore(directory) };
}

test('DEFAULT_SETTINGS has exactly the twenty retained keys with their defaults', () => {
  assert.deepEqual(Object.keys(DEFAULT_SETTINGS).sort(), [...RETAINED_KEYS].sort());
  assert.deepEqual({ ...DEFAULT_SETTINGS }, {
    enabled: true,
    fontSize: 15,
    theme: 'auto',
    compact: true,
    contextRing: true,
    speedStats: true,
    quickOverview: true,
    overviewQuota: true,
    progress: true,
    pinOverview: false,
    keepOverviewOpen: true,
    responseBranch: true,
    localizeHostUi: true,
    sidebarBeam: true,
    sidebarBeamStyle: 'prism',
    sidebarBeamPalette: 'gemini',
    sidebarStatusPill: true,
    composerBeam: true,
    composerBeamStyle: 'prism',
    composerBeamPalette: 'gemini'
  });
  assert.equal(Object.isFrozen(DEFAULT_SETTINGS), true);
});

test('settings persist, merge safely, and reject unknown options without changing saved data', t => {
  const { directory, file, store } = withStore(t);
  assert.deepEqual(store.get(), DEFAULT_SETTINGS);
  store.set({ compact: false, pinOverview: true });
  const reloaded = createSettingsStore(directory).get();
  assert.equal(reloaded.compact, false);
  assert.equal(reloaded.pinOverview, true);
  assert.equal(reloaded.contextRing, true);

  const before = readFileSync(file, 'utf8');
  for (const patch of [
    { customFont: 'Maple' }, { language: 'zh-CN' }, { timing: true }, { macAutoRelaunch: false },
    { compact: 'false' }, { pinOverview: 1 }, { quickOverview: 'yes' }, { overviewQuota: null },
    { compact: false, unknownKey: true }
  ]) {
    assert.throws(() => store.set(patch), /设置选项无效/, JSON.stringify(patch));
    assert.equal(readFileSync(file, 'utf8'), before);
  }
  for (const bad of [null, [], 'x', 1]) assert.throws(() => store.set(bad), /设置格式无效/);

  store.set({ enabled: false });
  assert.equal(store.get().enabled, false);
  store.set(DEFAULT_SETTINGS);
  assert.deepEqual(store.get(), DEFAULT_SETTINGS);
  store.set({ compact: false });
  assert.deepEqual(store.reset(), DEFAULT_SETTINGS);
  assert.deepEqual(store.get(), DEFAULT_SETTINGS);
});

test('every boolean key validates strictly and persists', t => {
  const { directory, store } = withStore(t);
  for (const key of RETAINED_KEYS.filter(k => !NON_BOOLEAN_KEYS.includes(k))) {
    for (const bad of ['true', 'false', 1, 0, null, {}]) assert.throws(() => store.set({ [key]: bad }), /设置选项无效/, `${key}=${String(bad)}`);
    const flipped = !DEFAULT_SETTINGS[key];
    assert.equal(store.set({ [key]: flipped })[key], flipped);
    assert.equal(createSettingsStore(directory).get()[key], flipped);
    store.set({ [key]: DEFAULT_SETTINGS[key] });
  }
});

test('fontSize accepts integers 12..18 and rejects everything else', t => {
  const { directory, file, store } = withStore(t, 'agy-font-size-');
  assert.equal(store.get().fontSize, 15);
  assert.equal(store.set({ fontSize: 12 }).fontSize, 12);
  assert.equal(createSettingsStore(directory).get().fontSize, 12);
  assert.equal(store.set({ fontSize: 18 }).fontSize, 18);
  assert.equal(createSettingsStore(directory).get().fontSize, 18);
  const before = readFileSync(file, 'utf8');
  for (const bad of [11, 19, '15', 15.5, NaN, Infinity, null, true, undefined, 0, -1]) {
    assert.throws(() => store.set({ fontSize: bad }), /设置选项无效/, String(bad));
    assert.equal(readFileSync(file, 'utf8'), before);
  }
  // 磁盘上的非法值回落为默认值，而不是整份丢弃。
  writeFileSync(file, JSON.stringify({ fontSize: 11, compact: false }));
  assert.equal(store.get().fontSize, 15);
  assert.equal(store.get().compact, false);
  writeFileSync(file, JSON.stringify({ fontSize: '15' }));
  assert.equal(store.get().fontSize, 15);
});

test('theme defaults to auto, accepts presets and falls back on anything else', t => {
  const { directory, file, store } = withStore(t, 'agy-theme-');
  assert.equal(store.get().theme, 'auto');
  for (const preset of ['warm', 'morandi', 'midnight', 'forest']) {
    assert.equal(store.set({ theme: preset }).theme, preset);
    assert.equal(createSettingsStore(directory).get().theme, preset);
  }
  const before = readFileSync(file, 'utf8');
  for (const bad of ['', 'Warm', 'sepia', 'auto ', 0, 1, true, false, null, undefined, ['warm'], { theme: 'warm' }]) {
    assert.throws(() => store.set({ theme: bad }), /设置选项无效/, JSON.stringify(bad));
    assert.equal(readFileSync(file, 'utf8'), before);
  }
  // 磁盘上的非法值回落为 auto，而不是整份丢弃。
  writeFileSync(file, JSON.stringify({ theme: 'sepia', compact: false }));
  assert.equal(store.get().theme, 'auto');
  assert.equal(store.get().compact, false);
  assert.equal(store.reset().theme, 'auto');
});

test('legacy settings.json keys are dropped on load and never written back', t => {
  const { file, store } = withStore(t, 'agy-legacy-settings-');
  writeFileSync(file, JSON.stringify({
    compact: false, titlebarQuickPanel: true, customFont: 'Maple', language: 'zh-CN', tokenUnit: 'zh',
    includeExternalAcp: true, betaPromptEnhance: true, externalSubagents: true, cnyRate: 7.2, currency: 'CNY'
  }));
  const loaded = store.get();
  assert.deepEqual(Object.keys(loaded).sort(), [...RETAINED_KEYS].sort());
  assert.equal(loaded.compact, false);
  assert.equal(loaded.quickOverview, true, 'renamed key falls back to its default, not the legacy value');
  store.set({ pinOverview: true });
  const written = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(Object.keys(written).sort(), [...RETAINED_KEYS].sort());

  for (const raw of [null, [], 'x', 3, undefined]) assert.deepEqual(normalizeSettings(raw), DEFAULT_SETTINGS);
  writeFileSync(file, '{not json');
  assert.deepEqual(store.get(), DEFAULT_SETTINGS);
});

test('retired settings helpers and import/export surface are gone', () => {
  for (const name of [
    'exportSettingsPayload', 'sanitizeImportedSettings', 'NON_PORTABLE_SETTING_KEYS', 'SETTINGS_EXPORT_FORMAT',
    'resolveTranslateTargetLang', 'OVERVIEW_RANGE_OPTIONS', 'TOKEN_UNITS', 'EXTERNAL_PERMISSIONS', 'AUTO_COLLAPSE_MCP_MODES'
  ]) assert.equal(Object.hasOwn(settingsModule, name), false, name);
});

test('resolveHostUiLanguage follows enabled and localizeHostUi only', () => {
  assert.equal(resolveHostUiLanguage({ enabled: true, localizeHostUi: true }), 'zh-CN');
  assert.equal(resolveHostUiLanguage({ enabled: true, localizeHostUi: false }), 'en');
  assert.equal(resolveHostUiLanguage({ enabled: false, localizeHostUi: true }), 'en');
  assert.equal(resolveHostUiLanguage({ enabled: false, localizeHostUi: false }), 'en');
  assert.equal(resolveHostUiLanguage({}), 'zh-CN');
  assert.equal(resolveHostUiLanguage(), 'zh-CN');
  assert.equal(resolveHostUiLanguage(DEFAULT_SETTINGS), 'zh-CN');
});

test('localizeHostUi toggle persists and reset restores it', t => {
  const { directory, store } = withStore(t, 'agy-settings-localize-host-');
  assert.equal(store.get().localizeHostUi, true);
  assert.equal(store.set({ localizeHostUi: false }).localizeHostUi, false);
  assert.equal(createSettingsStore(directory).get().localizeHostUi, false);
  assert.equal(resolveHostUiLanguage(store.get()), 'en');
  assert.equal(store.reset().localizeHostUi, true);
});

test('侧栏与输入框的动效、配色各自只接受内置取值，非法值回落默认', t => {
  const { file, store } = withStore(t, 'agy-sb-style-');
  for (const style of ['prism', 'silk', 'comet', 'orbit', 'frost', 'chrome']) {
    assert.equal(store.set({ sidebarBeamStyle: style }).sidebarBeamStyle, style);
    assert.equal(store.set({ composerBeamStyle: style }).composerBeamStyle, style);
  }
  for (const palette of ['gemini', 'aurora', 'sunset', 'ocean', 'sakura', 'emerald']) {
    assert.equal(store.set({ sidebarBeamPalette: palette }).sidebarBeamPalette, palette);
    assert.equal(store.set({ composerBeamPalette: palette }).composerBeamPalette, palette);
  }
  assert.equal(store.set({ sidebarStatusPill: false }).sidebarStatusPill, false);
  // 两套设置互不联动：
  store.set({ sidebarBeamStyle: 'silk', sidebarBeamPalette: 'aurora' });
  store.set({ composerBeamStyle: 'chrome', composerBeamPalette: 'ocean' });
  const both = store.get();
  assert.equal(both.sidebarBeamStyle, 'silk');
  assert.equal(both.sidebarBeamPalette, 'aurora');
  assert.equal(both.composerBeamStyle, 'chrome');
  assert.equal(both.composerBeamPalette, 'ocean');
  for (const bad of ['', 'halo', 'sweep', 'Prism', true, 1, null]) {
    assert.throws(() => store.set({ sidebarBeamStyle: bad }), /设置选项无效/, JSON.stringify(bad));
    assert.throws(() => store.set({ sidebarBeamPalette: bad }), /设置选项无效/, JSON.stringify(bad));
    assert.throws(() => store.set({ composerBeamStyle: bad }), /设置选项无效/, JSON.stringify(bad));
    assert.throws(() => store.set({ composerBeamPalette: bad }), /设置选项无效/, JSON.stringify(bad));
  }
  assert.throws(() => store.set({ sidebarStatusPill: 'yes' }), /设置选项无效/);
  writeFileSync(file, JSON.stringify({ sidebarBeamStyle: 'sweep', sidebarBeamPalette: 'neon', composerBeamStyle: 'halo', composerBeamPalette: 'neon' }));
  assert.equal(store.get().sidebarBeamStyle, 'prism');
  assert.equal(store.get().sidebarBeamPalette, 'gemini');
  assert.equal(store.get().composerBeamStyle, 'prism');
  assert.equal(store.get().composerBeamPalette, 'gemini');
});
