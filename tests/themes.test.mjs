import test from 'node:test';
import assert from 'node:assert/strict';
import { AGY_THEMES, AGY_THEME_LABELS, buildThemeCss, resolveTheme } from '../lib/native-themes.js';

const PRESETS = ['warm', 'morandi', 'midnight', 'forest'];

const declared = (css, name) => {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  return match ? match[1].trim() : null;
};

// WCAG 2.1 相对亮度与对比度，用来兜住"预设可微调但正文不能糊"这条。
const luminance = hex => {
  const [r, g, b] = hex.replace('#', '').match(/.{2}/g).map(pair => parseInt(pair, 16) / 255)
    .map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

test('五个主题预设，auto 排在最前且未知值回落到 auto', () => {
  assert.equal(AGY_THEMES.length, 5);
  assert.deepEqual([...AGY_THEMES], ['auto', 'warm', 'morandi', 'midnight', 'forest']);
  assert.equal(Object.isFrozen(AGY_THEMES), true);
  assert.equal(resolveTheme('warm'), 'warm');
  assert.equal(resolveTheme('auto'), 'auto');
  for (const bad of ['', 'dark', 'Warm', 'sepia', null, undefined, 0, 1, true, ['warm'], { theme: 'warm' }]) {
    assert.equal(resolveTheme(bad), 'auto', String(bad));
  }
});

test('每个预设都有中文标签', () => {
  assert.equal(Object.isFrozen(AGY_THEME_LABELS), true);
  assert.deepEqual(Object.keys(AGY_THEME_LABELS), [...AGY_THEMES]);
  assert.deepEqual({ ...AGY_THEME_LABELS }, { auto: '跟随客户端', warm: '暖纸', morandi: '莫兰迪', midnight: '午夜', forest: '森林' });
});

test('auto 不生成任何 CSS，完全交给宿主配色', () => {
  assert.equal(buildThemeCss('auto'), '');
  assert.equal(buildThemeCss('unknown'), '');
  assert.equal(buildThemeCss(), '');
});

test('四个预设各自覆盖核心色板，midnight 声明暗色', () => {
  for (const theme of PRESETS) {
    const css = buildThemeCss(theme);
    for (const variable of ['background', 'foreground', 'primary', 'muted-foreground', 'border', 'secondary', 'sidebar-muted']) {
      assert.match(css, new RegExp(`--${variable}:#[0-9A-Fa-f]{6}`), `${theme} 缺少 --${variable}`);
    }
    assert.match(css, new RegExp(`html\\[data-agy-theme="${theme}"\\]`));
    assert.equal(resolveTheme(theme), theme);
  }
  assert.match(buildThemeCss('midnight'), /color-scheme:\s*dark/);
  for (const theme of ['warm', 'morandi', 'forest']) assert.match(buildThemeCss(theme), /color-scheme:\s*light/);
});

test('主题挂在 html 主题属性上并作用于整个客户端，auto 不产出覆盖', () => {
  assert.equal(buildThemeCss('auto'), '');
  for (const theme of PRESETS) {
    const css = buildThemeCss(theme);
    const selector = css.slice(0, css.indexOf('{')).trim();
    // 全局生效：选择器就是 html[data-agy-theme="…"]，不再收窄到插件容器
    assert.equal(selector, `html[data-agy-theme="${theme}"]`, `${theme} 选择器应为全局主题属性`);
    // 宿主在 body[data-agy-theme] 上重定义变量，必须再用更高特异性的 body 规则压过它
    assert.ok(css.includes(`html[data-agy-theme="${theme}"] body{`), `${theme} 缺少 body 覆盖块`);
    // 仍然拒绝 :root 与未限定属性名的 html，避免绕过设置项永久改色
    assert.equal(css.includes(':root'), false, `${theme} 不得出现 :root`);
    assert.equal(/html(?!\[data-agy-theme=)/.test(css), false, `${theme} 不得出现未限定主题属性的 html 选择器`);
    // 末尾兜底：确保确实覆盖了客户端底色/文字色变量
    for (const name of ['--background', '--foreground', '--primary']) {
      assert.ok(css.includes(name), `${theme} 缺少 ${name}`);
    }
  }
});

test('正文与次要文字在各自背景上保持 4.5:1 以上对比度', () => {
  for (const theme of PRESETS) {
    const css = buildThemeCss(theme);
    const background = declared(css, 'background');
    const card = declared(css, 'card');
    const foreground = declared(css, 'foreground');
    const muted = declared(css, 'muted-foreground');
    assert.ok(contrast(foreground, background) >= 4.5, `${theme} 正文对比度不足`);
    assert.ok(contrast(foreground, card) >= 4.5, `${theme} 卡片正文对比度不足`);
    assert.ok(contrast(muted, background) >= 4.5, `${theme} 次要文字对比度不足`);
    assert.ok(contrast(muted, card) >= 4.5, `${theme} 卡片次要文字对比度不足`);
  }
});
