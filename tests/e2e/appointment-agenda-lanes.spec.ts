// flow: APPOINTMENT-F01
// In «By professional · Day», two appointments of a professional at the same time share her column side by side, and
// only they do: one that overlaps none takes the whole column, though at another hour of the day two are at once. So it
// is when one of the two is cancelled and its time given to another client, as it usually happens. Booked through the
// apps' own API on a Monday ahead; measured and captured at the three review sizes.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { aMonday, bookACut, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { ownerPage, post } from './service-helpers';

const TAG = 'E2E Lanes';
const DAY = aMonday(5);

let member!: { id: string; full_name: string };

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const salon = await openForACut(context, TAG, DAY);
    member = salon.member;
    await bookACut(context, { tag: TAG, day: DAY, ...salon, customer: 'Teresa Lago', time: '12:00' });
    const cancelled = await bookACut(context, { tag: TAG, day: DAY, ...salon, customer: 'Marta Gil', time: '17:00' });
    await post(context, '/appointment/appointments/cancel', { id: cancelled.id }, 200);
    await bookACut(context, { tag: TAG, day: DAY, ...salon, customer: 'Sara Ruiz', time: '17:00' });
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

const lane = (page: Page): Locator => shown(page).locator(`[data-testid=appointment-grid-lane][data-lane="${member.id}"]`);
const booked = (page: Page, customer: string): Locator =>
  lane(page).locator('[data-testid=appointment-grid-appointment]').filter({ hasText: `${TAG} ${customer}` });

async function widthOf(locator: Locator): Promise<{ x: number; width: number }> {
  const box = await locator.boundingBox();
  expect(box, 'painted on the agenda').not.toBeNull();
  return { x: box!.x, width: box!.width };
}

for (const size of REVIEW_SIZES) {
  const at = size.label;
  test(`only the two at the same time share the column; the one alone takes it whole, at ${at}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', { width: size.width, height: size.height });
    try {
      await page.goto(`/appointment/agenda?date=${DAY}`);
      await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
      await expect(booked(page, 'Sara Ruiz')).toBeAttached();

      const column = await widthOf(lane(page));
      const alone = await widthOf(booked(page, 'Teresa Lago'));
      const [first, second] = [await widthOf(booked(page, 'Marta Gil')), await widthOf(booked(page, 'Sara Ruiz'))];
      expect(alone.width, 'the one at noon overlaps none: the whole column').toBeGreaterThan(column.width * 0.9);
      for (const half of [first, second]) {
        expect(half.width, 'each of the two at five, about half of it').toBeLessThan(column.width * 0.6);
      }
      expect(first.x + first.width <= second.x || second.x + second.width <= first.x, 'side by side, not one over the other').toBe(
        true,
      );

      await booked(page, 'Teresa Lago').scrollIntoViewIfNeeded();
      await capture(page, `APPOINTMENT-F01-lanes-${at}`, { animations: 'disabled' });
    } finally {
      await context.close();
    }
  });
}
