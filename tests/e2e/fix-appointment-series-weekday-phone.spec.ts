// flow: APPOINTMENT-F12 — on a phone, «Day of the week» of a new repeating appointment shared its row with «Repeat»,
// and with the iPhone's wider letters the select's arrow covered its last letter. On a phone each takes a row of its own.
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';

const PHONE = { width: 375, height: 667 };
const TABLET = { width: 820, height: 1180 };
const DESKTOP = { width: 1440, height: 900 };

/** How `select` sits in its form's grid: whether it takes the whole row, and the px between its label and its arrow. */
function placeOf(select: Locator): Promise<{ wholeRow: boolean; room: number }> {
  return select.evaluate((host) => {
    const box = host.getBoundingClientRect();
    const grid = (host.parentElement as HTMLElement).getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(host.shadowRoot?.querySelector('.label-text') as Node);
    const arrow = (host.shadowRoot?.querySelector('.select-icon') as Element).getBoundingClientRect();
    return { wholeRow: Math.abs(box.width - grid.width) < 1, room: arrow.left - text.getBoundingClientRect().right };
  });
}

for (const [viewport, wholeRow] of [
  [PHONE, true],
  [TABLET, false],
  [DESKTOP, false],
] as const) {
  const size = `${viewport.width}x${viewport.height}`;
  test(`APPOINTMENT-F12 at ${size}: «Day of the week» ends before the arrow, on a row of its own only on a phone`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, viewport, '/appointment/agenda');
    try {
      await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
      await shown(page).locator('[data-testid=appointment-series-add]').click();
      const form = page.locator('ion-modal[data-testid=series-form]');
      for (const testid of ['series-form-frequency', 'series-form-weekday']) {
        const select = form.locator(`[data-testid=${testid}]`);
        await expect(select).toBeVisible();
        const place = await placeOf(select);
        expect(place.wholeRow, `${testid} takes the whole row`).toBe(wholeRow);
        expect(place.room, `${testid}: px between its label and its arrow`).toBeGreaterThan(8);
      }
      await capture(page, `APPOINTMENT-F12-weekday-${size}`, { animations: 'disabled' });
    } finally {
      await context.close();
    }
  });
}
