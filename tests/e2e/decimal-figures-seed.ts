// The figures with decimals numbers-in-language.spec.ts puts in the business before it walks the screens, through each
// app's own API: an article by the kilo with its stock, sold, refunded, ordered, invoiced, quoted and in the kitchen; a
// tax rate, a commission, a price list, discounts and a split of tips; a customer whose card has a number field of the
// business's own; an automation with a condition; and an expense with its VAT and its withholding. The quantities are
// under a whole: «0.750» is always a decimal, where «1.750» could be Spanish thousands.
import type { BrowserContext, Page } from '@playwright/test';

import { cleanUp as cleanCustomers, createCard, PREFIX } from './customer-helpers';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { deleteFlowsNamed } from './flow-helpers';
import { cleanInventory, createProduct } from './inventory-helpers';
import { deleteQuotes, deliver } from './invoice-helpers';
import { shown } from './page-on-view';
import { cleanPricing, CODE, TAG as PRICING } from './pricing-helpers';
import { psql } from './psql';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';
import { cleanSalesOrders } from './sales-order-helpers';
import { post, rowAction } from './service-helpers';
import { staffCleanUp } from './staff-helpers';

const RUN = stamp();
/** A name each clean-up of the apps below takes for a spec's. */
const TEAM = 'E2E Num';
const BUYER = 'e2e Peso y medida SL';
const TAX = `e2e.inv.num.${RUN.toLowerCase()}`;
/** The name of the document of the seed's expense, the same every run, so that a run that fell leaves none behind. */
const EXPENSE = 'num-figures';
const EXPENSE_ROWS = `select id from expense_expense where file_key = 'e2e/${EXPENSE}.pdf'`;

/** A screen the walk opens on a record of the seed's, and what to press there to see it; `says`: the
 *  figure it must show, so that a screen that opened without it never passes. */
export interface FigureScreen {
  screen: string;
  address: string;
  open?: (page: Page) => Promise<void>;
  says?: RegExp;
}

/** Takes away what `seedDecimalFigures` puts, also what a run that fell left behind. Before the business has its
 *  issuer: the clean-up of the sales takes away the one a spec set up. */
export function removeDecimalFigures(): void {
  const rules = `select id from tip_rule where name like '${TEAM}%'`;
  psql(
    [
      `delete from tip_ruletipout where rule_id in (${rules})`,
      `delete from tip_rulerole where rule_id in (${rules})`,
      `delete from tip_rule where name like '${TEAM}%'`,
    ].join('; '),
  );
  deleteQuotes(`select id from invoice_quote where customer_name = '${BUYER}'`);
  psql(`delete from expense_expensetaxline where expense_id in (${EXPENSE_ROWS})`);
  forgetExpenses([EXPENSE]);
  cleanSalesOrders();
  cleanSales();
  cleanPricing();
  deleteFlowsNamed(TEAM);
  // Their categories go with the products of the clean-up of Inventory.
  psql(`delete from tax_taxrule where category_id in (select id from tax_taxcategory where key like 'e2e.inv.num.%')`);
  cleanInventory();
  cleanCustomers();
  staffCleanUp(TEAM);
}

/** The prices and discounts of `productId` from half a kilo on. */
async function seedPrices(context: BrowserContext, productId: string): Promise<FigureScreen> {
  const list = await post<{ id: string }>(context, '/pricing/price_lists', { code: `${CODE}-NUM`, name: `${PRICING} Medio kilo` });
  await post(context, '/pricing/price_items', { price_list_id: list.id, product_id: productId, price: 2950, min_quantity: '0.5' });
  const rule = { applies_to: 'product', product_id: productId };
  await post(context, '/pricing/rules', { ...rule, code: `${CODE}-PCT`, name: `${PRICING} Siete y medio`, rule_type: 'percent', percent: '7.5', min_quantity: '0.75' });
  const tiers = [{ min_quantity: '0.25', percent: '2.5' }, { min_quantity: '0.75', percent: '4.25' }];
  await post(context, '/pricing/rules', { ...rule, code: `${CODE}-TIER`, name: `${PRICING} Por tramos`, rule_type: 'tiered', tiers });
  return { screen: 'a price list from half a kilo', address: `/pricing/lists/${list.id}`, says: /0,5/ };
}

