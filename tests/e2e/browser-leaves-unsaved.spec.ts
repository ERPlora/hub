// flow: BASE-F143, INVOICE-F36, INVOICE-F03 — the page itself goes away with something written and not saved: Back on a
// sheet opened by its address (a bookmark), the first page of the visit, or a reload. Nothing of the Hub sees that Back,
// so it used to leave and lose what was written (hub#4336); now the browser asks, with its own question, every time.
// With nothing written it leaves at once, and a session that ended leaves without waiting for an answer.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { askedByTheBrowser, BEFORE, firstPage, onComputerAndPhone } from './browser-back-helpers';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';

const TYPED = 'e2e not saved';
const DESK = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const QUOTE = `${A}/invoice/quotes/new`;

appsOnForTheFile(['invoice']);

const row = (page: Page): Locator => shown(page).locator('[data-testid=sheet-row-1-description]');

const back = (page: Page) => (timeout?: number) => page.goBack({ waitUntil: 'commit', timeout });

/** A sheet opened by its address, with a row's description typed as a person does (the browser asks only then). */
async function writtenSheet(page: Page, address: string): Promise<void> {
  await login(page, A);
  await firstPage(page, address);
  await row(page).click();
  await row(page).pressSequentially(TYPED);
  await untilStill(page);
}

onComputerAndPhone(DESK, PHONE, () => {
  for (const { flow, address } of [
    { flow: 'INVOICE-F36', address: QUOTE },
    { flow: 'INVOICE-F03', address: `${A}/invoice/invoices/new` },
  ]) {
    test(`${flow}: Back on the sheet opened by its address asks every time and keeps what was written`, async ({ page }) => {
      await writtenSheet(page, address);
      for (const press of ['first', 'second']) {
        expect(await askedByTheBrowser(page, 'stay', back(page)), `${press} Back`).toBe(true);
        await expect(page).toHaveURL(address);
        await expect(row(page)).toHaveValue(TYPED);
      }
      expect(await askedByTheBrowser(page, 'leave', back(page)), 'last Back').toBe(true);
      await expect(page).toHaveURL(BEFORE);
    });
  }

  test('BASE-F143: with nothing written, Back leaves at once', async ({ page }) => {
    await login(page, A);
    await firstPage(page, QUOTE);
    await row(page).click();
    await untilStill(page);
    expect(await askedByTheBrowser(page, 'leave', back(page))).toBe(false);
    await expect(page).toHaveURL(BEFORE);
  });
});

test('BASE-F143: a reload asks too, and what stays is the sheet as it was, in the three sizes', async ({ page }) => {
  await writtenSheet(page, QUOTE);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    expect(await askedByTheBrowser(page, 'stay', (timeout) => page.reload({ timeout }))).toBe(true);
    await expect(row(page)).toHaveValue(TYPED);
    await capture(page, `HUB-4336-KEPT-${size.width}x${size.height}`);
  }
});

test('BASE-F143: once discarded, the screen left behind no longer asks', async ({ page }) => {
  await writtenSheet(page, QUOTE);
  await shown(page).locator('[data-testid=topbar-back]').click();
  await page.locator('ion-modal.ep-confirm-dialog').last().locator('.ep-form-modal__submit').click();
  await expect(page).toHaveURL(`${A}/invoice/quotes`);
  // Ionic hides the sheet a moment after the list has finished coming in: until then the sheet is still on view.
  await expect(page.locator('[data-testid=sheet-row-1-description]:not(.ion-page-hidden *)')).toHaveCount(0);
  await untilStill(page);
  expect(await askedByTheBrowser(page, 'leave', () => page.reload())).toBe(false);
});

test('BASE-F58: a session that ended leaves the sheet without asking', async ({ page, context }) => {
  await writtenSheet(page, QUOTE);
  const asked = await askedByTheBrowser(page, 'leave', async () => {
    await context.clearCookies();
    await shown(page).locator('[data-testid=sheet-add-catalog]').click();
    await expect(page).not.toHaveURL(QUOTE);
  });
  expect(asked).toBe(false);
});
