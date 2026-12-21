// flow: EXPENSE-F18, EXPENSE-F19
// Expenses → Settings: the owner turns on the sending of each period's listing to the accountant and the payment
// reminders, and saves them; the screen says the next sending and what the reminder counts now, the bell counts the
// overdue expense and opens the list of the ones to pay. The listing goes only to people of the business, chosen in the
// field (it leaves from ERPlora's address): the server refuses an address outside it. Captured at four sizes and in both
// themes. The settings and the expense it leaves are wiped after it. With an account of the email inbox connected
// (EMAIL_INBOX-F20) the listing leaves from that account, through the fake mail servers, to the accountancy firm's email.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { eachSpecOwnsTheInbox, headerOf, sentEmails, workerTaskOfA } from './email-inbox-helpers';
import { snapAtSizes } from './expense-helpers';
import { api } from './hub-api';
import { hostPage, signedInSpanish } from './login';
import { FLEET_SIZES, shown, testid } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE, OWNER } from './saas-sign-in';
import { A } from './stack';
import { choose } from './task-helpers';

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
  { width: 1920, height: 1080 },
] as const;
const MARK = 'expense/e2e-settings/';
const SUPPLIER = 'Distribuciones E2E Ajustes';
const MAILBOX = 'citas@salon.example';
const FIRM = 'facturas@gestoria.example';
const turnedOn: string[] = [];

test.describe.configure({ mode: 'serial' });

function wipe(): void {
  psql(`delete from expense_expense where file_key like '${MARK}%'; delete from expense_periodemail;
    delete from expense_settings;`);
}

/** One confirmed expense, still to pay, that fell due yesterday. */
function overdue(): void {
  const key = `${MARK}overdue.pdf`;
  psql(`insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total,
    withholding_amount, category, paid, due_date, file_key, file_name, file_type, file_size, file_sha256,
    reading_failure, reading_attempts, confirmed_at, created_at, updated_at) values (gen_random_uuid(), 'receipt',
    'confirmed', '${SUPPLIER}', '', 'E2E-1', current_date - 20, 4500, 0, 'goods', false, current_date - 1, '${key}',
    'overdue.pdf', 'application/pdf', 1000, md5('${key}a') || md5('${key}b'), '', 0, now(), now(), now());`);
}

