// A delivered sales order in Inventory › Movements, in Spanish and in the three sizes: its «Venta» reads by the order's
// number and its invoice's, whole, and the order's number finds it.
// flow: INVENTORY-F16 INVENTORY-F39
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { relayToInventory } from './inventory-relay';
import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { signedInSpanish } from './login';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { FLEET_SIZES, horizontalOverflow, shown } from './page-on-view';
import { cleanSalesOrders, shopFor } from './sales-order-helpers';
import { A } from './stack';

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  cleanSalesOrders();
  cleanInvoices();
});

test('the sale of a delivered order says the number of the order and of its invoice', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/inventory/movements');
  const shop = await shopFor(context, `mov-${Date.now().toString(36)}`);
  const delivered = await api<{ id: string; number: string; invoice_number: string }>(context, A, 'POST', '/sales_order/orders/deliver', {
    customer_id: shop.bar.id,
    lines: [{ product_id: shop.beer.id, boxes: 2 }],
    payment: 'cash',
  });
  expect(delivered.status, JSON.stringify(delivered.data)).toBe(200);
  const { id, number, invoice_number: invoice } = delivered.data;
  relayToInventory('sales_order.order.delivered', 'id', id);
  const reference = `${number} · ${invoice}`;

  for (const { width, height } of FLEET_SIZES) {
    await test.step(`at ${width}`, async () => {
      await page.setViewportSize({ width, height });
      await page.goto(`${A}/inventory/movements`);
      await shown(page).locator('[data-testid=inventory-movements-search] input').fill(number);
      const row = shown(page).locator('[data-testid=inventory-movements-row]');
      await expect(row).toHaveCount(1);
      await expectInOpenedRow(page, row, async (opened) => {
        const text = opened.getByText(reference, { exact: true }).filter({ visible: true });
        await expect(text).toHaveCount(1, ONE_LOOK);
        expect(await text.evaluate((cell) => cell.scrollWidth > cell.clientWidth + 1), 'the reference is cut').toBe(false);
      });
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await capture(page, `inventory-order-movement-${width}x${height}`);
    });
  }
  await context.close();
});
