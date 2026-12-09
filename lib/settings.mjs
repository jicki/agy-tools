import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';

import { SUPPORTED_LANGUAGES, matchLocale } from './locales/index.mjs';
export { SUPPORTED_LANGUAGES };

export const OVERVIEW_RANGE_OPTIONS = Object.freeze(['weeklyQuota', 'today', '24h', 'yesterday', 'week', 'month', '30d', 'all']);
export const TOKEN_UNITS = Object.freeze(['compact', 'zh']);
export const COMPOSER_INDICATOR_TONES = Object.freeze(['semantic', 'muted']);
export const THINKING_TRANSLATE_ENGINES = Object.freeze(['free', 'ai']);
export const THINKING_DISPLAY_MODES = Object.freeze(['replace', 'bilingual']);
export const THINKING_TRIGGER_MODES = Object.freeze(['auto', 'manual']);
export const AUTO_COLLAPSE_MCP_MODES = Object.freeze(['done', 'always']);
export const AUTO_SWITCH_QUOTA_GROUPS = Object.freeze(['any', 'active', 'gemini', 'claude']);
export const EXTERNAL_PERMISSIONS = Object.freeze(['read-only', 'workspace-write', 'workspace-exec', 'full-access']);
export const EXTERNAL_WORKER_EFFORTS = Object.freeze(['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']);
export const SETTINGS_EXPORT_FORMAT = 'agy-powertools-settings';
export const SETTINGS_EXPORT_SCHEMA_VERSION = 1;
export const SETTINGS_IMPORT_MAX_BYTES = 128 * 1024;
export const NON_PORTABLE_SETTING_KEYS = new Set(['enabled', 'multiAccount', 'accountPrivacyMode', 'autoSwitchAccount', 'autoSwitchQuotaGroup', 'extraAcpDirs', 'disabledAcpSourceIds', 'officePreview', 'betaThinkingTranslate', 'betaActivityTranslate', 'betaSidebarTitleTranslate', 'betaSidebarTitlePrompt', 'betaComposerPredict', 'betaPromptEnhance', 'betaPromptEnhanceContext', 'betaPromptEnhanceHistory', 'betaPromptEnhanceGlobalRules', 'betaPromptEnhanceInstructions', 'betaAiModel', 'betaAiTranslateModel', 'betaAiPredictModel', 'betaAiEnhanceModel', 'betaAiTranslateEffort', 'betaAiPredictEffort', 'betaAiEnhanceEffort', 'externalSubagents', 'externalWorkerTarget', 'externalPermission', 'externalCodexEffort', 'externalClaudeEffort', 'externalCodexServiceTier']);
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const BETA_CONTROL_RE = /[\x00-\x1f\x7f]/;

function isValidBetaAiModel(value) {
  return typeof value === 'string' && value.length <= 240 && !BETA_CONTROL_RE.test(value);
}

const BETA_MULTILINE_CONTROL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const BETA_ENHANCE_INSTRUCTIONS_MAX_LENGTH = 1000;

function isValidBetaPromptEnhanceInstructions(value) {
  return typeof value === 'string' && value.length <= 65536 && !BETA_MULTILINE_CONTROL_RE.test(value);
}

function sanitizeBetaPromptEnhanceInstructions(value) {
  let clean = String(value || '').replace(/\r\n?/g, '\n').trim();
  if (clean.length > BETA_ENHANCE_INSTRUCTIONS_MAX_LENGTH) {
    let end = BETA_ENHANCE_INSTRUCTIONS_MAX_LENGTH;
    const code = clean.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end -= 1;
    clean = clean.slice(0, end).trimEnd();
  }
  return clean;
}

const EXTERNAL_TARGET_MAX_LENGTH = 200;
const EXTERNAL_CODEX_EFFORT_RE = /^[a-zA-Z0-9_-]{0,32}$/;
const EXTERNAL_CODEX_SERVICE_TIER_RE = /^[a-zA-Z0-9_-]{0,32}$/;
const EXTERNAL_CLAUDE_EFFORTS = Object.freeze(['low', 'medium', 'high', 'xhigh', 'max']);

function isValidClaudeModelSlug(model) {
  return typeof model === 'string' && model.length <= EXTERNAL_TARGET_MAX_LENGTH && Boolean(model.trim())
    && !model.trimStart().startsWith('-') && !CONTROL_CHARS_RE.test(model);
}

