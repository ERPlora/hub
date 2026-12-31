import { DataTable } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { business, errorFrame, flush, mountBase, OWNER, POLISH, subId } from '../__tests__/mount-base';
import { bringTheConnectionBack, dropTheConnection, reconnectingNotice, tableLoads } from '../__tests__/offline-screen';
import HomeActivity from './HomeActivity.vue';
import { layOutPhone } from '../../../frontend/testing/table-box';

const WITH_SALES: SessionMe = { ...OWNER, permissions: [...OWNER.permissions, 'sale.view'], apps: [{ label: 'sale', state: 'on' }] };

function sale(id: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    number: `T-${id}`,
    business_day: '2026-10-22',
    created_at: '2026-10-22T09:30:00+02:00',
    status: 'completed',
    document_type: 'simplified',
    customer_id: null,
    customer_name: 'Ana',
    payment_method_name: 'Efectivo',
    payment_methods: ['Efectivo'],
    staff_id: null,
    total: 1250,
    tax_total: 217,
    refunded_total: 0,
    refundable_total: 1250,
    sessions_to_return: 0,
    has_refunds: false,
    invoice_status: 'issued',
    documents_pending: false,
    ...fields,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('HomeActivity', () => {
  it('follows the last 100 sales, newest first, while Sales is on', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES });
    await m.live();
    expect(m.client.stream.subscriptions('sale.sale.list').map((sub) => sub.params)).toEqual([
      { limit: 100, offset: 0, sort: 'created_at', dir: 'desc' },
    ]);
  });

  it('pages 15 sales at a time and offers that size among its choices, never a blank chooser', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES });
    const { pageSize, pageSizeOptions } = m.wrapper.findComponent(DataTable).props() as {
      pageSize: number;
      pageSizeOptions: number[];
    };
    expect(pageSize).toBe(15);
    expect(pageSizeOptions).toContain(pageSize);
  });

  it('paints date, sale, customer, method, amount in euros and the status in the history’s words', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES, locale: 'es' });
    const call = await m.live();
    await m.result(call, 'base.business.get', business());
    await m.result(call, 'sale.sale.list', {
      rows: [sale('1'), sale('2', { status: 'voided', total: 500 }), sale('3', { status: 'parked' })],
      total: 3,
      limit: 100,
      offset: 0,
    });
    const rows = m.wrapper.findAll('[data-testid="home-activity-row"]');
    expect(rows).toHaveLength(3);
    expect(rows[0].text()).toContain('T-1');
    expect(rows[0].text()).toContain('Ana');
    expect(rows[0].text()).toContain('Efectivo');
    expect(rows[0].text()).toContain('12,50 €');
    expect(m.wrapper.findAll('[data-testid="home-activity-status"]').map((pill) => [pill.text(), pill.attributes('data-tone')])).toEqual([
      ['Completada', 'success'],
      ['Anulada', 'danger'],
      ['Otro', 'neutral'],
    ]);
  });

  it('on a phone keeps the date and the amount; the sale, the customer, the method and the status open under it', async () => {
    layOutPhone();
    const m = await mountBase(HomeActivity, { session: WITH_SALES });
    const call = await m.live();
    await m.result(call, 'sale.sale.list', { rows: [sale('1')], total: 1, limit: 100, offset: 0 });
    expect(columnHeaders(m.wrapper)).toEqual(['Date', 'Amount']);
    expect(Object.keys(await openRow(m.wrapper, '1'))).toEqual(['Sale', 'Customer', 'Method', 'Status']);
  });

  it("writes each sale's amount in the business's currency: zł in a Polish business, a dash until it answers (hub#947)", async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES, locale: 'es' });
    const call = await m.live();
    await m.result(call, 'sale.sale.list', { rows: [sale('1')], total: 1, limit: 100, offset: 0 });
    const amount = () => rowCells(m.wrapper, '1')[4];
    expect(amount()).toBe('—');
    expect(m.wrapper.get('[data-testid="home-activity-row"]').text()).not.toContain('€');
    await m.result(call, 'base.business.get', business(POLISH));
    // The table's text reads a no-break space as any other.
    expect(amount()).toBe('12,50 zł');
    expect(m.wrapper.get('[data-testid="home-activity-row"]').text()).not.toContain('€');
  });

  it('filters by method and by status behind the funnel, with the methods of the sales on screen', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES, locale: 'es' });
    const call = await m.live();
    await m.result(call, 'sale.sale.list', {
      rows: [sale('1'), sale('2', { payment_method_name: 'Tarjeta', payment_methods: ['Tarjeta'] }), sale('3')],
      total: 3,
      limit: 100,
      offset: 0,
    });
    // DataTable is generic: its props are read as a plain record.
    const props = m.wrapper.getComponent(DataTable).props() as Record<string, unknown>;
    type Filter = { type: string; options?: { value: string; label: string }[] };
    const columns = props.columns as { key: string; filter?: Filter }[];
    expect(columns.filter((c) => c.filter).map((c) => [c.key, c.filter?.type, c.filter?.options])).toEqual([
      ['payment_method_name', 'select', [{ value: 'Efectivo', label: 'Efectivo' }, { value: 'Tarjeta', label: 'Tarjeta' }]],
      [
        'status',
        'select',
        [
          { value: 'completed', label: 'Completada' },
          { value: 'voided', label: 'Anulada' },
          { value: 'refunded', label: 'Devuelta' },
        ],
      ],
    ]);
  });

  it('finds a sale paid with several methods by any of them, and offers each method once', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES, locale: 'es' });
    const call = await m.live();
    const split = { payment_method_name: 'Efectivo + Tarjeta', payment_methods: ['Efectivo', 'Tarjeta'] };
    await m.result(call, 'sale.sale.list', {
      rows: [sale('1'), sale('2', { payment_method_name: 'Tarjeta', payment_methods: ['Tarjeta'] }), sale('3', split)],
      total: 3,
      limit: 100,
      offset: 0,
    });
    const props = m.wrapper.getComponent(DataTable).props() as Record<string, unknown>;
    const method = (props.columns as { key: string; filter?: { options?: { value: string }[] } }[]).find((c) => c.key === 'payment_method_name');
    expect(method?.filter?.options?.map((option) => option.value)).toEqual(['Efectivo', 'Tarjeta']);
    async function shownPaidWith(value: string): Promise<string[]> {
      (document.querySelector('[data-testid="home-activity-filters-toggle"]') as HTMLElement).click();
      await flush();
      const select = document.querySelector('[data-testid="home-activity-filter-payment_methods"]') as HTMLElement;
      select.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
      await flush();
      (document.querySelector('[data-testid="home-activity-filters-apply"]') as HTMLElement).click();
      await flush();
      return [...document.querySelectorAll('[data-testid="home-activity-row"]')].map((row) => row.getAttribute('data-id') ?? '');
    }
    expect(await shownPaidWith('Tarjeta')).toEqual(['2', '3']);
    expect(await shownPaidWith('Efectivo')).toEqual(['1', '3']);
  });

  it('without Sales on, asks nothing and shows the empty table', async () => {
    const m = await mountBase(HomeActivity, { session: { ...OWNER, apps: [{ label: 'sale', state: 'off' }] } });
    await flush();
    expect(m.client.stream.subscriptions('sale.sale.list')).toEqual([]);
    expect(m.wrapper.findAll('[data-testid="home-activity-row"]')).toHaveLength(0);
    expect(m.wrapper.find('[data-testid="home-activity-error"]').exists()).toBe(false);
  });

  it('a failed read says so with «Retry», never as «no sales»', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES, locale: 'es' });
    const call = await m.live();
    call.push(errorFrame(subId(m.client, 'sale.sale.list'), 'internal'));
    await flush();
    const error = m.wrapper.get('[data-testid="home-activity-error"]');
    expect(error.text()).toContain('No se han podido cargar las últimas ventas');
    expect(error.find('[data-testid="home-activity-retry"]').exists()).toBe(true);
  });

  it('without the connection before the sales arrive, it says «Reconnecting…» and keeps loading (hub#5499)', async () => {
    const m = await mountBase(HomeActivity, { session: WITH_SALES, locale: 'es' });
    await m.live();
    await dropTheConnection(m);
    expect(reconnectingNotice(m).text()).toBe('Reconectando…');
    expect(tableLoads(m.wrapper)).toBe(true);

    await m.result(await bringTheConnectionBack(m), 'sale.sale.list', { rows: [sale('1')], total: 1, limit: 100, offset: 0 });
    expect(reconnectingNotice(m).exists()).toBe(false);
    expect(tableLoads(m.wrapper)).toBe(false);
  });
});
