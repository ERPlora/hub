// What the Hub refuses of a professional's own minutes in «Professionals who do it» is said under that field (hub#4767):
// 0 minutes said «Check the highlighted details.» above the section with nothing marked. Now the minutes of «Add
// professional…», or of the row of the person whose minutes were changed, say why, and the other rows say nothing.
// flow: SERVICE-F31 SERVICE-F32
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, editServiceForm, named, ownerPage, pick, post, settled, VIEWPORTS } from './service-helpers';

const AT_LEAST_ONE = 'Ensure this value is greater than or equal to 1.';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('SERVICE-F31, F32: 0 minutes is said under the minutes it was typed in', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/services');
  try {
    await saveSessionForTheSweep(context);
    const service = await post<{ id: string; name: string }>(context, '/service/services', {
      name: named('Trim'),
      price: 1500,
      tax_category_key: 'service.generic',
    });
    const ana = named('Ana');
    const bea = named('Bea');
    const member = await post<{ id: string }>(context, '/staff/members', { first_name: ana, last_name: 'Ruiz' });
    await post(context, '/staff/members', { first_name: bea, last_name: 'Gil' });
    const row = await post<{ id: string }>(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id }, 200);

    const form = await editServiceForm(page, service);
    const newcomer = form.locator('[data-testid=service-professionals-minutes]');
    const own = form.locator(`[data-testid=service-professionals-minutes-${row.id}]`);
    await pick(page, 'service-professionals-member', bea, bea);
    await newcomer.locator('input').fill('0');
    await form.locator('[data-testid=service-professionals-assign]').click();
    await expect(newcomer.locator('.error-text')).toHaveText(AT_LEAST_ONE);
    await expect(own).not.toHaveClass(/ion-invalid/);
    // The reason makes its field taller: the price beside it stays level with it, not halfway down.
    const price = form.locator('[data-testid=service-professionals-price]');
    const [minutesTop, priceTop] = await Promise.all([newcomer.boundingBox(), price.boundingBox()]);
    expect(Math.abs((priceTop?.y ?? 0) - (minutesTop?.y ?? 0))).toBeLessThan(1);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await newcomer.scrollIntoViewIfNeeded();
      await capture(page, `service-professional-refused-minutes-${size.width}x${size.height}`);
    }
    await page.setViewportSize(VIEWPORTS.desktop);

    await own.locator('input').fill('0');
    await form.locator(`[data-testid=service-professionals-save-${row.id}]`).click();
    await expect(own.locator('.error-text')).toHaveText(AT_LEAST_ONE);
    await expect(newcomer).not.toHaveClass(/ion-invalid/);
    expect(psql(`select count(*) from service_assignment where service_id = '${service.id}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
