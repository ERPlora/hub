// What a person reaches with a press or two on a screen, or only once it holds figures as large as a real business's, for
// screens-text-fits.spec.ts: the kitchen's «All-Day» with a dish sold by weight and its stations, a discount by tiers, the
// stock's value, the reason of a write-off, the bar of a sales order still to weigh, and a manual invoice with how it is
// paid, before and after the server refuses its date. No screen shows them as it opens.
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { pickDay } from './date-time-fields';
import { createProduct, pick, presentedDialog, searchProducts } from './inventory-helpers';
import { fillCompanyInvoice, issueManualInvoice } from './invoice-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { refusedDay } from './refused-day';
import { madridDay } from './reservation-helpers';
import { hook } from './sales-order-helpers';
import { post, rowAction } from './service-helpers';
import type { RecordScreen } from './text-fits-records';

const TICKET = 'E2E textos que caben';
const STATION = 'E2E Cocina caliente';
/** Sold by weight, with a cost and a stock whose value takes seven figures. */
const STEAK = { name: 'E2E Chuletón', sku: 'E2E-TEXT-FITS-STEAK', price: 4500, unit: 'kg', box_weight: '5', cost: 2450, initial_stock: '529.840' };
const BURGER = { name: 'E2E Hamburguesa de la casa', sku: 'E2E-TEXT-FITS-BURGER', price: 1450 };
const FOOD = { tax_category_key: 'restaurant.food' };
const PAID_BY = { method: 'Transferencia bancaria a treinta días', iban: 'ES91 2100 0418 4502 0005 1332' };
const INVOICE_TERMS = '[data-testid=invoice-sheet-terms]';

/** Takes away the kitchen's part of what `stepScreens` puts; the products go with every other `E2E` one. */
export function forgetSteps(): void {
  const tickets = `select id from kitchen_ticket where label = '${TICKET}'`;
  const stations = `select id from kitchen_station where name = '${STATION}'`;
  psql(
    [
      `delete from kitchen_logentry where ticket_id in (${tickets})`,
      `delete from kitchen_ticketitem where ticket_id in (${tickets})`,
      `delete from kitchen_ticket where id in (${tickets})`,
      `delete from kitchen_productroute where station_id in (${stations})`,
      `delete from kitchen_station where id in (${stations})`,
    ].join('; '),
  );
}

async function openAllDay(page: Page): Promise<void> {
  await hook(page, 'kitchen-display-view-allday').click();
  await expect(hook(page, 'kitchen-display-allday')).toContainText('0,35 kg');
}

/** A new discount by tiers with two of them: each says «from how many» and «how much», and can be taken away. */
async function openTiers(page: Page): Promise<void> {
  const form = await presentedDialog(page, 'pricing-rule-form', () => hook(page, 'pricing-rules-add').click());
  await pick(page, form.locator('[data-testid=pricing-rule-form-rule_type]'), 'Por tramos');
  await form.locator('[data-testid=pricing-rule-form-add-tier]').click();
  await expect(form.locator('[data-testid=pricing-rule-form-tier-1-remove]')).toBeVisible();
}

/** The window that writes off some of the product `id`, which asks why. */
const writeOff = (id: string) => async (page: Page): Promise<void> => {
  await searchProducts(page, STEAK.name);
  await rowAction(page, 'inventory-products', id, 'write_off');
  await expect(page.locator('ion-modal.show-modal [data-testid=inventory-stock-reason]')).toBeVisible();
};

/** An order of `buyer` with two boxes of the product `id`, not weighed yet. */
const orderToWeigh = (buyer: string, id: string) => async (page: Page): Promise<void> => {
  await hook(page, 'sales-order-customers-search').locator('input').fill(buyer);
  await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: buyer }).first().click();
  await hook(page, 'sales-order-products-tabs').locator('[title="Buscar en todo"]').click();
  await hook(page, 'sales-order-product-search').locator('input').fill(STEAK.name);
  const boxes = hook(page, `sales-order-product-${id}-quantity-field`);
  await boxes.fill('8');
  await boxes.press('Enter');
  await expect(hook(page, `sales-order-product-${id}-amount`)).toContainText('≈');
};

/** A manual invoice with how it is paid and nothing refused: no reason under a field makes its head any wider. */
async function sayHowItIsPaid(page: Page): Promise<void> {
  await hook(page, 'invoice-sheet-payment-method').locator('input').fill(PAID_BY.method);
  await hook(page, 'invoice-sheet-payment-iban').locator('input').fill(PAID_BY.iban);
}

/** A manual invoice of `customer` paid by transfer, and issued on the day `refused`, before the last one of its series: the
 *  server refuses the date and its reason goes under it, beside the business's name. */
const refusedByItsDate = (customer: string, refused: string) => async (page: Page): Promise<void> => {
  await fillCompanyInvoice(shown(page), customer, 'Toldos para la terraza');
  await sayHowItIsPaid(page);
  const date = hook(page, 'invoice-sheet-issue-date');
  await pickDay(page, date, refused);
  await hook(page, 'invoice-sheet-issue').click();
  await expect(date.locator('.error-text')).not.toBeEmpty();
};

/** The screens of these steps: `buyer` is a customer of Sales orders. */
export async function stepScreens(context: BrowserContext, buyer: string): Promise<RecordScreen[]> {
  const steak = await createProduct(context, { ...STEAK, ...FOOD });
  const burger = await createProduct(context, { ...BURGER, ...FOOD });
  const station = await post<{ id: string }>(context, '/kitchen/stations', { name: STATION });
  await post(context, '/kitchen/routing/replace', { station_id: station.id, category_ids: [], product_ids: [steak.id, burger.id] }, 200);
  const today = madridDay(0).date;
  const { refused, last } = refusedDay(today);
  // Today's is the seed's (text-fits-seed.ts).
  if (last !== today) await issueManualInvoice(context, undefined, last);
  const items = [{ product_id: steak.id, quantity: '0.350' }, { product_id: burger.id }];
  await post(context, '/kitchen/tickets', { label: TICKET, items });
  return [
    { screen: 'what is left to cook', address: '/kitchen/display', open: openAllDay },
    { screen: 'a discount by tiers', address: '/pricing/lists?view=rules', open: openTiers },
    { screen: 'the value of the stock', address: '/inventory/dashboard', whole: '[data-testid=inventory-dashboard-kpi-value]', says: '€' },
    { screen: 'a write-off', address: '/inventory/products', open: writeOff(steak.id) },
    { screen: 'an order to weigh', address: '/sales_order/new', open: orderToWeigh(buyer, steak.id) },
    { screen: 'a manual invoice', address: '/invoice/invoices/new', open: sayHowItIsPaid, whole: INVOICE_TERMS },
    { screen: 'a manual invoice with its date refused', address: '/invoice/invoices/new', open: refusedByItsDate(buyer, refused), whole: INVOICE_TERMS },
  ];
}
