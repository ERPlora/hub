// flow: INVOICE-F02, INVOICE-F04, INVOICE-F17, INVOICE-F25, SALES_ORDER-F06
// A product sold by the kilo, in Spanish, with the real Sales, Inventory and Taxes: 0,25 kg of prawns at 32,00 € the
// kilo (VAT included at 10 %, 29,08 € without it). The full invoice of a sale charged as an invoice says «0,25 kg» and
// «29,08 € / kg» on its A4 and in its PDF, and so does the full invoice a customer asks for on the public page of her
// ticket. The invoice of a sales order whose two boxes of pork loin weighed 10,35 kg at 8,10 € the kilo says «10,35 kg»
// and «8,10 € / kg». Each seen at a phone, a tablet and a desk; what a run makes is deleted after it.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { cleanUp as cleanCustomers, PREFIX } from './customer-helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { api } from './hub-api';
import { a4, cleanInvoices, deliver, ensureIssuer, flowShots, openInvoice, readPdf, snapshotSeries } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { cleanSalesOrders } from './sales-order-helpers';
import { noHorizontalScroll } from './service-helpers';
import { A } from './stack';
import { pressBarAction } from './topbar';

const RUN = stamp();
const DESK = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const QUANTITY = '0,25 kg';
const PRICE = /^29,08\s€ \/ kg$/;
const RECIPIENT = { customer_name: 'e2e Talleres Pérez SL', customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3, Madrid' };

interface Issued {
  id: string;
  number: string;
}

let prawns: Product;
let invoice: Issued;
let code: string;
let loin: Product;
let ordered: Issued;

appsOnForTheFile(['sales_order']);

/** The invoice of a new order of two boxes of pork loin (about 5 kg each, 8,91 € the kilo with VAT at 10 %), weighed
 *  at 10,35 kg and delivered on credit to a bar. */
async function deliveredOrder(context: BrowserContext): Promise<Issued> {
  loin = await createProduct(context, {
    name: `E2E Lomo de cerdo caja ${RUN}`,
    sku: `E2E-INV-LOM-${RUN}`,
    price: 891,
    unit: 'kg',
    box_weight: '5',
    tax_category_key: 'product.reduced',
  });
  const bar = await api<{ id: string }>(context, A, 'POST', '/customer/customers', {
    name: `${PREFIX} Bar La Plaza ${RUN}`,
    tax_id: 'B46123451',
    address: 'Plaza Mayor 1, Valencia',
  });
  expect(bar.status, JSON.stringify(bar.data)).toBe(201);
  const done = await api<{ invoice_id: string; invoice_number: string }>(context, A, 'POST', '/sales_order/orders/deliver', {
    customer_id: bar.data.id,
    lines: [{ product_id: loin.id, boxes: 2 }],
    weights: [{ product_id: loin.id, kilos: '10.35' }],
    payment: 'credit',
  });
  expect(done.status, JSON.stringify(done.data)).toBe(200);
  return { id: done.data.invoice_id, number: done.data.invoice_number };
}

test.beforeAll(async ({ browser }) => {
  const { context } = await signedInSpanish(browser, DESK, '/invoice/invoices');
  snapshotSeries();
  await ensureIssuer(context);
  prawns = await createProduct(context, {
    name: `E2E Gambas ${RUN}`,
    sku: `E2E-INV-KG-${RUN}`,
    price: 3200,
    unit: 'kg',
    tax_category_key: 'restaurant.food',
  });
  const line = { lines: [{ product: prawns.sku, quantity: '0.25' }], payments: [{ method: 'card' }] };
  const company = await chargeByApi(context, { ...line, document_type: 'invoice', ...RECIPIENT });
  invoice = await deliver(context, 'sale.sale.completed', company.id);
  const ticket = await chargeByApi(context, line);
  await deliver(context, 'sale.sale.completed', ticket.id);
  const sold = await api<{ receipt_code: string | null }>(context, A, 'GET', `/sale/sales/detail?sale_id=${ticket.id}`);
  code = sold.data.receipt_code ?? '';
  expect(code, 'the ticket carries the code of its public page').not.toBe('');
  ordered = await deliveredOrder(context);
  await context.close();
});

test.afterAll(() => {
  try {
    cleanSalesOrders();
    cleanInvoices();
  } finally {
    cleanSales();
    cleanInventory();
    cleanCustomers();
  }
});

/** The quantity and the price the prawns' line among `rows` says, its quantity in the cell numbered `quantity`. */
async function prawnsFigures(page: Page, rows: string, quantity: number): Promise<string[]> {
  const row = page.locator(rows).filter({ hasText: prawns.name });
  await expect(row).toHaveCount(1);
  const cells = await row.locator('td').allInnerTexts();
  return [cells[quantity].trim(), cells[quantity + 1].trim()];
}

interface WeighedLine {
  invoice: Issued;
  name: string;
  quantity: string;
  /** The price of a kilo without VAT, as the A4 writes it before «€ / kg». */
  kilo: string;
  flow: string;
}

/** The A4 of an invoice says the quantity and the price of a kilo on the line of `name`, at a phone, a tablet and a
 *  desk, and so does its PDF. */
async function saysTheKilos(page: Page, { invoice: issued, name, quantity, kilo, flow }: WeighedLine): Promise<void> {
  await openInvoice(page, issued);
  const line = a4(page).locator('tr').filter({ hasText: name });
  await flowShots(page, flow, async () => {
    await expect(line.locator('td').nth(1)).toHaveText(quantity);
    await expect(line.locator('td').nth(2)).toHaveText(new RegExp(`^${kilo}\\s€ / kg$`));
  });

  const download = page.waitForEvent('download');
  await pressBarAction(page, 'invoice-document-pdf');
  const pdf = await readPdf(download);
  expect(pdf.words).toMatch(new RegExp(`${name} ${quantity} ${kilo}\\s€ / kg`));
}

test('INVOICE-F02, F17, F25: the invoice of a sale by the kilo says how much and the price of a kilo', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESK, '/invoice/invoices');
  try {
    await saveSessionForTheSweep(context);
    await saysTheKilos(page, { invoice, name: prawns.name, quantity: QUANTITY, kilo: '29,08', flow: 'WEIGHED-A4' });
  } finally {
    await context.close();
  }
});

