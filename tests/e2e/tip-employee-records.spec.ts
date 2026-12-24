// flow: TIP-F03, TIP-F05 — the customer added the tip on the card terminal after paying, and the waitress who charged
// records it herself in Tips → My tips: «Record tip» asks for the sale's number, the payment method and the amount, never
// offers the pool, and her figures of the day grow by themselves. The pool is refused to her by the server too. Seen at a
// phone, where the bar's «⋮» lists «Record tip» and «Declare shift tips», an Android tablet and a desk. What it makes is
// deleted after it.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { stamp } from './sale-helpers';
import { capture } from './captures';
import { capturedAtEachSize } from './screen';
import { pickSelect } from './tax-helpers';
import { topbarMore, topbarMoreMenu } from './topbar';
import { asTheEmployee, checkServedByTheEmployee, lookedAtEachSize, type ServedCheck, servedCheckGone } from './tip-helpers';

const RUN = stamp();
let served: ServedCheck;

test.beforeAll(async ({ browser }) => {
  const { served: check, context } = await checkServedByTheEmployee(browser, RUN, `E2E-TIPR-${RUN}`);
  served = check;
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await servedCheckGone(browser, served);
});

test('TIP-F03: the employee records the card tip the customer added on the terminal after paying', async ({ browser }) => {
  await asTheEmployee(browser, '/tip/mine', async (page) => {
    await saveSessionForTheSweep(page.context());
    const cardToday = async () => (await api<{ day: { card: number } }>(page.context(), A, 'GET', '/tip/report/mine')).data.day.card;
    const before = await cardToday();

    await shown(page).locator('[data-testid=tip-mine-record]').click();
    const sale = page.locator('[data-testid=tip-form-sale]');
    await sale.locator('input').fill(served.saleNumber);
    await pickSelect(page, page.locator('[data-testid=tip-form-method]'), /^(Card|Tarjeta)$/);
    await page.locator('[data-testid=tip-form-amount] input').fill('3,00');
    await expect(page.locator('[data-testid=tip-form-target]')).toHaveCount(0);
    await lookedAtEachSize(page, 'tip-employee-record', sale);
    await page.locator('[data-testid=tip-form-submit]').click();
    await expect(sale).toBeHidden();

    await expect.poll(cardToday).toBe(before + 300);
    await expect(shown(page).locator('[data-testid=tip-mine-day]')).toContainText(/3[.,]00/);
    await capturedAtEachSize(page, 'tip-employee-mine', 'tip-mine-day-heading');

    await page.setViewportSize({ width: 375, height: 667 });
    await topbarMore(page).click();
    await expect(topbarMoreMenu(page).locator('[data-testid=tip-mine-record]')).toHaveText(/^\s*(Record tip|Anotar propina)\s*$/);
    await expect(topbarMoreMenu(page).locator('[data-testid=tip-mine-declare]')).toBeVisible();
    await capture(page, 'tip-employee-menu-375x667');
  });
});

test('TIP-F05: the server refuses the employee a tip to the pool', async ({ browser }) => {
  await asTheEmployee(browser, '/tip/mine', async (page) => {
    const refused = await api(page.context(), A, 'POST', '/tip/tips', { pool: true, amount: 500 });
    expect(refused.status, JSON.stringify(refused.data)).toBe(403);
  });
});
