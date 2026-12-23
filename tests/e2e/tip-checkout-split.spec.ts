// flow: SALE-F39, TIP-F02, TIP-F04 — splitting the payment at the till's Charge sheet, the «Tip» row is the one of the
// payment being taken: each leg takes its tip and says it, «Remaining» counts only the sale and «Charge» adds every tip
// up; each tip is recorded with its leg's payment method. In cash, «Keep the change» makes all the change the tip, and
// cash that does not cover the sale and its tip says so over the keypad. The tip of a cash leg comes out of what was
// handed over, so the drawer expects the cash it was given and closes square. Seen at a phone, a tablet upright and a desk.
// What this file makes is deleted after it, and the settings and the apps it changed go back as they were.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { freshSession } from './cash-session-helpers';
import { createProduct, type Product } from './inventory-helpers';
import { stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';
import {
  askForTips,
  chargeSheetWithTip,
  lookedAtEachSize,
  type PayMethod,
  payMethods,
  type TipRow,
  type TipSettings,
  tipSpecGone,
} from './tip-helpers';

const RUN = stamp();

interface Drawer {
  expected_balance: number;
  difference: number;
  summary: { expected_cash: number };
}

interface Sale {
  total: number;
  payments: { method_type: string; amount: number; tendered: number; change: number; extra: number }[];
}

const turnedOn: string[] = [];
const opened = new Set<string>();
let before: TipSettings;
let product: Product;
let methods: PayMethod[];
let session: string;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos');
  // The charge opens on the second suggestion: 5 %.
  before = await askForTips(context, turnedOn, 2);
  methods = await payMethods(context);
  session = await freshSession(context, opened);
  product = await createProduct(context, { name: `E2E Tip split ${RUN}`, sku: `E2E-TIPS-${RUN}`, price: 1000 });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await tipSpecGone(browser, { sku: `E2E-TIPS-${RUN}`, before, turnedOn, opened });
});

const method = (sheet: Locator, type: string) => sheet.locator(`[data-testid=sale-checkout-method-${methods.find((m) => m.type === type)!.id}]`);
const keys = async (sheet: Locator, ...pressed: string[]) => {
  for (const key of pressed) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
};

/** The sheet charged: the ticket opens; the tips of its sale, as recorded. */
async function chargedTips(page: Page, sheet: Locator): Promise<TipRow[]> {
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
  const tips = (await api<{ rows: TipRow[] }>(page.context(), A, 'GET', '/tip/tips?limit=5')).data.rows;
  return tips.filter((tip) => tip.sale_number === tips[0].sale_number);
}

