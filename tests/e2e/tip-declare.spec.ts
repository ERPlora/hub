// flow: TIP-F07, TIP-F14, TIP-F13 — the employee clocks in and serves a check that leaves her a tip by card, and the owner
// pays her part of it another way. In Tips → My tips she sees what was paid to her and what is still owed to her, and
// before clocking out she declares the cash she received in hand, then declares again to correct it from a phone, where
// «Declare shift tips» is a row of the bar's «⋮» with its icon and its words (it was an icon alone there): the last one
// counts. A negative amount declared first is said under the field and goes as soon as she writes a good one, before
// declaring again. In Tips → Report → «To pay» the owner sees her line with what was paid and what is pending, and exports it.
// Each screen seen at a phone, an Android tablet and a desk. What this file makes is deleted after it, and the drawer
// and the apps it changed go back as they were.
import { readFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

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

/** «Declare shift tips» opened from the bar's «⋮» of a phone: a row that reads its words beside its icon. */
async function openedFromThePhoneMenu(page: Page): Promise<void> {
  await page.setViewportSize({ width: 375, height: 667 });
  await topbarMore(page).click();
  const row = topbarMoreMenu(page).locator('[data-testid=tip-mine-declare]');
  await expect(row).toBeVisible();
  const words = await row.evaluate((el) => (el as HTMLElement).innerText.trim());
  expect(words, 'the words of the row of «⋮»').toMatch(DECLARE_SHIFT_TIPS);
  await row.click();
}

/** `wrong` declared: the window stays open with its reason under the amount, which goes as soon as `right` is written
 *  instead, without declaring again (hub#3322); each state looked at each size when `look` names its captures. */
async function refusedThenCorrected(page: Page, field: Locator, { wrong, right, look }: { wrong: string; right: string; look?: string }): Promise<void> {
  await field.locator('input').fill(wrong);
  await page.locator('[data-testid=tip-declare-submit]').click();
  await expect(field).toHaveClass(/ion-invalid/);
  await expect(field.locator('.error-text')).toHaveText(/^(Write what you received in hand as an amount of zero or more\.|Escribe lo que recibiste en mano como un importe de cero o más\.)$/);
  if (look) await lookedAtEachSize(page, `${look}-refused`, field);
  await field.locator('input').fill(right);
  await expect(field).not.toHaveClass(/ion-invalid/);
  if (look) await lookedAtEachSize(page, `${look}-corrected`, field);
}

/** «Declare shift tips» opened (from the bar's «⋮» of a phone when `phone`), `amount` written and declared; the window
 *  looked at each size first when `look` names its captures, and `wrong` refused and corrected first when given. */
async function declare(page: Page, amount: string, { look, phone = false, wrong }: { look?: string; phone?: boolean; wrong?: string } = {}): Promise<void> {
  if (phone) await openedFromThePhoneMenu(page);
  else await shown(page).locator('[data-testid=tip-mine-declare]').click();
  const field = page.locator('[data-testid=tip-declare-amount]');
  if (look) await lookedAtEachSize(page, look, field);
  if (wrong) await refusedThenCorrected(page, field, { wrong, right: amount, look });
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

    await declare(page, '8', { look: 'tip-declare', wrong: '-3' });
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
