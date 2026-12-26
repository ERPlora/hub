// flow: STAFF-F01, STAFF-F13
// The answer of a new record lost on its way in Chrome (hub#4538), the connection cut after the server made it. The
// window says that it could not be confirmed, and pressing again closes it with the record the first try made: the
// person is on the team once, and their new schedule is there once and still the default. What this file makes is
// deleted after it.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';
import { A } from './stack';
import { pickMember, staffCleanUp } from './staff-helpers';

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

test('STAFF-F13: «Create schedule» after a lost answer gives the person the schedule once, still the default', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/staff/schedules');
  try {
    const created = await api<{ id: string; full_name: string }>(context, A, 'POST', '/staff/members', { first_name: `${NAME} Iris`, last_name: 'Week' });
    expect(created.status).toBe(201);
    await pickMember(page, 'staff-schedules-member', `${NAME} Iris`, created.data.full_name);
    await shown(page).locator('[data-testid=staff-schedules-add]').click();
    const form = page.locator('ion-modal[data-testid=staff-schedule-form]');
    await form.locator('[data-testid=staff-schedule-form-name] input').fill('Winter');
    const submit = form.locator('[data-testid=staff-schedule-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: form.locator('[data-testid=staff-schedule-form-error]') },
      {
        path: '/staff/schedules',
        status: 201,
        said: 'We couldn’t confirm whether the schedule was created. Creating it again won’t create it twice.',
        capture: 'staff-schedule-form',
      },
    );
    await expect(form).toBeHidden();
    await expect(shown(page).locator('[data-testid=staff-schedules-row]', { hasText: 'Winter' })).toHaveCount(1);
    const member = created.data.id;
    expect(psql(`select count(*) || ' ' || bool_and(is_default) from staff_schedule where member_id = '${member}'`)).toBe('1 true');
  } finally {
    await context.close();
  }
});
