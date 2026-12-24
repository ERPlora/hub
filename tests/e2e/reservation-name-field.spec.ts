// flow: RESERVATION-F06, RESERVATION-F14 — hub#4039: in Spanish, the field where the name of whoever books is typed says
// «Nombre», under Customers' search «Cliente», in «Nueva reserva» and in the waitlist's «Añadir cliente», at the three
// sizes. hub#4129: «Añadir a la lista de espera» is never off without a word: pressed without the hour it says so under
// «Hora» and adds nobody, and the mark goes once the hour is picked. Nothing is saved.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { pickTime } from './date-time-fields';
import { spanishPerson } from './home-helpers';
import { shown } from './page-on-view';
import { A } from './stack';

const SIZES = [
  { label: '375', width: 375, height: 667 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
];

const FORM = 'reservation-waitlist-form';

const WINDOWS = [
  { flow: 'RESERVATION-F06', path: '/reservation/reservations', add: 'reservation-list-add', form: 'reservation-form', search: '.reservation-form__label' },
  { flow: 'RESERVATION-F14', path: '/reservation/waitlist', add: 'reservation-waitlist-add', form: 'reservation-waitlist-form', search: '.reservation-waitlist-form__label' },
];

for (const size of SIZES) {
  test(`At ${size.label}, the name of a reservation and of a waitlist entry says «Nombre» under the «Cliente» search`, async ({ browser }) => {
    const { context, page } = await spanishPerson(browser, size);
    try {
      if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
      for (const window of WINDOWS) {
        await page.goto(`${A}${window.path}`);
        await shown(page).locator(`[data-testid=${window.add}]`).click();
        const form = page.locator(`[data-testid=${window.form}]`);
        await expect(form.locator(window.search).first()).toHaveText('Cliente');
        await expect(form.locator(`[data-testid=${window.form}-guest_name] .label-text`)).toHaveText('Nombre');
        await capture(page, `APP-${window.flow}-name-field-${size.label}`);
      }
    } finally {
      await context.close();
    }
  });

  test(`At ${size.label}, adding to the waitlist without the hour marks «Hora»`, async ({ browser }) => {
    const { context, page } = await spanishPerson(browser, size);
    try {
      const sent: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'POST' && request.url().includes('/api/reservation/')) sent.push(request.url());
      });
      await page.goto(`${A}/reservation/waitlist`);
      await shown(page).locator('[data-testid=reservation-waitlist-add]').click();
      const form = page.locator(`[data-testid=${FORM}]`);
      const hour = form.locator(`[data-testid=${FORM}-preferred_time]`);
      const add = form.locator(`[data-testid=${FORM}-submit]`);
      await form.locator(`[data-testid=${FORM}-guest_name] input`).fill('Lucía Sin Hora');

      await expect(add).toHaveText('Añadir a la lista de espera');
      await expect(add).not.toHaveAttribute('aria-disabled', 'true');
      await add.click();

      await expect(form.getByText('Rellena este campo.')).toHaveCount(1);
      await expect(hour.getByText('Rellena este campo.')).toBeInViewport();
      await expect(form).toBeVisible();
      expect(sent).toEqual([]);
      await capture(page, `APP-RESERVATION-F14-missing-hour-${size.label}`);

      await pickTime(page, hour, '21:00');
      await expect(form.getByText('Rellena este campo.')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}
