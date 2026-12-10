// flow: SALE-F39, SALE-F29, TIP-F02, CASH_REGISTER-F18 — a sale charged with a tip at the till's Charge sheet, by card
// and in cash, says the tip in its ticket's payment block, under what was handed over and before the change, while its
// totals stay those of the sale; Sales reprints it as a copy with the same tip; the open cash session shows both tips
// apart and Tips lists them with their sale. Seen at a phone, a tablet upright and a desk. What this file makes is
// deleted after it, and the settings and the apps it changed go back as they were.
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { stamp } from './sale-helpers';
import { rowAction } from './service-helpers';
import { chargeWithTip, lookedAtEachSize, newestTip, readyToChargeTips, type TipCharges, type TipRow, tipSpecGone } from './tip-helpers';

const RUN = stamp();
const TIP = /^(Tip|Propina) /;

let charges: TipCharges;
const charged: Record<'card' | 'cash', TipRow | null> = { card: null, cash: null };

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  charges = await readyToChargeTips(browser, { name: `E2E Tip paper ${RUN}`, sku: `E2E-TIPP-${RUN}`, price: 1000 });
});

test.afterAll(async ({ browser }) => {
  await tipSpecGone(browser, { sku: `E2E-TIPP-${RUN}`, ...charges });
});

/** The rows of the paper's totals block, as a person reads each one. */
async function totalRows(receipt: Locator): Promise<string[]> {
  const rows = await receipt.locator('[data-testid=sale-receipt-total-row]').allInnerTexts();
  return rows.map((row) => row.replace(/\s+/g, ' ').trim());
}

test('SALE-F39: the ticket of a sale charged with a tip says it under what was handed over, by card and in cash', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());

  const card = await chargeWithTip(page, charges, { type: 'card', tip: '1,50' });
  expect((await totalRows(card)).slice(-3)).toEqual([
    expect.stringMatching(/^TOTAL .*10[.,]00/),
    expect.stringMatching(/^(Card|Tarjeta) .*11[.,]50/),
    expect.stringMatching(new RegExp(`${TIP.source}.*1[.,]50`)),
  ]);
  charged.card = await newestTip(page);
  expect([charged.card.method_type, charged.card.amount]).toEqual(['card', 150]);
  await page.locator('[data-testid=sale-document-modal] [data-testid=sale-document-close]').click();

  const cash = await chargeWithTip(page, charges, { type: 'cash', tip: '2,00', tendered: ['2', '0'] });
  expect((await totalRows(cash)).slice(-4)).toEqual([
    expect.stringMatching(/^TOTAL .*10[.,]00/),
    expect.stringMatching(/^(Cash|Efectivo) .*20[.,]00/),
    expect.stringMatching(new RegExp(`${TIP.source}.*2[.,]00`)),
    expect.stringMatching(/^(Change|Cambio) .*8[.,]00/),
  ]);
  charged.cash = await newestTip(page);
  expect([charged.cash.method_type, charged.cash.amount]).toEqual(['cash', 200]);
  await lookedAtEachSize(page, 'sale-receipt-tip-cash', cash.locator('[data-testid=sale-receipt-total-row]').last());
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
  await lookedAtEachSize(page, 'sale-receipt-tip-reprint', receipt.locator('[data-testid=sale-receipt-total-row]').last());
});

test('CASH_REGISTER-F18 and Tips: the open session shows both tips apart and Tips lists them with their sale', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, `/cash_register/sessions/${charges.session}`);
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
