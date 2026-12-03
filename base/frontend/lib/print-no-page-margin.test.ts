// The stylesheet a paper imports to fill the sheet when the browser prints it (a receipt, a bill, an invoice): the page
// loses the browser's margin. It cannot be a named page: Ionic fixes the body in place and Chrome then ignores the page
// a paper names, so the rule is the page's own and holds for whatever prints once it is loaded.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

// Read from disk: Vitest empties a stylesheet imported in a test.
const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'print-no-page-margin.css'), 'utf8');

describe('print-no-page-margin.css', () => {
  it('takes the page margin away, on an unnamed page and with no other rule', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
    expect(rules).toMatch(/^@page \{ margin: 0;? \}$/);
  });
});
