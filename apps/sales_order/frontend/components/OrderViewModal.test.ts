import { FormModal, StatusPill } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { flush, lineOut, mountSalesOrder, orderOut, TAKER, VIEWER } from '../__tests__/mount-sales-order';
import type { OrderOut } from '../../../../frontend/generated/operation-types/sales_order';
import OrderViewModal from './OrderViewModal.vue';

const onCredit = (overrides: Partial<OrderOut> = {}) =>
  orderOut({ status: 'invoiced', invoice_id: 'i1', invoice_number: 'FACT-2026-000871', payment: 'credit', due_date: '2027-01-09', ...overrides });

async function setup(order = orderOut(), options: Record<string, unknown> = {}) {
  const m = await mountSalesOrder(OrderViewModal, { props: { open: true, order }, locale: 'es', ...options });
  await m.live();
  await flush();
  const meta = () =>
    m.wrapper.findAll('[data-testid="sales-order-view-meta"] > div').map((row) => `${row.find('dt').text()}: ${row.find('dd').text()}`.replace(/\s+/g, ' '));
  const line = () => m.wrapper.findAll('[data-testid="sales-order-view-line"] > *').map((cell) => cell.text().replace(/\s+/g, ' ')).join(' | ');
  return { ...m, meta, line };
}

describe('OrderViewModal (SALES_ORDER-F09)', () => {
  it('says the order, its state, its customer, its days, its sales rep and its lines', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(FormModal).props('title')).toBe('P-2026-0142');
    expect(s.wrapper.findComponent(StatusPill).props('label')).toBe('Pendiente de entrega');
    expect(s.meta()).toEqual(['Cliente: Bar La Plaza', 'Fecha: 10 dic 2026', 'Entrega: 11 dic 2026', 'Comercial: Marta Ferrer']);
    expect(s.line()).toBe('Cerveza rubia caja 24 × 33 cl | 10 | 159,60 €');
    await s.find('sales-order-view-deliver').trigger('click');
    expect(s.wrapper.emitted('deliver')).toEqual([[orderOut()]]);
  });

  it.each([
    ['may not issue invoices', TAKER],
    ['only sees the orders', VIEWER],
  ])('does not offer to deliver and invoice a pending order to whoever %s', async (_who, session) => {
    const s = await setup(orderOut(), { session });
    expect(s.find('sales-order-view-deliver').exists()).toBe(false);
  });

  it('says of a pending order that the VAT changed since it was taken', async () => {
    const s = await setup(orderOut({ tax_changed: true }));
    expect(s.find('sales-order-view-tax-changed').text()).toBe('El IVA ha cambiado desde que se tomó el pedido: el total es el de hoy, el que tendrá su factura.');
    expect((await setup()).find('sales-order-view-tax-changed').exists()).toBe(false);
  });

  it('says an invoiced order’s invoice and when it falls due, and offers nothing more', async () => {
    const s = await setup(onCredit({ payment_status: 'due', note: 'Por la tarde' }));
    expect(s.meta().slice(4)).toEqual(['Factura: FACT-2026-000871', 'Cobro: Vence el 9 de enero', 'Nota: Por la tarde']);
    expect(s.find('sales-order-view-deliver').exists()).toBe(false);
  });

  it.each([
    ['paid', 'Cobro: Cobrada'],
    ['overdue', 'Cobro: Vencida el 9 de enero'],
    ['cancelled', 'Cobro: Cancelada'],
  ] as const)('says what Invoicing says today of an invoice on credit that is %s', async (status, said) => {
    const s = await setup(onCredit({ payment_status: status }));
    expect(s.meta().slice(4)).toEqual(['Factura: FACT-2026-000871', said]);
  });

  it('says nothing of the payment to whoever cannot see the invoice', async () => {
    const s = await setup(onCredit({ payment_status: null }));
    expect(s.meta().slice(4)).toEqual(['Factura: FACT-2026-000871']);
  });

  it('says what the price of a saved line priced for a hundred units is for', async () => {
    const screws = lineOut({ id: 'l3', product_id: 'p9', name: 'Tornillo', boxes: 250, unit_price: 350, price_quantity: '100.000', amount: 875 });
    const s = await setup(orderOut({ lines: [screws] }));
    expect(s.line()).toBe('Tornillo 3,50 € / 100 ud | 250 | 8,75 €');
  });

  it('says the breakdown of an invoiced order as its invoice closed it, the surcharge apart, adding up to its total', async () => {
    const hinge = lineOut({ id: 'l4', product_id: 'p8', name: 'Bisagra', boxes: 20, unit_price: 237, surcharge_rate: '5.20', amount: 4740 });
    const rates = [{ rate: '21.00', surcharge_rate: '5.20', base: 4740, tax: 995, surcharge: 246, estimated: false }];
    const s = await setup(onCredit({ lines: [hinge], rates, base_amount: 4740, tax_amount: 1241, total_amount: 5981 }));
    const rows = s.wrapper.findAll('[data-testid="sales-order-breakdown-row"]').map((row) => `${row.find('dt').text()} ${row.find('dd').text()}`.replace(/\s+/g, ' '));
    expect(rows.slice(2)).toEqual(['IVA 21 % 9,95 €', 'Recargo de equivalencia 5,2 % 2,46 €', 'Total 59,81 €']);
  });

  it('says one paid on the spot is paid, and the kilos of a line sold by weight', async () => {
    const loin = lineOut({ id: 'l2', product_id: 'p17', name: 'Lomo de cerdo caja', unit: 'kg', boxes: 2, weighed: true, box_weight: '5.000', kilos: '10.350', unit_price: 810, amount: 8384 });
    const s = await setup(orderOut({ status: 'invoiced', invoice_number: 'FACT-2026-000872', payment: 'cash', payment_status: 'paid', lines: [loin] }));
    expect(s.meta().slice(4)).toEqual(['Factura: FACT-2026-000872', 'Cobro: Cobrada']);
    expect(s.line()).toBe('Lomo de cerdo caja 10,35 kg · 8,10 €/kg | 2 | 83,84 €');
  });
});
