// The page right after `page.setViewportSize`: the shell and its lists answer the new size a frame or more later, so
// what a spec asks of the page before that is about the size before.
import { expect, type Locator, type Page } from '@playwright/test';

import { scrolledTo } from './page-on-view';
import { painted } from './still';
import { PINNED_MENU_MIN } from './topbar';

/** How long the page may take to answer a new size: it does in a few frames. */
const FIT_TIMEOUT_MS = 10_000;

/** The width of each DataTable on view and of the columns it paints; `null` while the window is not `width` wide yet or
 *  the side menu is still pinned, or let go, as the size before had it. */
function layoutAt({ width, pinnedFrom }: { width: number; pinnedFrom: number }): string | null {
  const pane = document.querySelector('ion-split-pane');
  if (window.innerWidth !== width) return null;
  if (pane && pane.classList.contains('split-pane-visible') !== width >= pinnedFrom) return null;
  const lists = [...document.querySelectorAll('.data-table__scroll')].filter((list) => list.clientWidth > 0);
  const columns = (list: Element) =>
    [...list.querySelectorAll<HTMLElement>('thead [data-column]')].map((column) => [column.dataset.column, column.offsetWidth]);
  return JSON.stringify(lists.map((list) => [list.clientWidth, columns(list)]));
}

/**
 * Waits until the page is laid out for its size: the side menu pinned or let go as the width asks, and every DataTable
 * with the same columns, as wide, in two looks with a painted frame between them. A list fits its columns to its box in
 * the frame the box changes, so by the second look a column that no longer fits has left the row, with what it held.
 */
export async function fittedToSize(page: Page): Promise<void> {
  const size = page.viewportSize();
  if (!size) throw new Error('fittedToSize: the page has no size of its own');
  let last: string | null = null;
  await expect
    .poll(
      async () => {
        await painted(page);
        const now = await page.evaluate(layoutAt, { width: size.width, pinnedFrom: PINNED_MENU_MIN });
        const same = now !== null && now === last;
        last = now;
        return same;
      },
      { message: `the page laid out for ${size.width}x${size.height}`, timeout: FIT_TIMEOUT_MS, intervals: [16] },
    )
    .toBe(true);
}

/** Scrolls to `target` where the page, once laid out for its size, shows it: a list folds the columns that do not fit a
 *  narrow page, with the controls in them. */
export async function scrolledToIfShown(target: Locator): Promise<void> {
  await fittedToSize(target.page());
  if (await target.isVisible()) await scrolledTo(target);
}
