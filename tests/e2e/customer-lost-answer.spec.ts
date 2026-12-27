// The answer that creates a card is lost on its way in Chrome: the window says that it could not be confirmed, «Save» again
// closes it with the card already created, and the list has one. The same with a note of the card (hub#4538): «Add» again
// adds it once.
// flow: CUSTOMER-F01 CUSTOMER-F05
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp, createCard, customersReady, e2eName, inputOf, rowNamed, searchList } from './customer-helpers';
import { signedInSpanish } from './login';
import { loseTheAnswer } from './lost-answer';
import { shown, FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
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

test('CUSTOMER-F05: «Añadir» after a lost answer adds the note once', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/customer/customers');
  try {
    const card = await createCard(context, { name: e2eName('Nota Corte') });
    await page.goto(`${A}/customer/customers/${card.id}`);
    const form = shown(page).locator('[data-testid=customer-note-form]');
    const text = form.locator('[data-testid=customer-note-text] textarea');
    await text.fill('Prefiere las mañanas');
    const add = form.locator('[data-testid=customer-note-add]');
    const said = await loseTheAnswer(page, '/customer/notes');
    await add.click();
    const notice = form.locator('[data-testid=customer-note-text] .error-text');
    await expect(notice).toHaveText('No hemos podido confirmar si la nota se añadió. Si vuelves a añadirla no se duplicará.');
    expect(said().status).toBe(201);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await add.scrollIntoViewIfNeeded();
      await expect(add).toBeInViewport();
      await expect(notice).toBeInViewport();
      await capture(page, `customer-note-lost-answer-${size.width}x${size.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await add.click();
    await expect(toastSaying(page, 'Nota añadida')).toBeVisible();
    await expect(text).toHaveValue('');
    await expect(shown(page).locator('[data-testid=customer-activity-item]', { hasText: 'Prefiere las mañanas' })).toHaveCount(1);
    expect(psql(`select count(*) from customer_activity where customer_id = '${card.id}' and kind = 'note_added'`)).toBe('1');
  } finally {
    await context.close();
  }
});
