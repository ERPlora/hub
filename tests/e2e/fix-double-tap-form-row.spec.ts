// flow: SCHEDULE-F02
// A tablet often repeats a tap: the second tap of a double tap comes about 0.15 s after the first, on the same spot. The
// ✕ of an opening interval of a day removes it and the next one takes its place under the very same button, so the
// repeated tap removed that one too. Here, by touch at each size, one of three is tapped twice and two stay. Nothing is saved.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap, touchTwice } from './click-landing';
import { presentedDialog } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { weekReady } from './schedule-helpers';
import { A } from './stack';
import { settled } from './still';

for (const { width, height } of FLEET_SIZES)
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('SCHEDULE-F02: a double tap on the ✕ of an interval removes that one, not the one that takes its place', async ({ page }) => {
      await login(page, A, '/schedule/hours');
      await weekReady(page);
      const form = await presentedDialog(page, 'schedule-day-form', () => shown(page).locator('[data-testid=schedule-hours-row-0-edit]').click());
      const intervals = form.locator('[data-testid^=schedule-day-form-intervals-interval-]');
      while ((await intervals.count()) < 3) {
        await form.locator('[data-testid=schedule-day-form-intervals-add]').click();
        await afterADoubleTap(page);
      }

      await touchTwice(page, form.locator('[data-testid=schedule-day-form-intervals-remove-0]'));
      await settled(page);
      await capture(page, `FIX-HUB-3729-interval-removed-${width}x${height}`);

      await expect(intervals).toHaveCount(2);
    });
  });
