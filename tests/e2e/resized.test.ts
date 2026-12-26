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
  let frames = 0;
  const scrolls: unknown[] = [];
  const now = () => looks[Math.min(seen, looks.length) - 1] ?? looks[0];
  const page = {
    viewportSize: () => ({ width: 375, height: 667 }),
    evaluate: async (_run: unknown, asked?: unknown) => {
      if (asked === undefined) {
        frames += 1; // painted(): a frame, not a look
        return undefined;
      }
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
  return { page, target, scrolls, looks: () => seen, frames: () => frames };
}

describe('fittedToSize() waits for the shell and its lists to answer the new size (hub#4791)', () => {
  it('waits while the shell has not answered and until the lists read the same twice in a row', async () => {
    const list = pageWith([null, null, 'wide', 'folded', 'folded']);

    await fittedToSize(list.page);

    expect(list.looks()).toBe(5);
    expect(list.frames(), 'a painted frame before each look').toBe(5);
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

/** How many lines after the question its scroll is looked for. */
const LINES_TO_SCROLL = 5;

/** The controls `source` asks whether the page shows and then scrolls to, a few lines below at most: `if (await
 *  x.isVisible()) await scrolledTo(x)`, in whatever words. What a spec asserts (`expect(await x.count())`) is no question. */
const scrollsIfVisible = (source: string): string[] =>
  [...source.matchAll(/(?<!expect\()await ([^\n]+?)\.(?:isVisible|isHidden|count)\(\)/g)]
    .filter(({ 0: question, 1: target, index }) => {
      const after = source.slice(index + question.length).split('\n').slice(0, LINES_TO_SCROLL + 1).join('\n');
      return after.includes(`scrolledTo(${target})`) || after.includes(`${target}.scrollIntoViewIfNeeded(`);
    })
    .map(([question]) => question);

describe('no spec asks by itself whether to scroll', () => {
  it('only resized.ts scrolls to what it finds on view', () => {
    const own = helpersAndSpecs().filter((name) => name !== 'resized.ts' && scrollsIfVisible(read(name)).length > 0);
    expect(own, 'use scrolledToIfShown(target) of resized.ts').toEqual([]);
  });

  it('the check sees the question however it is written, and not one about something else', () => {
    const asked = [
      'if (await target.isVisible()) await scrolledTo(target);',
      'if (await row.isVisible()) {\n  await settled(page);\n  await row.scrollIntoViewIfNeeded();\n}',
      'const seen = await target.isVisible();\nif (seen) await scrolledTo(target);',
      'if (width > 400 && (await target.isVisible())) await scrolledTo(target);',
      'if (\n  await target.isVisible()\n) await scrolledTo(target);',
      'if (!(await target.isVisible())) continue;\nawait scrolledTo(target);',
      'if (await target.isHidden()) return;\nawait target.scrollIntoViewIfNeeded();',
      'if (await list.getByRole("switch").count()) await scrolledTo(list.getByRole("switch"));',
    ];
    const others = [
      'if (await tabs.isVisible()) await tabs.click();\nawait scrolledTo(row);',
      'expect(await rows.count()).toBe(3);\nawait scrolledTo(rows);',
      'await expect(row).toBeVisible();\nawait scrolledTo(row);',
    ];
    expect(asked.filter((source) => scrollsIfVisible(source).length !== 1)).toEqual([]);
    expect(others.flatMap(scrollsIfVisible)).toEqual([]);
  });
});
