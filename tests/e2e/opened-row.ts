// A DataTable row and what waits under it: on a narrow page the columns that do not fit leave the row and show in the
// row its arrow opens below it.
import { expect, type Locator, type Page } from '@playwright/test';

import { shown } from './page-on-view';
import { settled } from './still';

/** What waits under `row`, opened with its arrow (left open if it already is). Only for a row that has an arrow. */
export async function openRowUnder(page: Page, row: Locator): Promise<Locator> {
  await settled(page);
  const arrow = row.locator('.data-table__expand');
  if ((await arrow.getAttribute('aria-expanded')) !== 'true') await arrow.click();
  return page.locator(`[id="${await arrow.getAttribute('aria-controls')}"]`);
}

/** How long the table may take, once the page settles, to give a row the arrow of what does not fit. */
const ARROW_WAIT_MS = 1_000;

/** `row` with what waits under it, opened with its arrow where a column does not fit; the row alone where all fit.
 *  The table fits its columns a frame or more after the page settles (or after a search answers), so the arrow is
 *  waited for a moment before the row is taken as whole. */
export async function openedRow(page: Page, row: Locator): Promise<Locator> {
  await settled(page);
  const arrow = row.locator('.data-table__expand').first();
  const hasArrow = await arrow.waitFor({ state: 'attached', timeout: ARROW_WAIT_MS }).then(
    () => true,
    () => false,
  );
  return hasArrow ? row.or(await openRowUnder(page, row)) : row;
}

/** Retries `check` on `row` and what waits under it until it passes. After a resize the table fits its columns to its
 *  box a frame or more after the page settles (the side menu leaves a frame after the window narrows), so a first look
 *  can find the row as the width before painted it. `check` gives its own expectations a short timeout. */
export async function expectInOpenedRow(page: Page, row: Locator, check: (opened: Locator) => Promise<void>): Promise<void> {
  await expect(async () => check(await openedRow(page, row))).toPass({ intervals: [250, 500, 1000], timeout: 15_000 });
}

/** The short timeout of an expectation inside `expectInOpenedRow`, which retries the whole look. */
export const ONE_LOOK = { timeout: 1_000 };

/** `table`'s row `id` shows `text`, in the row or, opened with its arrow, under it. A table inside a sheet passes the
 *  sheet as `within`: the page on screen does not hold its overlays. */
export async function expectRowShows(page: Page, table: string, id: string, text: string | RegExp, within: Locator = shown(page)): Promise<void> {
  const row = within.locator(`[data-testid=${table}-row][data-id="${id}"]`);
  await expectInOpenedRow(page, row, (opened) => expect(opened.filter({ hasText: text }).first(), `${table} ${id}: ${String(text)}`).toBeVisible(ONE_LOOK));
}
