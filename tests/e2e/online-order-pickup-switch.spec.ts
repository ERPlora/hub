// Turning orders ahead for pickup on and sharing their address end to end in a browser: from the factory the pickup
// address says, under the business's name, that it is not taking pickup orders, with no menu. On the Settings screen,
// at each size, the owner finds the pickup address and copies it (the clipboard holds it); its QR opens in the window
// every QR of the Hub opens, with its card, which downloads as a PDF, and its PNG; then turns the switch on and saves,
// and the same address shows the menu. The switch is off again after the run, and the run's dish and zone removed.
// flow: ONLINE_ORDER-F12
import { expect, test } from '@playwright/test';

import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import {
  endPhoneRun,
  type PhoneRun,
  pickupOrders,
  qrWindow,
  qrWindowAtEachSize,
  startPhoneRun,
} from './online-order-helpers';
import { stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { dismissToasts, toasts } from './toast-helpers';

const RUN = stamp();

let started: PhoneRun;

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Mostrador ${RUN}`, { name: `e2e Tortilla ${RUN}`, sku: `E2E-SWITCH-${RUN}`, price: 650 });
  await pickupOrders(started.owner, false);
  await started.owner.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
});

test.afterAll(async () => {
  try {
    await pickupOrders(started.owner, false);
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F12: the owner shares the pickup address and turns orders ahead for pickup on', async () => {
  const { page, phone, run } = started;
  await phone.goto(`${A}/p/a/order`);
  await expect(shown(phone).locator('[data-testid=oo-menu-pickup-off]')).toContainText(
    'This business is not taking pickup orders right now',
  );
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`)).toHaveCount(0);
  await capturedAtEachSize(phone, 'ONLINE-ORDER-PICKUP-OFF', 'oo-menu-pickup-off');

  await page.goto(`${A}/online_order/settings`);
  const address = shown(page).locator('[data-testid=online-order-pickup-url]');
  await expect(address).toHaveText(/^https?:\/\/.+\/p\/a\/order$/);
  await capturedAtEachSize(page, 'ONLINE-ORDER-PICKUP-SHARE', 'online-order-pickup');

  await shown(page).locator('[data-testid=online-order-pickup-copy]').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(await address.textContent());
  await expect(toasts(page)).toHaveCount(1);

  // Pressing Escape to clear the notices would close a window already open: they go first.
  await dismissToasts(page);
  const qr = qrWindow(page, 'online-order-pickup-qr');
  await shown(page).locator('[data-testid=online-order-pickup-qr]').click();
  await expect(qr.sheet).toBeVisible();
  expect(await qr.cards()).toEqual([{ words: 'Scan to order Pickup', drawn: true }]);
  await qrWindowAtEachSize(page, qr, 'ONLINE-ORDER-PICKUP-QR');
  await expect(qr.download).toHaveJSProperty('disabled', false);
  const pdf = page.waitForEvent('download');
  await qr.download.click();
  expect((await pdf).suggestedFilename()).toBe('Order-ahead QR code.pdf');
  const png = page.waitForEvent('download');
  await qr.part('png').click();
  expect((await png).suggestedFilename()).toBe(`pickup-qr-a.png`);
  await qr.close.click();
  await expect(qr.modal).toBeHidden();

  await shown(page).locator('[data-testid=online-order-settings-pickup_orders]').click();
  await shown(page).locator('[data-testid=online-order-settings-save]').click();
  await expect(shown(page).locator('[data-testid=online-order-settings-saved]')).toContainText('Settings saved.');
  expect(psql('select pickup_orders from online_order_settings')).toBe('t');

  await phone.reload();
  await expect(shown(phone).locator('[data-testid=oo-menu-table]')).toHaveText('Pickup');
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`)).toBeVisible();
});
