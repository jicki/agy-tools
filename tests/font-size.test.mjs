import test from 'node:test';
import assert from 'node:assert/strict';
import { AGY_FONT_SIZE_MIN, AGY_FONT_SIZE_MAX, AGY_FONT_SIZE_DEFAULT, buildFontSizeCss, resolveFontSize } from '../lib/native-fonts.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings.mjs';

test('字号默认值与范围', () => {
  assert.equal(AGY_FONT_SIZE_DEFAULT, 15);
  assert.equal(AGY_FONT_SIZE_MIN, 12);
  assert.equal(AGY_FONT_SIZE_MAX, 18);
  assert.equal(DEFAULT_SETTINGS.fontSize, 15);
});

test('越界与非法值回落到默认', () => {
  assert.equal(resolveFontSize(11), 15);
  assert.equal(resolveFontSize(19), 15);
  assert.equal(resolveFontSize('15'), 15);
  assert.equal(resolveFontSize(null), 15);
  assert.equal(resolveFontSize(12), 12);
  assert.equal(resolveFontSize(15), 15);
  assert.equal(resolveFontSize(18), 18);
});

test('设置校验拒绝越界与错误类型', () => {
  assert.equal(normalizeSettings({ fontSize: 11 }).fontSize, 15);
  assert.equal(normalizeSettings({ fontSize: 19 }).fontSize, 15);
  assert.equal(normalizeSettings({ fontSize: '15' }).fontSize, 15);
  assert.equal(normalizeSettings({ fontSize: 17 }).fontSize, 17);
});

test('生成的 CSS 只作用于聊天与侧栏，不含终端', () => {
  const css = buildFontSizeCss(15);
  assert.match(css, /--agy-font-size:\s*15px/);
  assert.match(css, /\[data-testid="agent-response"\]/);
  assert.match(css, /\[data-testid="user-input-step"\]/);
  assert.match(css, /\[data-testid="conversation-row-sidebar"\]/);
  assert.doesNotMatch(css, /terminal/i);
  assert.doesNotMatch(css, /xterm/i);
});

test('buildFontSizeCss 对越界值使用默认字号', () => {
  assert.match(buildFontSizeCss(99), /--agy-font-size:\s*15px/);
  assert.match(buildFontSizeCss(12), /--agy-font-size:\s*12px/);
});