test.beforeAll(async ({ browser }) => {
  // The employee enters once, so that they are one more person of the business to choose.
  const employee = await hostPage(browser, A, { credentials: EMPLOYEE });
  await employee.context.close();
  const { context } = await hostPage(browser, A, { next: '/expense/settings' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
  wipe();
  overdue();
});

test.afterAll(async ({ browser }) => {
  wipe();
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('EXPENSE-F18/F19: the owner turns on the sending and the reminders, and the bell counts what is due', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/expense/settings');
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(testid(page, 'expense-settings')).toBeVisible();
    await testid(page, 'expense-settings-send_enabled').click();
    await testid(page, 'expense-settings-send-to').click();
    const people = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
    await people.locator('ion-checkbox', { hasText: OWNER.email }).click();
    await people.locator('ion-checkbox', { hasText: EMPLOYEE.email }).click();
    await page.keyboard.press('Escape');
    await expect(people).toHaveCount(0);
    await testid(page, 'expense-settings-send_every').click();
    await page.locator('ion-popover').getByText('Mes', { exact: true }).click();
    await testid(page, 'expense-settings-remind_enabled').click();
    await testid(page, 'expense-settings-remind_days').locator('input').fill('5');
    await testid(page, 'expense-settings-save').click();
    await expect(testid(page, 'expense-settings-saved')).toContainText('Ajustes guardados.');

    const saved = await api<{ send_enabled: boolean; send_to: string[]; send_every: string; remind_days: number }>(
      context, A, 'GET', '/expense/settings',
    );
    expect(saved.data).toMatchObject({ send_enabled: true, send_every: 'month', remind_days: 5 });
    expect(saved.data.send_to.toSorted()).toEqual([EMPLOYEE.email, OWNER.email].toSorted());
    await expect(testid(page, 'expense-settings-next')).toContainText('Próximo envío:');
    await expect(testid(page, 'expense-settings-due')).toContainText('Ahora: 1 vencido');

    await snapAtSizes(page, 'expense-settings', 'light', SIZES);
    await page.emulateMedia({ colorScheme: 'dark' });
    await snapAtSizes(page, 'expense-settings', 'dark', SIZES);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize(SIZES[2]);

    const bell = await api<{ counters: { key: string; count: number; route: string }[] }>(context, A, 'GET', '/home/bell');
    const due = bell.data.counters.find((counter) => counter.key === 'expense.payments_due');
    expect(due?.count).toBe(1);
    await page.goto(due?.route ?? '/');
    await expect(shown(page).locator('.data-table')).toContainText(SUPPLIER);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F18: the server refuses an address outside the business, and nothing is saved', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/expense/settings');
  context.setDefaultTimeout(30_000);
  try {
    await expect(testid(page, 'expense-settings')).toBeVisible();
    const refused = await api<{ error: { fields: Record<string, string> } }>(context, A, 'POST', '/expense/settings/update', {
      send_to: [OWNER.email, 'facturas@gestoria.example'],
    });
    expect(refused.status).toBe(422);
    expect(refused.data.error.fields).toEqual({
      send_to: 'Desde la dirección de ERPlora el correo solo va a alguien del negocio, que lo reenvía.',
    });
    const kept = await api<{ send_to: string[] }>(context, A, 'GET', '/expense/settings');
    expect(kept.data.send_to.toSorted()).toEqual([EMPLOYEE.email, OWNER.email].toSorted());
  } finally {
    await context.close();
  }
});

test.describe('from an account of the email inbox', () => {
  eachSpecOwnsTheInbox({ connect: MAILBOX, at: '/expense/settings' });

  test('EXPENSE-F18 EMAIL_INBOX-F20: the listing leaves from the account chosen to the accountancy firm’s email', async ({ browser }) => {
    test.setTimeout(300_000);
    const { context, page } = await signedInSpanish(browser, SIZES[2], '/expense/settings');
    context.setDefaultTimeout(30_000);
    try {
      await expect(testid(page, 'expense-settings')).toBeVisible();
      await choose(page, testid(page, 'expense-settings-send-from'), MAILBOX);
      const to = testid(page, 'expense-settings-send-to');
      await expect(to).toHaveJSProperty('label', 'Correos de la gestoría');
      await to.locator('textarea').fill(FIRM);
      await testid(page, 'expense-settings-save').click();
      await expect(testid(page, 'expense-settings-saved')).toContainText('Ajustes guardados.');
      const saved = await api<{ send_from: string; send_to: string[] }>(context, A, 'GET', '/expense/settings');
      expect([saved.data.send_from, saved.data.send_to]).toEqual([MAILBOX, [FIRM]]);
      await snapAtSizes(page, 'expense-settings-send-from', 'light', SIZES);
      for (const size of FLEET_SIZES) {
        await page.setViewportSize(size);
        await expect(to).toBeInViewport();
        await capture(page, `expense-settings-send-from-${size.width}x${size.height}`);
      }

      psql(`update expense_settings set sending_since = '2000-01-01'`);
      workerTaskOfA('expense.period_email.send_due');
      const sent = sentEmails().filter((raw) => headerOf(raw, 'To').includes(FIRM));
      expect(sent.map((raw) => headerOf(raw, 'From'))).toEqual([expect.stringContaining(MAILBOX)]);
      expect(sent[0]).toContain('spreadsheetml');
      await page.reload();
      await expect(testid(page, 'expense-settings-last')).toContainText('a 1 correo');
    } finally {
      await context.close();
    }
  });
});
