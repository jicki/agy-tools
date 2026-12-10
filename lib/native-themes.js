// 主题预设：只在插件自己的容器上重新定义语义色变量，靠 CSS 变量继承生效。
// 不写 :root、不改 documentElement 上的宿主变量（--background/--foreground 等），
// 所以 Antigravity 原生界面的配色不会被带着一起变。
export const AGY_THEMES = Object.freeze(['auto', 'warm', 'morandi', 'midnight', 'forest']);

export const AGY_THEME_LABELS = Object.freeze({
  auto: '跟随客户端',
  warm: '暖纸',
  morandi: '莫兰迪',
  midnight: '午夜',
  forest: '森林'
});

// 只覆盖插件自身渲染的容器与浮层：页面、快捷卡片、输入框流光、以及会 portal 到 body 的弹层。
// 这些类名都归插件所有，宿主元素不会被命中。
// 注入端可能在同一作用域重复求值（bundle 更新、宿主重连），内部表用 var 以便重复声明。
var AGY_THEME_TARGETS = ':is([data-agy-powertools-root],.pt-page,.agy-quick-card,.agy-composer-beam,.pt-popover-card,.pt-tip-pop,.pt-burn-pop)';

var AGY_THEME_PALETTES = Object.freeze({
  warm: Object.freeze({
    scheme: 'light',
    background: '#F7F1E3',
    card: '#FFFBF0',
    foreground: '#3B3229',
    muted: '#6B5D4B',
    border: '#E4D8C3',
    secondary: '#EFE6D4',
    primary: '#B4762A',
    sidebarMuted: '#EAE0CC'
  }),
  morandi: Object.freeze({
    scheme: 'light',
    background: '#EDEAE6',
    card: '#F6F4F1',
    foreground: '#3F3A36',
    muted: '#6A6259',
    border: '#DAD3CB',
    secondary: '#E4DFD9',
    primary: '#8A7F72',
    sidebarMuted: '#DED8D1'
  }),
  midnight: Object.freeze({
    scheme: 'dark',
    background: '#14161C',
    card: '#1B1E27',
    foreground: '#E7E9EE',
    muted: '#9BA3B4',
    border: '#2A2F3A',
    secondary: '#232732',
    primary: '#7AA2F7',
    sidebarMuted: '#20242F'
  }),
  forest: Object.freeze({
    scheme: 'light',
    background: '#EEF3EC',
    card: '#F7FBF5',
    foreground: '#24322A',
    muted: '#5A6B60',
    border: '#D3DFD3',
    secondary: '#E4EDE1',
    primary: '#2F7D5A',
    sidebarMuted: '#DCE7D8'
  })
});

export function resolveTheme(value) {
  return AGY_THEMES.includes(value) ? value : 'auto';
}

// 返回空串表示不覆盖任何变量，交给宿主自身的浅色/暗色配色。
export function buildThemeCss(theme) {
  const name = resolveTheme(theme);
  if (name === 'auto') return '';
  const palette = AGY_THEME_PALETTES[name];
  const declarations = [
    `--background:${palette.background}`,
    `--card:${palette.card}`,
    `--popover:${palette.card}`,
    `--foreground:${palette.foreground}`,
    `--popover-foreground:${palette.foreground}`,
    `--muted-foreground:${palette.muted}`,
    `--border:${palette.border}`,
    `--secondary:${palette.secondary}`,
    `--secondary-foreground:${palette.foreground}`,
    `--primary:${palette.primary}`,
    `--sidebar-muted:${palette.sidebarMuted}`,
    `color-scheme: ${palette.scheme}`
  ];
  return `html[data-agy-theme="${name}"] ${AGY_THEME_TARGETS}{\n  ${declarations.join(';\n  ')};\n}`;
}
