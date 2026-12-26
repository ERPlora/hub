// flow: COMBO-F02
// The answer of a new menu lost on its way in Chrome (hub#4538), the connection cut after the server made it. The window
// says that it could not be confirmed, and saving again closes it with the menu the first try made: the business has one
// menu with that name. What this file makes is deleted after it.
import { expect, test } from '@playwright/test';

import { pick } from './combo-menus-helpers';
import { saveSessionForTheSweep } from './login';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';

const NAME = `E2E Lost menu ${stamp()}`;

test.afterAll(() => psql(`delete from combo_combo where name = '${NAME}'`));

test('COMBO-F02: «Save» after a lost answer leaves one menu with that name', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/combo/menus');
  try {
    await saveSessionForTheSweep(context);
    await shown(page).locator('[data-testid=combo-menus-add]').click();
    const form = page.locator('ion-modal[data-testid=combo-menu-form]');
    await form.locator('[data-testid=combo-menu-form-name] input').fill(NAME);
    await form.locator('[data-testid=combo-menu-form-price] input').fill('13,50');
    await pick(page, 'combo-menu-form-tax_category', 'food', 'Restaurant — food');
    const submit = form.locator('[data-testid=combo-menu-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: form.locator('[data-testid=combo-menu-form-error]') },
      {
        path: '/combo/combos',
        status: 201,
        said: 'We couldn’t confirm whether the menu was created. Saving again won’t create it twice.',
        capture: 'combo-menu-form',
      },
    );
    await expect(submit).toBeHidden();
    await expect(shown(page).locator('[data-testid=combo-menus-row]', { hasText: NAME })).toHaveCount(1);
    expect(psql(`select count(*) from combo_combo where name = '${NAME}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
