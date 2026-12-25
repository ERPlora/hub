// flow: CASH_REGISTER-F11, INVOICE-F16, PRINTING-F27
// Texts that reached a screen in English with the Hub in Spanish because they came as the server stored them or as
// Ionic writes them. In Cash register › a session › Movements, a sale paid online said «Online payment», the name Sales
// stores, where Sales says «Pago online». For a screen reader, the button that clears a text box of a list's Filters
// panel was «reset», the arrows and the year toggle of a date's calendar «Previous month», «Next month» and «Show year
// picker», and the eye of a password «Show password». Each screen is read in Spanish at three sizes, with the master
// QA's check that nothing on view is in the other language; what the file makes is deleted after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { openPicker } from './date-time-fields';
import { cleanInventory, createProduct } from './inventory-helpers';
import { openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { setUpOnWifi, wifiSetupApp } from './printing-helpers';
import { psql } from './psql';
import { cleanSales, stamp } from './sale-helpers';
import { chargedOnline } from './sale-online-helpers';
import { THREE_SIZES } from './screen';
import { expectOneLanguage } from './screen-language';
import { untilStill } from './still';

const SKU = `E2E-ENG-${stamp()}`;
const opened = new Set<string>();

appsOnForTheFile(['invoice', 'printing']);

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
    // Nobody at the till recorded it: the platform is named as the platform, never by its own mark.
    await expect(row).toContainText('Lo hizo la plataforma');
    await inSpanishAtEachSize(page, 'CASH_REGISTER-F11-online-payment-es', row);
  } finally {
    await context.close();
  }
});

test('INVOICE-F16: the button that clears a text box of the Filters panel is named «Borrar», never «reset»', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 761 }, '/invoice/invoices');
  try {
    const hook = (suffix: string): Locator => shown(page).locator(`[data-testid=invoice-list-${suffix}]`);
    await openFilters(page, 'invoice-list');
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

test('INVOICE-F16: the calendar of a date filter names its arrows and its year toggle in Spanish', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 761 }, '/invoice/invoices');
  try {
    const hook = (suffix: string): Locator => shown(page).locator(`[data-testid=invoice-list-${suffix}]`);
    // Opened anew at each size: a calendar left open while the window changes size stays where it was drawn.
    for (const size of THREE_SIZES) {
      const where = `INVOICE-F16-calendar-years-es-${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await page.goto('/invoice/invoices');
      await openFilters(page, 'invoice-list');
      const calendar = await openPicker(page, hook('filter-issue_date_from'), 'date');
      for (const name of ['Mes anterior', 'Mes siguiente', 'Mostrar el selector de año']) {
        await expect(calendar.locator(`button[aria-label="${name}"]`), `${where}: ${name}`).toHaveCount(1);
      }
      await expectOneLanguage(page, 'es', `${where} calendar`);
      await calendar.locator('.calendar-month-year-toggle').click();
      await expect(calendar.locator('button[aria-label="Ocultar el selector de año"]')).toHaveCount(1);
      await untilStill(page);
      await expectOneLanguage(page, 'es', `${where} years`);
      await capture(page, where);
    }
  } finally {
    await context.close();
  }
});

test('PRINTING-F27: the eye of the WiFi password says «Mostrar la contraseña» and «Ocultar la contraseña»', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/printing/printers');
  try {
    await wifiSetupApp(context, {
      brands: [{ id: 'iggual_wifi', name: 'Iggual WiFi', wifi: true }],
      name: 'Iggual WiFi (192.168.77.180)',
      address: '192.168.77.180',
    });
    await page.goto('/printing/printers');
    const setup = await setUpOnWifi(page, 'Iggual WiFi');
    const eye = setup.locator('[data-testid=printing-setup-password] ion-input-password-toggle');
    await expect(eye.locator('button[aria-label="Mostrar la contraseña"]')).toHaveCount(1);
    await expectOneLanguage(page, 'es', 'PRINTING-F27 password hidden');
    await eye.locator('ion-button').click();
    await expect(eye.locator('button[aria-label="Ocultar la contraseña"]')).toHaveCount(1);
    await inSpanishAtEachSize(page, 'PRINTING-F27-password-eye-es', eye);
  } finally {
    await context.close();
  }
});
