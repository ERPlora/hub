// flow: BASE-F141, ONLINE_ORDER-F02 — Android's Back on the installed app with the window of one table's QR open.
// Back closed the window, but it stayed over the list without its content: the page made it as wide as a sheet once it
// was closed, and that change took away the class Ionic hides a closed window with. Nothing under it answered a touch
// until the page was loaded again. Tauri does not run in Playwright: system-back-helpers.ts simulates the installed
// app's bridge at the edge, and a press calls the listener the shell holds, as the app does.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { forgetTheRun, letOnlineOrdersGo, newTable, newTableCode, ownerWithOnlineOrders, qrWindow } from './online-order-helpers';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { insideTheApp, leftTheApp, pressBack } from './system-back-helpers';

const TABLE = 'online-order-qr';
const LIST = `${A}/online_order/qr-codes`;
const SIZES = [
  { label: 'tablet', viewport: { width: 1280, height: 800 } },
  { label: 'phone', viewport: { width: 390, height: 844 } },
] as const;

let owner: BrowserContext;
let zoneId = '';
const turnedOn: string[] = [];
const tables: { id: string; number: string }[] = [];

test.beforeAll(async ({ browser }) => {
  ({ owner, zoneId } = await ownerWithOnlineOrders(browser, `e2e QR back ${stamp()}`, turnedOn));
  for (const number of ['911', '912']) {
    const id = await newTable(owner, zoneId, number);
    tables.push({ id, number });
    await newTableCode(owner, id);
  }
});

test.afterAll(async () => {
  try {
    await forgetTheRun(owner, { tables: tables.map((table) => table.id), productId: '', zoneId });
  } finally {
    await letOnlineOrdersGo(owner, turnedOn);
  }
});

/** The list of the tables' QR codes, on the installed app. */
async function qrCodes(page: Page): Promise<void> {
  await login(page, A);
  await saveSessionForTheSweep(page.context());
  await insideTheApp(page);
  await page.goto(LIST);
  await expect(shown(page).locator(`[data-testid=${TABLE}-row][data-id="${tables[0].id}"]`)).toBeVisible();
  await untilStill(page);
}

/** «View QR» of a table: its window, with its card. */
async function viewQr(page: Page, table: { id: string; number: string }): Promise<ReturnType<typeof qrWindow>> {
  const qr = qrWindow(page);
  await rowAction(page, TABLE, table.id, 'view');
  await expect(qr.modal).toHaveAttribute('aria-label', `QR of table ${table.number}`);
  await expect(qr.sheet).toBeVisible();
  await untilStill(page);
  return qr;
}

for (const { label, viewport } of SIZES) {
  test.describe(label, () => {
    test.use({ viewport, hasTouch: true });

    test(`ONLINE_ORDER-F02 ${label}: Back and Escape close the window of a table's QR and the list answers again`, async ({ page }) => {
      await qrCodes(page);
      const [first, second] = tables;
      const qr = await viewQr(page, first);

      await pressBack(page);
      await expect(qr.modal).toBeHidden();
      await expect(page).toHaveURL(LIST);
      expect(await leftTheApp(page)).toBe(false);
      await capture(page, `FIX-QR-WINDOW-BACK-${label}`);

      // Escape on a keyboard closes it as Back does: Ionic first, the page after.
      await viewQr(page, second);
      await page.keyboard.press('Escape');
      await expect(qr.modal).toBeHidden();
      await shown(page).locator(`[data-testid=${TABLE}-columns]`).click();
      await expect(page.locator(`ion-modal[data-testid=${TABLE}-columns-modal]`)).toBeVisible();
    });
  });
}

test('ONLINE_ORDER-F02: the window of a table\'s QR keeps its width while its ✕ closes it', async ({ page }) => {
  await page.setViewportSize(SIZES[0].viewport);
  await qrCodes(page);
  const qr = await viewQr(page, tables[0]);
  // What the window measures on every frame, from now until it is gone.
  await qr.modal.evaluate((modal) => {
    const state = window as unknown as { qrWidths: number[] };
    state.qrWidths = [];
    const wrapper = modal.shadowRoot!.querySelector<HTMLElement>('.modal-wrapper')!;
    const measure = (): void => {
      if (!wrapper.offsetWidth) return;
      state.qrWidths.push(wrapper.offsetWidth);
      requestAnimationFrame(measure);
    };
    measure();
  });
  await qr.close.click();
  await expect(qr.modal).toBeHidden();
  const widths = await page.evaluate(() => (window as unknown as { qrWidths: number[] }).qrWidths);
  expect([...new Set(widths)]).toEqual([440]);
});
