// flow: SALE-F22, SALE-F34, SALE-F21, SALE-F12 — hub#4625, hub#4584, hub#4599, hub#4582: what the till charges and
// what its papers say add up, in Spanish, with the real Sales, Inventory, Menus, Invoicing and Printing. A part of a check
// with 20,00 € off pays its share and what is left can be charged; with prices without VAT the check says the VAT it
// adds and the ticket's lines say their amount without it; the bill says the check's discount and a line's own; a
// takeaway menu with a dish picked twice says two of it on the ticket, its paper and its invoice, and the paper names
// the menu. The printed papers are read in the queue of a receipt printer no device prints. Each screen at a phone, a
// tablet and a desk (`SALE-PAPER-<what>-<W>x<H>`). What a run makes is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, type Product } from './inventory-helpers';
import { ensureIssuer } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, cleanTill, drawerOff, openTillCart, type SaleOut, stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { post } from './service-helpers';
import { A } from './stack';

const RUN = stamp();
const PRINTER = `e2e Paper ${RUN}`;
const MENU = `e2e Gift pack ${RUN}`;

let mugs: Product;
let coffee: Product;
let cheese: Product;
let tea: Product;
let printer: string;
let printingBefore: { print_receipt_on_sale: boolean };
let options: Record<string, string>;

test.beforeAll(async ({ browser }) => {
  const { context } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/pos');
  await drawerOff(context);
  await ensureIssuer(context);
  printingBefore = (await api<{ print_receipt_on_sale: boolean }>(context, A, 'GET', '/printing/settings')).data;
  await post(context, '/printing/settings', { print_receipt_on_sale: true }, 200);
  printer = (await post<{ id: string }>(context, '/printing/printers', { name: PRINTER, kind: 'network', address: '10.0.0.89', usage: 'receipt' })).id;
  const product = (name: string, code: string, price: number, more: Record<string, unknown> = {}) =>
    createProduct(context, { name: `E2E ${name} ${RUN}`, sku: `E2E-PAP-${code}-${RUN}`, price, tax_category_key: 'product.generic', ...more });
  mugs = await product('Tazas', 'MUG', 2420);
  coffee = await product('Café', 'COF', 1000, { tax_category_key: 'restaurant.food' });
  cheese = await product('Queso', 'CHE', 1990, { unit: 'kg', tax_category_key: 'restaurant.food' });
  tea = await product('Té', 'TEA', 880, { tax_category_key: 'restaurant.food' });
  await post(context, '/combo/combos', { name: MENU, price: 1999, supply_kind: 'goods' });
  await post(context, '/combo/groups', { combo: MENU, name: 'Bebida', min_choices: 1, max_choices: 2, allow_repeat: true });
  await post(context, '/combo/groups', { combo: MENU, name: 'Regalo' });
  options = {
    tea: (await post<{ id: string }>(context, '/combo/options', { combo: MENU, group: 'Bebida', product: tea.sku })).id,
    mug: (await post<{ id: string }>(context, '/combo/options', { combo: MENU, group: 'Regalo', product: mugs.sku })).id,
  };
  await context.close();
});

test.afterAll(() => {
  try {
    psql(`delete from printing_printjob where printer_id = '${printer}'`);
    for (const column of ['receipt_printer_id', 'kitchen_printer_id', 'bar_printer_id', 'label_printer_id']) {
      psql(`update printing_settings set ${column} = null where ${column} = '${printer}'`);
    }
    psql(`delete from printing_printer where id = '${printer}'`);
    psql(`update printing_settings set print_receipt_on_sale = ${printingBefore.print_receipt_on_sale}`);
    const combos = `select id from combo_combo where name = '${MENU}'`;
    psql(
      [
        `delete from combo_choiceoption where group_id in (select id from combo_choicegroup where combo_id in (${combos}))`,
        `delete from combo_choicegroup where combo_id in (${combos})`,
        `delete from combo_combo where id in (${combos})`,
      ].join('; '),
    );
  } finally {
    cleanTill();
  }
});

/** `what` on view at each of the three sizes, captured as `SALE-PAPER-<name>-<W>x<H>`; then back at the desk. */
async function seenAtEachSize(page: Page, name: string, what: () => Locator, show: () => Promise<void> = async () => {}): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await show();
    await expect(what()).toBeVisible();
    await capture(page, `SALE-PAPER-${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize(THREE_SIZES[2]);
}

const openCheck = (context: BrowserContext, lines: { product: string; quantity?: string }[]) =>
  post<{ id: string; lines: { id: string; name: string }[] }>(context, '/sale/orders', { label: `e2e paper ${RUN}`, lines });

/** The document the receipt printer would print for the job whose key starts with `key`. */
function printed(key: string): { items: { name: string; quantity: number; total: number; modifiers?: string[] }[]; discount?: number; total: number } {
  return JSON.parse(psql(`select document from printing_printjob where printer_id = '${printer}' and job_key like '${key}%' order by created_at desc limit 1`));
}

async function receiptOf(page: Page, sale: SaleOut): Promise<Locator> {
  await page.goto(`${A}/sale/sales`);
  await shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`).first().click();
  const paper = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
  await expect(paper).toBeVisible();
  return paper;
}

