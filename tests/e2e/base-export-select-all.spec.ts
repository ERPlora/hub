// flow: BASE-F36
// «Seleccionar todo» in Export marks every app and only the data that travels: Time clock and Billing, whose data stays
// in the business, keep their «Datos» box off and unticked, and no empty «Datos de …» card shows up below the list.
// The two boxes of an app stay on its row, each under its column, on a phone too.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, scrolledTo, shown } from './page-on-view';
import { THREE_SIZES } from './screen';

const STAY = ['attendance', 'invoice'];

for (const size of THREE_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`BASE-F36 «Seleccionar todo» leaves unticked the data that does not travel, at ${label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedInSpanish(browser, size, '/settings?data=export#data');
    try {
      const testid = (id: string) => shown(page).locator(`[data-testid="${id}"]`);
      await testid('export-select-all').click();
      await expect(testid('export-data-inventory')).toHaveJSProperty('checked', true);
      await expect(testid('export-tables-inventory')).toBeVisible();

      for (const app of STAY) {
        await expect(shown(page).locator(`[data-testid="export-app"][data-id="${app}"]`)).toContainText('Sus datos no viajan en el archivo');
        await expect(testid(`export-app-${app}`)).toHaveJSProperty('checked', true);
        await expect(testid(`export-data-${app}`)).toHaveJSProperty('checked', false);
        await expect(testid(`export-data-${app}`)).toHaveJSProperty('disabled', true);
        await expect(testid(`export-tables-${app}`)).toHaveCount(0);
      }
      const middle = (id: string) => testid(id).evaluate((box) => box.getBoundingClientRect().top + box.getBoundingClientRect().height / 2);
      for (const app of ['inventory', ...STAY]) {
        const apart = Math.abs((await middle(`export-app-${app}`)) - (await middle(`export-data-${app}`)));
        expect(apart, `${app}: «App» and «Datos» on the same line at ${label}`).toBeLessThanOrEqual(1);
      }

      const cards = shown(page).locator('[data-testid^="export-tables-"]');
      await expect(cards.filter({ hasNot: page.locator('ion-checkbox') })).toHaveCount(0);

      expect(await horizontalOverflow(page), `no sideways scroll at ${label}`).toBeLessThanOrEqual(0);
      await scrolledTo(testid('export-data-attendance'));
      await capture(page, `base-export-select-all-${label}`);
      await scrolledTo(cards.first());
      await capture(page, `base-export-select-all-cards-${label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
