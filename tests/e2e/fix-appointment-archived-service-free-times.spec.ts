// flow: APPOINTMENT-F04, APPOINTMENT-F26 — an appointment keeps its service once that service is archived, yet «Edit
// appointment» said the free times could not be loaded, and «Retry» never brought them. They come, with its service.
import { expect, test } from '@playwright/test';

import { aMonday, bookACut, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { scrolledTo } from './page-on-view';
import { ownerPage, post, rowAction } from './service-helpers';

const TAG = 'E2E Archived';
const DAY = aMonday(7);
const AGENDA = `/appointment/agenda?date=${DAY}`;

let booked = '';

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, AGENDA);
  try {
    const cut = await openForACut(context, TAG, DAY);
    booked = (await bookACut(context, { tag: TAG, day: DAY, ...cut })).id;
    await post(context, '/service/services/archive', { id: cut.service.id }, 200);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

for (const size of REVIEW_SIZES) {
  test(`APPOINTMENT-F04 at ${size.label}: editing an appointment of an archived service shows its free times`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, AGENDA, size);
    try {
      await rowAction(page, 'appointment-list', booked, 'edit');
      const form = page.locator('ion-modal[data-testid=appointment-form]');
      await expect(form.locator('[data-testid=appointment-slots-time]').first()).toBeVisible();
      await expect(form.locator('[data-testid=appointment-slots-error]')).toHaveCount(0);
      await scrolledTo(form.locator('[data-testid=appointment-slots]'));
      await capture(page, `APPOINTMENT-F04-archived-service-${size.label}`, { animations: 'disabled' });
    } finally {
      await context.close();
    }
  });
}
