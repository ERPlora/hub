// flow: STAFF-F01
// The answer of a new record lost on its way in Chrome (hub#4538), the connection cut after the server made it. The
// window says that it could not be confirmed, and saving again closes it with the record the first try made: the person
// is on the team once. What this file makes is deleted after it.
import { expect, test } from '@playwright/test';

import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';
import { staffCleanUp } from './staff-helpers';

const NAME = `E2E Lost ${stamp()}`;

test.afterAll(() => staffCleanUp(NAME));

test('STAFF-F01: «Save» after a lost answer puts the person on the team once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/staff/members');
  try {
    await shown(page).locator('[data-testid=staff-members-add]').click();
    await page.locator('[data-testid=staff-member-form-first_name] input').fill(NAME);
    await page.locator('[data-testid=staff-member-form-last_name] input').fill('Gil');
    const submit = page.locator('[data-testid=staff-member-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: page.locator('[data-testid=staff-member-form-error]') },
      {
        path: '/staff/members',
        status: 201,
        said: 'We couldn’t confirm whether the person was added. Saving again won’t add them twice.',
        capture: 'staff-member-form',
      },
    );
    await expect(submit).toBeHidden();
    await expect(shown(page).locator('[data-testid=staff-members-row]', { hasText: NAME })).toHaveCount(1);
    expect(psql(`select count(*) from staff_member where first_name = '${NAME}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
