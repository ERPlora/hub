// flow: TABLE-F02
// The answer of «Add table» lost on its way in Chrome, the connection cut after the server added the table: with no
// number typed each request takes the next free one, so the window says that it could not be confirmed and pressing again
// leaves one table, from the plan's «+» and from Tables.
import { expect, test } from '@playwright/test';

import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, post } from './service-helpers';

const TAG = 'E2E Lost table';
const SAID = 'We couldn’t confirm whether the table was added. Adding it again won’t create it twice.';

function cleanUp(): void {
  const zones = `select id from table_zone where name like '${TAG} %'`;
  psql(`delete from table_table where zone_id in (${zones}); delete from table_zone where name like '${TAG} %'`);
}

const numbers = (zone: string): string => psql(`select string_agg(number, ',' order by number) from table_table where zone_id = '${zone}'`);

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('TABLE-F02: «Add table» on the plan after a lost answer leaves one table', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    const zone = await post<{ id: string }>(context, '/table/zones', { name: `${TAG} plan ${Date.now()}` });
    await shown(page).locator('[data-testid=table-floor-mode-edit]').click();
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zone.id}]`).click();
    await shown(page).locator('[data-testid=table-floor-add]').click();
    const add = page.locator('ion-modal[data-testid=table-add]');
    await pressedTwice(
      page,
      { submit: add.locator('[data-testid=table-add-table-submit]'), notice: add.locator('[data-testid=table-add-error]') },
      { path: '/table/tables', status: 201, said: SAID, capture: 'table-plan' },
    );
    await expect(add).toBeHidden();
    expect(numbers(zone.id)).toBe('1');
  } finally {
    await context.close();
  }
});

test('TABLE-F02: «Add table» in Tables after a lost answer leaves one table', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/tables');
  try {
    const name = `${TAG} list ${Date.now()}`;
    const zone = await post<{ id: string }>(context, '/table/zones', { name });
    await page.reload();
    await shown(page).locator('[data-testid=table-tables-add]').click();
    const form = page.locator('ion-modal[data-testid=table-form]');
    await form.locator('[data-testid=table-form-zone]').click();
    await page.locator('ion-popover ion-radio', { hasText: name }).click();
    await pressedTwice(
      page,
      { submit: form.locator('[data-testid=table-form-submit]'), notice: form.locator('[data-testid=table-form-error]') },
      { path: '/table/tables', status: 201, said: SAID, capture: 'table-list' },
    );
    await expect(form).toBeHidden();
    expect(numbers(zone.id)).toBe('1');
  } finally {
    await context.close();
  }
});