function isValidExternalWorkerTarget(value) {
  if (typeof value !== 'string' || value.length > 256 || BETA_CONTROL_RE.test(value)) return false;
  const target = value.trim();
  if (target.startsWith('claude::')) {
    return !/[\u0080-\u009f\u2028\u2029]/u.test(value) && isValidClaudeModelSlug(target.slice('claude::'.length).trim());
  }
  return target.length <= EXTERNAL_TARGET_MAX_LENGTH;
}

const MAX_EXTRA_ACP_DIRS = 16;
const MAX_DISABLED_ACP_SOURCE_IDS = 64;
const ACP_SOURCE_ID_RE = /^[a-z0-9:_-]{1,64}$/i;

function isValidExtraAcpDirs(value) {
  if (!Array.isArray(value) || value.length > MAX_EXTRA_ACP_DIRS) return false;
  return value.every(item => typeof item === 'string' && Boolean(item.trim()) && item.length <= 512 && !CONTROL_CHARS_RE.test(item));
}

function normalizeExtraAcpDirs(value) {
  const out = [];
  const seen = new Set();
  for (const item of value) {
    const clean = item.trim();
    const key = process.platform === 'win32' ? clean.toLowerCase() : clean;
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function isValidDisabledAcpSourceIds(value) {
  if (!Array.isArray(value) || value.length > MAX_DISABLED_ACP_SOURCE_IDS) return false;
  return value.every(item => typeof item === 'string' && ACP_SOURCE_ID_RE.test(item.trim()));
}

function normalizeDisabledAcpSourceIds(value) {
  const out = [];
  const seen = new Set();
  for (const item of value) {
    const clean = item.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function isValidExternalClaudeEffort(value) {
  if (typeof value !== 'string' || value.length > 64 || BETA_CONTROL_RE.test(value)) return false;
  const clean = value.trim();
  return !clean || EXTERNAL_CLAUDE_EFFORTS.includes(clean);
}

function isValidExternalCodexEffort(value) {
  if (typeof value !== 'string' || value.length > 64 || BETA_CONTROL_RE.test(value)) return false;
  return EXTERNAL_CODEX_EFFORT_RE.test(value.trim());
}

function isValidExternalCodexServiceTier(value) {
  if (typeof value !== 'string' || value.length > 64 || BETA_CONTROL_RE.test(value)) return false;
  return EXTERNAL_CODEX_SERVICE_TIER_RE.test(value.trim());
}

function isValidExternalWorkerEffort(value) {
  if (typeof value !== 'string' || value.length > 64 || BETA_CONTROL_RE.test(value)) return false;
  return EXTERNAL_WORKER_EFFORTS.includes(value.trim());
}

const PASTE_COLLAPSE_MIN_THRESHOLD = 200;
const PASTE_COLLAPSE_MAX_THRESHOLD = 100000;
function clampPasteCollapseThreshold(value) {
  return Math.min(PASTE_COLLAPSE_MAX_THRESHOLD, Math.max(PASTE_COLLAPSE_MIN_THRESHOLD, Math.round(value)));
}

export function detectSystemLanguage({ locale, env = process.env } = {}) {
  const candidates = [
    locale,
    env?.LC_ALL,
    env?.LC_MESSAGES,
    env?.LANG,
    (() => { try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return ''; } })()
  ];
  for (const raw of candidates) {
    const clean = String(raw || '').trim().split('.')[0].split('@')[0].replaceAll('_', '-');
    if (!clean || /^(?:c|posix)$/i.test(clean)) continue;
    return matchLocale(clean);
  }
  return 'zh-CN';
}

export const DEFAULT_LANGUAGE = detectSystemLanguage();

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  includeCliUsage: true,
  includeT3Acp: false,
  includeOrcaAcp: false,
  includeExternalAcp: false,
  extraAcpDirs: [],
  disabledAcpSourceIds: [],
  sshCommandPaste: true,
  pasteCollapse: false,
  pasteCollapseThreshold: 2000,
  autoExpandThinking: false,
  autoCollapseMcpTools: false,
  autoCollapseMcpMode: 'done',
  customFont: '', customFontWeight: 0,
  compact: true, contextRing: true, speedStats: true, composerIndicatorTone: 'semantic', composerIndicatorCompact: false, composerQuota: false, composerQuotaWindow: 'auto', composerHideVoiceButton: false, timing: true, toolDetails: true, turnMeta: false,
  responseBranch: true, messageEdit: true, fileContextMenu: true, officePreview: false, localHtmlPreview: false, progress: true, overviewQuota: false, overviewCodexQuota: false, titlebarQuickPanel: false, keepTurnOutline:true, keepOverviewOpen:true, pinOverview:false, macAutoRelaunch:true, multiAccount:false, accountSwitcher:true, accountViewMode:'list', accountQuotaWindow:'5h', hideClaudeQuota:false, accountPrivacyMode:false, autoSwitchAccount:false, autoSwitchQuotaGroup:'any', stageUpdates:false, efficientIO:false, language: DEFAULT_LANGUAGE, localizeHostUi: true, overviewRange: 'weeklyQuota', tokenUnit: 'compact', contextLimit: 0, sessionContextLimit: false, sidebarProjectLimit: 0,
  betaThinkingTranslate: false, betaActivityTranslate: false, betaSidebarTitleTranslate: false, betaSidebarTitlePrompt: '', betaThinkingEngine: 'free', betaTranslateTargetLang: '', betaThinkingDisplay: 'replace', betaThinkingTrigger: 'auto', betaComposerPredict: false, betaPromptEnhance: false, betaPromptEnhanceContext: true, betaPromptEnhanceHistory: false, betaPromptEnhanceGlobalRules: false, betaPromptEnhanceInstructions: '', betaAiModel: '', betaAiTranslateModel: '', betaAiPredictModel: '', betaAiEnhanceModel: '', betaAiTranslateEffort: '', betaAiPredictEffort: '', betaAiEnhanceEffort: '',
  externalSubagents: false, externalWorkerTarget: '', externalPermission: 'read-only', externalAllowModelOverride: false, externalWorkerEffort: '', externalCodexEffort: '', externalClaudeEffort: '', externalCodexServiceTier: '', });
export function resolveHostUiLanguage(settings = {}) {
  if (settings?.enabled === false || settings?.localizeHostUi === false) return 'en';
  const uiLang = typeof settings?.language === 'string' ? settings.language.trim() : '';
  return SUPPORTED_LANGUAGES.includes(uiLang) ? uiLang : DEFAULT_SETTINGS.language;
}
export function resolveTranslateTargetLang(settings = {}) {
  const target = typeof settings?.betaTranslateTargetLang === 'string'
    ? settings.betaTranslateTargetLang.trim()
    : '';
  if (target && SUPPORTED_LANGUAGES.includes(target)) return target;
  const uiLang = typeof settings?.language === 'string' ? settings.language.trim() : '';
  return SUPPORTED_LANGUAGES.includes(uiLang) ? uiLang : DEFAULT_SETTINGS.language;
}
const betaAiEffortKeys = new Set(['betaAiTranslateEffort', 'betaAiPredictEffort', 'betaAiEnhanceEffort']);
const betaAiEfforts = new Set(['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh']);
const validSetting = (key,value) => betaAiEffortKeys.has(key) ? betaAiEfforts.has(value)
  : key === 'customFontWeight' ? [0,300,400,500,600,700].includes(value) : key === 'customFont' ? (typeof value === 'string' && value.length <= 128 && !/[;{}\\<>\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(value)) : key === 'pasteCollapseThreshold' ? (typeof value === 'number' && Number.isFinite(value)) : key === 'language' ? SUPPORTED_LANGUAGES.includes(value) : key === 'overviewRange' ? OVERVIEW_RANGE_OPTIONS.includes(value) : key === 'tokenUnit' ? TOKEN_UNITS.includes(value) : key === 'accountViewMode' ? ['list','card'].includes(value) : key === 'accountQuotaWindow' ? ['5h','weekly'].includes(value) : key === 'autoSwitchQuotaGroup' ? AUTO_SWITCH_QUOTA_GROUPS.includes(value) : key === 'composerQuotaWindow' ? ['auto','5h','weekly','both'].includes(value) : key === 'composerIndicatorTone' ? COMPOSER_INDICATOR_TONES.includes(value) : key === 'contextLimit' ? [0,256000,500000,1000000].includes(value) : key === 'sidebarProjectLimit' ? [0,1,2,3,4,5,10,-1].includes(value) : key === 'autoCollapseMcpMode' ? AUTO_COLLAPSE_MCP_MODES.includes(value) : key === 'betaThinkingEngine' ? THINKING_TRANSLATE_ENGINES.includes(value) : key === 'betaTranslateTargetLang' ? (value === '' || SUPPORTED_LANGUAGES.includes(value)) : key === 'betaThinkingDisplay' ? THINKING_DISPLAY_MODES.includes(value) : key === 'betaThinkingTrigger' ? THINKING_TRIGGER_MODES.includes(value) : key === 'betaSidebarTitlePrompt' ? (typeof value === 'string' && value.length <= 600 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) : key === 'betaPromptEnhanceInstructions' ? isValidBetaPromptEnhanceInstructions(value) : (key === 'betaAiModel' || key === 'betaAiTranslateModel' || key === 'betaAiPredictModel' || key === 'betaAiEnhanceModel') ? isValidBetaAiModel(value) : key === 'externalWorkerTarget' ? isValidExternalWorkerTarget(value) : key === 'externalPermission' ? EXTERNAL_PERMISSIONS.includes(value) : key === 'externalWorkerEffort' ? isValidExternalWorkerEffort(value) : key === 'externalCodexEffort' ? isValidExternalCodexEffort(value) : key === 'externalClaudeEffort' ? isValidExternalClaudeEffort(value) : key === 'externalCodexServiceTier' ? isValidExternalCodexServiceTier(value) : key === 'extraAcpDirs' ? isValidExtraAcpDirs(value) : key === 'disabledAcpSourceIds' ? isValidDisabledAcpSourceIds(value) : typeof value === 'boolean';
const coerceSetting = (key, value) => key === 'customFont' || key === 'betaSidebarTitlePrompt' ? value.trim() : key === 'pasteCollapseThreshold' ? clampPasteCollapseThreshold(value) : key === 'betaPromptEnhanceInstructions' ? sanitizeBetaPromptEnhanceInstructions(value) : key === 'extraAcpDirs' ? normalizeExtraAcpDirs(value) : key === 'disabledAcpSourceIds' ? normalizeDisabledAcpSourceIds(value) : (key === 'betaAiModel' || key === 'betaAiTranslateModel' || key === 'betaAiPredictModel' || key === 'betaAiEnhanceModel' || key === 'externalWorkerTarget' || key === 'externalWorkerEffort' || key === 'externalCodexEffort' || key === 'externalClaudeEffort' || key === 'externalCodexServiceTier') ? value.trim() : value;
export function normalizeSettings(value = {}) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  let effective = raw;
  if (!Object.hasOwn(effective, 'externalWorkerEffort') && Object.hasOwn(effective, 'externalCodexEffort') && isValidExternalWorkerEffort(effective.externalCodexEffort)) {
    effective = { ...effective, externalWorkerEffort: effective.externalCodexEffort };
  }
  if (!Object.hasOwn(effective, 'includeExternalAcp') && (effective.includeT3Acp === true || effective.includeOrcaAcp === true)) {
    effective = { ...effective, includeExternalAcp: true };
  }
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [key, validSetting(key, effective[key]) ? coerceSetting(key, effective[key]) : (Array.isArray(fallback) ? [...fallback] : fallback)]));
}

