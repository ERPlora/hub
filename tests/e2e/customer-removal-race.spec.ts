// A card erased (CUSTOMER-F16) or deleted (CUSTOMER-F07) from its own screen goes back to the list even when the
// live notice that it is gone reaches the card before the answer to the removal does: the answer is held here
// until the card has heard it, as happens on a slow connection. Its panels (health, consent, activity) hear it before the
// card does, and none of them says it. A card deleted elsewhere while its dialog is open
// says it is gone once the dialog is cancelled. Vitest cannot see the last two breaking the page: its dialog double
// stays where it is, while Ionic moves a presented one out to ion-app.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { cleanUp, createCard, e2eName } from './customer-helpers';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { holdLiveFailures, saidMeanwhile } from './removal-race';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

test.afterAll(() => cleanUp());

async function openCard(page: Page, id: string): Promise<void> {
  await page.goto(`/customer/customers/${id}`);
  await expect(shown(page).locator('[data-testid=customer-facts]')).toBeVisible();
}

/** What the screen reports by itself as broken while the spec runs. */
function errorsReported(page: Page): string[] {
  const reported: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/error-report')) reported.push(request.postData() ?? '');
  });
  return reported;
}

/** Removes the card with `submit`, its answer from `endpoint` held until the card has heard that it is gone. */
async function removeHearingItFirst(page: Page, endpoint: string, submit: Locator): Promise<void> {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api${endpoint}`, async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  const reported = errorsReported(page);
  const card = shown(page);
  await expect(card.locator('[data-testid=customer-detail-blocks]')).toHaveCount(1);
  const said = await saidMeanwhile(page, { selector: '[data-testid=customer-detail-blocks] [role=alert]' });
  await submit.click();
  // Its blocks stop as soon as the live notice arrives; the answer has not come yet.
  await expect(card.locator('[data-testid=customer-detail-blocks]')).toHaveCount(0);
  await expect(card.locator('[data-testid=customer-detail-gone]')).toHaveCount(0);
  release();
  await page.waitForURL(/\/customer\/customers$/);
  await expect(page.locator('[data-testid=customer-detail-gone]:visible')).toHaveCount(0);
  expect(await said()).toBe(false);
  // Repainting the card under an open dialog broke the page, blank, with an error the screen reports by itself.
  expect(reported).toEqual([]);
}

// flow: CUSTOMER-F16
test('CUSTOMER-F16: erased while the live notice arrives first, the card still goes back to the list', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  await holdLiveFailures(page, 'customer.customer.detail');
  const card = await createCard(context, { name: e2eName('F16 Race') });
  await openCard(page, card.id);
  await shown(page).locator('[data-testid=customer-detail-erase]').click();
  await removeHearingItFirst(page, '/customer/customers/erase', shown(page).locator('[data-testid=customer-erase-submit]'));
  await expect(toastSaying(page, /Personal data erased\.|Datos personales borrados\./)).toBeVisible();
});

// flow: CUSTOMER-F07
test('CUSTOMER-F07: deleted while the live notice arrives first, the card goes back without saying it is gone', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  await holdLiveFailures(page, 'customer.customer.detail');
  const card = await createCard(context, { name: e2eName('F07 Race') });
  await openCard(page, card.id);
  await shown(page).locator('[data-testid=customer-detail-delete]').click();
  const submit = page.locator('ion-modal[data-testid=customer-delete-confirm] [data-testid=customer-delete-confirm-submit]');
  await removeHearingItFirst(page, '/customer/customers/delete', submit);
});

// flow: CUSTOMER-F07
test('CUSTOMER-F07: a card deleted elsewhere while its «Delete» dialog is open says it is gone once the dialog is cancelled', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('F07 Elsewhere') });
  await openCard(page, card.id);
  const reported = errorsReported(page);
  await shown(page).locator('[data-testid=customer-detail-delete]').click();
  await expect(page.locator('ion-modal[data-testid=customer-delete-confirm]')).toBeVisible();
  await api(context, A, 'POST', '/customer/customers/delete', { id: card.id });
  await expect(shown(page).locator('[data-testid=customer-detail-blocks]')).toHaveCount(0);
  await page.locator('[data-testid=customer-delete-confirm-cancel]').click();
  await expect(shown(page).locator('[data-testid=customer-detail-gone]')).toBeVisible();
  expect(reported).toEqual([]);
});
