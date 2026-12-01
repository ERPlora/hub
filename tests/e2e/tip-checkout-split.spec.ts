// flow: SALE-F39, TIP-F02, TIP-F04 — splitting the payment at the till's Charge sheet, the «Tip» row is the one of the
// payment being taken: each leg takes its tip and says it, «Remaining» counts only the sale and «Charge» adds every tip
// up; each tip is recorded with its leg's payment method. In cash, «Keep the change» makes all the change the tip, and
// cash that does not cover the sale and its tip says so over the keypad. Seen at a phone, a tablet upright and a desk.
// What this file makes is deleted after it, and the settings and the apps it changed go back as they were.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { forgetSessions, freshSession } from './cash-session-helpers';
import { A, api, capture, horizontalOverflow, login, psql, saveSessionForTheSweep } from './helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { openCharge } from './sale-charge-helpers';
import { addToTill, cleanSales, stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';
import { askForTips, tipsBack, type TipSettings } from './tip-helpers';

const RUN = stamp();
/** A low phone, an Android tablet upright and a desk. */
const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];

interface Method {
  id: string;
  type: string;
}
interface Tip {
  sale_id: string | null;
  sale_number: string;
  method_type: string;
  amount: number;
}
interface Sale {
  total: number;
  payments: { method_type: string; amount: number; tendered: number; change: number; extra: number }[];
}

const turnedOn: string[] = [];
const opened = new Set<string>();
let before: TipSettings;
let product: Product;
let methods: Method[];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos');
  // The charge opens on the second suggestion: 5 %.
  before = await askForTips(context, turnedOn, 2);
  methods = (await api<{ rows: Method[] }>(context, A, 'GET', '/sale/payment_methods?limit=100')).data.rows;
  await freshSession(context, opened);
  product = await createProduct(context, { name: `E2E Tip split ${RUN}`, sku: `E2E-TIPS-${RUN}`, price: 1000 });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  // A tip keeps its sale: it goes first, or the sales of this run could not be deleted.
  psql(`delete from tip_tip where sale_id in (select sale_id from sale_saleline where sku = 'E2E-TIPS-${RUN}')`);
  cleanSales();
  cleanInventory();
  forgetSessions(opened);
  const { context } = await ownerPage(browser, '/sale/pos');
  await tipsBack(context, before, turnedOn);
  await context.close();
});

const method = (sheet: Locator, type: string) => sheet.locator(`[data-testid=sale-checkout-method-${methods.find((m) => m.type === type)!.id}]`);
const keys = async (sheet: Locator, ...pressed: string[]) => {
  for (const key of pressed) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
};

async function atEachSize(page: Page, name: string, look: Locator): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await look.scrollIntoViewIfNeeded();
    await expect(look).toBeInViewport();
    expect(await horizontalOverflow(page), `${name} at ${size.width}x${size.height}`).toBe(0);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The sheet charged: the ticket opens; the tips of its sale, as recorded. */
async function chargedTips(page: Page, sheet: Locator): Promise<Tip[]> {
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
  const tips = (await api<{ rows: Tip[] }>(page.context(), A, 'GET', '/tip/tips?limit=5')).data.rows;
  return tips.filter((tip) => tip.sale_number === tips[0].sale_number);
}

test('TIP-F02: splitting the payment, each leg takes its own tip, «Remaining» counts only the sale and each tip is recorded with its method', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());
  await addToTill(page, product);
  const sheet = await openCharge(page);
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  await sheet.locator('[data-testid=sale-checkout-split]').click();

  // By card, 6.00 of the 10.00: the row suggests 5 % of that leg.
  await method(sheet, 'card').click();
  await keys(sheet, '6');
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toContainText(/0[.,]30/);
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toContainText(/\+ .*0[.,]30.*(tip|propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText(/4[.,]00/);

  // The rest in cash with a 5.00 note: the row starts again on 5 % of what is left, and the customer keeps no change.
  await method(sheet, 'cash').click();
  await keys(sheet, '5');
  await expect(step.locator('[data-testid=tip-step-suggestion-1] button')).toHaveAttribute('aria-pressed', 'true');
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toContainText(/0[.,]20/);
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toContainText(/0[.,]80/);
  await step.locator('[data-testid=tip-step-change]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toBeHidden();
  await atEachSize(page, 'tip-checkout-split', step);
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();

  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText(/0[.,]00/);
  await expect(sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/10[.,]00/);
  await expect(sheet.locator('[data-testid=sale-checkout-added]')).toContainText(/\+ .*1[.,]30.*(tip|propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/11[.,]30/);
  await expect(step).toBeHidden();
  await atEachSize(page, 'tip-checkout-split-covered', sheet.locator('[data-testid=sale-checkout-remaining]'));

  const tips = await chargedTips(page, sheet);
  expect(tips.map((tip) => [tip.method_type, tip.amount]).sort()).toEqual([
    ['card', 30],
    ['cash', 100],
  ]);
  const sale = await api<Sale>(page.context(), A, 'GET', `/sale/sales/detail?sale=${tips[0].sale_number}`);
  expect(sale.data.total).toBe(1000);
  expect(sale.data.payments.map((p) => [p.method_type, p.amount, p.extra, p.tendered, p.change])).toEqual([
    ['card', 600, 30, 630, 0],
    ['cash', 400, 100, 500, 0],
  ]);
});

test('TIP-F04: in cash, what does not cover the sale and its tip says so, and «Keep the change» makes all the change the tip', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await addToTill(page, product);
  const sheet = await openCharge(page);
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  await method(sheet, 'cash').click();

  // 10.00 handed over covers the sale, not the 5 % tip the row opens on.
  await keys(sheet, '1', '0');
  await expect(sheet.locator('[data-testid=sale-checkout-block-reason]')).toHaveText(
    /^(The amount tendered does not cover the total|Lo entregado no cubre el total) \+ .*0[.,]50.*(tip|propina)$/,
  );
  await expect(step.locator('[data-testid=tip-step-change] button')).toBeDisabled();
  await atEachSize(page, 'tip-checkout-cash-short', sheet.locator('[data-testid=sale-checkout-block-reason]'));

  // 12.00: «Keep the change», there from the start, makes the 2.00 left over the tip; the keypad has not moved.
  const keypadAt = await sheet.locator('[data-testid=sale-checkout-keypad]').boundingBox();
  await keys(sheet, 'clear', '1', '2');
  expect(await sheet.locator('[data-testid=sale-checkout-keypad]').boundingBox()).toEqual(keypadAt);
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toContainText(/1[.,]50/);
  await step.locator('[data-testid=tip-step-change]').click();
  await expect(step.locator('[data-testid=tip-step-change] button')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toBeHidden();
  await expect(sheet.locator('[data-testid=sale-checkout-added]')).toContainText(/\+ .*2[.,]00.*(tip|propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/12[.,]00/);
  await atEachSize(page, 'tip-checkout-keep-change', step.locator('[data-testid=tip-step-change]'));

  const tips = await chargedTips(page, sheet);
  expect(tips.map((tip) => [tip.method_type, tip.amount])).toEqual([['cash', 200]]);
});
