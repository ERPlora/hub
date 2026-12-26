// Whoever is chosen in «Add professional…» of «Editing service», with their minutes and price, and saved with the
// window's «Save changes» without pressing «Assign» (hub#4694): the window used to close as if they were assigned, and
// nobody was. Now they are, once. Minutes with nobody chosen ask who, and the «×» asks before dropping the choice.
// flow: SERVICE-F02 SERVICE-F31
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, editServiceForm, named, ownerPage, pick, post, settled, VIEWPORTS } from './service-helpers';
import { askedQuestion } from './unsaved-back-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('SERVICE-F02, F31: someone chosen with their minutes and price is assigned by «Save changes»', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/services');
  try {
    const service = await post<{ id: string; name: string }>(context, '/service/services', {
      name: named('Colour'),
      price: 1800,
      tax_category_key: 'service.generic',
    });
    const first = named('Ana');
    await post(context, '/staff/members', { first_name: first, last_name: 'Ruiz' });
    const assigned = () =>
      psql(`select custom_duration || ' ' || custom_price from service_assignment where service_id = '${service.id}'`);

    const form = await editServiceForm(page, service);
    const minutes = form.locator('[data-testid=service-professionals-minutes] input');
    const save = form.locator('[data-testid=service-form-submit]');
    const member = form.locator('[data-testid=service-professionals-member]');

    await minutes.fill('45');
    await save.click();
    await expect(member).toContainText('Choose the professional, or clear their minutes and price.');
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await member.scrollIntoViewIfNeeded();
      await capture(page, `service-professional-who-${size.width}x${size.height}`);
    }
    await page.setViewportSize(VIEWPORTS.desktop);
    expect(assigned()).toBe('');

    await pick(page, 'service-professionals-member', first, first);
    await form.locator('[data-testid=service-professionals-price] input').fill('100');
    const asked = await askedQuestion(page, () => form.locator('[data-testid=service-form-close]').click(), 'the «×» with someone chosen');
    await asked.locator('.ep-form-modal__cancel').click();
    await expect(asked).toBeHidden();

    await save.click();
    await expect(form).toBeHidden();
    expect(assigned()).toBe('45 10000');

    const again = await editServiceForm(page, service);
    await expect(again.locator('[data-testid=service-professionals]')).toContainText(first);
    await expect(minutes).toHaveValue('');
  } finally {
    await context.close();
  }
});