test('TIP-F02: splitting the payment, each leg takes its own tip, «Remaining» counts only the sale and each tip is recorded with its method', async ({ page }) => {
  const { sheet, step } = await chargeSheetWithTip(page, product);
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
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toHaveAttribute('aria-pressed', 'true');
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toContainText(/0[.,]20/);
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toContainText(/0[.,]80/);
  await step.locator('[data-testid=tip-step-change]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toBeHidden();
  await lookedAtEachSize(page, 'tip-checkout-split', step);
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();

  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText(/0[.,]00/);
  await expect(sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/10[.,]00/);
  await expect(sheet.locator('[data-testid=sale-checkout-added]')).toContainText(/\+ .*1[.,]30.*(tip|propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/11[.,]30/);
  await expect(step).toBeHidden();
  // Nothing left to take: the payments taken and «Charge», without the methods or the keypad.
  await expect(sheet.locator('[data-testid=sale-checkout-keypad]')).toBeHidden();
  await expect(method(sheet, 'cash')).toBeHidden();
  await lookedAtEachSize(page, 'tip-checkout-split-covered', sheet.locator('[data-testid=sale-checkout-remaining]'));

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

/** The spec's cash session, as Cash register details it. */
const drawer = async (page: Page): Promise<Drawer> =>
  (await api<Drawer>(page.context(), A, 'GET', `/cash_register/sessions/detail?session_id=${session}`)).data;

test('SALE-F03, TIP-F04: the tip of a cash leg comes out of what was handed over, and the drawer closes square with it', async ({ page }) => {
  const { sheet, step } = await chargeSheetWithTip(page, product);
  const expected = (await drawer(page)).summary.expected_cash;
  await sheet.locator('[data-testid=sale-checkout-split]').click();
  await method(sheet, 'cash').click();
  // Nothing typed: all that is left with its 5 % tip, which is what would have to be handed over.
  await expect(sheet.locator('[data-testid=sale-checkout-tendered]')).toContainText(/10[.,]50/);

  // 4.00 handed over with 5 % of tip: 3.80 pays the sale and 0.20 is the tip.
  await keys(sheet, '4');
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toContainText(/0[.,]20/);
  await lookedAtEachSize(page, 'tip-split-cash-typed', sheet.locator('[data-testid=sale-checkout-tendered]'));
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  const taken = sheet.locator('[data-testid=sale-checkout-leg]');
  await expect(taken).toContainText(/3[.,]80/);
  await expect(taken).toContainText(/\+ .*0[.,]20.*(tip|propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText(/6[.,]20/);
  await lookedAtEachSize(page, 'tip-split-cash-taken', taken);

  // The rest by card, with no tip.
  await method(sheet, 'card').click();
  await step.locator('[data-testid=tip-step-none]').click();
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/10[.,]20/);
  const tips = await chargedTips(page, sheet);
  expect(tips.map((tip) => [tip.method_type, tip.amount])).toEqual([['cash', 20]]);

  // The ticket says the 4.00 of cash and no change.
  const receipt = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
  await expect(receipt).toContainText(/(Cash|Efectivo)\D*4[.,]00/);
  await expect(receipt).toContainText(/(Card|Tarjeta)\D*6[.,]20/);
  await lookedAtEachSize(page, 'tip-split-cash-ticket', receipt);

  // The drawer expects the 4.00 handed over and closes square.
  await expect.poll(async () => (await drawer(page)).summary.expected_cash).toBe(expected + 400);
  const closed = await api<Drawer>(page.context(), A, 'POST', '/cash_register/sessions/close', { session_id: session, closing_balance: expected + 400 });
  expect(closed.status, JSON.stringify(closed.data)).toBeLessThan(300);
  expect((await drawer(page)).difference).toBe(0);
  session = await freshSession(page.context(), opened);
});

test('TIP-F04: in cash, what does not cover the sale and its tip says so, and «Keep the change» makes all the change the tip', async ({ page }) => {
  const { sheet, step } = await chargeSheetWithTip(page, product);
  await method(sheet, 'cash').click();

  // 10.00 handed over covers the sale, not the 5 % tip the row opens on.
  await keys(sheet, '1', '0');
  await expect(sheet.locator('[data-testid=sale-checkout-block-reason]')).toHaveText(
    /^(The amount tendered does not cover the total|Lo entregado no cubre el total) \+ .*0[.,]50.*(tip|propina)$/,
  );
  await expect(step.locator('[data-testid=tip-step-change]')).toBeDisabled();
  await lookedAtEachSize(page, 'tip-checkout-cash-short', sheet.locator('[data-testid=sale-checkout-block-reason]'));

  // 12.00: «Keep the change», there from the start, makes the 2.00 left over the tip; the keypad has not moved.
  const keypadAt = await sheet.locator('[data-testid=sale-checkout-keypad]').boundingBox();
  await keys(sheet, 'clear', '1', '2');
  expect(await sheet.locator('[data-testid=sale-checkout-keypad]').boundingBox()).toEqual(keypadAt);
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toContainText(/1[.,]50/);
  await step.locator('[data-testid=tip-step-change]').click();
  await expect(step.locator('[data-testid=tip-step-change]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toBeHidden();
  await expect(sheet.locator('[data-testid=sale-checkout-added]')).toContainText(/\+ .*2[.,]00.*(tip|propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/12[.,]00/);
  await lookedAtEachSize(page, 'tip-checkout-keep-change', step.locator('[data-testid=tip-step-change]'));

  const tips = await chargedTips(page, sheet);
  expect(tips.map((tip) => [tip.method_type, tip.amount])).toEqual([['cash', 200]]);
});
