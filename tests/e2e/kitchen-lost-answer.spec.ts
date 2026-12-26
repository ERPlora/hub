// flow: KITCHEN-F23
// The answer of a ticket by hand lost on its way in Chrome (hub#4538), the connection cut after the server made it. The
// window says that it could not be confirmed, and creating it again closes it with the ticket the first try made: the
// kitchen gets it once. What this file makes is deleted after it.
import { expect, test } from '@playwright/test';

import { cleanTickets } from './kitchen-helpers';
import { saveSessionForTheSweep } from './login';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';

const LABEL = `e2e lost ${stamp()}`;

test.afterAll(() => cleanTickets(LABEL));

test('KITCHEN-F23: «Create ticket» after a lost answer sends the ticket to the kitchen once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/tickets');
  try {
    await saveSessionForTheSweep(context);
    await shown(page).locator('[data-testid=kitchen-tickets-primary-action]').click();
    const form = page.locator('ion-modal[data-testid=kitchen-ticket-form]');
    await form.locator('[data-testid=kitchen-ticket-form-label] input').fill(LABEL);
    await form.locator('[data-testid=kitchen-ticket-form-dish-0-name] input').fill('Toast');
    const submit = form.locator('[data-testid=kitchen-ticket-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: form.locator('[data-testid=kitchen-ticket-form-error]') },
      {
        path: '/kitchen/tickets',
        status: 201,
        said: 'We couldn’t confirm whether the ticket was created. Creating it again won’t send it to the kitchen twice.',
        capture: 'kitchen-ticket-form',
      },
    );
    await expect(submit).toBeHidden();
    await expect(shown(page).locator('[data-testid=kitchen-tickets-row]', { hasText: LABEL })).toHaveCount(1);
    expect(psql(`select count(*) from kitchen_ticket where label = '${LABEL}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
