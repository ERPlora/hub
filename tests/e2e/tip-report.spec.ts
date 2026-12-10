// flow: TIP-F13, TIP-F14 — the employee clocks in and serves a check that leaves a tip by card and one in cash, and
// the bar's jar goes to the pool. On Tips → Report the owner sees the day by person (the employee's line and the
// unassigned pool's) and by shift (her working day, and the pool outside every day), and exports it as CSV. The
// employee opens Tips → My tips and sees only hers, today's and this week's, with nothing of managing the tips. Both
// screens seen at a phone, an Android tablet and a desk. What this file makes is deleted after it, and the drawer and
// the apps it changed go back as they were.
import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { pickSelect } from './tax-helpers';
import { asTheEmployee, checkServedByTheEmployee, posted, type ServedCheck, servedCheckGone } from './tip-helpers';

const RUN = stamp();
const SKU = `E2E-TIPR-${RUN}`;

interface Figures {
  card: number;
  cash: number;
  total: number;
  count: number;
}
interface Line extends Figures {
  member_id: string | null;
  member_name: string;
  shift_id: string | null;
}

let served: ServedCheck;
let bea: ServedCheck['bea'];

test.beforeAll(async ({ browser }) => {
  const { served: check, context } = await checkServedByTheEmployee(browser, RUN, SKU);
  served = check;
  bea = served.bea;
  await posted(context, '/tip/tips', { sale: served.saleNumber, method: 'card', amount: 300 });
  await posted(context, '/tip/tips', { sale: served.saleNumber, method: 'cash', amount: 150 });
  await posted(context, '/tip/tips', { pool: true, amount: 1200 });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await servedCheckGone(browser, served);
});

test('TIP-F13: the owner sees the day’s tips by person and by shift, and exports them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tip/report');
  const report = shown(page);
  const byPerson = (await api<{ rows: Line[]; totals: Figures }>(page.context(), A, 'GET', '/tip/report?by=person')).data;
  const hers = byPerson.rows.find((line) => line.member_id === bea.id)!;
  expect([hers.card, hers.cash, hers.count]).toEqual([300, 150, 2]);
  expect(byPerson.rows.at(-1)!.member_id).toBeNull();

  await expect(report.locator('[data-testid=tip-report-figures-total]')).toBeVisible();
  await expect(report.locator('[data-testid=tip-report-row]', { hasText: bea.full_name }).first()).toBeVisible();
  await expect(report.locator('[data-testid=tip-report-row]', { hasText: /Unassigned|Sin asignar/ }).first()).toBeVisible();
  await capturedAtEachSize(page, 'tip-report-person', 'tip-report-row');

  await pickSelect(page, report.locator('[data-testid=tip-report-by]'), /^(By shift|Por turno)$/);
  const shift = report.locator('[data-testid=tip-report-row]', { hasText: bea.full_name }).first();
  await expect(shift).toBeVisible();
  await expect(shift).toContainText('–');
  await expect(report.locator('[data-testid=tip-report-row]', { hasText: /Outside a clocked working day|Fuera de una jornada fichada/ }).first()).toBeVisible();
  await capturedAtEachSize(page, 'tip-report-shift', 'tip-report-row');

  const download = page.waitForEvent('download');
  await report.locator('[data-testid=tip-report-export]').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^(tips-by-shift|propinas-por-turno)-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync(await file.path(), 'utf8');
  expect(csv).toContain(bea.full_name);
  expect(csv).toMatch(/3\.00,1\.50,0\.00,4\.50/);
});

test('TIP-F14: the employee sees only her own tips of today and of the week, with nothing of managing them', async ({ browser }) => {
  await asTheEmployee(browser, '/tip/mine', async (page) => {
    const mine = shown(page);
    await expect(mine.locator('[data-testid=tip-mine-day-total]')).toContainText(/4[.,]50/);
    await expect(mine.locator('[data-testid=tip-mine-week-total]')).toContainText(/4[.,]50/);
    for (const managing of ['tip-list-add', 'tip-report-export', 'tab-tips', 'tab-report', 'tab-settings']) {
      await expect(page.locator(`[data-testid=${managing}]`), managing).toHaveCount(0);
    }
    expect((await api(page.context(), A, 'GET', '/tip/report')).status).toBe(403);
    await capturedAtEachSize(page, 'tip-mine', 'tip-mine-day-total');
  });
});
