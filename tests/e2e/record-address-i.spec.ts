// A record of Expenses or of a person's schedules has an address of its own. An expense is its own page, which comes
// back after a reload, copies its link from its top bar, opens from it in a new tab and leaves for its list with Back. A
// supplier, and a schedule over the schedules of its member (`member=<id>` in the address), open in a window over their
// list (`open=<id>&modal=record`, kept by the list's DataTable): at 390, 834 and 1440 each comes back after a reload,
// opens from its link in a new tab, closes with its own button and with Back, and copies its link with «Copy link».
// What this file creates is deleted after it.
// flow: EXPENSE-F04
// flow: EXPENSE-F11
// flow: STAFF-F14
import { expect, test } from '@playwright/test';

import { forgetExpenses, insertExpense } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { allowsTheClipboard, holds, modal, opensAsItsPage, opensInItsWindow, rowOf } from './record-address-helpers';
import { A } from './stack';
import { staffCleanUp } from './staff-helpers';
import { post } from './task-helpers';

const RUN = Date.now().toString(36);
/** Every supplier and expense this spec makes is of this supplier, and every person starts like this. */
const SUPPLIER = `ZZE2E RecI ${RUN}`;
const STAFF = 'E2E RecI';
const KEY = `rec-i-${RUN}`;

appsOnForTheFile(['invoice', 'expense']);
allowsTheClipboard();

test.afterAll(() => {
  forgetExpenses([KEY]);
  psql(`delete from expense_supplier where name = '${SUPPLIER}'`);
  staffCleanUp(STAFF);
});

/** The first value a statement prints: the id it returns. */
const firstValue = (sql: string): string => psql(sql).trim().split('\n')[0];

test('EXPENSE-F04: an expense opens as its own page, comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/expense/expenses');
  await saveSessionForTheSweep(context);
  insertExpense(KEY, `F-${RUN}`, { supplier: SUPPLIER });
  const id = firstValue(`select id from expense_expense where file_key = 'e2e/${KEY}.pdf'`);
  await opensAsItsPage(page, context, {
    list: `${A}/expense/expenses?search=${encodeURIComponent(SUPPLIER)}`,
    listPath: /\/expense\/expenses(\?.*)?$/,
    recordPath: new RegExp(`/expense/expenses/${id}$`),
    row: rowOf('expense-table', id),
    shows: (tab) => shown(tab).locator('[data-testid=expense-registry]'),
    listedAfterBack: false,
    copy: 'expense-copy-link',
    shot: 'expense',
  });
});

test('EXPENSE-F11: a supplier opens in its window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/expense/suppliers');
  const id = firstValue(
    `insert into expense_supplier (id, name, tax_id, created_at, updated_at) values (gen_random_uuid(), '${SUPPLIER}', ` +
      `'E2E${RUN.toUpperCase()}', now(), now()) returning id`,
  );
  const window = modal('expense-supplier-form');
  await opensInItsWindow(page, context, {
    list: `${A}/expense/suppliers?search=${encodeURIComponent(SUPPLIER)}`,
    id,
    row: rowOf('expense-suppliers-table', id),
    window,
    shows: (tab) => holds(window(tab), 'expense-supplier-name', SUPPLIER),
    copy: 'expense-supplier-form-copy-link',
    close: 'expense-supplier-form-close',
    shot: 'expense-supplier',
  });
});

test('STAFF-F14: a schedule opens in its window over its member’s schedules at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/staff/schedules');
  const first = `${STAFF} ${RUN}`;
  const person = await post<{ id: string }>(context, '/staff/members', { first_name: first, last_name: 'Gil' });
  const name = `Summer ${RUN}`;
  const schedule = await post<{ id: string }>(context, '/staff/schedules', {
    member_id: person.id,
    name,
    days: [{ weekday: 0, start_time: '09:00', end_time: '17:00' }],
  });
  const window = modal('staff-schedule-form');
  await opensInItsWindow(page, context, {
    list: `${A}/staff/schedules?member=${person.id}`,
    id: schedule.id,
    row: rowOf('staff-schedules', schedule.id),
    window,
    shows: (tab) => holds(window(tab), 'staff-schedule-form-name', name),
    copy: 'staff-schedule-form-copy-link',
    close: 'staff-schedule-form-close',
    shot: 'staff-schedule',
  });
  // The member of the address is the one the picker shows, after a reload too.
  await page.reload();
  await expect(shown(page).locator('[data-testid=staff-schedules-member] input')).toHaveValue(`${first} Gil`);
});
