// Services → «Bonos y paquetes» in Chrome on a slow connection (WORKBOOK SERVICE-F16, F19; hub#4179): «Sold vouchers» and
// «Movements» of one voucher, closed, and then of another. Under the second one's title the sheet says it is loading
// and then lists its own rows; never, not for a frame, the rows of the voucher opened before. Each loaded sheet is
// captured in three viewports.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { cleanUp, named, noHorizontalScroll, ownerPage, post, rowAction, settled, VIEWPORTS } from './service-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

/** Watches, on every frame from now on, the sheet `sheet` titled `title`: whether it says it is loading and whether a
 *  row of it ever names `stranger`. `sheetSeen` stops it and tells. */
async function watchSheet(page: Page, sheet: string, title: string, stranger: string): Promise<void> {
  await page.evaluate(
    ({ sheet, title, stranger }) => {
      const seen = { loading: false, stranger: false, done: false };
      (window as unknown as { sheetSeen: typeof seen }).sheetSeen = seen;
      const look = () => {
        for (const modal of document.querySelectorAll(`ion-modal[data-testid=${sheet}]`)) {
          if (!modal.querySelector(`[data-testid=${sheet}-title]`)?.textContent?.includes(title)) continue;
          if (modal.querySelector(`[data-testid=${sheet}-loading]`)) seen.loading = true;
          for (const row of modal.querySelectorAll(`[data-testid=${sheet}-row]`)) if (row.textContent?.includes(stranger)) seen.stranger = true;
        }
        if (!seen.done) requestAnimationFrame(look);
      };
      look();
    },
    { sheet, title, stranger },
  );
}

async function sheetSeen(page: Page): Promise<{ loading: boolean; stranger: boolean }> {
  return page.evaluate(() => {
    const seen = (window as unknown as { sheetSeen: { loading: boolean; stranger: boolean; done: boolean } }).sheetSeen;
    seen.done = true;
    return { loading: seen.loading, stranger: seen.stranger };
  });
}

test('A voucher’s sold vouchers and movements, opened after another’s, never show the other’s rows', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/packages');
  await saveSessionForTheSweep(context);
  const devtools = await context.newCDPSession(page);
  const latency = (ms: number) =>
    devtools.send('Network.emulateNetworkConditions', { offline: false, latency: ms, downloadThroughput: -1, uploadThroughput: -1 });
  try {
    const cut = await post<{ id: string; name: string }>(context, '/service/services', { name: named('Cut'), price: 2000, tax_category_key: 'service.generic' });
    const lucia = await post<{ id: string; name: string }>(context, '/customer/customers', { name: named('Lucía') });
    const marta = await post<{ id: string; name: string }>(context, '/customer/customers', { name: named('Marta') });
    const first = await post<{ id: string; name: string }>(context, '/service/packages', { name: named('Bono lavados'), max_uses: 10, items: [{ service_id: cut.id }] });
    const second = await post<{ id: string; name: string }>(context, '/service/packages', { name: named('Bono cortes'), max_uses: 5, items: [{ service_id: cut.id }] });
    for (const [voucher, customer] of [[first, lucia], [second, marta]]) {
      const sold = await post<{ id: string }>(context, '/service/grants', { package_id: voucher.id, customer_id: customer.id, amount: 9000 });
      await post(context, '/service/grants/redeem', { id: sold.id, service_id: cut.id }, 200);
    }
    await page.reload();
    await devtools.send('Network.enable');
    // At this size the sheets show Customer in their rows: each voucher's rows are told apart by its customer.

    for (const [action, sheet] of [['grants', 'service-grants'], ['movements', 'service-movements']]) {
      const modal = page.locator(`ion-modal[data-testid=${sheet}]`);
      await rowAction(page, 'service-packages', first.id, action);
      await expect(modal.locator(`[data-testid=${sheet}-row]`, { hasText: lucia.name })).toBeVisible();
      await modal.locator(`[data-testid=${sheet}-close]`).click();
      await expect(modal).toBeHidden();

      await latency(1500);
      await watchSheet(page, sheet, second.name, lucia.name);
      await rowAction(page, 'service-packages', second.id, action);
      await expect(modal.locator(`[data-testid=${sheet}-row]`, { hasText: marta.name })).toBeVisible({ timeout: 15_000 });
      expect(await sheetSeen(page), `${action}: loading first, never a row of ${first.name}`).toEqual({ loading: true, stranger: false });
      await latency(0);

      for (const [width, height] of [[1440, 900], [820, 1180], [375, 667]]) {
        await page.setViewportSize({ width, height });
        await settled(page);
        await noHorizontalScroll(page, `${sheet} ${width}x${height}`);
        await expect(modal.locator(`[data-testid=${sheet}-row]`).first()).toBeInViewport();
        await capture(page, `${sheet}-second-voucher-${width}x${height}`);
      }
      await page.setViewportSize(VIEWPORTS.desktop);
      await modal.locator(`[data-testid=${sheet}-close]`).click();
      await expect(modal).toBeHidden();
    }
  } finally {
    await context.close();
  }
});
