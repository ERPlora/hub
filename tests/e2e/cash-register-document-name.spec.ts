// flow: CASH_REGISTER-F11, CASH_REGISTER-F13, CASH_REGISTER-F15
// Whoever squares the drawer looks for a ticket by the number on its paper. In Cash register › a session › Movements, a
// sale said «Tique 20261222-0002», the number of the sale, where its ticket is TICKET-2026-000002; its refund too. With
// an issuer set up, each line carries the document's number, in Spanish and at three sizes, also once the shift closed.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { ensureIssuer, snapshotSeries } from './invoice-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { openRowUnder } from './opened-row';
import { shown } from './page-on-view';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const SKU = `E2E-DOC-${stamp()}`;
const opened = new Set<string>();

appsOnForTheFile(['invoice']);

test.beforeAll(() => snapshotSeries());

test.afterAll(() => {
  forgetSessions(opened);
  cleanSales();
  cleanInventory();
});

/** What the line reads as its concept: in its cell, or in the detail of the row where the table folds it away. */
async function conceptIn(page: Page, row: Locator): Promise<Locator> {
  const inTheRow = row.getByText(/^(Tique|Devolución de) /);
  return (await inTheRow.count()) ? row : openRowUnder(page, row);
}

test('CASH_REGISTER-F11: a sale and its refund are named by the number of the ticket, not by that of the sale', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/cash_register/sessions');
  try {
    await saveSessionForTheSweep(context);
    await ensureIssuer(context);
    const id = await freshSession(context, opened);
    await createProduct(context, { name: `e2e menú ${SKU}`, sku: SKU, price: 1050 });
    const sale = await chargeByApi(context, { lines: [{ product: SKU }], payments: [{ method: 'cash' }] });
    expect(sale.invoice_number).toMatch(/^TICKET-\d{4}-\d{6}$/);
    const refunded = await api(context, A, 'POST', '/sale/sales/refund', {
      sale_id: sale.id,
      reason: 'e2e returned',
      allocations: [{ payment_id: sale.payments[0].id, amount: 500 }],
    });
    expect(refunded.status, JSON.stringify(refunded.data)).toBe(200);

    const rows = shown(page).locator('[data-testid=cash-register-session-movements-row]');
    const saleRow = rows.and(page.locator(`[data-id="sale-${sale.payments[0].id}"]`));
    const refundRow = rows.and(page.locator('[data-id^="refund-"]'));
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await page.goto(`/cash_register/sessions/${id}`);
      await expect(rows).toHaveCount(2);
      const refund = await conceptIn(page, refundRow);
      await expect(refund).toContainText(`Devolución de Tique ${sale.invoice_number}`);
      const concept = await conceptIn(page, saleRow);
      await expect(concept).toContainText(`Tique ${sale.invoice_number}`);
      await expect(concept).not.toContainText(sale.number);
      await concept.scrollIntoViewIfNeeded();
      await capture(page, `CASH_REGISTER-F11-document-name-es-${size.width}x${size.height}`);
    }

    const closed = await api(context, A, 'POST', '/cash_register/sessions/close', { session_id: id, closing_balance: 1550 });
    expect(closed.status, JSON.stringify(closed.data)).toBe(200);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/cash_register/sessions/${id}`);
    await expect(saleRow).toContainText(`Tique ${sale.invoice_number}`);
  } finally {
    await context.close();
  }
});
