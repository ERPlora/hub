// «Linked orders» on the card (CUSTOMER-F19): a server-side table of the orders the till linked to this customer, the
// latest first, a page at a time: the Order as Sales names it (never by its id, not even in a tooltip) and when it was
// Linked; live.
import { DataTable, EmptyState, formatDateTime } from '@erplora/ui/components';
import { columnHeaders, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { pageOf } from '../__tests__/fixtures';
import { errorFrame, flush, type MountOptions, mountCustomer, subId } from '../__tests__/mount-customer';
import LinkedOrders from './LinkedOrders.vue';

const LIST = 'customer.order.list';
const ID = '0192aaaa-bbbb-7ccc-8ddd-eeeeffff0001';
const order = { order_id: ID, customer_id: 'c1', linked_at: '2026-10-03T09:00:00Z', name: 'Table 4 · 20261003-0001' };

/** What a person reads of the table, its tooltips and spoken labels included. */
function readable(table: { text(): string; findAll(selector: string): Array<{ attributes(name: string): string | undefined }> }): string {
  const said = table.findAll('[title], [aria-label]').flatMap((e) => [e.attributes('title') ?? '', e.attributes('aria-label') ?? '']);
  return [table.text(), ...said].join('\n');
}

async function setup(options: MountOptions = {}) {
  const m = await mountCustomer(LinkedOrders, { props: { customerId: 'c1' }, ...options });
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...m, call, table, prop };
}

describe('LinkedOrders', () => {
  it('lists the card\'s orders from the server, the latest first, a page at a time, under «Linked orders»', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([{ customer_id: 'c1', limit: 50, offset: 0 }]);
    expect([s.prop('title'), s.prop('serverSide')]).toEqual(['Linked orders', true]);
    await s.result(s.call, LIST, { ...pageOf([order]), total: 80 });
    expect(s.prop('total')).toBe(80);
    expect(s.prop<Array<{ sortable?: boolean }>>('columns').some((c) => c.sortable)).toBe(false);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params(LIST)).toEqual([{ customer_id: 'c1', limit: 50, offset: 50 }]);
  });

  it('paints each order as Sales names it and when it was linked, its id nowhere on the table', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([order]));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Order', 'Linked']);
    expect(rowCells(s.wrapper, ID)).toEqual(['Table 4 · 20261003-0001', formatDateTime('2026-10-03T09:00:00Z', 'en')]);
    expect(readable(s.table())).not.toMatch(/ffff0001|eeeeffff/);
  });

  it('an order the reader may not read in Sales says «—», never its id', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([{ ...order, name: null }]));
    expect(rowCells(s.wrapper, ID)[0]).toBe('—');
    expect(readable(s.table())).not.toMatch(/ffff0001|eeeeffff/);
  });

  it('on a phone both columns stay in the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.result(s.call, LIST, pageOf([order]));
    expect(columnHeaders(s.wrapper)).toEqual(['Order', 'Linked']);
  });

  it('on a phone the rows grow at the end of the scroll, never asking for more than 100 at once', async () => {
    const s = await setup();
    await s.result(s.call, LIST, { ...pageOf([order]), total: 300 });
    for (let i = 0; i < 2; i++) {
      s.table().vm.$emit('loadMore');
      await flush();
    }
    const windows = s.params(LIST) as { limit: number; offset: number }[];
    expect(windows.map((w) => [w.offset, w.limit]).sort((a, b) => a[0] - b[0])).toEqual([
      [0, 100],
      [100, 50],
    ]);
  });

  it('says «No linked orders.»; a failed load says so, and why', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No linked orders.');
    s.call.push(errorFrame(subId(s.client, LIST), 'boom'));
    await flush();
    const box = s.wrapper.find('.data-table__error');
    expect(box.text().startsWith('The orders could not be loaded')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(s.call, LIST, pageOf([order]));
    expect(s.prop('title')).toBe('Pedidos enlazados');
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Pedido', 'Enlazado']);
    expect(rowCells(s.wrapper, ID)[0]).toBe('Table 4 · 20261003-0001');
  });
});
