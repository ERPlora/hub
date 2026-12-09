// flow: TIP-F07, TIP-F14, TIP-F13 — the employee clocks in and serves a check that leaves her a tip by card, and the owner
// pays her part of it another way. In Tips → My tips she sees what was paid to her and what is still owed to her, and
// before clocking out she declares the cash she received in hand, then declares again to correct it from a phone, where
// «Declare shift tips» is a row of the bar's «⋮» with its «+» and its words (it was a «+» alone there): the last one
// counts. In Tips → Report → «To pay» the owner sees her line with what was paid and what is pending, and exports it.
// Each screen seen at a phone, an Android tablet and a desk. What this file makes is deleted after it, and the drawer
// and the apps it changed go back as they were.
import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { pickSelect } from './tax-helpers';
import { topbarMore, topbarMoreMenu } from './topbar';
import { asTheEmployee, checkServedByTheEmployee, lookedAtEachSize, posted, type ServedCheck, servedCheckGone } from './tip-helpers';

const RUN = stamp();
const SKU = `E2E-TIPD-${RUN}`;

let served: ServedCheck;

const DECLARE_SHIFT_TIPS = /^(Declare shift tips|Declarar propinas del turno)$/;

/** «Declare shift tips» opened from the bar's «⋮» of a phone: a row that reads its words beside its «+». */
async function openedFromThePhoneMenu(page: Page): Promise<void> {
  await page.setViewportSize({ width: 375, height: 667 });
  await topbarMore(page).click();
  const row = topbarMoreMenu(page).locator('[data-testid=tip-mine-declare]');
  await expect(row).toBeVisible();
  const words = await row.evaluate((el) => (el as HTMLElement).innerText.trim());
  expect(words, 'the words of the row of «⋮»').toMatch(DECLARE_SHIFT_TIPS);
  await row.click();
}

/** «Declare shift tips» opened (from the bar's «⋮» of a phone when `phone`), `amount` written and declared; the window
 *  looked at each size first when `look` names its captures. */
async function declare(page: Page, amount: string, { look, phone = false }: { look?: string; phone?: boolean } = {}): Promise<void> {
  if (phone) await openedFromThePhoneMenu(page);
  else await shown(page).locator('[data-testid=tip-mine-declare]').click();
  const field = page.locator('[data-testid=tip-declare-amount]');
  if (look) await lookedAtEachSize(page, look, field);
  await field.locator('input').fill(amount);
  await page.locator('[data-testid=tip-declare-submit]').click();
  await expect(field).toBeHidden();
}

function declared(): string {
  return psql(`select string_agg(amount::text, ',') from tip_declaration where member_id = '${served.bea.id}' and created_at >= '${served.started}'`);
}

test.beforeAll(async ({ browser }) => {
  const { served: check, context } = await checkServedByTheEmployee(browser, RUN, SKU);
  served = check;
  await posted(context, '/tip/tips', { sale: served.saleNumber, method: 'card', amount: 300 });
  await posted(context, '/tip/payouts', { member_id: served.bea.id, amount: 100, way: 'other' });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await servedCheckGone(browser, served);
});

test('TIP-F14, TIP-F07: the employee sees what is paid and owed to her, and declares the cash received in hand', async ({ browser }) => {
  await asTheEmployee(browser, '/tip/mine', async (page) => {
    await saveSessionForTheSweep(page.context());
    const mine = shown(page);
    const own = (await api<{ paid: number; pending: number }>(page.context(), A, 'GET', '/tip/report/mine')).data;
    expect([own.paid, own.pending]).toEqual([100, 200]);
    await expect(mine.locator('[data-testid=tip-mine-paid]')).toContainText(/1[.,]00/);
    await expect(mine.locator('[data-testid=tip-mine-pending]')).toContainText(/2[.,]00/);
    await capturedAtEachSize(page, 'tip-mine-payouts', 'tip-mine-pending');

    await declare(page, '8', { look: 'tip-declare' });
    expect(declared()).toBe('800');
    await declare(page, '5,50', { phone: true });
    expect(declared()).toBe('550');
  });
});

test('TIP-F13: in the report «To pay» the owner sees what was paid to each one and what is pending, and exports it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tip/report');
  await saveSessionForTheSweep(page.context());
  const report = shown(page);
  await pickSelect(page, report.locator('[data-testid=tip-report-by]'), /^(To pay|Por pagar)$/);
  await expect(report.locator('[data-testid=tip-report-period]')).toHaveCount(0);
  const hers = report.locator('[data-testid=tip-report-row]', { hasText: served.bea.full_name }).first();
  await expect(hers).toContainText(/1[.,]00/);
  await expect(hers).toContainText(/2[.,]00/);
  await expect(report.locator('[data-testid=tip-report-due-pending]')).toBeVisible();
  await capturedAtEachSize(page, 'tip-report-due', 'tip-report-row');

  const download = page.waitForEvent('download');
  await report.locator('[data-testid=tip-report-export]').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^(tips-due|propinas-por-pagar)-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(readFileSync(await file.path(), 'utf8')).toContain(`${served.bea.full_name},1.00,2.00`);
});
