// flow: ui:DataTable — the row actions («⋮») never cover the last column of a list (hub#94), and the list never scrolls
// sideways under them. The list is Time clock › Records with every column put back in the table in the column chooser,
// as a person does: what still does not fit its box waits under the row, and the actions stay in view at every width.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { forgottenDay, seedForgottenDay } from './attendance-helpers';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { settled, VIEWPORTS } from './schedule-helpers';

const TAG = 'E2EStk';
const ZONE = 'Europe/Madrid';
const RECORDS = `select id from attendance_record where member_id in (select id from staff_member where first_name like '${TAG}%')`;

function cleanup(): void {
  psql(
    [
      `delete from attendance_correction where record_id in (${RECORDS})`,
      `delete from attendance_break where record_id in (${RECORDS})`,
      `delete from attendance_record where id in (${RECORDS})`,
      `delete from staff_member where first_name like '${TAG}%'`,
    ].join('; '),
  );
}

test.beforeEach(cleanup);
test.afterAll(cleanup);

async function signedIn(browser: Browser, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'en-US', timezoneId: ZONE });
  const page = await context.newPage();
  await login(page, A, '/attendance/records');
  return { context, page };
}

// The list opens on the business's current month, so the forgotten day has to be in it whatever the hour: the hours of a
// 1st are simulated here, not waited for.
test('the forgotten day is seeded in the month the list opens on, at any hour of the 1st', () => {
  for (const hour of ['00:00:01', '09:27', '12:59', '23:59']) {
    const now = `timestamptz '2027-01-01 ${hour} ${ZONE}'`;
    const day = forgottenDay(ZONE, now);
    expect(psql(`select to_char(${day.workDate}, 'YYYY-MM') || ' ' || (${day.clockIn} <= ${now})::text`), `at ${hour}`).toBe('2027-01 true');
  }
});

/** Two working days of the team: one closed, one forgotten (it waits for review). */
async function seedDays(page: Page, label: string): Promise<void> {
  const context = page.context();
  const member = async (first: string): Promise<string> => {
    const created = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: first, last_name: 'Clock' });
    expect(created.status, `staff record ${first}`).toBe(201);
    return created.data.id;
  };
  const bea = await member(`${TAG}${label}Bea`);
  const cid = await member(`${TAG}${label}Cid`);
  expect((await api(context, A, 'POST', '/attendance/clock_in', { member: `${TAG}${label}Bea Clock` })).status).toBe(200);
  expect((await api(context, A, 'POST', '/attendance/clock_out', { member_id: bea })).status).toBe(200);
  seedForgottenDay(cid);
}

/** Puts every column in the table in the list's column chooser (the person's own choice), one after the other. */
async function pickEveryColumn(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=attendance-records-columns]').click();
  const modal = page.locator('ion-modal[data-testid=attendance-records-columns-modal]');
  const options = modal.locator('ion-checkbox');
  await expect(options.first()).toBeVisible();
  for (const option of await options.all()) {
    if ((await option.getAttribute('aria-checked')) !== 'true') await option.click();
  }
  await modal.locator('[data-testid=attendance-records-columns-close]').click();
  await expect(modal).toBeHidden();
}

/** What the list paints: whether it is wider than its box, whether each row's actions sit inside the box, and per
 *  visible row how far what its last data cell paints runs under the actions (px; <= 0 = clear of them). A cell clips
 *  its text, so what it paints ends at its own edge at most. */
async function probe(table: Locator) {
  return table.evaluate((root) => {
    const scroll = root.querySelector('.data-table__scroll') as HTMLElement;
    const box = scroll.getBoundingClientRect();
    const covered: number[] = [];
    let actionsOutside = 0;
    const rows = root.querySelectorAll('.data-table__row');
    for (const row of rows) {
      const actions = row.querySelector('.data-table__cell--actions');
      const cells = [...row.querySelectorAll(':scope > th, :scope > td.data-table__cell:not(.data-table__cell--actions):not(.data-table__cell--expand)')];
      const last = cells[cells.length - 1];
      if (!actions || !last) continue;
      if (actions.getBoundingClientRect().right > box.right + 0.5) actionsOutside += 1;
      const content = document.createRange();
      content.selectNodeContents(last);
      const right = Math.min(Math.max(...[...content.getClientRects()].map((r) => r.right), -Infinity), last.getBoundingClientRect().right);
      if (Number.isFinite(right)) covered.push(Math.round((right - actions.getBoundingClientRect().left) * 10) / 10);
    }
    return {
      sideways: scroll.scrollWidth > scroll.clientWidth + 1,
      actionsOutside,
      covered: covered.filter((px) => px > 0),
      rows: rows.length,
    };
  });
}

for (const vp of VIEWPORTS) {
  test(`ui:DataTable at ${vp.label}: the row actions stay in view and never cover the last column, even with every column picked`, async ({ browser }) => {
    const owner = await signedIn(browser, { width: vp.width, height: vp.height });
    try {
      const page = owner.page;
      await seedDays(page, vp.label);
      await page.goto(`${A}/attendance/records`);
      const view = shown(page);
      await expect(view.locator(`[data-testid=attendance-records-row]`, { hasText: `${TAG}${vp.label}Cid Clock` }).first()).toBeVisible();
      const table = view.locator('.data-table').first();
      await pickEveryColumn(page);
      await settled(page);
      // What fits settles in a few frames after the last resize; the list never ends under «⋮».
      await expect.poll(() => probe(table).then(({ sideways, actionsOutside, covered }) => ({ sideways, actionsOutside, covered }))).toEqual({
        sideways: false,
        actionsOutside: 0,
        covered: [],
      });
      const seen = await probe(table);
      expect(seen.rows, 'the seeded days are on screen').toBeGreaterThanOrEqual(2);
      await page.screenshot({ path: shot(`FIX-UI-DATATABLE-STICKY-ACTIONS-OVERLAP-${vp.label}`) });
    } finally {
      await owner.context.close();
    }
  });
}
