const buildCanvasTheme = require('../../docs/design/appearance/kyu-canvas-engine.extract.cjs');

const THEMES = [
  ['cobalt-porcelain', 'Cobalt Porcelain'],
  ['milkglass-mint', 'Milkglass Mint'],
  ['lilac-soda', 'Lilac Soda'],
  ['peach-cloud', 'Peach Cloud'],
  ['blueberry-sorbet', 'Blueberry Sorbet'],
  ['citrus-bloom', 'Citrus Bloom'],
  ['midnight-sundae', 'Midnight Sundae'],
];

// Token name -> value read from the canvas engine's theme object `t`.
const CORE = {
  ground: (t) => t.ground,
  canvas: (t) => t.main,
  surface: (t) => t.sheet,
  sidebar: (t) => t.side,
  border: (t) => t.hair,
  'text-primary': (t) => t.ink,
  'text-secondary': (t) => t.muted,
  'text-tertiary': (t) => t.faint,
  primary: (t) => t.primary,
  'primary-text': (t) => t.primaryInk,
  'primary-hover': (t) => t.primaryHover,
  link: (t) => t.link,
  'today-hero': (t) => t.hero,
  'hero-text': (t) => t.heroInk,
  'hero-text-soft': (t) => t.heroSoft,
  'hero-sub': (t) => t.heroSub,
  'hero-numeral': (t) => t.heroNum,
  'hero-dot': (t) => t.heroDot,
  'hero-chip': (t) => t.heroChip,
  'today-band': (t) => t.todayBand,
  spot: (t) => t.spot,
  'track-off': (t) => t.trackOff,
  'divider-dash': (t) => t.dash,
  'input-bg': (t) => t.search,
  hover: (t) => t.hover,
  pressed: (t) => t.pressed,
  'focus-ring': (t) => t.focus,
  'disabled-bg': (t) => t.disabledBg,
  'disabled-text': (t) => t.disabledInk,
  overlay: (t) => t.overlay,
  'button-secondary-bg': (t) => t.btn,
  'widget-bg': (t) => t.wBg,
  'widget-dot': (t) => t.wDot,
  'widget-ring': (t) => t.ring,
  'widget-line': (t) => t.line,
  'widget-shadow': (t) => t.wSh,
  'sidebar-active-bg': (t) => t.navBg,
  'sidebar-active-text': (t) => t.navInk,
  'sidebar-btn': (t) => t.sideBtn,
  'sidebar-btn-text': (t) => t.sideBtnInk,
  'calendar-badge-head': (t) => t.badgeHead,
  'calendar-badge-head-text': (t) => t.badgeHeadInk,
  'calendar-badge-body': (t) => t.badge,
  done: (t) => t.done,
  'done-bg': (t) => t.doneBg,
  'done-border': (t) => t.doneBorder,
  'done-text': (t) => t.doneInk,
  success: (t) => t.sSuccess.ink,
  'success-bg': (t) => t.sSuccess.bg,
  'success-border': (t) => t.sSuccess.edge,
  warning: (t) => t.sWarn.ink,
  'warning-bg': (t) => t.sWarn.bg,
  'warning-border': (t) => t.sWarn.edge,
  danger: (t) => t.sDanger.ink,
  'danger-bg': (t) => t.sDanger.bg,
  'danger-border': (t) => t.sDanger.edge,
  info: (t) => t.sInfo.ink,
  'info-bg': (t) => t.sInfo.bg,
  'info-border': (t) => t.sInfo.edge,
  paper: (t) => t.paper,
  'paper-line': (t) => t.paperLine,
};

const COURSE = {
  bg: (c) => c.body,
  tab: (c) => c.tab,
  edge: (c) => c.edge,
  text: (c) => c.deep,
  dot: (c) => c.dot,
  title: (c) => c.title,
  copy: (c) => c.copy,
  foot: (c) => c.foot,
};

function canvasTokens(themeName, mode) {
  const { t, P } = buildCanvasTheme(themeName, mode);
  const out = {};
  for (const [k, f] of Object.entries(CORE)) out[k] = f(t);
  P.all.forEach((c, i) => {
    for (const [k, f] of Object.entries(COURSE)) out[`course-${i + 1}-${k}`] = f(c);
  });
  return out;
}

module.exports = { THEMES, canvasTokens, buildCanvasTheme };
