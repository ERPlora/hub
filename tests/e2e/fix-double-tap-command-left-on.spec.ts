// flow: SERVICE-F32
// A tablet often repeats a tap, about 0.15 s after the first. «Remove» of a person in «Who does it» of a service stays
// on while the removal goes, and the second tap of a double tap sent the removal again: the person was removed and the
// section said in red that the assignment no longer existed. A tap that sends a command is one action whether or not
// its button turns off. Double tapped as the QA's tablet held sideways does it: the removal goes out once, the other
// person stays and nothing says it failed.
import { expect, test } from '@playwright/test';

import { doubleTap } from './click-landing';
import { onTablet } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanUp, named, post } from './service-helpers';
import { settled } from './still';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('SERVICE-F32: a double tap on «Remove» of a professional of a service removes them once and says no error', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/service/services');
  try {
    const context = page.context();
    const name = named('Highlights');
    const service = await post<{ id: string }>(context, '/service/services', {
      name,
      price: 4500,
      duration_minutes: 60,
      tax_category_key: 'service.generic',
    });
    const assigned: string[] = [];
    for (const first of ['Ana', 'Bea']) {
      const member = await post<{ id: string }>(context, '/staff/members', { first_name: named(first), last_name: 'Stylist' });
      const assignment = await post<{ id: string }>(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id }, 200);
      assigned.push(assignment.id);
    }
    const [gone, kept] = assigned;

    await page.goto('/service/services');
    const row = shown(page).locator('[data-testid=service-services-row]', { hasText: name });
    await row.getByText(name).first().click();
    const form = page.locator('ion-modal[data-testid=service-form]');
    await expect(form.locator('ion-title')).toHaveText(`Editing service — ${name}`);
    const remove = form.locator(`[data-testid=service-professionals-remove-${gone}]`);
    await remove.scrollIntoViewIfNeeded();
    await expect(form.locator(`[data-testid=service-professionals-row-${kept}]`)).toBeVisible();
    await settled(page);

    const statuses = await doubleTap(page, remove, '/service/assignments/remove');

    expect(statuses, 'the removals the double tap asked for').toEqual([200]);
    await expect(form.locator(`[data-testid=service-professionals-row-${gone}]`)).toHaveCount(0);
    await expect(form.locator(`[data-testid=service-professionals-row-${kept}]`)).toBeVisible();
    await expect(form.locator('[data-testid=service-professionals-error]')).toHaveCount(0);
    expect(psql(`select count(*) from service_assignment where service_id = '${service.id}'`)).toBe('1');
  } finally {
    await close();
  }
});
