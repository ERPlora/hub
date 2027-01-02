// «Purchases» on the card (CUSTOMER-F23): a server-side table of the card's sales — Date, Amount and Status («Paid»,
// «Voided» or «Refund») —, newest first, a page at a time, sortable by each column and filtered by status behind the
// table's funnel; «No purchases.» when there are none. Each amount in the currency its sale was paid in, with the
// decimals the server counts (customer-business-currency); one without a currency of its own, in the business's.
import { DataTable, EmptyState, formatDateTime, StatusPill } from '@erplora/ui/components';
import { columnHeaders, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { pageOf } from '../__tests__/fixtures';
import { business, errorFrame, flush, type MountOptions, mountCustomer, POLISH, subId } from '../__tests__/mount-customer';
import type { PurchaseRow } from '../../../../frontend/generated/operation-types/customer';
import PurchaseHistory from './PurchaseHistory.vue';

const purchase = (id: string, status: PurchaseRow['status'], amount: number): PurchaseRow => ({
  id,
  customer_id: 'c1',
  sale_id: `s-${id}`,
  amount,
  currency: 'EUR',
  currency_decimals: 2,
  status,
  recorded_at: '2026-10-01T10:00:00Z',
  voided_at: null,
  void_reason: '',
});
const LIST = 'customer.purchase.list';
const FIRST = { customer_id: 'c1', sort: 'recorded_at', descending: true, limit: 50, offset: 0 };

async function setup(options: MountOptions = {}) {
  const m = await mountCustomer(PurchaseHistory, { props: { customerId: 'c1' }, ...options });
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const amounts = (...ids: string[]) => ids.map((id) => rowCells(m.wrapper, id)[1].replace(/\s/g, ' '));
  return { ...m, call, table, prop, amounts };
}

describe('PurchaseHistory: the currency of each sale (customer-business-currency)', () => {
  it('in Poland a sale is in złoty; one paid in euros before keeps its euros; the yen has no decimals', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(s.call, 'base.business.get', business(POLISH));
    await s.result(
      s.call,
      LIST,
      pageOf([
        { ...purchase('p1', 'confirmed', 2550), currency: 'PLN', currency_decimals: 2 },
        purchase('p2', 'confirmed', 1000),
        { ...purchase('p3', 'confirmed', 2550), currency: 'JPY', currency_decimals: 0 },
      ]),
    );
    expect(s.amounts('p1', 'p2', 'p3')).toEqual(['25,50 zł', '10,00 €', '2.550 ¥']);
  });

  it('a sale without a currency of its own is in the business\'s, and a dash until it answers', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([{ ...purchase('p1', 'confirmed', 2550), currency: '', currency_decimals: null }]));
    expect(s.amounts('p1')).toEqual(['—']);
    await s.result(s.call, 'base.business.get', business(POLISH));
    expect(s.amounts('p1')).toEqual(['zł 25.50']);
  });

  it('an amount of four figures groups its thousands, a refund too, in both languages', async () => {
    const rows = pageOf([purchase('p1', 'confirmed', 123456), purchase('p2', 'refunded', -123456)]);
    const es = await setup({ locale: 'es' });
    await es.result(es.call, LIST, rows);
    expect(es.amounts('p1', 'p2')).toEqual(['1.234,56 €', '-1.234,56 €']);
    es.wrapper.unmount();

    const en = await setup();
    await en.result(en.call, LIST, rows);
    expect(en.amounts('p1', 'p2')).toEqual(['€1,234.56', '-€1,234.56']);
  });
});

describe('PurchaseHistory', () => {
  it('lists the card\'s purchases from the server, newest first, a page at a time, under «Purchases»', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([FIRST]);
    expect([s.prop('title'), s.prop('serverSide'), s.prop('loading')]).toEqual(['Purchases', true, true]);
    await s.result(s.call, LIST, { ...pageOf([purchase('p1', 'confirmed', 1)]), total: 120 });
    expect([s.prop('total'), s.prop('sort'), s.prop('sortDir')]).toEqual([120, 'recorded_at', 'desc']);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params(LIST)).toEqual([{ ...FIRST, offset: 50 }]);
  });

  it('paints the Date, Amount and Status of each sale', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([purchase('p1', 'confirmed', 2550), purchase('p2', 'voided', 1000)]));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Date', 'Amount', 'Status']);
    expect(rowCells(s.wrapper, 'p1')).toEqual([formatDateTime('2026-10-01T10:00:00Z', 'en'), '€25.50', 'Paid']);
    expect(s.wrapper.findAllComponents(StatusPill).map((p) => [p.props('label'), p.props('tone')])).toEqual([
      ['Paid', 'success'],
      ['Voided', 'neutral'],
    ]);
  });

  it('on a phone the three columns stay in the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.result(s.call, LIST, pageOf([purchase('p1', 'confirmed', 2550)]));
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Amount', 'Status']);
  });

  it('a refund is a line of its own, its amount negative, marked «Refund» (CUSTOMER-F22)', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([purchase('p3', 'refunded', -1210)]));
    expect(s.amounts('p3')).toEqual(['-€12.10']);
    expect(s.wrapper.findAllComponents(StatusPill).map((p) => [p.props('label'), p.props('tone')])).toEqual([['Refund', 'warning']]);
    const status = s.prop<Array<{ key: string; filter?: { options?: Array<{ label: string }> } }>>('columns').find((c) => c.key === 'status');
    expect(status?.filter?.options?.map((o) => o.label)).toEqual(['Paid', 'Voided', 'Refund']);
  });

  it('filters by status on the server, from the first page; clearing it drops it', async () => {
    const s = await setup();
    s.table().vm.$emit('pageChange', 1);
    s.table().vm.$emit('filtersChange', { status: 'voided' });
    await flush();
    expect(s.params(LIST)).toEqual([{ ...FIRST, status: 'voided' }]);
    s.table().vm.$emit('filtersChange', {});
    await flush();
    expect(s.params(LIST)).toEqual([FIRST]);
  });

  it('sorts on the server by the date, the amount or the status', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([purchase('p1', 'confirmed', 1)]));
    expect(s.prop<Array<{ key: string; sortable?: boolean }>>('columns').filter((c) => c.sortable).map((c) => c.key)).toEqual([
      'recorded_at',
      'amount',
      'status',
    ]);
    s.table().vm.$emit('sortChange', { sort: 'amount', dir: 'asc' });
    await flush();
    expect(s.params(LIST)).toEqual([{ ...FIRST, sort: 'amount', descending: false }]);
  });

  it('on a phone the rows grow at the end of the scroll, never asking for more than 100 at once', async () => {
    const s = await setup();
    await s.result(s.call, LIST, { ...pageOf([purchase('p1', 'confirmed', 1)]), total: 300 });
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

  it('says «No purchases.»; a failed load says so, and why', async () => {
    const s = await setup();
    await s.result(s.call, LIST, pageOf([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No purchases.');
    s.call.push(errorFrame(subId(s.client, LIST), 'boom'));
    await flush();
    const box = s.wrapper.find('.data-table__error');
    expect(box.text().startsWith('The purchases could not be loaded')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(s.call, LIST, pageOf([purchase('p1', 'confirmed', 1)]));
    expect(s.prop('title')).toBe('Compras');
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Fecha', 'Importe', 'Estado']);
    expect(s.wrapper.findComponent(StatusPill).props('label')).toBe('Cobrada');
  });
});