export function exportSettingsPayload(currentSettings = {}, { pluginVersion = '' } = {}) {
  const source = currentSettings && typeof currentSettings === 'object' && !Array.isArray(currentSettings) ? currentSettings : {};
  const normalized = normalizeSettings(source);
  const exported = {};
  for (const [key, value] of Object.entries(normalized)) {
    if (NON_PORTABLE_SETTING_KEYS.has(key)) continue;
    exported[key] = value;
  }
  return {
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    pluginVersion: typeof pluginVersion === 'string' ? pluginVersion : '',
    exportedAt: new Date().toISOString(),
    settings: exported
  };
}

export function sanitizeImportedSettings(rawPayload) {
  const fail = (code, msg) => {
    const err = new Error(msg);
    err.code = code;
    throw err;
  };
  let payload;
  if (typeof rawPayload === 'string') {
    if (Buffer.byteLength(rawPayload, 'utf8') > SETTINGS_IMPORT_MAX_BYTES) {
      fail('too-large', '设置导入文件过大（超过 128 KB 限制）');
    }
    try { payload = JSON.parse(rawPayload); } catch { fail('invalid-json', '设置导入文件 JSON 格式无效'); }
  } else if (rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)) {
    let serializedSize = 0;
    try { serializedSize = Buffer.byteLength(JSON.stringify(rawPayload), 'utf8'); } catch { fail('invalid-data', '设置导入数据格式无效'); }
    if (serializedSize > SETTINGS_IMPORT_MAX_BYTES) {
      fail('too-large', '设置导入文件过大（超过 128 KB 限制）');
    }
    payload = rawPayload;
  } else {
    fail('invalid-data', '设置导入数据格式无效');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    fail('invalid-data', '设置导入数据格式无效');
  }
  if (payload.format !== SETTINGS_EXPORT_FORMAT) {
    fail('invalid-format', '不支持的设置文件格式');
  }
  if (!Number.isInteger(payload.schemaVersion) || payload.schemaVersion < 1 || payload.schemaVersion > SETTINGS_EXPORT_SCHEMA_VERSION) {
    fail('unsupported-version', '不支持的设置文件版本');
  }
  if (!payload.settings || typeof payload.settings !== 'object' || Array.isArray(payload.settings)) {
    fail('missing-settings', '设置文件缺少有效的 settings 配置对象');
  }
  const patch = {};
  const skippedKeys = [];
  const importedSettings = payload.settings;
  for (const [key, rawValue] of Object.entries(importedSettings)) {
    if (NON_PORTABLE_SETTING_KEYS.has(key) || !Object.hasOwn(DEFAULT_SETTINGS, key)) {
      skippedKeys.push(key);
      continue;
    }
    const value = rawValue;
    if (!validSetting(key, value)) {
      skippedKeys.push(key);
      continue;
    }
    patch[key] = coerceSetting(key, value);
  }
  const importedKeys = Object.keys(patch);
  if (importedKeys.length === 0) {
    fail('no-applicable-settings', '未找到可应用的有效设置项');
  }
  return {
    patch,
    appliedCount: importedKeys.length,
    importedKeys,
    skippedKeys
  };
}

