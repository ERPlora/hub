// A professional's own price changed in «Editing service» and saved with the window's «Save changes» (hub#4539): the
// window used to close as if it were saved, and the stylist kept her old price. Now it is saved: the window opened again
// shows it, and so does the database. Typed again and left with the «×», the window asks «Discard changes?» before
// dropping it. The window with the price typed is captured at the fleet's three sizes.
// flow: SERVICE-F02 SERVICE-F32
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, editServiceForm, named, ownerPage, post, settled, VIEWPORTS } from './service-helpers';
import { askedQuestion } from './unsaved-back-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('SERVICE-F02, F32: an own price typed in a professional’s row and saved with «Save changes» is there when the window opens again', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/services');
  try {
    const service = await post<{ id: string; name: string }>(context, '/service/services', {
      name: named('Men cut'),
      price: 1800,
      tax_category_key: 'service.generic',
    });
    const paula = await post<{ id: string }>(context, '/staff/members', { first_name: named('Paula'), last_name: 'Stylist' });
    const own = await post<{ id: string }>(context, '/service/assignments/assign', { service_id: service.id, member_id: paula.id, custom_price: 1950 }, 200);

    let form = await editServiceForm(page, service);
    const price = () => form.locator(`[data-testid=service-professionals-price-${own.id}] input`);
    await expect(price()).toHaveValue('19.50');
    await price().fill('33');
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await price().scrollIntoViewIfNeeded();
      await capture(page, `service-staff-own-price-typed-${size.width}x${size.height}`);
    }
    await page.setViewportSize(VIEWPORTS.desktop);

    await form.locator('[data-testid=service-form-submit]').click();
    await expect(form).toBeHidden();
    expect(psql(`select custom_price from service_assignment where id = '${own.id}'`)).toBe('3300');

    form = await editServiceForm(page, service);
    await expect(price()).toHaveValue('33.00');

    await price().fill('34');
    const asked = await askedQuestion(page, () => form.locator('[data-testid=service-form-close]').click(), 'the «×» with an own price typed');
    await asked.locator('.ep-form-modal__cancel').click();
    await expect(asked).toBeHidden();
    // «Keep editing» keeps what was typed, written as the field writes an amount once left.
    await expect(price()).toHaveValue('34.00');
  } finally {
    await context.close();
  }
});
