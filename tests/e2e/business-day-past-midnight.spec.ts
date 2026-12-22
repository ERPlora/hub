// The day of a moment past midnight in Chrome (hub#3967): a quote accepted or rejected at 0:24 in Madrid, when it is
// still the day before in UTC, says on its sheet the day it was in the business (INVOICE-F30), and so does the bank's
// list of statements for one uploaded then (EXPENSE-F21). «Usage and plan» says the day of the business on which the
// night measured it, not the UTC day it measured (BASE-F40). The moments are written in the database: nobody waits for
// midnight. What the run makes is deleted.
// flow: INVOICE-F30, EXPENSE-F21, BASE-F40
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, readyToInvoice } from './invoice-helpers';
import { hostPage, login, saveSessionForTheSweep } from './login';
import { expectRowShows } from './opened-row';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { A } from './stack';

const CUSTOMER = `e2e Medianoche ${stamp()}`;
const STATEMENT = `e2e-midnight-${stamp()}.csv`;
const PAST_MIDNIGHT = '2026-11-30T23:24:00Z';
const ANSWERS = [
  { action: 'accept', said: 'Accepted on 12/1/2026' },
  { action: 'reject', said: 'Rejected on 12/1/2026' },
];
const quotes: { id: string; said: string; action: string }[] = [];
const turnedOn: string[] = [];
let zone = '';
let statement = '';
let hub = '';

// On this device it is still the day before: only the business's clock says the 1st.
test.use({ timezoneId: 'America/New_York' });

test.beforeAll(async ({ browser }) => {
  zone = psql("select timezone from base_hub where slug = 'a'");
  psql("update base_hub set timezone = 'Europe/Madrid' where slug = 'a'");
  const context = await readyToInvoice(browser);
  await turnOnMissing(context, A, ['expense'], turnedOn);
  for (const { action, said } of ANSWERS) {
    const line = { description: 'Hours of work', quantity: '1', unit_price: 4000, tax_rate: '21' };
    const made = await api<{ id: string }>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [line] });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    expect((await api(context, A, 'POST', `/invoice/quotes/${action}`, { quote_id: made.data.id })).status).toBe(200);
    quotes.push({ id: made.data.id, said, action });
  }
  psql(`update invoice_quote set decided_at = '${PAST_MIDNIGHT}' where customer_name = '${CUSTOMER}'`);
  const rows = [{ date: '2026-11-15', description: 'E2E midnight', amount: 900 }];
  const imported = await api(context, A, 'POST', '/expense/bank/statements/import', { name: STATEMENT, rows });
  expect(imported.status, JSON.stringify(imported.data)).toBeLessThan(300);
  statement = psql(`select id from expense_bankstatement where file_name = '${STATEMENT}'`).trim();
  psql(`update expense_bankstatement set created_at = '${PAST_MIDNIGHT}' where id = '${statement}'`);
  hub = psql("select id from base_hub where slug = 'a'").trim();
  psql(`insert into control_hubusagedaily (id, hub_id, day, db_bytes, s3_bytes, active_users_1d, active_users_30d, measured_at)
    values (gen_random_uuid(), '${hub}', '2026-11-30', 9000000, 1000, 1, 1, '2026-12-01T00:15:00Z')`);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  // A sweep of the screens looks at what the run leaves: its stack's database is dropped after it.
  if (process.env.E2E_SAVE_STORAGE_STATE) return;
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  if (statement) psql(`delete from expense_bankcharge where statement_id = '${statement}'; delete from expense_bankstatement where id = '${statement}'`);
  if (hub) psql(`delete from control_hubusagedaily where hub_id = '${hub}' and day = '2026-11-30'`);
  psql(`update base_hub set timezone = '${zone}' where slug = 'a'`);
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

for (const size of FLEET_SIZES) {
  test(`INVOICE-F30, EXPENSE-F21, BASE-F40 at ${size.width}: past midnight, the day is the business's (hub#3967)`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    await saveSessionForTheSweep(page.context());
    for (const { id, said, action } of quotes) {
      await page.goto(`${A}/invoice/quotes/${id}`);
      await expect(shown(page).locator('[data-testid=quote-sheet-answered]')).toContainText(said);
      await capture(page, `invoice-quote-${action}-midnight-${size.width}`);
    }
    await page.goto(`${A}/expense/bank?view=statements`);
    await expectRowShows(page, 'expense-bank-statements-table', statement, '12/1/2026');
    await capture(page, `expense-statement-midnight-${size.width}`);

    await page.goto(`${A}/system`);
    await expect(shown(page).getByText('Measured on Dec 1, 2026').first()).toBeVisible();
    await expect(shown(page).getByText('Nov 30, 2026')).toHaveCount(0);
    await capture(page, `base-usage-midnight-${size.width}`);
  });
}
