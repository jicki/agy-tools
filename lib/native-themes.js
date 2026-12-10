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

// 主题作用于整个客户端：覆盖 html 上的宿主变量，Antigravity 原生界面随之变色。
// `auto` 不产出任何 CSS，宿主保持客户端自身配色。
// 注入端可能在同一作用域重复求值（bundle 更新、宿主重连），内部表用 var 以便重复声明。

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
    `--card-foreground:${palette.foreground}`,
    `--sidebar:${palette.background}`,
    `--sidebar-foreground:${palette.foreground}`,
    `color-scheme: ${palette.scheme}`
  ];
  // 宿主自己会在 body[data-agy-theme] 上重定义这些变量，特异性高于 html[attr]。
  // 因此同时下发 html 与 html … body 两条：后者 (0,1,2) 压过宿主的 (0,1,1)。
  const block = `{\n  ${declarations.join(';\n  ')};\n}`;
  // 侧栏行的文字色来自继承而非变量，全局覆盖后它仍是旧值，这里显式指定
  const rows = `html[data-agy-theme="${name}"] [data-testid="conversation-row-sidebar"]{color:var(--foreground)}`;
  return `html[data-agy-theme="${name}"]${block}\nhtml[data-agy-theme="${name}"] body${block}\n${rows}`;
}
