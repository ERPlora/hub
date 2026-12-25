// Whether what a screen says can be read where it is: whole inside the window and inside the box that scrolls it, with
// nothing painted over it. Playwright's `toBeInViewport` does not see a sticky bar or a window's buttons over a text.
import { expect, type Locator } from '@playwright/test';

import { settled } from './still';

/** The points of `said` where something else is painted, or nothing (past the window): corners, edges and centre. */
const coveredPoints = (said: Element): string[] => {
  const { left, right, top, bottom } = said.getBoundingClientRect();
  if (right - left < 1 || bottom - top < 1) return ['not painted'];
  const inset = 2;
  return [top + inset, (top + bottom) / 2, bottom - inset].flatMap((y) =>
    [left + inset, (left + right) / 2, right - inset].flatMap((x) => {
      const over = document.elementFromPoint(x, y);
      if (over && said.contains(over)) return [];
      const what = over ? `<${over.localName} class="${over.className}">` : 'the edge of the window';
      return [`(${Math.round(x)}, ${Math.round(y)}) under ${what}`];
    }),
  );
};

/** `said` is read whole once the page is still. */
export async function expectUncovered(said: Locator, message: string): Promise<void> {
  await expect(said, message).toBeVisible();
  await settled(said.page());
  expect(await said.evaluate(coveredPoints), message).toEqual([]);
}
