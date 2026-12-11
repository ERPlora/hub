import { DataTable, EmptyState } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { customerRow, flush, mountSalesOrder, page } from '../__tests__/mount-sales-order';
import CustomerPicker from './CustomerPicker.vue';

const PLAZA = customerRow();
const CENTRAL = customerRow({ id: 'c5', name: 'Cafetería Central', city: 'Castellón de la Plana', owed: 43187, overdue: 29063, overdue_count: 2, last_order_at: '2026-12-10T09:00:00Z' });
const NUEVO = customerRow({ id: 'c8', name: 'Bar Nuevo Mercado', city: 'Benidorm', owed: 0, last_order_at: null });

async function setup(rows = [PLAZA, CENTRAL, NUEVO], recent = [CENTRAL, PLAZA]) {
  const m = await mountSalesOrder(CustomerPicker, { locale: 'es' });
  await m.live();
  await m.result('sales_order.order.customers', { ...page(rows), recent });
  const table = () => m.wrapper.findComponent(DataTable);
  const said = (testid: string) =>
    m.wrapper.findAll(`[data-testid="${testid}"]`).map((cell) => (cell.findAll('strong, span').length ? cell.findAll('strong, span').map((part) => part.text()).join(' ') : cell.text()).replace(/\s+/g, ' '));
  return { ...m, table, said };
}

describe('CustomerPicker (SALES_ORDER-F01)', () => {
  it('lists the customers with their town, their last order and what they owe, the overdue part in red', async () => {
    const s = await setup();
    expect(s.said('sales-order-customer-cell')).toEqual(['Bar La Plaza Valencia', 'Cafetería Central Castellón de la Plana', 'Bar Nuevo Mercado Benidorm']);
    expect(s.said('sales-order-customer-owed')).toEqual(['1.054,93 €', '431,87 € Vencido 290,63 €', '—']);
    expect(s.said('sales-order-customer-last')).toEqual(['3 dic', '10 dic', '—']);
  });

  it('offers the recent customers first, and chooses one with a tap', async () => {
    const s = await setup();
    expect(s.said('sales-order-recent')).toEqual(['Cafetería Central', 'Bar La Plaza']);
    await s.find('sales-order-recent').trigger('click');
    s.table().vm.$emit('row-click', NUEVO);
    expect(s.wrapper.emitted('choose')).toEqual([[CENTRAL], [NUEVO]]);
  });

  it('searches by name or tax ID on the server, and says when nobody matches', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'faro');
    await flush();
    await s.reopen();
    expect(s.params('sales_order.order.customers').at(-1)).toMatchObject({ search: 'faro' });
    await s.result('sales_order.order.customers', { ...page([]), recent: [] }, { search: 'faro' });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Ningún cliente coincide con «faro»');
  });

  it('says how to start when there are no customers', async () => {
    const s = await setup([], []);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Todavía no hay clientes');
  });
});
