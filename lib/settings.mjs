import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';
import { AGY_THEMES } from './native-themes.js';
import { AGY_SB_STYLES, AGY_SB_PALETTES } from './native-sidebar-monitor.js';

export const DEFAULT_SETTINGS = Object.freeze({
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

export function resolveHostUiLanguage(settings = {}) {
  return settings?.enabled === false || settings?.localizeHostUi === false ? 'en' : 'zh-CN';
}

const validSetting = (key, value) => key === 'fontSize'
  ? Number.isInteger(value) && value >= 12 && value <= 18
  : key === 'theme'
    ? AGY_THEMES.includes(value)
    : key === 'sidebarBeamStyle' || key === 'composerBeamStyle'
      ? AGY_SB_STYLES.includes(value)
      : key === 'sidebarBeamPalette' || key === 'composerBeamPalette'
        ? AGY_SB_PALETTES.includes(value)
        : typeof value === 'boolean';

export function normalizeSettings(value = {}) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [key, validSetting(key, raw[key]) ? raw[key] : fallback]));
}

export function createSettingsStore(directory = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-tools')) {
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
      const value = normalizeSettings({ ...existing, ...patch });
      atomicWriteJson(path, value);
      current = value;
      return { ...current };
    },
    reset() {
      return this.set({ ...DEFAULT_SETTINGS });
    }
  };
}
