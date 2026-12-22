// flow: RESERVATION-F06, RESERVATION-F14 — hub#4039: in Spanish, the field where the name of whoever books is typed says
// «Nombre», under Customers' search «Cliente», in «Nueva reserva» and in the waitlist's «Añadir cliente», at the three
// sizes. Nothing is saved: each window is only opened.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { spanishPerson } from './home-helpers';
import { shown } from './page-on-view';
import { A } from './stack';

const SIZES = [
  { label: '375', width: 375, height: 667 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
];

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
}
