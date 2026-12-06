// What a list row shows, in the row or under it: where the table leaves a column out to fit its box (a phone), the
// value waits under the row, and a person opens the row with its arrow to read it.
import { expect, type Page } from '@playwright/test';

import { shown } from './helpers';

/** `table`'s row `id` shows `text` in the row or, opened with its arrow, under it. */
export async function expectRowShows(page: Page, table: string, id: string, text: string | RegExp): Promise<void> {
  const arrow = shown(page).locator(`[data-testid=${table}-row-${id}-expand]`);
  if ((await arrow.count()) && (await arrow.getAttribute('aria-expanded')) !== 'true') await arrow.click();
  const rowAndUnder = shown(page).locator(`[data-testid=${table}-row][data-id="${id}"], [data-testid=${table}-row-detail][data-id="${id}"]`);
  await expect(rowAndUnder.filter({ hasText: text }), `${table} ${id}: ${String(text)}`).toHaveCount(1);
}
