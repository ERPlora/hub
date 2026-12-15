// flow: SALE-F10, SALE-F29, SALE-F20, SALE-F31 — hub#3632: a product sold by the kilo says its quantity with its unit
// and its price per kilo wherever Sales writes one of its lines, not only on the check of the till. In Spanish, with
// the real Sales and Inventory: the ticket of a sale of 0,5 kg of prawns at 32,00 € the kilo says
// «0,5 kg × 32,00 € / kg»; a check whose prawns are already in the kitchen says «0,5 kg» on that line, never «×0,5»;
// and the refund of a sale of 3 kg of which 1 kg already went back says «Ya devuelto: 1 kg de 3 kg». Each seen at a
// phone, a tablet and a desk (`SALE-WEIGHED-<what>-<W>x<H>`). What a run makes, its product, its sales and its check,
// is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { createProduct, type Product } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { chargeByApi, cleanTill, drawerOff, openTillCart, stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { post, rowAction } from './service-helpers';
import { A } from './stack';

const RUN = stamp();

let prawns: Product;

test.beforeAll(async ({ browser }) => {
  const { context } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/pos');
  await drawerOff(context);
  prawns = await createProduct(context, {
    name: `E2E Gambas ${RUN}`,
    sku: `E2E-KG-${RUN}`,
    price: 3200,
    unit: 'kg',
    tax_category_key: 'restaurant.food',
  });
  await context.close();
});

test.afterAll(cleanTill);

/** `what` on view at each of the three sizes, captured as `SALE-WEIGHED-<name>-<W>x<H>`; then back at the desk. */
async function seenAtEachSize(page: Page, name: string, what: Locator): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(what).toBeVisible();
    await capture(page, `SALE-WEIGHED-${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize(THREE_SIZES[2]);
}

/** A sale of `kilos` of the prawns, charged by card. */
const sold = (context: BrowserContext, kilos: string) =>
  chargeByApi(context, { lines: [{ product: prawns.sku, quantity: kilos }], payments: [{ method: 'card' }] });

test('SALE-F29, SALE-F10: the ticket of a sale by the kilo says how much and the price of a kilo', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/sales');
  try {
    const sale = await sold(context, '0.5');
    await page.reload();
    await shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`).first().click();
    const paper = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
    const line = paper.locator('[data-testid=sale-receipt-line]').filter({ hasText: prawns.name });
    await expect(line).toContainText(/0,5 kg × 32,00\s€ \/ kg/);
    await expect(line).toContainText(/16,00\s€/);
    await seenAtEachSize(page, 'receipt', line);
  } finally {
    await context.close();
  }
});

test('SALE-F20, SALE-F10: a line by the kilo already in the kitchen says its kilos, never «×0,5»', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/pos');
  try {
    const check = await post<{ id: string }>(context, '/sale/orders', { label: `e2e kg ${RUN}` }, 201);
    await post(context, '/sale/orders/add_line', { order_id: check.id, product_id: prawns.id, quantity: '0.500' }, 200);
    await post(context, '/kitchen/tickets/send', { order_id: check.id }, 201);
    await page.goto(`${A}/sale/pos?order=${check.id}`);
    await saveSessionForTheSweep(context);
    await openTillCart(page);
    const line = shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: prawns.name }).first();
    await expect(line.locator('.pos-line__qty')).toHaveText('0,5 kg');
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await openTillCart(page);
      await expect(line.locator('.pos-line__qty')).toBeVisible();
      await capture(page, `SALE-WEIGHED-sent-${size.width}x${size.height}`);
    }
  } finally {
    await context.close();
  }
});

test('SALE-F31: the refund of a line by the kilo says in kilos what already went back', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/sales');
  try {
    const sale = await sold(context, '3');
    const [line] = sale.lines;
    await post(context, '/sale/sales/refund', {
      sale_id: sale.id,
      reason: `e2e one kilo back ${RUN}`,
      allocations: [{ payment_id: sale.payments[0].id, amount: 3200 }],
      lines: [{ line_id: line.id, quantity: '1' }],
    }, 200);
    await page.reload();
    await shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`).first().waitFor({ state: 'visible' });
    await rowAction(page, 'sales-table', sale.id, 'refund');
    const partly = page.locator(`ion-modal[data-testid=sale-refund] [data-testid=refund-line-partly-${line.id}]`);
    await expect(partly).toHaveText('Ya devuelto: 1 kg de 3 kg');
    await seenAtEachSize(page, 'refund', partly);
  } finally {
    await context.close();
  }
});
