// Test helper of Sales orders' pages and components: `mountInShell` with the app's catalogues, a sales rep who takes,
// changes and invoices orders, and the rows its reads answer (customers, products, orders) as the API writes them.
import type { SessionMe } from '@erplora/ui/shell';
import type { VueWrapper } from '@vue/test-utils';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business } from '../../../../base/frontend/__tests__/business';
import { type BusinessMountOptions, flush, mountInShell, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import DeliverModal from '../components/DeliverModal.vue';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { CustomerRow, LineOut, OrderOut, OrderRow, ProductRow } from '../../../../frontend/generated/operation-types/sales_order';
import type { PricedRow } from '../lib/pricedRow';

/** Whoever takes the orders and invoices them: both permissions of the app (apps.py `role_permissions`) and Invoicing's
 *  to issue invoices, which the employee has. */
export const REP: SessionMe = withMenu('sales_order', {
  user: { id: '1', label: 'Marta' },
  permissions: ['sales_order.view', 'sales_order.manage', 'invoice.add_invoice'],
  menu: [],
  apps: [],
  language: 'en',
});

/** A role of its own that takes orders and issues no invoices. */
export const TAKER: SessionMe = withMenu('sales_order', { ...REP, permissions: ['sales_order.view', 'sales_order.manage'] });

/** Someone who sees the orders and may not take one. */
export const VIEWER: SessionMe = withMenu('sales_order', { ...REP, permissions: ['sales_order.view'] });

export function customerRow(overrides: Partial<CustomerRow> = {}): CustomerRow {
  return {
    id: 'c1',
    name: 'Bar La Plaza',
    tax_id: 'B46123451',
    city: 'Valencia',
    last_order_at: '2026-12-03T10:00:00Z',
    owed: 105493,
    overdue: 0,
    overdue_count: 0,
    ...overrides,
  };
}

export function productRow(overrides: Partial<PricedRow> = {}): PricedRow {
  return {
    product_id: 'p1',
    name: 'Cerveza rubia caja 24 × 33 cl',
    sku: 'CER-01',
    category_ids: ['cat-beer'],
    unit: 'ud',
    weighed: false,
    box_weight: null,
    price: 1596,
    price_quantity: '1.000',
    discount: '0.00',
    rule: null,
    tax_rate: '21.00',
    surcharge_rate: '0.00',
    no_tax_rule: '',
    tax_category_key: 'product.generic',
    tracks_stock: true,
    stock: '140.000',
    low_stock: false,
    out_of_stock: false,
    last_boxes: null,
    image_url: '',
    ...overrides,
  };
}

/** A product whose tax category has no rule here yet: without price, saying which rule it misses. */
export function unpricedRow(overrides: Partial<ProductRow> = {}): ProductRow {
  return { ...productRow(), price: null, tax_rate: null, no_tax_rule: 'Falta su regla', ...overrides };
}

/** Pork loin sold by weight: 8,10 € the kilo, boxes of about 5 kg. */
export const LOIN = productRow({
  product_id: 'p17',
  name: 'Lomo de cerdo caja',
  sku: 'LOM-01',
  category_ids: ['cat-fresh'],
  unit: 'kg',
  weighed: true,
  box_weight: '5.000',
  price: 810,
  tax_rate: '10.00',
  stock: '160.000',
});

export const COLA = productRow({ product_id: 'p5', name: 'Refresco de cola caja 24 × 33 cl', sku: 'REF-01', price: 1368 });

export function orderRow(overrides: Partial<OrderRow> = {}): OrderRow {
  return {
    id: 'o142',
    number: 'P-2026-0142',
    status: 'pending',
    customer_id: 'c1',
    customer_name: 'Bar La Plaza',
    taken_by_name: 'Marta Ferrer',
    created_at: '2026-12-10T09:30:00Z',
    delivery_date: '2026-12-11',
    total_amount: 19312,
    estimated: false,
    invoice_number: '',
    ...overrides,
  };
}

export function lineOut(overrides: Partial<LineOut> = {}): LineOut {
  return {
    id: 'l1',
    product_id: 'p1',
    name: 'Cerveza rubia caja 24 × 33 cl',
    sku: 'CER-01',
    unit: 'ud',
    boxes: 10,
    weighed: false,
    box_weight: null,
    kilos: null,
    unit_price: 1596,
    price_quantity: '1.000',
    discount: '0.00',
    rule: '',
    discount_typed: false,
    tax_rate: '21.00',
    surcharge_rate: '0.00',
    tax_category_key: 'product.generic',
    amount: 15960,
    ...overrides,
  };
}

export function orderOut(overrides: Partial<OrderOut> = {}): OrderOut {
  return {
    ...orderRow(),
    note: '',
    base_amount: 15960,
    tax_amount: 3352,
    to_weigh: 0,
    invoice_id: null,
    payment: '',
    due_date: null,
    payment_status: null,
    updated_at: '2026-12-10T09:30:00Z',
    tax_changed: false,
    version: 1,
    lines: [lineOut()],
    rates: [{ rate: '21.00', surcharge_rate: '0.00', base: 15960, tax: 3352, surcharge: 0, estimated: false }],
    ...overrides,
  };
}

export async function mountSalesOrder(component: Component, options: BusinessMountOptions = {}) {
  return mountInShell(component, options, {
    path: '/sales_order/new',
    session: REP,
    messages: overBase(en, es),
    // A business in Spain, in euros.
    business: business(),
  });
}

/** How the server refuses to deliver an order with a product no longer sold. */
export const PRODUCT_GONE = { code: 'sales_order.product_gone', message: '«Se borra H1» ya no se vende: quítalo del pedido.' };

/** «Issue invoice» pressed in the open delivery window and refused: what the window said, once it is closed again. */
export async function refusedAndClosed(wrapper: VueWrapper): Promise<unknown> {
  const modal = wrapper.findComponent(DeliverModal);
  modal.vm.$emit('confirm', { payment: 'cash', days: 30 });
  await flush();
  const said = modal.props('error');
  modal.vm.$emit('update:open', false);
  await flush();
  return said;
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
