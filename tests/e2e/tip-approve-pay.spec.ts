// flow: TIP-F11, TIP-F12 — a waiter and a cook clock in, the waiter's table leaves a tip by card and the floor pool
// shares the day in equal parts (waiter 1 point, kitchen 0.5). On Tips → Tip pooling → «Preview» the owner sees that
// today cannot be approved while their working days are open; once they clock out, «Approve» asks first and fixes the
// day, «Reopen» undoes it and it is approved again. On Tips → Report → «To pay» the owner pays the cook his share
// another way: the line no longer offers «Pay» and the approved day no longer offers «Reopen». Seen at a phone, an
// Android tablet and a desk. What this file makes is deleted after it, and the drawer and the apps go back as they were.
import { type BrowserContext, expect, test } from '@playwright/test';

import { localDay } from './date-time-fields';
import { A, api, login, psql, saveSessionForTheSweep, shown, turnOffTurnedOn, turnOnMissing } from './helpers';
import { cleanInventory, createProduct } from './inventory-helpers';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { offersRowAction, ownerPage, rowAction } from './service-helpers';
import { staffCleanUp } from './staff-helpers';
import { pickSelect } from './tax-helpers';
import { lookedAtEachSize, posted } from './tip-helpers';

const RUN = stamp();
const TAG = `E2E Approve ${RUN}`;
const SKU = `E2E-TIPS-APPROVE-${RUN}`;

interface Pool {
  settled: boolean;
  paid: boolean;
  rows: { member_id: string; total: number }[];
}
interface Due {
  rows: { member_id: string; paid: number; pending: number }[];
}

const turnedOn: string[] = [];
let started: string;
let today: string;
let ana: string;
let carl: string;

const pool = async (context: BrowserContext): Promise<Pool> => (await api<Pool>(context, A, 'GET', `/tip/pool?day=${today}`)).data;
const dueOf = async (context: BrowserContext, member: string) =>
  (await api<Due>(context, A, 'GET', `/tip/payouts/due?member_id=${member}`)).data.rows[0];

