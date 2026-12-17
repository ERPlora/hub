// Delivery zones end to end in a browser: on the Settings screen of Online orders the owner turns «Orders ahead for
// delivery» on and, with no zone yet, the list says nobody can order for delivery; from that notice they add the Centre
// zone (two postal codes, a minimum and a delivery charge). A second zone with one of Centre's postal codes is refused
// under its field and saved with its own, with no minimum and free; Centre gains a third postal code, the second zone is
// deleted after confirming, and the switch is saved. Captured at each size, in light and in dark. The switch is off
// again after the run, and its zones gone.
// flow: ONLINE_ORDER-F13
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { scrolledTo, shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { deliveryOrders, letOnlineOrdersGo, ownerWithOnlineOrders } from './online-order-helpers';
import { stamp } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { toasts } from './toast-helpers';

const RUN = stamp();
const LIST = 'online-order-zones';
const CENTRE = `e2e Centre ${RUN}`;
const NORTH = `e2e North ${RUN}`;

interface Zone {
  id: string;
  name: string;
  postal_codes: string[];
  min_order: number;
  delivery_fee: number;
}

let owner: BrowserContext;
let page: Page;
let tableZone = '';
const turnedOn: string[] = [];

async function zones(): Promise<Zone[]> {
  const read = await api<{ rows: Zone[] }>(owner, A, 'GET', '/online_order/delivery_zones?limit=100');
  expect(read.status, JSON.stringify(read.data)).toBe(200);
  return read.data.rows;
}

/** Every delivery zone of `a` gone: the run starts from none, as a business that has not set delivery up. */
async function noZones(): Promise<void> {
  for (const zone of await zones()) {
    expect((await api(owner, A, 'POST', '/online_order/delivery_zones/delete', { id: zone.id })).status).toBe(200);
  }
}

/** The zone window filled in as typed and saved. */
async function saveZone(values: { name?: string; codes?: string; min?: string; fee?: string }): Promise<void> {
  const form = page.locator('[data-testid=online-order-zone-form]').last();
  const fields = { name: values.name, postal_codes: values.codes, min_order: values.min, delivery_fee: values.fee };
  for (const [field, value] of Object.entries(fields)) {
    if (value !== undefined) await form.locator(`[data-testid=online-order-zone-form-${field}] input`).fill(value);
  }
  await form.locator('[data-testid=online-order-zone-form-submit]').click();
}

const row = (name: string) => shown(page).locator(`[data-testid=${LIST}-row]`, { hasText: name });

/** `what` scrolled into view and captured at each of the three sizes, in light and in dark, with nothing past the right
 *  edge. */
async function inLightAndDark(name: string, what: string): Promise<void> {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const size of THREE_SIZES) {
      const label = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await scrolledTo(shown(page).locator(`[data-testid=${what}]`));
      await capturedFitting(page, `${name}-${scheme}-${label}`, label);
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 900 });
}

test.beforeAll(async ({ browser }) => {
  ({ owner, page, zoneId: tableZone } = await ownerWithOnlineOrders(browser, `e2e Reparto ${RUN}`, turnedOn));
  await saveSessionForTheSweep(owner);
  await deliveryOrders(owner, false);
  await noZones();
});

test.afterAll(async () => {
  try {
    await deliveryOrders(owner, false);
    await noZones();
    if (tableZone) await api(owner, A, 'POST', '/table/zones/delete', { id: tableZone });
  } finally {
    await letOnlineOrdersGo(owner, turnedOn);
  }
});

test('ONLINE_ORDER-F13: the owner turns delivery on and adds, changes and deletes its delivery zones', async () => {
  await page.goto(`${A}/online_order/settings`);
  await shown(page).locator('[data-testid=online-order-settings-delivery_orders]').click();
  const none = shown(page).locator('[data-testid=online-order-zones-none]');
  await expect(none).toContainText('Without delivery zones, nobody can order for delivery.');
  await inLightAndDark('ONLINE-ORDER-ZONES-NONE', 'online-order-zones-none');

  await none.locator('[data-testid=online-order-zones-none-add]').click();
  await expect(page.locator('[data-testid=online-order-zone-form]').last()).toBeVisible();
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-ZONE-FORM-new');
  await saveZone({ name: CENTRE, codes: '28001, 28002', min: '15', fee: '2.50' });
  await expect(row(CENTRE)).toContainText('28001, 28002');
  await expect(row(CENTRE)).toContainText('15.00');
  await expect(row(CENTRE)).toContainText('2.50');

  // A postal code of Centre in another zone is said under the postal codes, and the window keeps what was typed.
  await shown(page).locator(`[data-testid=${LIST}-add]`).click();
  await saveZone({ name: NORTH, codes: '28002' });
  const codes = page.locator('[data-testid=online-order-zone-form-postal_codes]').last();
  await expect(codes).toContainText(`Postal code 28002 is already in the ${CENTRE} zone.`);
  await afterADoubleTap(page);
  await saveZone({ codes: '28034' });
  await expect(row(NORTH)).toContainText('No minimum');
  await expect(row(NORTH)).toContainText('Free');

  const centre = (await zones()).find((zone) => zone.name === CENTRE)!;
  await rowAction(page, LIST, centre.id, 'edit');
  await saveZone({ codes: '28001, 28002, 28012' });
  await expect(row(CENTRE)).toContainText('28001, 28002, 28012');

  const north = (await zones()).find((zone) => zone.name === NORTH)!;
  await rowAction(page, LIST, north.id, 'delete');
  const confirm = page.locator('.ep-confirm-dialog').last();
  await expect(confirm).toContainText(`Delete the ${NORTH} zone?`);
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(toasts(page).last()).toContainText(`${NORTH} zone deleted.`);
  await expect(row(NORTH)).toHaveCount(0);

  await shown(page).locator('[data-testid=online-order-settings-save]').click();
  await expect(shown(page).locator('[data-testid=online-order-settings-saved]')).toContainText('Settings saved.');
  const settings = await api<{ delivery_orders: boolean }>(owner, A, 'GET', '/online_order/settings');
  expect(settings.data.delivery_orders).toBe(true);
  expect((await zones()).map(({ name, postal_codes, min_order, delivery_fee }) => ({ name, postal_codes, min_order, delivery_fee }))).toEqual([
    { name: CENTRE, postal_codes: ['28001', '28002', '28012'], min_order: 1500, delivery_fee: 250 },
  ]);
  await inLightAndDark('ONLINE-ORDER-ZONES', 'online-order-zones-section');
});
