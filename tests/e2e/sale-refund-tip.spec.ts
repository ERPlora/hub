// flow: SALE-F31, TIP-F06, CASH_REGISTER-F15 — a 1.50 € coffee charged at the till in cash, 2.00 € handed over and
// 0.50 € left as a tip, refunded whole from Sales: the refund window says the tip goes back with it, and its total and
// its button say 2.00 €, what the open cash session takes out (the refund and the tip). A refund of only a part names no
// tip. Seen at a phone, a tablet upright and a desk. What this file makes is deleted after it, and the settings and the
// apps it changed go back as they were.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { freshSession } from './cash-session-helpers';
import { createProduct, type Product } from './inventory-helpers';
import { relayPass } from './outbox-relay';
import { openCharge } from './sale-charge-helpers';
import { addToTill, stamp } from './sale-helpers';
import { ownerPage, rowAction } from './service-helpers';
import { askForTips, lookedAtEachSize, type PayMethod, payMethods, type TipRow, type TipSettings, tipSpecGone } from './tip-helpers';

const RUN = stamp();
const SKU = `E2E-TIPR-${RUN}`;

const turnedOn: string[] = [];
const opened = new Set<string>();
let before: TipSettings;
let product: Product;
let cash: PayMethod;
let session: string;

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos');
  before = await askForTips(context, turnedOn, 0);
  cash = (await payMethods(context)).find((method) => method.type === 'cash')!;
  session = await freshSession(context, opened);
  product = await createProduct(context, { name: `E2E Tip refund ${RUN}`, sku: SKU, price: 150 });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await tipSpecGone(browser, { sku: SKU, before, turnedOn, opened });
});

/** At the till, the coffee charged in cash with 2.00 € handed over and 0.50 € typed in the «Tip» row: its tip. */
async function chargedWithATip(page: Page): Promise<TipRow> {
  await addToTill(page, product);
  const sheet = await openCharge(page);
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${cash.id}]`).click();
  await step.locator('[data-testid=tip-step-custom]').click();
  await step.locator('[data-testid=tip-step-amount] input').fill('0,50');
  await sheet.locator('[data-testid=sale-checkout-keypad-2]').click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await page.locator('[data-testid=sale-document-modal] [data-testid=sale-document-close]').click();
  const tip = (await api<{ rows: TipRow[] }>(page.context(), A, 'GET', '/tip/tips?limit=1')).data.rows[0];
  expect([tip.method_type, tip.amount]).toEqual(['cash', 50]);
  return tip;
}

/** What the open session expects in the drawer, in cents. */
async function expectedCash(page: Page): Promise<number | null> {
  const detail = await api<{ summary: { expected_cash: number | null } }>(page.context(), A, 'GET', `/cash_register/sessions/detail?session_id=${session}`);
  return detail.data.summary.expected_cash;
}

/** The refund window of `sale`, opened from its row in Sales. */
async function refundWindow(page: Page, sale: string): Promise<Locator> {
  await page.goto(`${A}/sale/sales`);
  await shown(page).locator(`[data-testid=sales-table-row][data-id="${sale}"]`).first().waitFor({ state: 'visible' });
  await rowAction(page, 'sales-table', sale, 'refund');
  const modal = page.locator('ion-modal[data-testid=sale-refund]');
  await expect(modal.locator('[data-testid=refund-confirm]')).toBeVisible();
  return modal;
}

test('SALE-F31, TIP-F06 and CASH_REGISTER-F15: refunded whole, the window says the tip goes back and asks for what leaves the drawer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());
  const tip = await chargedWithATip(page);
  const charged = await expectedCash(page);

  const modal = await refundWindow(page, tip.sale_id!);
  const total = modal.locator('[data-testid=refund-total]');
  const going = modal.locator('[data-testid=refund-also-returned]');
  const confirm = modal.locator('[data-testid=refund-confirm]');
  await expect(total).toContainText(/2[.,]00/);
  await expect(going).toHaveText(/^(€1\.50 of the sale \+ €0\.50 tip|1,50\s€ de la venta \+ 0,50\s€ de propina)$/);
  await expect(confirm).toHaveText(/^\s*(Refund €2\.00|Devolver 2,00\s€)$/);
  await lookedAtEachSize(page, 'sale-refund-tip', confirm);

  // Only a part: the tip stays with the sale and is not named.
  await modal.locator('[data-testid^=refund-amount-] input').first().fill('1');
  await expect(going).toHaveCount(0);
  await expect(confirm).toHaveText(/^\s*(Refund €1\.00|Devolver 1,00\s€)$/);
  await modal.locator('[data-testid=refund-propose-all]').click();
  await expect(confirm).toHaveText(/^\s*(Refund €2\.00|Devolver 2,00\s€)$/);

  await modal.locator('[data-testid=refund-reason] textarea, [data-testid=refund-reason] input').first().fill('e2e returned');
  await confirm.click();
  await expect(modal).toBeHidden();
  // Tips voids the tip when the worker hands it «sale refunded», which this stack's worker leaves to the spec.
  relayPass();
  // What the person handed over is what the drawer takes out: the coffee and its tip.
  await expect.poll(() => expectedCash(page), { timeout: 20_000 }).toBe((charged ?? 0) - 200);
});