export function createSettingsStore(directory = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-powertools')) {
  const path = join(directory, 'settings.json');
  let current = DEFAULT_SETTINGS;
  return {
    peek() { return { ...current }; },
    get() {
      try {
        current = existsSync(path) ? normalizeSettings(JSON.parse(readFileSync(path, 'utf8'))) : normalizeSettings({});
      }
      catch { current = normalizeSettings({}); }
      return { ...current };
    },
    set(patch) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('设置格式无效');
      for (const [key, value] of Object.entries(patch)) {
        if (!Object.hasOwn(DEFAULT_SETTINGS, key) || !validSetting(key,value)) throw new Error('设置选项无效');
      }
      const existing = this.get();
      const syncedPatch = { ...patch };
      const hasWorkerEffort = Object.hasOwn(patch, 'externalWorkerEffort');
      const hasCodexEffort = Object.hasOwn(patch, 'externalCodexEffort');
      const hasClaudeEffort = Object.hasOwn(patch, 'externalClaudeEffort');
      const effectiveTarget = String(
        Object.hasOwn(patch, 'externalWorkerTarget') ? patch.externalWorkerTarget : existing.externalWorkerTarget
      ).trim();
      const isClaudeTarget = effectiveTarget.startsWith('claude::');
      const isCompanionTarget = effectiveTarget.startsWith('mod:');
      if (hasWorkerEffort && !hasCodexEffort && !isClaudeTarget && !isCompanionTarget) {
        syncedPatch.externalCodexEffort = coerceSetting('externalWorkerEffort', patch.externalWorkerEffort);
      } else if (hasCodexEffort && !hasWorkerEffort) {
        const coercedCodex = coerceSetting('externalCodexEffort', patch.externalCodexEffort);
        if (isValidExternalWorkerEffort(coercedCodex)) {
          syncedPatch.externalWorkerEffort = coercedCodex;
        }
      }
      if (hasWorkerEffort && !hasClaudeEffort && isClaudeTarget) {
        const coercedWorker = coerceSetting('externalWorkerEffort', patch.externalWorkerEffort);
        if (isValidExternalClaudeEffort(coercedWorker)) {
          syncedPatch.externalClaudeEffort = coercedWorker;
        }
      } else if (hasClaudeEffort && !hasWorkerEffort && isClaudeTarget) {
        syncedPatch.externalWorkerEffort = coerceSetting('externalClaudeEffort', patch.externalClaudeEffort);
      }
      const value = normalizeSettings({ ...existing, ...syncedPatch });
      atomicWriteJson(path, value);
      current = value;
      return { ...current };
    },
    reset() {
      return this.set({ ...DEFAULT_SETTINGS });
    }
  };
}