test('SALES_ORDER-F06, INVOICE-F17: the invoice of an order weighed on delivery says the kilos and the price of a kilo', async ({
  browser,
}) => {
  const { context, page } = await signedInSpanish(browser, DESK, '/invoice/invoices');
  try {
    await saysTheKilos(page, { invoice: ordered, name: loin.name, quantity: '10,35 kg', kilo: '8,10', flow: 'WEIGHED-ORDER-A4' });
  } finally {
    await context.close();
  }
});

/** A customer without a session, in Spanish, on her phone. */
async function visitor(browser: Browser) {
  const context = await browser.newContext({ viewport: PHONE, locale: 'es-ES' });
  return { context, page: await context.newPage() };
}

test('INVOICE-F04: the full invoice of a ticket by the kilo, on its public page, says how much and the price of a kilo', async ({ browser }) => {
  const { context, page } = await visitor(browser);
  try {
    await page.goto(`${A}/p/a/invoice/${code}`);
    await page.locator('[data-testid=invoice-recipient-name] input').fill(RECIPIENT.customer_name);
    await page.locator('[data-testid=invoice-recipient-tax-id] input').fill(RECIPIENT.customer_tax_id);
    await page.locator('[data-testid=invoice-recipient-address] input').fill(RECIPIENT.customer_address);
    await page.locator('[data-testid=invoice-public-submit]').click();
    await expect(page.locator('[data-testid=invoice-public-ready]')).toContainText('Tu factura está lista.');
    await flowShots(page, 'WEIGHED-PUBLIC', async (shown) => {
      const [quantity, price] = await prawnsFigures(shown, '[data-testid=invoice-line-row]', 2);
      expect(quantity).toBe(QUANTITY);
      expect(price).toMatch(PRICE);
      await noHorizontalScroll(shown, `the public invoice at ${shown.viewportSize()?.width ?? 0} px`);
    });
  } finally {
    await context.close();
  }
});
