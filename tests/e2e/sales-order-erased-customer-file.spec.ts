// The list of orders downloaded after a customer's personal data was erased, as the owner of `a`, in Spanish: the row
// says «Cliente borrado», and the Excel and the CSV say it too in «Cliente», never an empty cell. The file does not
// depend on the width, so one size is enough. The run's order goes away after the file: its customer no longer has the
// «e2e» name the other specs clean by.
// flow: SALES_ORDER-F08 SALES_ORDER-F14
import { expect, test } from '@playwright/test';

import { listFile, listInEveryFormat, searchedList } from './list-files';
import { signedInSpanish } from './login';
import { relayPass } from './outbox-relay';
import { psql } from './psql';
import { hook, made, shopFor } from './sales-order-helpers';
import { A } from './stack';

const madeOrders: string[] = [];

test.afterAll(() => {
  const ids = madeOrders.map((id) => `'${id}'`).join(',');
  if (ids) psql(`delete from sales_order_salesorderline where order_id in (${ids}); delete from sales_order_salesorder where id in (${ids})`);
});

test('an order whose customer was erased says «Cliente borrado» in the list and in its downloaded file', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/sales_order/orders');
  const shop = await shopFor(context, `er-${Date.now().toString(36)}`);
  const order = await made<{ id: string; number: string }>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: shop.beer.id, boxes: 1 }] });
  madeOrders.push(order.id);
  await made(context, '/customer/customers/erase', { id: shop.bar.id, reason: 'e2e' });
  relayPass();

  await page.goto(`${A}/sales_order/orders`);
  await searchedList(page, 'sales-order-orders', order.number, 1);
  await expect(hook(page, 'sales-order-order-customer')).toHaveText('Cliente borrado');
  const [header, row] = await listInEveryFormat(page, 'sales-order-orders', `sales-order-erased-${shop.tag}`, 1);
  expect(row[header.indexOf('Cliente')]).toBe('Cliente borrado');
  const csv = (await listFile(page, 'sales-order-orders', 'csv', `sales-order-erased-${shop.tag}`)).bytes.toString('utf8');
  expect(csv).toContain(`${order.number},`);
  expect(csv).toContain(',Cliente borrado,');
  await context.close();
});
