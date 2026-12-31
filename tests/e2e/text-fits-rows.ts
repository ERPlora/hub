// What the lists and windows of text-fits-seed.ts need to hold for a text to be split, covered or alike there: two files whose
// names differ at their end, a field of the customer's card that is a choice and has no value, a section of the till
// named in one long word, a tip of a sale, a sale voided in the open cash session, a task with its number, and a business
// named as a real one, which the window that empties it asks to write.
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { cleanInventory, createProduct } from './inventory-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, cleanSales, tillReady } from './sale-helpers';
import { post } from './service-helpers';
import type { RecordScreen } from './text-fits-records';
import { WINDOW } from './text-fits-windows';

const BUSINESS = 'Restaurante Casa Fermín';
const FOLDER = 'Facturas de proveedores';
/** As short as a phone of 320 still cuts, and as long as a tablet does. */
const INVOICES = ['supplier-invoice-0412 (1).pdf', 'supplier-invoice-0413 (1).pdf', ...['0412', '0413'].map((number) => `distribuciones-hosteleras-del-mediterraneo-factura-${number}.pdf`)];
const FIELD = { name: 'How did you hear about our place', field_type: 'select', options: ['A friend', 'Instagram'] };
const SECTION = 'Miscellaneous';
const TASK = 'Cambiar las bombillas de la terraza del patio';
/** Sold twice: once with a tip, once voided. */
const SOLD = { name: 'E2E Menú de la terraza', sku: 'E2E-TEXT-FITS-SOLD', price: 1450, tax_category_key: 'restaurant.food' };

/** Takes away what `seedRows` puts, also what a run that fell left behind. */
export async function removeRows(context: BrowserContext): Promise<void> {
  psql(`update base_hub set name = '' where slug = 'a' and name = '${BUSINESS}'`);
  psql(
    [
      `delete from tip_tip where sale_id in (select sale_id from sale_saleline where sku = '${SOLD.sku}')`,
      `delete from customer_customfieldvalue where field_id in (select id from customer_customfield where name = '${FIELD.name}')`,
      `delete from customer_customfield where name = '${FIELD.name}'`,
      `delete from sale_department where name = '${SECTION}'`,
      `delete from task_task where title = '${TASK}'`,
    ].join('; '),
  );
  cleanSales();
  cleanInventory();
  await post(context, '/files/delete', { path: FOLDER }, 200).catch(() => undefined);
}

/** «Open price» of the till, with the business's sections in it. */
async function openPrice(page: Page): Promise<void> {
  await tillReady(page);
  await shown(page).locator('[data-testid=pos-open-price-tile]').click();
  await expect(page.locator(WINDOW)).toContainText(SECTION);
}

/** The window that asks for the business's name before it empties the first of its parts. */
async function askToReset(page: Page): Promise<void> {
  await shown(page).locator('[data-testid^=reset-section-]').first().click();
  await shown(page).locator('[data-testid=reset-submit]').click();
  await expect(page.locator(WINDOW)).toContainText(BUSINESS);
}

/** Puts it all in the business at `A`, with a cash session open and the business able to issue: its screens. */
export async function seedRows(context: BrowserContext): Promise<RecordScreen[]> {
  psql(`update base_hub set name = '${BUSINESS}' where slug = 'a' and name = ''`);
  await post(context, '/files/folder', { parent: '', name: FOLDER }, 200);
  for (const name of INVOICES) await post(context, '/files/upload', { folder: FOLDER, name, content_base64: Buffer.from('%PDF-1.4').toString('base64') }, 200);
  await post(context, '/customer/fields', FIELD);
  await post(context, '/sale/departments', { name: SECTION, tax_category_key: 'restaurant.food' });
  await post(context, '/task/tasks', { title: TASK });
  await createProduct(context, SOLD);
  const sale = { lines: [{ product: SOLD.sku, quantity: '1' }], payments: [{ method: 'cash' }] };
  const tipped = await chargeByApi(context, sale);
  await post(context, '/tip/tips', { sale: tipped.number, method: 'cash', amount: 300 });
  const voided = await chargeByApi(context, sale);
  await post(context, '/sale/sales/void', { sale_id: voided.id, reason: 'Mesa equivocada' }, 200);
  return [
    // The row «Columns» shows as a sample is the first of the list: an app named in one long word.
    { screen: 'my apps, one searched', address: '/apps', open: (page) => shown(page).locator('[data-testid=apps-search] input').fill('Appointments') },
    {
      screen: 'files · a folder as a list',
      address: `/files?folder=${encodeURIComponent(FOLDER)}`,
      open: (page) => shown(page).locator('[data-testid=files-view-list]').click(),
      says: INVOICES[0].slice(0, 16),
    },
    { screen: 'the till, an open price', address: '/sale/pos', open: openPrice, within: WINDOW },
    { screen: 'the reset of the business', address: '/settings?data=reset#data', open: askToReset, within: WINDOW },
  ];
}
