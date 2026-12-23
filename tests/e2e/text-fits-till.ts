// The windows of the till that a person reaches with a check on it, for screens-text-fits.spec.ts: its title written as
// long as the check of an appointment names it, «Choose table» with the seed's reservation painted on its table, and
// «Charge» split between two methods, its payments taken listed. No screen shows them until they are opened.
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { chargeSheet } from './sale-checkout-helpers';
import { openTillCart, tillReady } from './sale-helpers';
import { post } from './service-helpers';
import { A } from './stack';
import type { RecordScreen } from './text-fits-records';

/** A check's title as Appointments writes it: the customer and the number of the appointment. */
const TITLE = 'Lucía Fernández-Villaverde de la Concepción · APT-20261223-0014';

/** The till with the check its address names on it, `name` in its lines, at the figure of two of it. */
const withCheck = (name: string) => async (page: Page): Promise<void> => {
  await tillReady(page);
  await expect(shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: name }).first()).toContainText('25,00');
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(TITLE);
};

/** An open check with two of the dish `id`, titled long; the ones of an earlier run are voided first. */
async function openCheck(context: BrowserContext, id: string): Promise<string> {
  const open = await api<{ rows: { id: string; label: string }[] }>(context, A, 'GET', '/sale/orders?status=open&limit=100');
  for (const { id: left } of open.data.rows.filter((row) => row.label === TITLE)) await post(context, '/sale/orders/void', { order_id: left }, 200);
  const check = await post<{ id: string }>(context, '/sale/orders', { label: TITLE });
  await post(context, '/sale/orders/add_line', { order_id: check.id, product_id: id, quantity: '2' }, 200);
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

/** The table of `guest`'s reservation painted Reserved, for as long as a walk may take: the reservation confirmed, and
 *  Tables told as the worker tells it. */
async function reserveTableOf(context: BrowserContext, guest: string): Promise<void> {
  const booked = psql(`select id from reservation_reservation where guest_name = '${guest}'`);
  await post(context, '/reservation/reservations/confirm', { id: booked }, 200);
  relayPass();
  psql(`update table_hold set held_until = now() + interval '3 hours' where source_ref = '${booked}'`);
}

/** What of the till the walk opens, with the dish `id` on its check. `holder`: whose reservation a table paints. */
export async function tillScreens(context: BrowserContext, dish: { id: string; name: string }, holder: string): Promise<RecordScreen[]> {
  await reserveTableOf(context, holder);
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const cash = methods.data.rows.find((row) => row.type === 'cash')!.id;
  const address = `/sale/pos?order=${await openCheck(context, dish.id)}`;
  const check = withCheck(dish.name);
  return [
    { screen: 'the till with a check', address, open: check },
    { screen: 'the check of the till, titled', address, open: check, atEach: openTillCart },
    { screen: 'the till, choosing a table', address, open: chooseTable, whole: '.pos-table-grid', says: holder },
    { screen: 'the till, a payment split', address, open: (page) => check(page).then(() => paidInCash(cash)(page)), whole: '.tender-list' },
  ];
}
