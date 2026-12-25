// The answer of a write of Services lost on its way in Chrome (hub#4538), the connection cut after the server did it: a
// session of a voucher spent outside the till and a new service. The window says that it could not be confirmed, and
// pressing again closes it with what the first try made: the voucher has one session less, not two, and there is one
// service with that name. The dialog is captured at the fleet's three sizes.
// flow: SERVICE-F21 SERVICE-F01
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { loseTheAnswer } from './lost-answer';
import { expectRowShows } from './opened-row';
import { shown, FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, named, ownerPage, pick, post, rowAction, settled, VIEWPORTS } from './service-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

async function capturedAtEachSize(page: Page, name: string, reached: Locator): Promise<void> {
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await settled(page);
    await expect(reached).toBeInViewport();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize(VIEWPORTS.desktop);
}

test('SERVICE-F21: «Spend session» after a lost answer spends one session, not two', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/packages');
  try {
    const cut = await post<{ id: string }>(context, '/service/services', { name: named('Cut'), price: 2000, tax_category_key: 'service.generic' });
    const lucia = await post<{ id: string; name: string }>(context, '/customer/customers', { name: named('Lucía') });
    const voucher = await post<{ id: string }>(context, '/service/packages', { name: named('Bono'), max_uses: 5, items: [{ service_id: cut.id }] });
    const sold = await post<{ id: string }>(context, '/service/grants', { package_id: voucher.id, customer_id: lucia.id, amount: 0 });

    await rowAction(page, 'service-packages', voucher.id, 'grants');
    const sheet = page.locator('ion-modal[data-testid=service-grants]');
    await expectRowShows(page, 'service-grants', sold.id, '0 used · 5 left', sheet);
    await rowAction(page, 'service-grants', sold.id, 'redeem', sheet);
    const dialog = page.locator('ion-modal[data-testid=service-grant-redeem]');
    const spend = dialog.locator('[data-testid=service-grant-redeem-submit]');
    await expect(dialog.locator('[data-testid=service-grant-redeem-balance]')).toHaveText('5 sessions left · 4 after this one');
    const said = await loseTheAnswer(page, '/service/grants/redeem');
    await spend.click();
    await expect(dialog.locator('[data-testid=service-grant-redeem-error]')).toHaveText(
      'We couldn’t confirm whether the session was spent. Spending it again won’t spend it twice.',
    );
    expect(said().status).toBe(200);
    await capturedAtEachSize(page, 'service-redeem-lost-answer', spend);

    await spend.click();
    await expect(dialog).toBeHidden();
    await expectRowShows(page, 'service-grants', sold.id, '1 used · 4 left', sheet);
    expect(psql(`select count(*) from service_redemption where grant_id = '${sold.id}'`)).toBe('1');
  } finally {
    await context.close();
  }
});

test('SERVICE-F01: «Create service» after a lost answer leaves one service', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/services');
  try {
    const name = named('Beard');
    await shown(page).locator('[data-testid=service-services-add]').click();
    const form = page.locator('ion-modal[data-testid=service-form]');
    await form.locator('[data-testid=service-form-name] input').fill(name);
    await form.locator('[data-testid=service-form-price] input').fill('12');
    await pick(page, 'service-form-tax', 'generic', 'Service — generic');
    const create = form.locator('[data-testid=service-form-submit]');
    const said = await loseTheAnswer(page, '/service/services');
    await create.click();
    await expect(form.locator('[data-testid=service-form-error]')).toHaveText(
      'We couldn’t confirm whether the service was created. Creating it again won’t create it twice.',
    );
    expect(said().status).toBe(201);
    await capturedAtEachSize(page, 'service-create-lost-answer', create);

    await create.click();
    await expect(form).toBeHidden();
    expect(psql(`select count(*) from service_service where name = '${name}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
