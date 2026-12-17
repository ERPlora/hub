// flow: CASH_REGISTER-F11, INVOICE-F16
// Texts that reached a screen in English with the Hub in Spanish because they came as the server stored them or as
// Ionic writes them. In Cash register › a session › Movements, a sale paid online said «Online payment», the name Sales
// stores, where Sales says «Pago online». In a list's Filters panel, the button that clears a text box was named
// «reset» for a screen reader. Both screens are read in Spanish at three sizes, with the master QA's check that nothing
// on view is in the other language; what the file makes is deleted after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { cleanInventory, createProduct } from './inventory-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanSales, stamp } from './sale-helpers';
import { chargedOnline } from './sale-online-helpers';
import { THREE_SIZES } from './screen';
import { expectOneLanguage } from './screen-language';
import { untilStill } from './still';

const SKU = `E2E-ENG-${stamp()}`;
const opened = new Set<string>();

appsOnForTheFile(['invoice']);

test.afterAll(() => {
  forgetSessions(opened);
  cleanSales();
  psql('delete from sale_paymentmethod where not available_in_pos');
  cleanInventory();
});

/** `page` at each of the three sizes, read in Spanish and captured as `name`. */
async function inSpanishAtEachSize(page: Page, name: string, shownThere: Locator): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(shownThere).toBeVisible();
    await shownThere.scrollIntoViewIfNeeded();
    await untilStill(page);
    await expectOneLanguage(page, 'es', `${name} ${size.width}x${size.height}`);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
}

test('CASH_REGISTER-F11: a sale paid online reads «Pago online» in the movements of the session', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/cash_register/sessions');
  try {
    await saveSessionForTheSweep(context);
    const id = await freshSession(context, opened);
    await createProduct(context, { name: `e2e camiseta ${SKU}`, sku: SKU, price: 1210 });
    const { sale } = chargedOnline(SKU);

    await page.goto(`/cash_register/sessions/${id}`);
    // By its key: on the phone the table folds the concept away until the row is opened.
    const row = shown(page).locator(`[data-testid=cash-register-session-movements-row][data-id="sale-${sale.payments[0].id}"]`);
    await expect(row).toContainText('Pago online');
    await expect(row).not.toContainText('Online payment');
    await inSpanishAtEachSize(page, 'CASH_REGISTER-F11-online-payment-es', row);
  } finally {
    await context.close();
  }
});

test('INVOICE-F16: the button that clears a text box of the Filters panel is named «Borrar», never «reset»', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 761 }, '/invoice/invoices');
  try {
    const hook = (suffix: string): Locator => shown(page).locator(`[data-testid=invoice-list-${suffix}]`);
    await hook('filters-toggle').click();
    await expect(hook('filters-panel')).toBeVisible();
    const series = hook('filter-series_code');
    await series.locator('input').fill('F');
    const clear = series.locator('button.input-clear-icon');
    await expect(clear).toBeVisible();
    await expect(clear).toHaveAttribute('aria-label', 'Borrar');
    await expect(page.locator('[aria-label="reset"]')).toHaveCount(0);
    await inSpanishAtEachSize(page, 'INVOICE-F16-filters-clear-es', clear);
  } finally {
    await context.close();
  }
});