/** A role with 0.5 points in the pool that hands 2.5 % over to another, and a person with a commission of 12.5 %. */
async function seedTeam(context: BrowserContext): Promise<void> {
  const floor = await post<{ id: string }>(context, '/staff/roles', { name: `${TEAM} Sala` });
  const kitchen = await post<{ id: string }>(context, '/staff/roles', { name: `${TEAM} Cocina` });
  await post(context, '/staff/members', { first_name: `${TEAM} Ana`, last_name: 'Comisión', role_id: floor.id, commission_rate: '12.5' });
  await post(context, '/tip/rules', {
    name: `${TEAM} Reparto`,
    roles: [{ role_id: floor.id, points: '0.5' }],
    tip_outs: [{ from_role_id: floor.id, to_role_id: kitchen.id, percent: '2.5', base: 'sales' }],
  });
}

/** An order of two boxes of `productId`, by weight, still to deliver, and another delivered at its real weight. */
async function seedOrders(context: BrowserContext, productId: string): Promise<FigureScreen[]> {
  const bar = await post<{ id: string }>(context, '/customer/customers', { name: `${PREFIX} Bar ${RUN}`, tax_id: 'B46123451', address: 'Plaza Mayor 1, Valencia' });
  const order = { customer_id: bar.id, lines: [{ product_id: productId, boxes: 1, discount: '2.5' }] };
  const waiting = await post<{ id: string }>(context, '/sales_order/orders', order);
  const weighed = { ...order, weights: [{ product_id: productId, kilos: '0.35' }], payment: 'credit' };
  const delivered = await post<{ id: string }>(context, '/sales_order/orders/deliver', weighed, 200);
  const list = { address: '/sales_order/orders' };
  return [
    { ...list, screen: 'a sales order weighed', open: (page) => rowAction(page, 'sales-order-orders', delivered.id, 'view'), says: /0,35/ },
    { ...list, screen: 'the weighing of a sales order', open: (page) => rowAction(page, 'sales-order-orders', waiting.id, 'deliver') },
  ];
}

