// flow: EXPENSE-F18, EXPENSE-F19, SALE-F34, CASH_REGISTER-F01, PRINTING-F06
// The text of a settings row does not touch the switch or the choice that ends it: in Expenses → Settings
// «Enviar los gastos de cada periodo» ran up to its switch. Measured on every such row of the settings of Expenses,
// Sales, Cash register and Printing, in Spanish, at the three sizes.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { whileSignedInSpanish } from './login';
import { FLEET_SIZES, LOADING, shown } from './page-on-view';

/** Ionic's margin between the text of a row and what ends it. */
const IONIC_GAP = 8;
const SCREENS = ['expense', 'sale', 'cash_register', 'printing'] as const;

appsOnForTheFile(['invoice', ...SCREENS]);

/** Of each row on screen that ends in a control, its text and the room between the text's box and the control. */
function rowGaps(page: Page): Promise<{ row: string; gap: number }[]> {
  return shown(page)
    .locator('ion-item:has(> [slot="end"]):visible')
    .evaluateAll((rows) =>
      rows.map((row) => {
        const text = row.querySelector('ion-label')!;
        const end = row.querySelector(':scope > [slot="end"]')!;
        return {
          row: text.innerText,
          gap: Math.round(end.getBoundingClientRect().left - text.getBoundingClientRect().right),
        };
      }),
    );
}

for (const app of SCREENS) {
  test(`${app}: the text of each settings row keeps clear of the control that ends it`, async ({ browser }) => {
    await whileSignedInSpanish(browser, FLEET_SIZES[0], `/${app}/settings`, async (page) => {
      for (const size of FLEET_SIZES) {
        await page.setViewportSize(size);
        await expect(shown(page).locator('ion-item > ion-toggle[slot="end"]').first()).toBeVisible();
        await expect(shown(page).locator(LOADING)).toHaveCount(0);
        const touching = (await rowGaps(page)).filter(({ gap }) => gap < IONIC_GAP);
        expect.soft(touching, `${app} at ${size.width}`).toEqual([]);
        await capture(page, `${app}-settings-row-end-${size.width}x${size.height}`);
      }
    });
  });
}
