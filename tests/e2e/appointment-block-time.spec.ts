// Blocking time from the agenda (APPOINTMENT-F16), in Chrome against hub `a`: the owner taps a free slot of a
// professional, chooses «Block this slot», makes it a lunch every day for a week and sees it painted on each of those
// days; opens one of them and changes it alone; removes it from that day on and sees the days before keep theirs. A
// whole day closed three days running, renamed from its second day on, keeps exactly its days. What was done is said in
// a toast that leaves by itself, never in a notice that stays over the agenda. The business closed and a professional
// away the same day share her column side by side, and each block opens.
// flow: APPOINTMENT-F16
import { expect, type Page, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { pickDay } from './date-time-fields';
import { shown } from './page-on-view';
import { saveSessionForTheSweep } from './login';
import { ownerPage, post, VIEWPORTS } from './service-helpers';
import { toastWithId } from './toast-helpers';

const TAG = 'E2E Block';
const DAY = aMonday(4);

let member!: { id: string; full_name: string };

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    ({ member } = await openForACut(context, TAG, DAY));
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

function plusDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** «By professional · Day» on `day`, with the professional's column painted. */
async function openTheGrid(page: Page, day = DAY): Promise<void> {
  await page.goto(`/appointment/agenda?date=${day}`);
  await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
  await expect(shown(page).locator(`[data-testid=appointment-grid-lane][data-lane="${member.id}"]`)).toBeVisible();
}

const paintedIn = (page: Page) =>
  shown(page).locator(`[data-testid=appointment-grid-lane][data-lane="${member.id}"] [data-testid=appointment-grid-block]`);

const said = (page: Page) => toastWithId(page, 'appointment-agenda-outcome');

const dialog = (page: Page) => page.locator('[data-testid=appointment-block]');

/** Chooses `option` in the dialog's select `testid`, in the popover it opens. */
async function choose(page: Page, testid: string, option: string): Promise<void> {
  await page.locator(`[data-testid=${testid}]`).click();
  await page.locator('ion-popover.select-popover ion-radio').filter({ hasText: option }).click();
  await expect(page.locator('ion-popover.select-popover')).toBeHidden();
}

test('APPOINTMENT-F16 — a lunch blocked from a free slot, every day for a week, changed alone and removed from a day on', async ({
  browser,
}) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda', VIEWPORTS.tablet);
  try {
    await openTheGrid(page);
    const slot = shown(page).locator(`[data-testid=appointment-grid-slot][data-lane="${member.id}"][data-time="13:00"]`);
    await slot.scrollIntoViewIfNeeded();
    await slot.click();
    await page.locator('[data-testid=appointment-slot-menu-block]').click();
    await expect(dialog(page)).toBeVisible();
    await page.locator('[data-testid=appointment-block-title] input').fill(`${TAG} Lunch`);
    await choose(page, 'appointment-block-type', 'Lunch');
    await choose(page, 'appointment-block-repeats', 'Every day');
    await pickDay(page, page.locator('[data-testid=appointment-block-until]'), plusDays(DAY, 6));
    await page.locator('[data-testid=appointment-block-submit]').click();
    await expect(dialog(page)).toBeHidden();
    await expect(said(page)).toContainText('Time blocked.');
    await expect(shown(page).locator('[data-testid=appointment-agenda-notice]')).toHaveCount(0);
    await expect(said(page), 'the toast did not leave by itself').toHaveCount(0);
    await expect(paintedIn(page)).toHaveText(`${TAG} Lunch`);

    // The third day: changed alone, the others keep their title.
    await openTheGrid(page, plusDays(DAY, 2));
    await paintedIn(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.locator('[data-testid=appointment-block-remove]')).toHaveAttribute('title', 'Remove block');
    await capture(page, 'APPOINTMENT-F16-open-820x1180', { animations: 'disabled' });
    await page.locator('[data-testid=appointment-block-title] input').fill(`${TAG} Late lunch`);
    await page.locator('[data-testid=appointment-block-submit]').click();
    await page.locator('[data-testid=appointment-block-scope-this]').click();
    await expect(paintedIn(page)).toHaveText(`${TAG} Late lunch`);
    await openTheGrid(page, plusDays(DAY, 3));
    await expect(paintedIn(page)).toHaveText(`${TAG} Lunch`);

    // From the fourth day on, removed: the third keeps its own.
    await paintedIn(page).click();
    await page.locator('[data-testid=appointment-block-remove]').click();
    await page.locator('[data-testid=appointment-block-scope-following]').click();
    await expect(said(page)).toContainText('Block removed.');
    await expect(paintedIn(page)).toHaveCount(0);
    await openTheGrid(page, plusDays(DAY, 6));
    await expect(paintedIn(page)).toHaveCount(0);
    await openTheGrid(page, plusDays(DAY, 2));
    await expect(paintedIn(page)).toHaveText(`${TAG} Late lunch`);
  } finally {
    await context.close();
  }
});