/** The article sold, invoiced, quoted, on an open check and in the kitchen. */
async function seedSales(context: BrowserContext, product: { id: string; sku: string }): Promise<FigureScreen[]> {
  const line = { lines: [{ product: product.sku, quantity: '0.75' }], payments: [{ method: 'card' }] };
  const sale = await chargeByApi(context, line);
  const recipient = { customer_name: BUYER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3, Madrid' };
  const billed = await chargeByApi(context, { ...line, document_type: 'invoice', ...recipient });
  const invoice = await deliver(context, 'sale.sale.completed', billed.id);
  const quoted = { description: 'Horas de montaje', quantity: '0.75', unit_price: 4550, tax_rate: '5.2', discount_percent: '2.5' };
  const quote = await post<{ id: string }>(context, '/invoice/quotes', { customer_name: BUYER, lines: [quoted] });
  const check = await post<{ id: string }>(context, '/sale/orders', { label: `e2e num ${RUN}` });
  await post(context, '/sale/orders/add_line', { order_id: check.id, product_id: product.id, quantity: '0.350' }, 200);
  await post(context, '/kitchen/tickets/send', { order_id: check.id });
  await post(context, '/sale/orders/add_line', { order_id: check.id, product_id: product.id, quantity: '0.750' }, 200);
  const list = { address: '/sale/sales' };
  return [
    {
      ...list,
      screen: 'the ticket of a sale by the kilo',
      open: (page) => shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`).first().click(),
      says: /0,75 kg/,
    },
    { ...list, screen: 'the refund of a sale by the kilo', open: (page) => rowAction(page, 'sales-table', sale.id, 'refund'), says: /24,34/ },
    { screen: 'a check by the kilo', address: `/sale/pos?order=${check.id}`, says: /0,35 kg/ },
    { screen: 'an invoice by the kilo', address: `/invoice/invoices/${invoice.id}`, says: /0,75 kg/ },
    { screen: 'a quote with a quantity under one', address: `/invoice/quotes/${quote.id}`, says: /0,75/ },
    { screen: 'a quote with a quantity under one, to invoice', address: `/invoice/quotes/${quote.id}/invoice`, says: /0,75/ },
  ];
}

/** A customer whose card has a number field of the business's own, «0.75». */
async function seedCard(context: BrowserContext): Promise<FigureScreen> {
  const field = await post<{ id: string }>(context, '/custom-fields', { entity: 'customer.customer', name: `${PREFIX} Superficie ${RUN}`, field_type: 'number' });
  const card = await createCard(context, { name: `${PREFIX} Terraza ${RUN}` });
  await post(context, '/customer/customers/update', { id: card.id, field_values: [{ field_id: field.id, value: '0.75' }] }, 200);
  return { screen: 'the card of a customer with a number of its own', address: `/customer/customers/${card.id}`, says: /0[.,]75/ };
}

/** An automation that only carries on while a stock is under three quarters of a kilo. */
async function seedAutomation(context: BrowserContext): Promise<FigureScreen> {
  const trigger = { kind: 'event', event: 'inventory.stock.changed' };
  const steps = [{ id: 's1', kind: 'condition', when: { 'input.stock_after': { lt: 0.75 } } }];
  const flow = await post<{ id: string }>(context, '/flow/flows', { name: `${TEAM} Stock bajo`, trigger, steps });
  return { screen: 'an automation with a condition under one', address: `/flow/automations/${flow.id}`, open: (page) => shown(page).locator('[data-testid=flow-step-open-s1]').click(), says: /menor que 0[.,]75/ };
}

/** An expense of 10,00 € at a VAT of 5.2 % with a withholding of 7.5 %, as it is once confirmed (hub#3354: its VAT read
 *  «21.00»). Expenses come from a document read by the server, so it goes straight into the database. */
function seedExpense(): FigureScreen {
  insertExpense(EXPENSE, 'NUM-1', { supplier: `${TEAM} Proveedor`, total: 977 });
  psql(`update expense_expense set withholding_rate = 7.5, withholding_amount = 75 where id in (${EXPENSE_ROWS})`);
  psql(
    'insert into expense_expensetaxline (id, base, rate, tax, position, expense_id, custom_data) ' +
      `select gen_random_uuid(), 1000, 5.2, 52, 1, id, '{}'::jsonb from expense_expense where id in (${EXPENSE_ROWS})`,
  );
  const id = psql(EXPENSE_ROWS).split('\n')[0];
  return { screen: 'an expense with a VAT and a withholding under ten', address: `/expense/expenses/${id}`, says: /7,5\s%/ };
}

/** Puts the figures in the business open in `context`, its apps on and its issuer set. */
export async function seedDecimalFigures(context: BrowserContext): Promise<FigureScreen[]> {
  await post(context, '/tax/categories', { key: TAX, name: `E2E ${TAX}` });
  await post(context, '/tax/rules', { country_code: 'ES', tax_category_key: TAX, rate_pct: '5.2' });
  const product = await createProduct(context, {
    name: `E2E Gambas al peso ${RUN}`,
    sku: `E2E-INV-NUM-${RUN}`,
    price: 3245,
    unit: 'kg',
    box_weight: '0.75',
    initial_stock: '9.75',
    low_stock_threshold: '0.25',
    tax_category_key: TAX,
  });
  const screens = [await seedPrices(context, product.id), ...(await seedSales(context, product)), ...(await seedOrders(context, product.id)), await seedCard(context)];
  await seedTeam(context);
  screens.push(await seedAutomation(context), seedExpense());
  return [...screens, { screen: 'the sheet of an article by the kilo', address: `/inventory/products?search=${product.sku}`, open: (page) => rowAction(page, 'inventory-products', product.id, 'edit'), says: /0,25/ }];
}
