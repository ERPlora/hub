// The table's check on its page is the same as at the POS (ONLINE_ORDER-F06): with the table's check open, the page its
// QR opens shows everything on it, whoever rang it up (the waiter at the POS, the customer's phone), with its total, and
// it updates on its own; without payments from the table, «Your check» is only to read.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { endPhoneRun, newTableCode, runTable, sendFromTable, startPhoneRun } from './online-order-helpers';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';

test('ONLINE_ORDER-F06: the customer sees the same check as the POS, whoever rang it up, and it updates on its own', async ({
  browser,
}) => {
  const stamp = Date.now();
  const dish = `Shared dish ${stamp}`;
  const phoneRun = await startPhoneRun(browser, `Check ${stamp}`, { name: dish, sku: `SHR${stamp}`, price: 750 });
  const { owner, run } = phoneRun;
  const customer = await browser.newContext({ locale: 'es-ES', viewport: THREE_SIZES[0] });
  const phone = await customer.newPage();
  try {
    const tableId = await runTable(phoneRun, `S${stamp % 1000}`);
    const code = await newTableCode(owner, tableId);
    const seated = await api<{ order_id: string }>(owner, A, 'POST', '/table/sessions/open', { table_id: tableId });
    const atTheTill = async (quantity: string) => {
      const line = { order_id: seated.data.order_id, product_id: run.productId, quantity };
      expect((await api(owner, A, 'POST', '/sale/orders/add_line', line)).status).toBe(200);
    };
    await atTheTill('1');
    // The customer's phone orders two: with the check open, its order goes straight in.
    await sendFromTable(phone, code, { product_id: run.productId, quantity: 2 });
    const view = shown(phone).locator('[data-testid=oo-check-view]');
    await expect(view).toHaveText('Ver la cuenta · 22,50 €');

    // The waiter rings up one more at the POS: the page shows it without reloading.
    await atTheTill('1');
    await expect(view).toHaveText('Ver la cuenta · 30,00 €', { timeout: 20_000 });
    const till = await api<{ lines: unknown[] }>(owner, A, 'GET', `/sale/orders/detail?order_id=${seated.data.order_id}`);
    await capturedAtEachSize(phone, 'ONLINE_ORDER-F06-check-shown', 'oo-check-view');

    await phone.setViewportSize(THREE_SIZES[0]);
    await view.click();
    const lines = phone.locator('[data-testid=oo-check-lines] [data-testid^=oo-check-line-]');
    await expect(lines).toHaveCount(till.data.lines.length);
    await expect(lines.first()).toContainText(`1× ${dish}`);
    await expect(phone.locator('[data-testid=oo-check-lines]')).toContainText(`2× ${dish}`);
    await expect(phone.locator('[data-testid=oo-check-total]')).toContainText('30,00 €');
    await expect(phone.locator('[data-testid=oo-check-sheet-submit]')).toHaveCount(0);
    await expect(phone.locator('[data-testid=oo-check-sheet-done]').last()).toHaveText('Cerrar');
    for (const size of THREE_SIZES) {
      const label = `${size.width}x${size.height}`;
      await phone.setViewportSize(size);
      await expect(phone.locator('[data-testid=oo-check-total]')).toBeVisible();
      await capturedFitting(phone, `ONLINE_ORDER-F06-your-check-${label}`, label);
    }
  } finally {
    await customer.close();
    await endPhoneRun(phoneRun);
  }
});
