// System › «Usage and plan» on a narrow page (BASE-F40): a phone, or a tablet beside the docked assistant, which leaves
// an 820 px window's page about 460 px. A value that is a sentence («Measured every night: …») used to take the whole
// width of a row of «For your information» and leave its name 0 px wide, one letter per line; beside the assistant the
// rows kept the four columns of a tablet and split «Measured every night…» word by word. The page decides, never the
// window. The browser lays it out (tests/e2e/base-system-usage-phone-rows.spec.ts and screens-text-fits.spec.ts); this
// keeps the sheet that decides it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { narrowPage } from '../__tests__/narrow-page';
import { figures, freshEachTest, open } from '../__tests__/system-usage';

vi.mock('@erplora/ui/shell', (actual) => import('../__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));

const SFC = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'SystemUsage.vue'), 'utf8');
const SHEET = /<style scoped>([\s\S]*)<\/style>/.exec(SFC)?.[1] ?? '';
const WIDE = '.system-usage--wide ';

const rules = (css: string): [string, string][] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => [rule[1].trim(), rule[2]]);

/** The sheet split in what a narrow page reads and what a wider one adds on top. */
function split(sheet: string): { narrow: [string, string][]; wider: [string, string][] } {
  const all = rules(sheet);
  return {
    narrow: all.filter(([selector]) => !selector.startsWith(WIDE)),
    wider: all.filter(([selector]) => selector.startsWith(WIDE)).map(([selector, body]) => [selector.slice(WIDE.length), body]),
  };
}

const selectors = (css: [string, string][]): string[] => css.map(([selector]) => selector);
const declarations = (css: [string, string][], selector: string): string => css.find(([name]) => name === selector)?.[1] ?? '';

/** A window as wide as a tablet's (820 px) whose page is `page` px wide. */
function tabletWithPage(page: number): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: /min-width: (\d+)px/.test(query) && 820 >= Number(/min-width: (\d+)px/.exec(query)?.[1]), media: query, addEventListener() {}, removeEventListener() {} }));
  narrowPage.value = page <= 767;
}

freshEachTest();
afterEach(() => {
  vi.unstubAllGlobals();
  narrowPage.value = false;
});

describe('SystemUsage on a narrow page', () => {
  const { narrow, wider } = split(SHEET);

  it('reads the sheet and its part for a wider page', () => {
    expect(selectors(narrow)).toContain('.system-usage-row');
    expect(selectors(wider)).toContain('.system-usage-row');
    expect(SHEET).not.toMatch(/@media/);
  });

  it('lays a row of «For your information» out as a row of «What you use»: the value under the whole name', () => {
    expect(selectors(narrow).filter((selector) => selector.includes('system-usage-row--info'))).toEqual([]);
  });

  it('keeps, on a wider page, the name in its column and the value beside it', () => {
    expect(declarations(wider, '.system-usage-row--info')).toMatch(/grid-template-columns:\s*10rem minmax\(0, 1fr\)/);
    expect(declarations(wider, '.system-usage-amount')).toMatch(/grid-column:\s*2;/);
  });

  // Beside the docked assistant an 820 px tablet's page is about 460 px: its rows go as on a phone.
  it('lays its rows out by the width of its page, not the window’s', async () => {
    tabletWithPage(820);
    const whole = await open(figures());
    expect(whole.wrapper.find('.system-usage').classes()).toContain('system-usage--wide');
    whole.wrapper.unmount();
    tabletWithPage(460);
    const beside = await open(figures());
    expect(beside.wrapper.find('.system-usage').classes()).not.toContain('system-usage--wide');
  });
});
