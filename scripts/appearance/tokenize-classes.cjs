// One-shot codemod (M-08): rewrites Tailwind palette utilities to Kyu theme tokens.
// Neutrals -> surface/text/border tokens; emerald/green -> success; amber/yellow/orange -> warning;
// rose/red -> danger. `dark:` palette overrides are removed because tokens already switch with the mode.
// Usage: node scripts/appearance/tokenize-classes.cjs <files...>   (prints a per-file count)
const fs = require('fs');

const NEUTRAL = '(?:slate|gray|zinc|neutral|stone)';
const rules = [
  // dark: overrides of palette colours are redundant once the base is a token
  [new RegExp(`\\s?dark:(?:hover:|focus:|group-hover:)?(?:bg|text|border|ring|divide|shadow|fill|stroke|from|to|via)-(?:${NEUTRAL}|emerald|green|amber|yellow|orange|rose|red|white|black)(?:-\\d{2,3})?(?:/\\d{1,3})?(?=[\\s"'\`])`, 'g'), ''],

  // neutrals
  [new RegExp(`\\btext-${NEUTRAL}-(?:950|900|800)\\b`, 'g'), 'text-textPrimary'],
  [new RegExp(`\\btext-${NEUTRAL}-(?:700|600|500)\\b`, 'g'), 'text-textSecondary'],
  [new RegExp(`\\btext-${NEUTRAL}-(?:400|300)\\b`, 'g'), 'text-textTertiary'],
  [new RegExp(`\\bbg-${NEUTRAL}-(?:50)\\b`, 'g'), 'bg-canvas'],
  [new RegExp(`\\bbg-${NEUTRAL}-(?:100)\\b`, 'g'), 'bg-button-secondary'],
  [new RegExp(`\\bbg-${NEUTRAL}-(?:200)\\b`, 'g'), 'bg-pressed'],
  [new RegExp(`\\bbg-${NEUTRAL}-(?:300|400)\\b`, 'g'), 'bg-track-off'],
  [new RegExp(`\\b(border|divide|ring)-${NEUTRAL}-(?:50|100|200)\\b`, 'g'), '$1-border'],
  [new RegExp(`\\b(border|divide|ring)-${NEUTRAL}-(?:300|400)\\b`, 'g'), '$1-divider-dash'],
  [new RegExp(`\\bshadow-${NEUTRAL}-\\d{2,3}(?:/\\d{1,3})?`, 'g'), 'shadow-black/5'],
  [/\bbg-white\b(?!\/)/g, 'bg-surface'],

  // semantic: success
  [/\btext-(?:emerald|green)-\d{3}\b/g, 'text-success'],
  [/\bbg-(?:emerald|green)-(?:50|100)\b/g, 'bg-success-bg'],
  [/\bbg-(?:emerald|green)-(?:400|500|600|700)\b/g, 'bg-success'],
  [/\bborder-(?:emerald|green)-\d{2,3}\b/g, 'border-success-border'],
  // semantic: warning
  [/\btext-(?:amber|yellow|orange)-\d{3}\b/g, 'text-warning'],
  [/\bbg-(?:amber|yellow|orange)-(?:50|100)\b/g, 'bg-warning-bg'],
  [/\bbg-(?:amber|yellow|orange)-(?:400|500|600|700)\b/g, 'bg-warning'],
  [/\bborder-(?:amber|yellow|orange)-\d{2,3}\b/g, 'border-warning-border'],
  // semantic: danger
  [/\btext-(?:rose|red)-\d{3}\b/g, 'text-danger'],
  [/\bbg-(?:rose|red)-(?:50|100)\b/g, 'bg-danger-bg'],
  [/\bbg-(?:rose|red)-(?:400|500|600|700)\b/g, 'bg-danger'],
  [/\bborder-(?:rose|red)-\d{2,3}\b/g, 'border-danger-border'],

  // legacy brand blues -> theme primary / link
  [/\btext-\[#(?:265dad|2563eb|2b5a97|1d4ed8|1e40af|3f5585)\]/gi, 'text-link'],
  [/\b(bg|border|ring|fill|stroke|outline)-\[#(?:265dad|2563eb|2b5a97|1d4ed8|1e40af|3f5585)\]/gi, '$1-primary'],
  [/\bshadow-\[#(?:265dad|2563eb|2b5a97)\]/gi, 'shadow-spot'],
  [/\bshadow-blue-\d{3}\b/g, 'shadow-spot'],
  [/\b(?:bg-blue-(?:50|100)|bg-blue-subtle)\b/g, 'bg-today-band'],
  [/\btext-blue-(?:600|700|800)\b/g, 'text-link'],
  [/\bbg-\[var\(--color-accent-primary\)\]/g, 'bg-primary'],
  [/\b(text|bg|border)-\[var\(--color-([a-z-]+)\)\]/g, (m, a, b) => `${a}-${b}`],
  [/\bbg-\[#F3F4F6\]/gi, 'bg-segment'],
  [/\bbg-\[#F9FAFB\]/gi, 'bg-canvas'],
  // ink on the primary fill
  [/(\bbg-primary\b[^"'`]*?)\btext-white\b/g, '$1text-primary-text'],
  [/\btext-white\b([^"'`]*?\bbg-primary\b)/g, 'text-primary-text$1'],
];

let total = 0;
for (const f of process.argv.slice(2)) {
  let s = fs.readFileSync(f, 'utf8');
  let n = 0;
  for (const [re, to] of rules) s = s.replace(re, (...m) => { n++; return typeof to === 'function' ? to(...m) : to.replace('$1', m[1]); });
  if (n) { fs.writeFileSync(f, s); console.log(`${String(n).padStart(4)}  ${f}`); total += n; }
}
console.log(`${total} replacements`);
