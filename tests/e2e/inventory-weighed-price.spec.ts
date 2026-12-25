// A product priced for an amount that is not one unit says what its price is for wherever Inventory writes it: prawns
// at €32.00 the kilo read «€32.00 / kg» in the list of Products and in the product's sheet, screws at €3.50 the hundred
// «€3.50 / 100 ud», and the barcode label they print carries «kg» or «100 ud» for the device to print after the price.
// The run's products and printers are removed after it.
// flow: INVENTORY-F25, INVENTORY-F26

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { cleanInventory, createProduct, dialog, productRow, productsReady, searchProducts, shoot, stamp } from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';

const PER_KILO = /(€32\.00|32,00\s€) \/ kg/;
const PER_HUNDRED = /(€3\.50|3,50\s€) \/ 100 ud/;
const printers: string[] = [];

test.afterAll(() => {
  for (const id of printers) psql(`delete from printing_printjob where printer_id = '${id}'; delete from printing_printer where id = '${id}'`);
  cleanInventory();
});

/** `product`, found in the list of Products and opened, says `per` in its row and in its sheet, shot as `name`, and the
 *  label it prints carries `label`: its price and what that price is for. */
interface PricedFor {
  product: { id: string; sku: string };
  per: RegExp;
  name: string;
  label: string;
}

async function saysWhatItIsFor(page: Page, context: BrowserContext, { product, per, name, label }: PricedFor) {
  await productsReady(page);
  await searchProducts(page, product.sku);
  await expect(productRow(page, product.sku)).toContainText(per);
  await shoot(page, `${name}-list`);

  await rowAction(page, 'inventory-products', product.id, 'detail');
  const sheet = dialog(page, 'inventory-product-detail');
  await expect(sheet.locator('[data-testid=inventory-product-detail-price]')).toContainText(per);
  await shoot(page, `${name}-sheet`);

  const created = await api<{ id: string }>(context, A, 'POST', '/printing/printers', {
    name: `E2E Price per labels ${stamp()}`,
    kind: 'network',
    address: '192.168.1.251',
    usage: 'label',
  });
  expect(created.status).toBe(201);
  printers.push(created.data.id);
  await sheet.locator('[data-testid=inventory-product-detail-print-label]').click();
  await expect.poll(() => psql(`select count(*) from printing_printjob where reference = '${product.sku}'`)).toBe('1');
  expect(psql(`select (document->>'price') || ' ' || (document->>'price_per') from printing_printjob where reference = '${product.sku}'`)).toBe(label);
}

test('INVENTORY-F25, F26: prawns sold by the kilo say «/ kg» in the list, in their sheet and on their label', async ({ page, context }) => {
  await login(page, A, '/inventory/products');
  await saveSessionForTheSweep(context);
  const prawns = await createProduct(context, { name: 'E2E Prawns', sku: `E2E-PERKG-${stamp()}`, price: 3200, unit: 'kg' });
  await saysWhatItIsFor(page, context, { product: prawns, per: PER_KILO, name: 'APP-INVENTORY-PER-KG', label: '32.0 kg' });
});

// hub#4437: a price for a hundred units read as the price of one, «€3.50» for each screw.
test('INVENTORY-F26: screws priced by the hundred say «/ 100 ud» in the list, in their sheet and on their label', async ({ page, context }) => {
  await login(page, A, '/inventory/products');
  const screws = await createProduct(context, { name: 'E2E Screws', sku: `E2E-PER100-${stamp()}`, price: 350, price_quantity: '100', pricing_unit: 'ud' });
  await saysWhatItIsFor(page, context, { product: screws, per: PER_HUNDRED, name: 'APP-INVENTORY-PER-100-UD', label: '3.5 100 ud' });
});