test('APPOINTMENT-F16 — a whole day closed three days running, renamed from its second day on, keeps its days', async ({
  browser,
}) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda', VIEWPORTS.tablet);
  const first = plusDays(DAY, 7);
  try {
    await openTheGrid(page, first);
    await shown(page).locator('[data-testid=appointment-agenda-block]').click();
    await expect(dialog(page)).toBeVisible();
    await page.locator('[data-testid=appointment-block-title] input').fill(`${TAG} Closed`);
    await page.locator('[data-testid=appointment-block-all-day]').click();
    await choose(page, 'appointment-block-repeats', 'Every day');
    await pickDay(page, page.locator('[data-testid=appointment-block-until]'), plusDays(first, 2));
    await page.locator('[data-testid=appointment-block-submit]').click();
    await expect(dialog(page)).toBeHidden();
    await expect(paintedIn(page)).toHaveText(`${TAG} Closed`);

    await openTheGrid(page, plusDays(first, 1));
    await paintedIn(page).click();
    await expect(dialog(page)).toBeVisible();
    await page.locator('[data-testid=appointment-block-title] input').fill(`${TAG} Shut`);
    await page.locator('[data-testid=appointment-block-submit]').click();
    await page.locator('[data-testid=appointment-block-scope-following]').click();
    await expect(dialog(page)).toBeHidden();
    await expect(paintedIn(page)).toHaveText(`${TAG} Shut`);
    await openTheGrid(page, plusDays(first, 2));
    await expect(paintedIn(page)).toHaveText(`${TAG} Shut`);
    await openTheGrid(page, first);
    await expect(paintedIn(page)).toHaveText(`${TAG} Closed`);
    await openTheGrid(page, plusDays(first, 3));
    await expect(paintedIn(page)).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test.describe('APPOINTMENT-F16 — the business closed and the professional away the same day', () => {
  const day = plusDays(DAY, 16);
  const works = `${TAG} Works in the salon`;
  const away = `${TAG} Ana on holiday`;

  test.beforeAll(async ({ browser }) => {
    const { context } = await ownerPage(browser, '/appointment/agenda');
    try {
      const wholeDay = { block_type: 'other', start: `${day}T00:00`, end: `${day}T00:00`, all_day: true };
      await post(context, '/appointment/blocked_times', { ...wholeDay, title: works });
      await post(context, '/appointment/blocked_times', { ...wholeDay, title: away, staff_id: member.id });
    } finally {
      await context.close();
    }
  });

  for (const size of REVIEW_SIZES) {
    const at = size.label;
    test(`both blocks share her column side by side and each one opens at ${at}`, async ({ browser }) => {
      const { context, page } = await ownerPage(browser, '/appointment/agenda', { width: size.width, height: size.height });
      try {
        await openTheGrid(page, day);
        await expect(paintedIn(page)).toHaveCount(2);
        const [one, other] = [await paintedIn(page).nth(0).boundingBox(), await paintedIn(page).nth(1).boundingBox()];
        expect(one!.x + one!.width <= other!.x || other!.x + other!.width <= one!.x, 'side by side, not one over the other').toBe(true);
        // A whole-day block that opens says its title halfway down the day.
        const grid = shown(page).locator('[data-testid=appointment-grid-scroller]');
        await grid.evaluate((scroller) => scroller.scrollTo({ top: (scroller.scrollHeight - scroller.clientHeight) / 2 }));
        await capture(page, `APPOINTMENT-F16-two-blocks-${at}`, { animations: 'disabled' });
        for (const title of [away, works]) {
          await paintedIn(page).filter({ hasText: title }).click();
          await expect(dialog(page)).toBeVisible();
          await expect(page.locator('[data-testid=appointment-block-title] input')).toHaveValue(title);
          await page.locator('[data-testid=appointment-block-cancel]').click();
          await expect(dialog(page)).toBeHidden();
        }
      } finally {
        await context.close();
      }
    });
  }
});

for (const size of REVIEW_SIZES) {
  const at = size.label;
  test(`APPOINTMENT-F16 — the slot's choice and the dialog fit at ${at}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', { width: size.width, height: size.height });
    try {
      await openTheGrid(page);
      const bar = shown(page).locator('[data-testid=appointment-agenda-block]');
      const box = (await bar.boundingBox())!;
      expect(box.x + box.width, '«Block time» ends on the screen').toBeLessThanOrEqual(size.width);
      const slot = shown(page).locator(`[data-testid=appointment-grid-slot][data-lane="${member.id}"][data-time="10:00"]`);
      await slot.scrollIntoViewIfNeeded();
      await slot.click();
      await expect(page.locator('[data-testid=appointment-slot-menu-block]')).toBeVisible();
      await capture(page, `APPOINTMENT-F16-menu-${at}`, { animations: 'disabled' });
      await page.locator('[data-testid=appointment-slot-menu-block]').click();
      await expect(dialog(page)).toBeVisible();
      await choose(page, 'appointment-block-type', 'Maintenance');
      await choose(page, 'appointment-block-repeats', 'Every week');
      await expect(page.locator('[data-testid=appointment-block-until]')).toBeVisible();
      await capture(page, `APPOINTMENT-F16-dialog-${at}`, { animations: 'disabled' });
      await page.locator('[data-testid=appointment-block-cancel]').click();
      await page.getByRole('button', { name: 'Discard changes' }).click();
      await expect(dialog(page)).toBeHidden();
    } finally {
      await context.close();
    }
  });
}
