// A product sold by weight says what its price is for wherever Inventory writes it: prawns at €32.00 the kilo read
// «€32.00 / kg» in the list of Products and in the product's sheet, and the barcode label they print carries «kg» for
// the device to print after the price. The run's product and printer are removed after it.
// flow: INVENTORY-F25, INVENTORY-F26

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { cleanInventory, createProduct, dialog, productRow, productsReady, searchProducts, shoot, stamp } from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';

const PER_KILO = /(€32\.00|32,00\s€) \/ kg/;
const printers: string[] = [];

test.afterAll(() => {
  for (const id of printers) psql(`delete from printing_printjob where printer_id = '${id}'; delete from printing_printer where id = '${id}'`);
  cleanInventory();
});

test('INVENTORY-F25, F26: prawns sold by the kilo say «/ kg» in the list, in their sheet and on their label', async ({ page, context }) => {
  const sku = `E2E-PERKG-${stamp()}`;
  await login(page, A, '/inventory/products');
  await saveSessionForTheSweep(context);
  const prawns = await createProduct(context, { name: 'E2E Prawns', sku, price: 3200, unit: 'kg' });
  await productsReady(page);
  await searchProducts(page, sku);
  await expect(productRow(page, sku)).toContainText(PER_KILO);
  await shoot(page, 'APP-INVENTORY-PER-KG-list');

  await rowAction(page, 'inventory-products', prawns.id, 'detail');
  const sheet = dialog(page, 'inventory-product-detail');
  await expect(sheet.locator('[data-testid=inventory-product-detail-price]')).toContainText(PER_KILO);
  await shoot(page, 'APP-INVENTORY-PER-KG-sheet');

  const created = await api<{ id: string }>(context, A, 'POST', '/printing/printers', {
    name: `E2E Per kilo labels ${stamp()}`,
    kind: 'network',
    address: '192.168.1.251',
    usage: 'label',
  });
  expect(created.status).toBe(201);
  printers.push(created.data.id);
  await sheet.locator('[data-testid=inventory-product-detail-print-label]').click();
  await expect.poll(() => psql(`select count(*) from printing_printjob where reference = '${sku}'`)).toBe('1');
  expect(psql(`select (document->>'price') || ' ' || (document->>'price_per') from printing_printjob where reference = '${sku}'`)).toBe('32.0 kg');
});