test.beforeAll(async ({ browser }) => {
  started = new Date().toISOString();
  today = localDay(0);
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip', 'attendance'], turnedOn);
  await drawerOff(context);
  const role = async (name: string) => (await api<{ id: string }>(context, A, 'POST', '/staff/roles', { name: `${TAG} ${name}` })).data.id;
  const waiter = await role('Waiter');
  const kitchen = await role('Kitchen');
  const member = async (first: string, roleId: string) =>
    (await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: `${TAG} ${first}`, last_name: 'Gil', role_id: roleId })).data.id;
  ana = await member('Ana', waiter);
  carl = await member('Carl', kitchen);
  for (const person of [ana, carl]) await posted(context, '/attendance/clock_in', { member_id: person });
  const product = await createProduct(context, { name: `E2E Tip approve ${RUN}`, sku: SKU, price: 4000 });
  const sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }], staff_id: ana });
  await posted(context, '/tip/tips', { sale: sale.number, method: 'card', amount: 600 });
  await posted(context, '/tip/rules', {
    name: `${TAG} Floor`,
    split_by: 'equal',
    roles: [
      { role_id: waiter, points: '1' },
      { role_id: kitchen, points: '0.5' },
    ],
  });
  expect((await pool(context)).paid, 'no tips of today paid out without rules before the spec').toBe(false);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const named = `select id from tip_rule where name like '${TAG}%'`;
  psql(
    [
      `delete from tip_payout where member_id in ('${ana}', '${carl}') and created_at >= '${started}'`,
      `delete from tip_poolshare where pool_id in (select id from tip_pool where day = '${today}' and created_at >= '${started}')`,
      `delete from tip_pool where day = '${today}' and created_at >= '${started}'`,
      `delete from tip_tip where created_at >= '${started}'`,
      `delete from tip_rulerole where rule_id in (${named})`,
      `delete from tip_rule where name like '${TAG}%'`,
      `delete from attendance_break where record_id in (select id from attendance_record where member_id in ('${ana}', '${carl}'))`,
      `delete from attendance_record where member_id in ('${ana}', '${carl}')`,
    ].join('; '),
  );
  cleanSales();
  cleanInventory();
  staffCleanUp(TAG);
  restoreDrawer();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('TIP-F11: today is approved once its working days are closed, reopened and approved again', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tip/split');
  await saveSessionForTheSweep(page.context());
  const screen = shown(page);
  await screen.locator('[data-testid=tip-split-view-preview]').click();
  const strip = screen.locator('[data-testid=tip-split-day]');
  const approve = strip.locator('[data-testid=tip-split-day-approve]');
  const reopen = strip.locator('[data-testid=tip-split-day-reopen]');

  // Their working days are still open: the strip says why there is no «Approve».
  await expect(strip).toContainText(/Time clock before approving|Control horario antes de aprobar/);
  await expect(approve).toHaveCount(0);
  await capturedAtEachSize(page, 'tip-split-day-open-shifts', 'tip-split-day');

  for (const person of [ana, carl]) await posted(page.context(), '/attendance/clock_out', { member_id: person });
  await expect(approve).toBeVisible();
  await expect(strip).toContainText(/Not approved|Sin aprobar/);
  await capturedAtEachSize(page, 'tip-split-day-to-approve', 'tip-split-day-approve');

  await approve.click();
  const asked = page.locator('.ep-confirm-dialog').last();
  await expect(asked).toContainText(/Approve this day's distribution\?|¿Aprobar el reparto de este día\?/);
  await asked.getByRole('button', { name: /^(Approve|Aprobar)$/ }).click();
  await expect(strip).toContainText(/Approved on|Aprobado el/);
  await expect(reopen).toBeVisible();
  const fixed = await pool(page.context());
  expect(fixed.settled).toBe(true);
  expect(fixed.rows.filter((row) => [ana, carl].includes(row.member_id)).map((row) => row.total).sort()).toEqual([200, 400]);
  await capturedAtEachSize(page, 'tip-split-day-approved', 'tip-split-day-reopen');

  await reopen.click();
  await expect(approve).toBeVisible();
  expect((await pool(page.context())).settled).toBe(false);

  await approve.click();
  await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: /^(Approve|Aprobar)$/ }).click();
  await expect(reopen).toBeVisible();
});

test('TIP-F12: the owner pays the cook his share another way from «To pay», and the day can no longer be reopened', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tip/report');
  const report = shown(page);
  await pickSelect(page, report.locator('[data-testid=tip-report-by]'), /^(To pay|Por pagar)$/);
  await expect(report.locator(`[data-testid=tip-report-row][data-id="${carl}"]`).first()).toContainText(/2[.,]00/);
  expect(await offersRowAction(page, 'tip-report', carl, 'pay')).toBe(true);
  await capturedAtEachSize(page, 'tip-report-due-pay', 'tip-report-row');

  await rowAction(page, 'tip-report', carl, 'pay');
  const amount = page.locator('[data-testid=tip-payout-amount]');
  await expect(amount.locator('input')).toHaveValue(/^2[.,]00$/);
  await page.locator('[data-testid=tip-payout-way-other]').click();
  await expect(page.locator('[data-testid=tip-payout-way-other]')).toHaveAttribute('aria-pressed', 'true');
  await lookedAtEachSize(page, 'tip-payout', amount);
  await page.locator('[data-testid=tip-payout-submit]').click();
  await expect(amount).toBeHidden();

  await expect.poll(async () => dueOf(page.context(), carl)).toMatchObject({ paid: 200, pending: 0 });
  await expect.poll(async () => offersRowAction(page, 'tip-report', carl, 'pay')).toBe(false);

  await page.goto(`${A}/tip/split`);
  await shown(page).locator('[data-testid=tip-split-view-preview]').click();
  const strip = shown(page).locator('[data-testid=tip-split-day]');
  await expect(strip).toContainText(/That day already has tips paid out\.|Ese día ya tiene propinas pagadas\./);
  await expect(strip.locator('[data-testid=tip-split-day-reopen]')).toHaveCount(0);
  await capturedAtEachSize(page, 'tip-split-day-paid', 'tip-split-day');
});
