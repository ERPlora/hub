// The windows of the till that a person reaches with a check on it, for screens-text-fits.spec.ts: its title written as
// long as the check of an appointment names it, its line served by a professional named as long as a real one (on a
// phone the name ran out of its column over the quantity's «−», hub#5013), «Choose table» with the seed's reservation
// painted on its table, and «Charge» split between two methods, its payments taken listed. No screen shows them until
// they are opened.
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { chargeSheet } from './sale-checkout-helpers';
import { openTillCart, tillReady } from './sale-helpers';
import { post } from './service-helpers';
import { A } from './stack';
import type { RecordScreen } from './text-fits-records';

/** A check's title as Appointments writes it: the customer and the number of the appointment. */
const TITLE = 'Lucía Fernández-Villaverde de la Concepción · APT-20261223-0014';
/** Who serves the check's line, in Staff for the walk only (`removeRecords` takes her away). */
export const PROFESSIONAL = { first_name: 'María Concepción', last_name: 'Fernández Rodríguez' };

/** The till with the check its address names on it, `name` in its lines, at the figure of two of it. */
const withCheck = (name: string) => async (page: Page): Promise<void> => {
  await tillReady(page);
  await expect(shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: name }).first()).toContainText('25,00');
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(TITLE);
  await expect(shown(page).locator('[data-testid^=pos-line-][data-testid$=-staff]').first()).toHaveText(`${PROFESSIONAL.first_name} ${PROFESSIONAL.last_name}`);
};

/** The plan opens on the first zone, and another one may be ahead of the seed's: its zone `zoneId` is picked. The mode
 *  is left as the plan opens, in service; in «Edit plan» a tap on a table opens its form, not its window. */
const onZone = (page: Page, zoneId: string): Promise<void> => shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();

/** The window of the table of the plan that says `holder`, which asks whose party it is. */
const openReserved = (zoneId: string, holder: string) => async (page: Page): Promise<void> => {
  await onZone(page, zoneId);
  await shown(page).locator('[data-testid^=table-floor-tile-]').filter({ hasText: holder }).click();
};

/** The window of the occupied table whose next reservation is `holder`'s: its tile says only the hour, and its name to a screen reader. */
const openOccupied = (zoneId: string, holder: string) => async (page: Page): Promise<void> => {
  await onZone(page, zoneId);
  await shown(page).locator('[data-testid^=table-floor-tile-]').filter({ has: page.getByRole('button', { name: holder }) }).click({ button: 'right' });
};

/** An open check with two of the dish `id`, titled long, served by `PROFESSIONAL`; the ones of an earlier run are voided
 *  first. */
async function openCheck(context: BrowserContext, id: string): Promise<string> {
  const open = await api<{ rows: { id: string; label: string }[] }>(context, A, 'GET', '/sale/orders?status=open&limit=100');
  for (const { id: left } of open.data.rows.filter((row) => row.label === TITLE)) await post(context, '/sale/orders/void', { order_id: left }, 200);
  const check = await post<{ id: string }>(context, '/sale/orders', { label: TITLE });
  const added = await post<{ lines: { id: string }[] }>(context, '/sale/orders/add_line', { order_id: check.id, product_id: id, quantity: '2' }, 200);
  const professional = await post<{ id: string }>(context, '/staff/members', PROFESSIONAL);
  await post(context, '/sale/orders/set_line_staff', { order_id: check.id, line_id: added.lines[0].id, staff_id: professional.id }, 200);
  return check.id;
}

async function chooseTable(page: Page): Promise<void> {
  await tillReady(page);
  await openTillCart(page);
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  await page.locator('ion-modal .pos-table-tile__hold').first().waitFor();
}

/** «Charge», «Split the payment» and €50.00 in cash, more than what is left: the payment says its change too. */
const paidInCash = (cash: string) => async (page: Page): Promise<void> => {
  const sheet = await chargeSheet(page);
  await sheet.locator('[data-testid=sale-checkout-split]').click();
  await sheet.locator(`[data-testid=sale-checkout-method-${cash}]`).click();
  for (const key of ['5', '0']) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toContainText('Cambio');
};

/** What of the till the walk opens, with the dish `id` on its check. `holders`: the zone of both tables, whose
 *  reservation one paints Reserved, and whose is the next one of the other, occupied. */
export async function tillScreens(context: BrowserContext, dish: { id: string; name: string }, holders: { zone: string; reserved: string; later: string }): Promise<RecordScreen[]> {
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const cash = methods.data.rows.find((row) => row.type === 'cash')!.id;
  const zones = await api<{ rows: { id: string; name: string }[] }>(context, A, 'GET', `/table/zones?name=${encodeURIComponent(holders.zone)}&limit=100`);
  const zone = zones.data.rows.find((row) => row.name === holders.zone)!.id;
  const address = `/sale/pos?order=${await openCheck(context, dish.id)}`;
  const check = withCheck(dish.name);
  return [
    { screen: 'the till with a check', address, open: check },
    { screen: 'the check of the till, titled', address, open: check, atEach: openTillCart },
    { screen: 'the window of a reserved table', address: '/table/floor-plan', open: openReserved(zone, holders.reserved), whole: 'ion-modal[data-testid=table-sheet]', says: holders.reserved },
    { screen: 'the window of an occupied table', address: '/table/floor-plan', open: openOccupied(zone, holders.later), whole: 'ion-modal[data-testid=table-sheet]', says: holders.later },
    { screen: 'the till, choosing a table', address, open: chooseTable, whole: '.pos-table-grid', says: holders.reserved },
    { screen: 'the till, a payment split', address, open: (page) => check(page).then(() => paidInCash(cash)(page)), whole: '.tender-list' },
  ];
}
