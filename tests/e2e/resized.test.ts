// @vitest-environment node
// flow: ninguno — e2e harness (hub#4791)
// `scrolledToIfShown()` (resized.ts) right after `page.setViewportSize`: the shell and its lists answer the new size a
// frame or more later, and a list folds the columns that no longer fit, with the control a spec is about to scroll to.
// Asked before that, the control is still on view, and the scroll waits for one that left.
import type { Locator, Page } from '@playwright/test';
import { describe, expect, it } from 'vitest';

import { helpersAndSpecs, read } from './e2e-sources';
import { fittedToSize, scrolledToIfShown } from './resized';

/** A page that answers each look at its layout with the next of `looks` (`null`: the shell has not answered the size),
 *  and keeps the last one. Its control is on view while the layout seen is not `folded`. */
function pageWith(looks: (string | null)[]) {
  let seen = 0;
  const scrolls: unknown[] = [];
  const now = () => looks[Math.min(seen, looks.length) - 1] ?? looks[0];
  const page = {
    viewportSize: () => ({ width: 375, height: 667 }),
    evaluate: async (_run: unknown, asked?: unknown) => {
      if (asked === undefined) return undefined; // painted(): a frame, not a look
      seen += 1;
      return now();
    },
  } as unknown as Page;
  const target = {
    page: () => page,
    isVisible: async () => now() !== 'folded',
    scrollIntoViewIfNeeded: async (options?: unknown) => {
      scrolls.push(options);
    },
  } as unknown as Locator;
  return { page, target, scrolls, looks: () => seen };
}

describe('fittedToSize() waits for the shell and its lists to answer the new size (hub#4791)', () => {
  it('waits while the shell has not answered and until the lists read the same twice in a row', async () => {
    const list = pageWith([null, null, 'wide', 'folded', 'folded']);

    await fittedToSize(list.page);

    expect(list.looks()).toBe(5);
  });
});

describe('scrolledToIfShown() asks once the page fits its size (hub#4791)', () => {
  it('leaves alone a control its list folds for the new size, on view when the size changed', async () => {
    const list = pageWith(['wide', 'folded', 'folded']);

    await scrolledToIfShown(list.target);

    expect(list.scrolls).toEqual([]);
  });

  it('scrolls to a control that stays on view, and never without a limit', async () => {
    const list = pageWith(['wide', 'narrow', 'narrow']);

    await scrolledToIfShown(list.target);

    expect(list.scrolls).toEqual([{ timeout: expect.any(Number) }]);
  });
});

/** The questions of `source` whose answer decides a scroll in the same statement: `if (await x.isVisible()) await scrolledTo(x)`. */
const scrollsIfVisible = (source: string): string[] =>
  source.match(/if \(await [^\n]*\.isVisible\(\)\)\s*\{?\s*await [^\n]*(?:scrolledTo\(|scrollIntoViewIfNeeded\()/g) ?? [];

describe('no spec asks by itself whether to scroll', () => {
  it('only resized.ts scrolls to what it finds on view', () => {
    const own = helpersAndSpecs().filter((name) => name !== 'resized.ts' && scrollsIfVisible(read(name)).length > 0);
    expect(own, 'use scrolledToIfShown(target) of resized.ts').toEqual([]);
  });

  it('the check sees the question on one line and in a block', () => {
    expect(scrollsIfVisible('if (await target.isVisible()) await scrolledTo(target);')).toHaveLength(1);
    expect(scrollsIfVisible('if (await row.isVisible()) {\n  await row.scrollIntoViewIfNeeded();\n}')).toHaveLength(1);
    expect(scrollsIfVisible('if (await tabs.isVisible()) await tabs.click();\nawait scrolledTo(row);')).toEqual([]);
  });
});
