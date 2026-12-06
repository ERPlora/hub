// A DataTable row and what waits under it: on a narrow page the columns that do not fit leave the row and show in the
// row its arrow opens below it.
import type { Locator, Page } from '@playwright/test';

import { settled } from './helpers';

/** `row` with what waits under it, opened with its arrow where a column does not fit; the row alone where all fit. The
 *  table fits its columns to a new width a frame or more after a resize or a load, so the page settles first. */
export async function openedRow(page: Page, row: Locator): Promise<Locator> {
  await settled(page);
  const arrow = row.locator('.data-table__expand');
  if ((await arrow.count()) === 0) return row;
  if ((await arrow.getAttribute('aria-expanded')) !== 'true') await arrow.click();
  const under = await arrow.getAttribute('aria-controls');
  return under ? row.or(page.locator(`[id="${under}"]`)) : row;
}
