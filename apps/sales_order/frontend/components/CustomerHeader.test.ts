import { describe, expect, it } from 'vitest';

import { customerRow, flush, mountSalesOrder } from '../__tests__/mount-sales-order';
import CustomerHeader from './CustomerHeader.vue';

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'es') {
  const m = await mountSalesOrder(CustomerHeader, { props: { customer: customerRow(), priceList: 'Tarifa Hostelería', ...props }, locale });
  await m.live();
  await flush();
  const said = (testid: string) => m.find(testid).text().replace(/\s+/g, ' ');
  return { ...m, said };
}

describe('CustomerHeader (SALES_ORDER-F01)', () => {
  it('names the customer with their tax ID, their price list and what they owe', async () => {
    const s = await setup();
    expect(s.said('sales-order-customer-name')).toBe('Bar La Plaza');
    expect(s.wrapper.findAll('[data-testid="sales-order-customer-chip"]').map((chip) => chip.text().replace(/\s+/g, ' '))).toEqual([
      'B46123451',
      'Tarifa Hostelería',
      'Pendiente 1.054,93 €',
    ]);
    expect(s.find('sales-order-customer-overdue').exists()).toBe(false);
  });

  it('warns of the overdue invoices, how many and how much', async () => {
    const s = await setup({ customer: customerRow({ owed: 43187, overdue: 29063, overdue_count: 2 }) });
    expect(s.said('sales-order-customer-overdue')).toContain('2 facturas vencidas · 290,63 €');
  });

  it('says nothing of the debt to whoever does not see invoices, nor of a price list it does not have', async () => {
    const s = await setup({ customer: customerRow({ owed: null, overdue: null, overdue_count: null }), priceList: null });
    expect(s.wrapper.findAll('[data-testid="sales-order-customer-chip"]').map((chip) => chip.text())).toEqual(['B46123451']);
  });

  it('changes the customer with an icon button named for whoever does not see it', async () => {
    const s = await setup({}, 'en');
    const change = s.find('sales-order-change-customer');
    expect([change.attributes('aria-label'), change.attributes('title'), change.text()]).toEqual(['Change customer', 'Change customer', '']);
    await change.trigger('click');
    expect(s.wrapper.emitted('change')).toHaveLength(1);
  });

  it('keeps the customer of a pending order being changed', async () => {
    const s = await setup({ canChange: false });
    expect([s.said('sales-order-customer-name'), s.find('sales-order-change-customer').exists()]).toEqual(['Bar La Plaza', false]);
  });
});
