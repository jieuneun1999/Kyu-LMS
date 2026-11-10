// Diffs docs/design/appearance/kyu-appearance-tokens.json against the canvas engine.
// Exit 1 if any canvas-drawn token differs. Usage: node scripts/appearance/diff-tokens.cjs
const tokens = require('../../docs/design/appearance/kyu-appearance-tokens.json');
const { THEMES, canvasTokens } = require('./canvas-map.cjs');

const norm = (v) => String(v).replace(/\s+/g, '').toUpperCase();
let diffs = 0;
for (const [id, name] of THEMES) {
  for (const mode of ['light', 'dark']) {
    const want = canvasTokens(name, mode === 'dark' ? 'Dark' : 'Light');
    const have = tokens.themes[id][mode];
    for (const [k, v] of Object.entries(want)) {
      if (norm(have[k]) !== norm(v)) {
        diffs++;
        console.log(`${id}.${mode}.${k}: json=${have[k]} canvas=${v}`);
      }
    }
  }
}
console.log(diffs === 0 ? 'tokens.json matches canvas: 0 diffs' : `${diffs} diffs`);
process.exit(diffs ? 1 : 0);
