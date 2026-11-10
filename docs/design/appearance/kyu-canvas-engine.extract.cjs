// Colour engine extracted verbatim from the approved Kyu — Color & Type System canvas
// (https://claude.ai/artifact/Raf5SXDprsHUZNktZb5WEQ, version 1794174427-57ae, identical in all 14 theme boards).
// Visual authority for M-08. Do not edit by hand; re-extract if the canvas changes.
module.exports = function buildCanvasTheme(palette, mode) {
    const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, p) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v * p + B[i] * (1 - p)).toString(16).padStart(2, '0')).join('').toUpperCase(); };
    const rgba = (h, a) => 'rgba(' + hx(h).join(',') + ',' + a + ')';
    const lum = (h) => { const c = hx(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bestInk = (bg, darkInk) => (cr('#FFFFFF', bg) >= 4.5 ? '#FFFFFF' : darkInk);
    const ensure = (fg, bgs, target, toward) => { for (let p = 0; p <= 1; p += 0.02) { const x = mix(toward, fg, p); if (bgs.every((b) => cr(x, b) >= target)) return x; } return toward; };
    const DIRS = {
      'Cobalt Porcelain': {
        tag: 'RETAINED REFERENCE', personality: 'Premium cobalt with harmonious pastels. The approved starting point.',
        why: 'Original cobalt hero, porcelain surfaces and navy sidebar are untouched. Folders follow the Pantone chart exactly: column 3 in light, column 4 in dark, so the dark mode keeps real colour.',
        risks: 'Column-4 fills are the strongest colour on the dark screen; they must stay on folders, chips and events, never whole panels.',
        light: { ground: '#DCE2EB', main: '#F3F5F9', sheet: '#FFFFFF', ink: '#0F172A', muted: '#46536A', faint: '#56637A', hair: '#E1E6EE', hero: '#2852C7', heroSub: '#C9D8FF', primary: '#2852C7', link: '#2852C7', spot: '#2852C7', side: '#131A2A' },
        dark: { ground: '#080B12', main: '#0F141E', sheet: '#171E2B', ink: '#E6EAF2', muted: '#AEB8C9', faint: '#8F9AAE', hair: '#263042', hero: '#3459C8', heroSub: '#C9D8FF', primary: '#3459C8', link: '#93B1FF', spot: '#7FA2FF', side: '#05070C' },
        courses: [['Peach', '#F5B262', '#EC8C52', 'PMS 150 / 1575'], ['Sage', '#8DD0B6', '#45B18E', 'PMS 338 / 339'], ['Lilac', '#BC93C8', '#B07EBA', 'PMS 2567 / 2577'], ['Powder blue', '#82B6DE', '#79A9D8', 'PMS 292 / 284']]
      },
      'Milkglass Mint': {
        tag: 'PASTEL DIRECTION', personality: 'Calm, botanical, refined and highly readable.',
        why: 'Eucalyptus primary on mint-tinted porcelain is the most restful set; powder blue, sage and lavender sit at the same softness, and turn into clear mint, sky and lilac blocks in dark.',
        risks: 'Mint primary is close to Done green; Done keeps its check icon and label everywhere.',
        light: { ground: '#DCE5E2', main: '#F2F7F5', sheet: '#FFFFFF', ink: '#12221E', muted: '#44564F', faint: '#556760', hair: '#DDE8E4', hero: '#2A7564', heroSub: '#CFF0E4', primary: '#2A7564', link: '#25705F', spot: '#2A7564', side: '#10201C' },
        dark: { ground: '#071110', main: '#0D1817', sheet: '#152321', ink: '#E3F1EC', muted: '#A9C2BA', faint: '#8CA69E', hair: '#22352F', hero: '#2A7262', heroSub: '#BFF0DF', primary: '#7FD6BC', primaryInk: '#0B1A16', link: '#86DCC2', spot: '#7FD6BC', side: '#040A09' },
        courses: [['Powder blue', '#C9E3F7', '#8EC3EC'], ['Sage', '#D2EBDC', '#8ED3AE'], ['Lavender', '#E2D8F6', '#B9A3EC'], ['Turquoise', '#C7ECEC', '#7CD3D0']]
      },
      'Lilac Soda': {
        tag: 'PASTEL DIRECTION', personality: 'Contemporary, creative, polished and memorable.',
        why: 'A muted violet primary keeps lilac grown-up; blush, blue mist and mint folders stop it reading as one-note purple. The dark mode is rich without neon.',
        risks: 'The lilac folder sits near the primary hue; keep the blush folder clearly pink.',
        light: { ground: '#E3DFEC', main: '#F6F4FA', sheet: '#FFFFFF', ink: '#1E1830', muted: '#504866', faint: '#625A78', hair: '#E6E1F0', hero: '#6B57A8', heroSub: '#E3DAFF', primary: '#6B57A8', link: '#6450A0', spot: '#6B57A8', side: '#1A1428' },
        dark: { ground: '#0C0A12', main: '#141119', sheet: '#1D1924', ink: '#EEE9F6', muted: '#BAB1CB', faint: '#9C93AE', hair: '#2E2838', hero: '#6650A8', heroSub: '#DCCFFF', primary: '#C2AEF5', primaryInk: '#17112A', link: '#C8B6F7', spot: '#C2AEF5', side: '#060509' },
        courses: [['Lilac', '#DCCBF6', '#B79CEE'], ['Blush', '#F6CFE2', '#F0A3C8'], ['Blue mist', '#CBDDF5', '#94BBEE'], ['Mint', '#CBEBDD', '#86D4B2']]
      },
      'Peach Cloud': {
        tag: 'PASTEL DIRECTION', personality: 'Approachable, editorial, relaxed and premium.',
        why: 'Dusty coral on warm porcelain feels like good paper; peach, apricot, sage and periwinkle balance warm and cool, and stay luminous on espresso-tinted dark.',
        risks: 'Coral primary is close to error red; errors keep their icon and wording, and the danger tone is pushed redder.',
        light: { ground: '#E9E1DA', main: '#FAF6F2', sheet: '#FFFDFB', ink: '#2A1D18', muted: '#5C4C45', faint: '#6E5E56', hair: '#EEE5DE', hero: '#B0533F', heroSub: '#FFD9CF', primary: '#B0533F', link: '#A94F44', spot: '#B0533F', side: '#231814' },
        dark: { ground: '#100B09', main: '#18120F', sheet: '#221A16', ink: '#F4EBE5', muted: '#C6B5AB', faint: '#A8978D', hair: '#362A24', hero: '#A64F3D', heroSub: '#FFD2C4', primary: '#F2A48F', primaryInk: '#2A140E', link: '#F5AE9B', spot: '#F2A48F', side: '#080504' },
        courses: [['Peach', '#F9D2BC', '#F2A27E'], ['Sage', '#D4E7D2', '#98CC94'], ['Periwinkle', '#D3D9F5', '#A4B1EE'], ['Apricot', '#FBDDAE', '#F0B970']]
      },
      'Blueberry Sorbet': {
        tag: 'PASTEL DIRECTION', personality: 'Modern, focused, slightly futuristic but not flashy.',
        why: 'Blueberry primary on misty blue-grey is the closest cousin to Cobalt; orchid and salmon folders add warmth, and the periwinkle dark mode is crisp with strong card separation.',
        risks: 'Baby-blue folder and blueberry primary share a hue family; the folder stays lighter and softer.',
        light: { ground: '#DCE2EC', main: '#F2F5FA', sheet: '#FFFFFF', ink: '#141B2E', muted: '#465069', faint: '#57617A', hair: '#DFE5EF', hero: '#3F55B5', heroSub: '#D2DBFF', primary: '#3F55B5', link: '#3A50AD', spot: '#3F55B5', side: '#121729' },
        dark: { ground: '#070A14', main: '#0E121D', sheet: '#161B29', ink: '#E7EBF5', muted: '#AEB6CB', faint: '#9098AF', hair: '#262D40', hero: '#4157B8', heroSub: '#D2DBFF', primary: '#9EB0F7', primaryInk: '#0E1430', link: '#A9B9F8', spot: '#9EB0F7', side: '#04060C' },
        courses: [['Baby blue', '#C8DDF8', '#8DB8F2'], ['Orchid', '#E5CDEE', '#C79BDD'], ['Salmon', '#FBD3C2', '#F4A68A'], ['Mint', '#CBEBDF', '#84D2B6']]
      },
      'Citrus Bloom': {
        tag: 'PASTEL DIRECTION', personality: 'Optimistic, fresh, sophisticated and distinctive.',
        why: 'A mature leaf-green primary grounds the citrus; pear, butter, lilac and apricot folders feel sunny in light and genuinely bright on olive-black in dark.',
        risks: 'Yellow never appears as text on light surfaces; butter folders use deep olive-brown labels.',
        light: { ground: '#E3E4D8', main: '#F7F7EF', sheet: '#FFFFFC', ink: '#1E2216', muted: '#4F5545', faint: '#616756', hair: '#E7E8DC', hero: '#56702F', heroSub: '#E1F0C2', primary: '#56702F', link: '#4F682B', spot: '#56702F', side: '#181C11' },
        dark: { ground: '#0B0D07', main: '#12150D', sheet: '#1B1F15', ink: '#EEF1E5', muted: '#B9BEAA', faint: '#9BA18C', hair: '#2D3224', hero: '#526C2C', heroSub: '#DDF0B4', primary: '#C3DE82', primaryInk: '#151B08', link: '#C6E08A', spot: '#C3DE82', side: '#050604' },
        courses: [['Pear', '#DDEFC2', '#B6DB7C'], ['Butter', '#F9EBB0', '#EED46A'], ['Lilac', '#E1D6F5', '#B9A3EA'], ['Apricot', '#FBD9B5', '#F2B173']]
      },
      'Midnight Sundae': {
        tag: 'DARK-MODE COLOUR-POP EXPERIMENT', personality: 'Expressive pastels that pop against dark mode, without going neon.',
        why: 'Sundae-style course colours (lilac, baby blue, pear, peach, lemon, pink, coral) sit on a disciplined neutral UI in light; in dark, the Today card itself becomes a lavender block and every folder is a luminous pastel on ink.',
        risks: 'The most colour on screen of the set. It works because surfaces stay neutral ink; adding colour to panels or headers would tip it into childish.',
        light: { ground: '#DEE0EA', main: '#F4F4F9', sheet: '#FFFFFF', ink: '#161629', muted: '#494A63', faint: '#5B5C76', hair: '#E2E2EE', hero: '#4B4FC4', heroSub: '#DADBFF', primary: '#4B4FC4', link: '#4549BC', spot: '#4B4FC4', side: '#14142A' },
        dark: { ground: '#08080F', main: '#0F1019', sheet: '#181926', ink: '#ECECF6', muted: '#B3B4C9', faint: '#9596AE', hair: '#2A2B3D', hero: '#B9A0F0', heroInk: '#16122E', heroSoft: 'rgba(22,18,46,.8)', heroSub: '#4A3A8E', heroNum: 'rgba(22,18,46,.9)', heroDot: 'rgba(0,0,0,.08)', heroChip: 'rgba(0,0,0,.1)', primary: '#A9A8FF', primaryInk: '#121230', link: '#B3B2FF', spot: '#A9A8FF', side: '#05050A' },
        courses: [['Lilac', '#E8D5FA', '#B9A0F0'], ['Baby blue', '#C9E9FA', '#8CCBF2'], ['Pear', '#E1F7D5', '#A9DC8E'], ['Peach', '#FDE2C3', '#F5B97E'], ['Lemon', '#FCF6B3', '#EBD76A'], ['Pink', '#FCDCF3', '#F2A3D2'], ['Coral', '#FAAEAD', '#F28A88']]
      }
    };
    const build = (name, mode) => {
      const dark = mode === 'Dark';
      const spec = DIRS[name] || DIRS['Cobalt Porcelain'];
      const b = dark ? spec.dark : spec.light;
      const t = Object.assign({ heroInk: '#FFFFFF', heroSoft: 'rgba(255,255,255,.88)', heroNum: 'rgba(255,255,255,.95)', heroDot: 'rgba(255,255,255,.12)', heroChip: 'rgba(255,255,255,.16)', primaryInk: '#FFFFFF' }, b);
      t.accent = b.primary;
      t.search = b.sheet; t.railBg = b.sheet; t.segOn = dark ? mix(b.ink, b.sheet, 0.1) : b.sheet;
      t.railBorder = dark ? b.hair : mix(b.ink, b.main, 0.14);
      t.mainBorder = dark ? 'rgba(255,255,255,.05)' : 'transparent';
      t.mainShadow = dark ? '0 30px 60px -40px rgba(0,0,0,.8)' : '0 30px 60px -40px ' + rgba(b.ink, 0.4);
      t.sheetBorder = b.hair; t.sheetShadow = dark ? 'none' : '0 1px 2px ' + rgba(b.ink, 0.04);
      t.axis = b.hair; t.trackOff = mix(b.ink, b.sheet, dark ? 0.13 : 0.09); t.todayBand = mix(b.spot, b.sheet, dark ? 0.13 : 0.07);
      t.seg = mix(b.ink, b.main, dark ? 0.07 : 0.05);
      t.folderShadow = dark ? '0 16px 28px -22px rgba(0,0,0,.9)' : '0 14px 26px -22px ' + rgba(b.ink, 0.45);
      t.btn = mix(b.ink, b.sheet, dark ? 0.07 : 0.05); t.dash = mix(b.ink, b.sheet, dark ? 0.22 : 0.17);
      t.wBg = b.sheet; t.wDot = mix(b.ink, b.sheet, dark ? 0.1 : 0.11); t.ring = mix(b.ink, b.main, 0.03); t.line = mix(b.ink, b.main, dark ? 0.11 : 0.12);
      t.wSh = dark ? 'rgba(0,0,0,.75)' : rgba(b.ink, 0.5);
      t.page = b.sheet; t.gutter = dark ? 'rgba(0,0,0,.5)' : rgba(b.ink, 0.16);
      t.badge = dark ? mix(b.ink, b.sheet, 0.1) : '#FFFFFF';
      t.badgeHead = b.spot; t.badgeHeadInk = bestInk(b.spot, dark ? b.main : '#141414');
      t.sideBtn = b.primary; t.sideBtnInk = t.primaryInk;
      t.navBg = b.primary; t.navInk = t.primaryInk;
      t.paper = dark ? '#E9ECF2' : '#FFFFFF'; t.paperLine = dark ? '#C5CAD3' : mix(b.ink, '#FFFFFF', 0.12);
      t.paperBack = dark ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.55)';
      t.done = dark ? '#6FD39A' : '#1E7A46'; t.doneBg = dark ? mix('#22C55E', b.sheet, 0.16) : '#E3F3E8'; t.doneBorder = dark ? mix('#22C55E', b.sheet, 0.4) : '#BFE3CB'; t.doneInk = dark ? '#9BE3B8' : '#17633A';
      t.checkOn = dark ? b.sheet : '#FFFFFF';
      const sem = (hexL, hexD) => { const base = dark ? hexD : hexL; const bg = mix(base, b.sheet, dark ? 0.16 : 0.1); return { ink: ensure(base, [bg, b.sheet], 4.6, dark ? '#FFFFFF' : '#000000'), bg, edge: mix(base, b.sheet, dark ? 0.35 : 0.28) }; };
      t.sSuccess = sem('#1E7A46', '#6FD39A'); t.sWarn = sem('#9A5B00', '#F2C27A'); t.sDanger = sem('#B42318', '#F49A90'); t.sInfo = sem('#2F5FC4', '#93B4F5');
      t.focus = dark ? b.primary : mix(b.primary, '#FFFFFF', 0.85);
      t.hover = mix(b.ink, b.sheet, dark ? 0.1 : 0.06); t.pressed = mix(b.ink, b.sheet, dark ? 0.16 : 0.1);
      t.primaryHover = dark ? mix('#FFFFFF', b.primary, 0.14) : mix('#000000', b.primary, 0.12);
      t.disabledBg = mix(b.ink, b.sheet, dark ? 0.08 : 0.06); t.disabledInk = mix(b.ink, b.sheet, dark ? 0.46 : 0.5);
      t.overlay = dark ? 'rgba(0,0,0,.6)' : rgba(b.ink, 0.36);
      const darkText = mix('#000000', b.ground, 0.4);
      const tone = ([cname, L, D, pms]) => {
        if (dark) {
          const tab = mix('#000000', D, 0.14);
          const deep = ensure(mix('#000000', D, 0.62), [D, tab], 6, '#000000');
          return { cname, pms: pms || '', hex: D, dot: D, tab, body: D, edge: 'transparent', deep, title: darkText, copy: ensure(mix(darkText, deep, 0.6), [D], 6, '#000000'), foot: 'rgba(0,0,0,.1)', footInk: darkText };
        }
        const tab = mix(D, L, 0.4);
        const deep = ensure(mix('#000000', D, 0.45), [L, tab], 5.2, '#000000');
        return { cname, pms: pms || '', hex: L, dot: ensure(D, [b.sheet], 3, '#000000'), tab, body: L, edge: mix(D, L, 0.22), deep, title: b.ink, copy: ensure(mix(b.ink, deep, 0.5), [L], 6, b.ink), foot: 'rgba(255,255,255,.5)', footInk: b.ink };
      };
      const P = { all: spec.courses.map(tone) };
      ['NET', 'IM', 'DSA'].forEach((k, i) => { P[k] = P.all[i]; });
      return { t, P, spec, dark };
    };
  return build(palette, mode);
};
