// What the specs of Online orders do alike: the owner of `a` with the app on and a zone of the run's own, the code a
// table's QR carries, the order a customer's phone sends from the table's page, and the orders and codes of a table
// forgotten after the run.
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { A, api, login, psql, shown, turnOffTurnedOn, turnOnMissing } from './helpers';

/** The owner of `a` signed in on a desk, with Online orders on (recorded in `turnedOn`) and the run's zone `zone`. */
export async function ownerWithOnlineOrders(browser: Browser, zone: string, turnedOn: string[]) {
  const owner = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await owner.newPage();
  await login(page, A, '/');
  await turnOnMissing(owner, A, ['online_order'], turnedOn);
  const made = await api<{ id: string }>(owner, A, 'POST', '/table/zones', { name: zone });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  return { owner, page, zoneId: made.data.id };
}

/** A new code for the table's QR (its first, or one that replaces the printed one). */
export async function newTableCode(owner: BrowserContext, tableId: string): Promise<string> {
  const made = await api<{ code: string }>(owner, A, 'POST', '/online_order/qr_codes/regenerate', { id: tableId });
  expect(made.status, JSON.stringify(made.data)).toBe(200);
  return made.data.code;
}

/** What a customer's phone sends from the table's page the QR `code` opens, through the business's public door: the
 *  request «Send order» makes, with the page's CSRF token. */
export async function sendFromTable(phone: Page, code: string, line: { product_id: string; quantity: number }) {
  await phone.goto(`${A}/p/a/order/${code}`);
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${line.product_id}]`)).toBeVisible();
  const sent = await phone.evaluate(
    async ({ code, line }) => {
      const token = document.cookie.split('; ').find((one) => one.startsWith('csrftoken='))?.slice('csrftoken='.length);
      const answer = await fetch('/p/a/api/online_order.public.send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token ?? '' },
        body: JSON.stringify({ code, lines: [line] }),
      });
      return { status: answer.status, body: await answer.json() };
    },
    { code, line },
  );
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  return sent.body as { id: string; status: string };
}

/** The orders the table's QR sent and its code, gone. */
export function forgetOnlineOrdersOf(tableId: string): void {
  const orders = `select id from online_order_order where table_id = '${tableId}'`;
  psql(`delete from online_order_orderline where order_id in (${orders})`);
  psql(`delete from online_order_order where table_id = '${tableId}'`);
  psql(`delete from online_order_tablecode where table_id = '${tableId}'`);
}

/** Online orders off again if the run turned it on, and the run's browsers closed. */
export async function letOnlineOrdersGo(owner: BrowserContext, turnedOn: string[], ...others: BrowserContext[]) {
  await turnOffTurnedOn(owner, A, turnedOn);
  for (const other of others) await other.close();
  await owner.close();
}
