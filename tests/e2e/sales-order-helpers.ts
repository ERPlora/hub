// What the specs of Sales orders set up in business `a` through the Hub's API, as a distributor would: Sales orders on,
// a hospitality group with its price list without VAT, a bar in it with its tax ID and its address, a lager sold by the
// case and a pork loin sold by weight in cases of about 5 kg. Everything carries the run's tag and the «e2e» prefix, so
// `cleanSalesOrders` takes it away again with the invoices the run issued.
import { type BrowserContext, expect } from '@playwright/test';

import { turnOn } from './app-commands';
import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';

export interface Shop {
  tag: string;
  bar: { id: string; name: string };
  beer: { id: string; name: string };
  loin: { id: string; name: string };
}

async function made<T extends { id: string }>(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect([200, 201], `${path}: ${answer.status} ${JSON.stringify(answer.data)}`).toContain(answer.status);
  return answer.data;
}

/** A distributor's shop in `a` for this run, tagged with `tag`. */
export async function shopFor(context: BrowserContext, tag: string): Promise<Shop> {
  await turnOn(context, A, 'sales_order');
  const group = await made(context, '/customer/groups', { name: `e2e Hostelería ${tag}` });
  const list = await made(context, '/pricing/price_lists', {
    code: `E2E-${tag}`.toUpperCase().slice(0, 30),
    name: `e2e Tarifa ${tag}`,
    customer_group_id: group.id,
    tax_included: false,
  });
  const beer = await made<{ id: string; name: string }>(context, '/inventory/products', {
    name: `e2e Cerveza rubia caja 24 × 33 cl ${tag}`,
    sku: `E2E-SO-${tag}-CER`.toUpperCase(),
    price: 2033,
    tax_category_key: 'product.generic',
    initial_stock: '140',
  });
  const loin = await made<{ id: string; name: string }>(context, '/inventory/products', {
    name: `e2e Lomo de cerdo caja ${tag}`,
    sku: `E2E-SO-${tag}-LOM`.toUpperCase(),
    price: 891,
    unit: 'kg',
    box_weight: '5',
    tax_category_key: 'product.reduced',
    initial_stock: '160',
  });
  await made(context, '/pricing/price_items', { price_list_id: list.id, product_id: beer.id, price: 1596 });
  const bar = await made<{ id: string; name: string }>(context, '/customer/customers', {
    name: `e2e Bar La Plaza ${tag}`,
    tax_id: 'B46123451',
    address: 'Plaza Mayor 1',
    city: 'Valencia',
    postal_code: '46001',
  });
  await made(context, '/customer/customers/set_groups', { id: bar.id, group_ids: [group.id] });
  return { tag, bar, beer, loin };
}

/** A customer of `a` in no group, priced at the catalog's prices, tagged with `tag`. */
export async function customerWithoutGroup(context: BrowserContext, tag: string): Promise<{ id: string; name: string }> {
  return made(context, '/customer/customers', { name: `e2e Bar del Puerto ${tag}` });
}

/** The orders of the run's customers, gone: their lines first. */
export function cleanSalesOrders(): void {
  psql(
    [
      "delete from sales_order_salesorderline where order_id in (select id from sales_order_salesorder where customer_name like 'e2e%')",
      "delete from sales_order_salesorder where customer_name like 'e2e%'",
    ].join('; '),
  );
}
