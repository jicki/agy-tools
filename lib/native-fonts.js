export const AGY_FONT_SIZE_MIN = 12;
export const AGY_FONT_SIZE_MAX = 18;
export const AGY_FONT_SIZE_DEFAULT = 15;

export function resolveFontSize(value) {
  return Number.isInteger(value) && value >= AGY_FONT_SIZE_MIN && value <= AGY_FONT_SIZE_MAX
    ? value
    : AGY_FONT_SIZE_DEFAULT;
}

export function buildFontSizeCss(px = AGY_FONT_SIZE_DEFAULT) {
  const size = resolveFontSize(px);
  const scope = 'html[data-agy-font-size]';
  const text = ':is([data-markdown-root],p,li,pre,code,blockquote,h1,h2,h3,h4,h5,h6,.text-base,.text-sm,.text-compact)';
  return [
    `${scope}{--agy-font-size:${size}px}`,
    `${scope} [data-testid="agent-response"] ${text},`,
    `${scope} [data-testid="cascade-system-message-toolbar"] ${text},`,
    `${scope} [data-testid="agent-response"] [data-testid="agy-completion-tools-toggle"] ${text},`,
    `${scope} [data-testid="user-input-step"] :is(p,span,div,.text-base,.text-sm),`,
    `${scope} [data-testid="conversation-row-sidebar"] :is(span,p,.text-sm,.text-base){`,
    'font-size:var(--agy-font-size);line-height:1.5}',
  ].join('\n');
}