test('SALE-F22: a part of a check with 20,00 € off pays its share, and what is left can be charged', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/pos');
  try {
    const check = await openCheck(context, [{ product: mugs.sku }, { product: coffee.sku }]);
    await post(context, '/sale/orders/set_discount', { order_id: check.id, discount_percent: '0', discount_amount: 2000 }, 200);
    const box = check.lines.find((line) => line.name === mugs.name)!;
    await page.goto(`${A}/sale/pos?order=${check.id}`);
    await saveSessionForTheSweep(context);
    await openTillCart(page);
    await shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: mugs.name }).locator('[data-testid$=-mark]').first().click();
    const charge = shown(page).locator('[data-testid=pos-charge]');
    await expect(charge.locator('button')).toHaveAccessibleName(/Cobrar 1 línea · 10,05\s€/);
    const first = await chargeByApi(context, { order_id: check.id, line_ids: [box.id], payments: [{ method: 'card' }] });
    expect(first.total).toBe(1005);
    await page.reload();
    const total = () => shown(page).locator('[data-testid=pos-total]');
    await seenAtEachSize(page, 'rest', total, () => openTillCart(page));
    await expect(total()).toHaveText(/4,15\s€/);
    await expect(shown(page).locator('[data-testid=pos-preview-error]')).toHaveCount(0);
    const rest = await chargeByApi(context, { order_id: check.id, payments: [{ method: 'card' }] });
    expect(first.total + rest.total).toBe(2420 + 1000 - 2000);
  } finally {
    await context.close();
  }
});

test('SALE-F34: with prices without VAT, the check says the VAT it adds and each line of the ticket its amount without it', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/pos');
  const before = (await api<{ default_tax_included: boolean }>(context, A, 'GET', '/sale/settings')).data.default_tax_included;
  await post(context, '/sale/settings', { default_tax_included: false }, 200);
  try {
    const check = await openCheck(context, [{ product: cheese.sku, quantity: '2' }]);
    await page.goto(`${A}/sale/pos?order=${check.id}`);
    const vat = () => shown(page).locator('[data-testid=pos-tax-row]');
    await seenAtEachSize(page, 'check-vat', vat, () => openTillCart(page));
    await expect(vat()).toHaveText(/IVA\s*3,98\s€/);
    await expect(shown(page).locator('[data-testid=pos-total]')).toHaveText(/43,78\s€/);
    const sale = await chargeByApi(context, { order_id: check.id, payments: [{ method: 'card' }] });
    const line = (await receiptOf(page, sale)).locator('[data-testid=sale-receipt-line]').filter({ hasText: cheese.name });
    await expect(line).toContainText(/2 kg × 19,90\s€ \/ kg\s*39,80\s€/);
    await seenAtEachSize(page, 'receipt-net', () => line);
    expect(printed(`sale-${sale.id}-receipt`).items.map((item) => item.total)).toEqual([39.8]);
  } finally {
    await post(context, '/sale/settings', { default_tax_included: before }, 200);
    await context.close();
  }
});

test('SALE-F21: the bill says the check’s discount in its own row and a line’s own under it, on screen and on paper', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/pos');
  try {
    const check = await openCheck(context, [{ product: coffee.sku, quantity: '2' }]);
    await post(context, '/sale/orders/set_line_discount', { order_id: check.id, line_id: check.lines[0].id, discount_percent: '20' }, 200);
    await post(context, '/sale/orders/set_discount', { order_id: check.id, discount_percent: '10', discount_amount: 0 }, 200);
    await page.goto(`${A}/sale/pos?order=${check.id}`);
    await openTillCart(page);
    await shown(page).locator('[data-testid=pos-prebill]').click();
    const bill = page.locator('ion-modal[data-testid=pos-prebill]');
    await expect(bill.locator('[data-testid=pos-bill-line-discount]')).toHaveText(/Descuento −20\s%/);
    await expect(bill.locator('.pos-bill__discount')).toContainText(/−1,60\s€/);
    await seenAtEachSize(page, 'bill', () => bill.locator('[data-testid=pos-bill-line-discount]'));
    await bill.locator('[data-testid=pos-prebill-print]').click();
    await expect.poll(() => psql(`select count(*) from printing_printjob where job_key like 'sale-order-${check.id}-bill%'`)).toBe('1');
    const paper = printed(`sale-order-${check.id}-bill`);
    expect([paper.items[0].total, paper.items[0].modifiers, paper.discount, paper.total]).toEqual([16, ['Descuento −20 %'], 1.6, 14.4]);
  } finally {
    await context.close();
  }
});

test('SALE-F12: a takeaway menu with a tea picked twice says two teas on its ticket, its paper and its invoice', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/sale/sales');
  try {
    const check = await openCheck(context, []);
    const choices = [
      { option_id: options.tea, quantity: 2, option_ids: [] },
      { option_id: options.mug, quantity: 1, option_ids: [] },
    ];
    await post(context, '/sale/orders/add_combo_line', { order_id: check.id, combo: MENU, choices }, 200);
    const sale = await chargeByApi(context, { order_id: check.id, payments: [{ method: 'card' }] });
    const paper = await receiptOf(page, sale);
    await expect(paper.locator('[data-testid=sale-receipt-menu-head]')).toHaveText(MENU);
    await expect(paper.locator('[data-testid=sale-receipt-line]').first()).toContainText(`2× ${tea.name}`);
    await seenAtEachSize(page, 'menu', () => paper.locator('[data-testid=sale-receipt-menu-head]'));
    const items = printed(`sale-${sale.id}-receipt`).items.map((item) => [item.name, item.quantity]);
    expect(items).toEqual([[`${tea.name} (${MENU})`, 2], [`${mugs.name} (${MENU})`, 1]]);
    const invoiced = psql(`select string_agg(quantity::int::text, ',' order by position) from invoice_invoiceline where invoice_id = (select invoice_id from sale_sale where id = '${sale.id}')`);
    expect(invoiced).toBe('2,1');
  } finally {
    await context.close();
  }
});
