// flow: SALE-F39, SALE-F29, TIP-F02, CASH_REGISTER-F18 — a sale charged with a tip at the till's Charge sheet, by card
// and in cash, says the tip in its ticket's payment block, under what was handed over and before the change, while its
// totals stay those of the sale; Sales reprints it as a copy with the same tip; the open cash session shows both tips
// apart and Tips lists them with their sale. Seen at a phone, a tablet upright and a desk. What this file makes is
// deleted after it, and the settings and the apps it changed go back as they were.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { A, api, capture, horizontalOverflow, login, psql, saveSessionForTheSweep, shown, turnOffTurnedOn, turnOnMissing } from './helpers';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { addToTill, cleanSales, stamp } from './sale-helpers';
import { rowAction } from './service-helpers';

const RUN = stamp();
const TIP = /^(Tip|Propina) /;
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
interface Settings {
  enabled: boolean;
  preselected: number;
}
interface Tip {
  id: string;
  sale_id: string | null;
  sale_number: string;
  method_type: string;
  amount: number;
}

const turnedOn: string[] = [];
const opened = new Set<string>();
let before: Settings;
let product: Product;
let methods: Method[];
let session: string;
const charged: Record<'card' | 'cash', Tip | null> = { card: null, cash: null };

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  await turnOnMissing(context, A, ['tip'], turnedOn);
  before = (await api<Settings>(context, A, 'GET', '/tip/settings')).data;
  const saved = await api(context, A, 'POST', '/tip/settings', { enabled: true, preselected: 0 });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  methods = (await api<{ rows: Method[] }>(context, A, 'GET', '/sale/payment_methods?limit=100')).data.rows;
  session = await freshSession(context, opened);
  product = await createProduct(context, { name: `E2E Tip paper ${RUN}`, sku: `E2E-TIPP-${RUN}`, price: 1000 });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  // A tip keeps its sale: it goes first, or the sales of this run could not be deleted.
  psql(`delete from tip_tip where sale_id in (select sale_id from sale_saleline where sku = 'E2E-TIPP-${RUN}')`);
  cleanSales();
  cleanInventory();
  forgetSessions(opened);
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  await api(context, A, 'POST', '/tip/settings', { enabled: before.enabled, preselected: before.preselected });
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The rows of the paper's totals block, as a person reads each one. */
async function totalRows(receipt: Locator): Promise<string[]> {
  const rows = await receipt.locator('[data-testid=sale-receipt-total-row]').allInnerTexts();
  return rows.map((row) => row.replace(/\s+/g, ' ').trim());
}

/** At the till, the product charged by `type` with `tip` typed in the «Tip» row; `tendered` keys in cash. */
async function chargeWithTip(page: Page, type: 'card' | 'cash', tip: string, tendered: string[] = []): Promise<Locator> {
  await addToTill(page, product);
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${methods.find((method) => method.type === type)!.id}]`).click();
  await step.locator('[data-testid=tip-step-custom]').click();
  await step.locator('[data-testid=tip-step-amount] input').fill(tip);
  for (const key of tendered) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  const receipt = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
  await expect(receipt).toBeVisible();
  return receipt;
}

async function newestTip(page: Page): Promise<Tip> {
  return (await api<{ rows: Tip[] }>(page.context(), A, 'GET', '/tip/tips?limit=1')).data.rows[0];
}

async function atEachSize(page: Page, name: string, look: Locator): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await look.scrollIntoViewIfNeeded();
    expect(await horizontalOverflow(page), `${name} at ${size.width}x${size.height}`).toBe(0);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('SALE-F39: the ticket of a sale charged with a tip says it under what was handed over, by card and in cash', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());

  const card = await chargeWithTip(page, 'card', '1,50');
  expect((await totalRows(card)).slice(-3)).toEqual([
    expect.stringMatching(/^TOTAL .*10[.,]00/),
    expect.stringMatching(/^(Card|Tarjeta) .*11[.,]50/),
    expect.stringMatching(new RegExp(`${TIP.source}.*1[.,]50`)),
  ]);
  charged.card = await newestTip(page);
  expect([charged.card.method_type, charged.card.amount]).toEqual(['card', 150]);
  await page.locator('[data-testid=sale-document-modal] [data-testid=sale-document-close]').click();

  const cash = await chargeWithTip(page, 'cash', '2,00', ['2', '0']);
  expect((await totalRows(cash)).slice(-4)).toEqual([
    expect.stringMatching(/^TOTAL .*10[.,]00/),
    expect.stringMatching(/^(Cash|Efectivo) .*20[.,]00/),
    expect.stringMatching(new RegExp(`${TIP.source}.*2[.,]00`)),
    expect.stringMatching(/^(Change|Cambio) .*8[.,]00/),
  ]);
  charged.cash = await newestTip(page);
  expect([charged.cash.method_type, charged.cash.amount]).toEqual(['cash', 200]);
  await atEachSize(page, 'sale-receipt-tip-cash', cash.locator('[data-testid=sale-receipt-total-row]').last());
});

test('SALE-F29: Sales reprints the ticket as a copy that says the same tip', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/sales');
  const sale = charged.cash!.sale_id!;
  await shown(page).locator(`[data-testid=sales-table-row][data-id="${sale}"]`).first().waitFor({ state: 'visible' });
  await rowAction(page, 'sales-table', sale, 'document');
  const receipt = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
  await expect(receipt.locator('[data-testid=sale-receipt-duplicate]')).toBeVisible();
  expect((await totalRows(receipt)).slice(-2)).toEqual([
    expect.stringMatching(new RegExp(`${TIP.source}.*2[.,]00`)),
    expect.stringMatching(/^(Change|Cambio) .*8[.,]00/),
  ]);
  await atEachSize(page, 'sale-receipt-tip-reprint', receipt.locator('[data-testid=sale-receipt-total-row]').last());
});

test('CASH_REGISTER-F18 and Tips: the open session shows both tips apart and Tips lists them with their sale', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, `/cash_register/sessions/${session}`);
  const tips = shown(page).locator('[data-testid^="cash-register-summary-tip-"]');
  await expect(tips.filter({ hasText: /(in cash|en efectivo)/ })).toContainText(/2[.,]00/);
  await expect(tips.filter({ hasText: /(by card|con tarjeta)/ })).toContainText(/1[.,]50/);
  await capture(page, 'sale-receipt-tip-cash-session-1440x900');

  await page.goto(`${A}/tip/tips`);
  for (const tip of [charged.card!, charged.cash!]) {
    const row = shown(page).locator(`[data-testid=tip-list-row][data-id="${tip.id}"]`).first();
    await expect(row).toContainText(tip.sale_number);
    await expect(row).toContainText(tip.amount === 150 ? /1[.,]50/ : /2[.,]00/);
  }
  await capture(page, 'sale-receipt-tip-tips-1440x900');
});
