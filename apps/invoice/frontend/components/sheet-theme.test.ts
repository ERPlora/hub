// The quote's sheet follows the theme on screen: its stylesheets paint background, text, borders and accents with the
// theme's tokens (`--ep-*`, Ionic's), never a colour written by hand, so that the dark theme makes it dark. Only print
// (`@media print`) may fix the paper's colours, as the PDF has them.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHEETS = ['quote-sheet.css', 'sheet-pieces.css'];

/** A literal colour: a hex value, an rgb/hsl call with numbers, a colour keyword or a fixed `color-scheme`. */
const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*\d+|:\s*(?:white|black)\b|color-scheme:\s*(?:light|dark)/gi;

/** `css` without its comments and without its `@media print` blocks. */
function screenRules(css: string): string {
  let text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (let start = text.indexOf('@media print'); start !== -1; start = text.indexOf('@media print')) {
    let depth = 0;
    let end = text.indexOf('{', start);
    for (; end < text.length; end += 1) {
      if (text[end] === '{') depth += 1;
      else if (text[end] === '}' && --depth === 0) break;
    }
    text = text.slice(0, start) + text.slice(end + 1);
  }
  return text;
}

/** The literal colours of `css` on screen, each with its line. */
function literals(css: string): string[] {
  return screenRules(css)
    .split('\n')
    .flatMap((line, index) => (line.match(LITERAL) ?? []).map((found) => `${index + 1}: ${found} in «${line.trim()}»`));
}

describe('literals', () => {
  it('finds a hand-written colour, also as the fallback of a token, and none in print or in a comment', () => {
    const css = [
      '.a { color: #1c2430; background: var(--x, #fff); }',
      '.b { box-shadow: 0 1px 3px rgba(17, 24, 39, 0.12); border-color: white; color-scheme: light; }',
      '/* #123456 */',
      '@media print { .c { background: #fff; } }',
      '.d { color: var(--ion-text-color); border: 1px solid color-mix(in srgb, var(--ion-text-color) 30%, transparent); }',
    ].join('\n');
    expect(literals(css).map((found) => found.split(' in ')[0])).toEqual(['1: #1c2430', '1: #fff', '2: rgba(17', '2: : white', '2: color-scheme: light']);
  });
});

describe('the sheet of a quote follows the theme', () => {
  it.each(SHEETS)('%s paints with the theme’s tokens, never a colour written by hand', (sheet) => {
    expect(literals(readFileSync(join(HERE, sheet), 'utf8'))).toEqual([]);
  });
});
