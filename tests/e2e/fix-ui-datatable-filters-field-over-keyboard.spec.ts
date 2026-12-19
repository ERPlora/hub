// flow: SALE-F28
// The filters panel of a list with the on-screen keyboard open. On a tablet held sideways the keyboard leaves 393 px,
// and the panel's footer («Clear», «Apply») sticks to the bottom of them: the box the person typed in stayed behind the
// footer or the keyboard, and so did the options found under «Payment», so nobody could tell there was one to choose.
// Every box a finger can type in is tried, in each list where the QA saw it, with the keyboard closed before it.
// The keyboard is the window growing shorter and back, as it does in the Android app.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';

const KEY = 'FIX-UI-DATATABLE-FILTERS-FIELD-OVER-KEYBOARD';
/** Ionic only helps with the keyboard in a phone's or a tablet's browser, which it tells by the user agent. */
const ANDROID_TABLET =
  'Mozilla/5.0 (Linux; Android 16; TB361FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SIDEWAYS = { label: 'tablet sideways', viewport: { width: 1280, height: 761 }, withKeyboard: 393 };
const SIZES = [
  SIDEWAYS,
  { label: 'tablet upright', viewport: { width: 820, height: 1180 }, withKeyboard: 812 },
  { label: 'phone', viewport: { width: 375, height: 667 }, withKeyboard: 367 },
] as const;
const LISTS = [
  { path: '/sale/sales', table: 'sales-table' },
  { path: '/tax/rules', table: 'tax-rules' },
  { path: '/tax/categories', table: 'tax-categories' },
  { path: '/pricing/lists?view=rules', table: 'pricing-rules' },
  { path: '/inventory/movements', table: 'inventory-movements' },
  { path: '/reservation/reservations', table: 'reservation-list' },
  { path: '/cash_register/sessions', table: 'cash-register-sessions' },
] as const;

test.describe.configure({ timeout: 90_000 });
appsOnForTheFile(['sale', 'tax', 'pricing', 'inventory', 'reservation', 'cash_register']);

const hook = (page: Page, testid: string): Locator => shown(page).locator(`[data-testid=${testid}]`);
/** The boxes of the panel that open the keyboard (a day opens its calendar, and a list of choices its menu: the box it
 *  keeps is hidden). While Ionic brings a box into view it lays a copy of it on top. */
const boxesOf = (page: Page, table: string): Locator =>
  hook(page, `${table}-filters-panel`).locator('.data-table__drawer-body input:not(.cloned-input):not([readonly]):not([type=hidden])');

/** Whether a finger on the top, the middle and the bottom of `target` lands on it. */
const inReach = (target: Locator): Promise<boolean> =>
  target.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return [2, height / 2, height - 2].every((down) => {
      const hit = document.elementFromPoint(left + width / 2, top + down);
      return !!hit && (el === hit || el.contains(hit));
    });
  });

/** The keyboard up with the cursor in `box`, and down again without the cursor. */
async function withKeyboard(page: Page, size: (typeof SIZES)[number], box: Locator, look: () => Promise<void>): Promise<void> {
  await box.tap();
  await page.setViewportSize({ width: size.viewport.width, height: size.withKeyboard });
  await settled(page);
  await look();
  await page.setViewportSize(size.viewport);
  await box.blur();
  await settled(page);
}

test.describe(SIDEWAYS.label, () => {
  test.use({ viewport: SIDEWAYS.viewport, hasTouch: true, userAgent: ANDROID_TABLET });

  for (const { path, table } of LISTS) {
    test(`${table}: every box of the filters panel is in reach while the person types in it`, async ({ page }) => {
      await login(page, A, path);
      await openFilters(page, table);
      const boxes = boxesOf(page, table);
      const many = await boxes.count();
      expect(many, 'boxes to type in').toBeGreaterThan(0);
      for (let n = 0; n < many; n++) {
        const box = boxes.nth(n);
        const name = `box ${n + 1} of ${many}`;
        await withKeyboard(page, SIDEWAYS, box, async () => {
          await expect(box, `${name} has the cursor`).toBeFocused();
          await expect.poll(() => inReach(box), `${name} is in reach over the keyboard`).toBe(true);
          await expect.poll(() => inReach(hook(page, `${table}-filters-apply`)), `«Apply» is in reach with ${name}`).toBe(true);
          if (n === many - 1) await capture(page, `${KEY}-${table}-last-box`);
        });
      }
    });
  }
});

for (const size of SIZES) {
  test.describe(size.label, () => {
    test.use({ viewport: size.viewport, hasTouch: true, userAgent: ANDROID_TABLET });

    test(`SALE-F28 at ${size.label}: «Card», found for «car» in the payment filter, is chosen with the keyboard open and applied`, async ({ page }) => {
      await login(page, A, '/sale/sales');
      await saveSessionForTheSweep(page.context());
      await openFilters(page, 'sales-table');
      const search = hook(page, 'sales-table-filter-payment_method_name-search');
      const card = hook(page, 'sales-table-filter-payment_method_name-option');

      await search.tap();
      await page.setViewportSize({ width: size.viewport.width, height: size.withKeyboard });
      await settled(page);
      await search.pressSequentially('car');
      await expect(card, 'the one that matches').toHaveText(['Card']);
      await expect.poll(() => inReach(card), '«Card» is in reach over the keyboard').toBe(true);
      expect(await inReach(search), 'what was typed stays in view').toBe(true);
      await capture(page, `${KEY}-options-${size.viewport.width}x${size.viewport.height}`);

      await card.tap();
      await expect(hook(page, 'sales-table-filter-payment_method_name-chosen')).toHaveText('Card');
      await hook(page, 'sales-table-filters-apply').tap();
      await expect(hook(page, 'sales-table-filters-panel')).toBeHidden();
      await expect(page).toHaveURL(/payment_method_name=Card/);
    });
  });
}
