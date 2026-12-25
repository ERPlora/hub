// The answer that creates a card is lost on its way in Chrome: the window says that it could not be confirmed, «Save» again
// closes it with the card already created, and the list has one.
// flow: CUSTOMER-F01
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp, customersReady, e2eName, inputOf, rowNamed, searchList } from './customer-helpers';
import { signedInSpanish } from './login';
import { loseTheAnswer } from './lost-answer';
import { shown, FLEET_SIZES } from './page-on-view';
import { toastSaying } from './toast-helpers';

test.afterAll(() => cleanUp());

test('CUSTOMER-F01: «Guardar» after a lost answer keeps the card already created', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/customer/customers');
  try {
    await customersReady(page);
    await shown(page).locator('[data-testid=customer-list-add]').click();
    const dialog = page.locator('ion-modal[data-testid=customer-create]');
    const name = e2eName('Ana Corte');
    await inputOf(dialog, 'customer-form-name').fill(name);
    const said = await loseTheAnswer(page, '/customer/customers');
    const save = dialog.locator('[data-testid=customer-create-submit]');
    await save.click();
    await expect(dialog).toContainText('No hemos podido confirmar si la ficha se creó. Si vuelves a guardar no se duplicará.');
    expect(said().status).toBe(201);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await expect(save).toBeInViewport();
      await capture(page, `customer-lost-answer-${size.width}x${size.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await save.click();
    await expect(toastSaying(page, `Cliente ${name} creado`)).toBeVisible();
    await searchList(page, 'customer-list', name);
    await expect(rowNamed(page, 'customer-list', name)).toHaveCount(1);
  } finally {
    await context.close();
  }
});
