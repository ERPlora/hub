import { DataTable } from '@erplora/ui/components';
import { columnHeaders, listQueryOf, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { errorFrame, flush, mountBase, subId } from '../__tests__/mount-base';
import type { ApprovalOut } from '../../../frontend/generated/operation-types/base';
import ApprovalsList from './ApprovalsList.vue';
import { layOutPhone } from '../../../frontend/testing/table-box';

function approval(fields: Partial<ApprovalOut> = {}): ApprovalOut {
  return {
    id: '0199aaaa-0000-7000-8000-000000000001',
    at: '2026-10-24T09:30:00Z',
    action: 'Void a sale',
    operation_label: 'Void a sale',
    operation: 'sale.sale.void',
    requested_by: 'Eva',
    requested_by_platform: false,
    approved_by: 'Adam',
    way: 'pin',
    used: true,
    used_at: '2026-10-24T09:30:05Z',
    ...fields,
  };
}

/** An answer of `base.approval.list`: a page of `approvals`, the record's `total` and each of its actions. */
function page(approvals: ApprovalOut[], actions = [...new Map(approvals.map((row) => [row.operation, row.operation_label])).entries()]) {
  return { approvals, total: approvals.length, actions: actions.map(([operation, label]) => ({ operation, label })) };
}

async function open(options: Parameters<typeof mountBase>[1] = {}) {
  const m = await mountBase(ApprovalsList, { path: '/employees#approvals', routes: ['/employees'], ...options });
  const call = await m.live();
  return { ...m, call };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('ApprovalsList', () => {
  it('follows the record live, the newest first, 20 at a time', async () => {
    const m = await open({ locale: 'es' });
    expect(m.client.stream.subscriptions('base.approval.list').map((sub) => sub.params)).toEqual([
      { sort: 'at', dir: 'desc', limit: 20, offset: 0 },
    ]);
  });

  it('the server pages, searches, filters and sorts the whole record: a new search starts from its first page', async () => {
    const m = await open();
    await m.result(m.call, 'base.approval.list', { ...page([approval()]), total: 45 });
    const table = m.wrapper.getComponent(DataTable);
    const asked = () => m.client.stream.subscriptions('base.approval.list').at(-1)?.params;
    // DataTable is generic: its props are read as a plain record.
    const props = table.props() as Record<string, unknown>;
    expect([props.serverSide, props.searchable, props.total]).toEqual([true, true, 45]);
    expect(table.find('[data-testid="approvals-search"]').exists()).toBe(true);
    table.vm.$emit('pageChange', 2);
    await flush();
    expect(asked()).toEqual({ sort: 'at', dir: 'desc', limit: 20, offset: 40 });
    table.vm.$emit('sortChange', { sort: 'approved_by', dir: 'asc' });
    table.vm.$emit('update:search', ' eva ');
    table.vm.$emit('update:filters', { way: 'pin' });
    await flush();
    expect(asked()).toEqual({ search: 'eva', way: 'pin', sort: 'approved_by', dir: 'asc', limit: 20, offset: 0 });
  });

  it('lets the server sort by when, who approved it, who, how and whether it was done; never by the action in words', async () => {
    const m = await open();
    const columns = (m.wrapper.getComponent(DataTable).props() as Record<string, unknown>).columns as { key: string; sortable?: boolean }[];
    expect(columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['at', 'approved_by', 'requested_by', 'way', 'used']);
  });

  it('a row per approval: what in words, who approved, who asked, how and whether it was used', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.approval.list', page([approval(), approval({ id: '0199aaaa-0000-7000-8000-000000000002', way: 'badge', used: false, used_at: null })]));
    const rows = m.wrapper.findAll('[data-testid="approvals-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('Void a sale');
    expect(rows[0].text()).not.toContain('sale.sale.void');
    expect(rows[0].text()).toContain('Adam');
    expect(rows[0].text()).toContain('Eva');
    expect(rows[0].text()).toContain('PIN');
    expect(rows[1].text()).toContain('Placa');
    expect(rows[0].find('[data-testid="approvals-used"]').text()).toBe('Hecha');
    expect(rows[1].find('[data-testid="approvals-used"]').text()).toBe('Sin hacer');
  });

  it.each([
    ['en', 'Their role', 'Done'],
    ['es', 'Su rol', 'Hecha'],
  ] as const)('what somebody did by their role names who did it and nobody who approved it (%s)', async (locale, way, state) => {
    const m = await open({ locale });
    await m.result(m.call, 'base.approval.list', page([approval({ requested_by: 'Mario', approved_by: '', way: 'role' })]));
    const row = m.wrapper.get('[data-testid="approvals-row"]');
    expect(row.text()).toContain('Mario');
    expect(row.text()).not.toContain('Adam');
    expect(row.text()).toContain(way);
    expect(row.get('[data-testid="approvals-used"]').text()).toBe(state);
  });

  it('says the platform asked for what no person asked for, never its mark', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.approval.list', page([approval({ requested_by: 'system', requested_by_platform: true })]));
    const row = m.wrapper.get('[data-testid="approvals-row"]').text();
    expect(row).toContain('Lo hizo la plataforma');
    expect(row).not.toContain('system');
  });

  it('is read by its columns: what, when, who approved it, who, how and whether it was done', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.approval.list', page([approval()]));
    expect(columnHeaders(m.wrapper)).toEqual(['Acción', 'Cuándo', 'Autorizado por', 'Quién', 'Con', 'Estado']);
  });

  it('on a phone keeps what was approved and when; who approved it, who asked, how and whether it was done open under it', async () => {
    layOutPhone();
    const m = await open();
    await m.result(m.call, 'base.approval.list', page([approval()]));
    expect(columnHeaders(m.wrapper)).toEqual(['Action', 'When']);
    expect(Object.keys(await openRow(m.wrapper, '0199aaaa-0000-7000-8000-000000000001'))).toEqual(['Approved by', 'Who', 'With', 'State']);
  });

  it('shows each row with its figure and offers each action once, without figures, behind the funnel', async () => {
    const m = await open({ locale: 'es' });
    const line = { operation: 'sale.order.set_line_discount_over_limit', operation_label: 'Descontar una línea por encima del máximo' };
    await m.result(m.call, 'base.approval.list', page([
      approval({ ...line, action: 'Descontar una línea un 50\u00a0%' }),
      approval({ ...line, id: '0199aaaa-0000-7000-8000-000000000002', action: 'Descontar una línea un 30\u00a0%' }),
    ]));
    expect(m.wrapper.findAll('[data-testid="approvals-row"]').map((row) => row.text())).toEqual([
      expect.stringContaining('Descontar una línea un 50\u00a0%'),
      expect.stringContaining('Descontar una línea un 30\u00a0%'),
    ]);
    const props = m.wrapper.getComponent(DataTable).props() as Record<string, unknown>;
    const action = (props.columns as { key: string; filter?: { options?: unknown } }[]).find((c) => c.key === 'action');
    expect(action?.filter?.options).toEqual([
      { value: 'sale.order.set_line_discount_over_limit', label: 'Descontar una línea por encima del máximo' },
    ]);
  });

  it('filters by day, action (every one of the record, not only the page’s), how and whether it was used behind the funnel', async () => {
    const m = await open({ locale: 'es' });
    await m.result(
      m.call,
      'base.approval.list',
      page([approval()], [['sale.sale.void', 'Void a sale'], ['sale.sale.refund', 'Refund a sale']]),
    );
    // DataTable is generic: its props are read as a plain record.
    const props = m.wrapper.getComponent(DataTable).props() as Record<string, unknown>;
    const columns = props.columns as { key: string; filter?: unknown }[];
    expect(columns.filter((c) => c.filter).map((c) => [c.key, c.filter])).toEqual([
      [
        'action',
        {
          type: 'select',
          key: 'operation',
          options: [
            { value: 'sale.sale.refund', label: 'Refund a sale' },
            { value: 'sale.sale.void', label: 'Void a sale' },
          ],
        },
      ],
      ['at', { type: 'daterange' }],
      [
        'way',
        {
          type: 'select',
          options: [
            { value: 'pin', label: 'PIN' },
            { value: 'badge', label: 'Placa' },
            { value: 'role', label: 'Su rol' },
          ],
        },
      ],
      [
        'used',
        {
          type: 'select',
          options: [
            { value: 'true', label: 'Hecha' },
            { value: 'false', label: 'Sin hacer' },
          ],
        },
      ],
    ]);
  });

  it('hands its table the record with the search, the filters and the order on screen, for «Download» (its CSV, the record’s own) and «Analyze»', async () => {
    const m = await open();
    await m.result(m.call, 'base.approval.list', page([approval()]));
    const table = m.wrapper.getComponent(DataTable);
    expect(table.find('[data-testid="approvals-export"]').exists(), 'no button of its own: it is the table’s «Download»').toBe(false);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'base.approval.list', params: { sort: 'at', dir: 'desc' } });
    table.vm.$emit('update:search', ' eva ');
    table.vm.$emit('update:filters', { at_from: '2026-10-01', way: 'pin', used: 'false' });
    await flush();
    expect(listQueryOf(m.wrapper)).toEqual({
      operation: 'base.approval.list',
      params: { search: 'eva', at_from: '2026-10-01', way: 'pin', used: 'false', sort: 'at', dir: 'desc' },
    });
    // DataTable is generic: its props are read as a plain record.
    const props = table.props() as Record<string, unknown>;
    expect([props.search, props.filters]).toEqual([' eva ', { at_from: '2026-10-01', way: 'pin', used: 'false' }]);
  });

  it('names the file after its tab, «Approvals», not after Employees', async () => {
    const m = await open();
    expect((m.wrapper.getComponent(DataTable).props() as Record<string, unknown>).title).toBe('Approvals');
  });

  it('none yet says nothing of the kind was done', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.approval.list', page([]));
    expect(m.wrapper.text()).toContain('Todavía no hay ninguna acción de este tipo en este negocio.');
  });

  it('a search or a filter that keeps nothing says so, not that nothing was ever done', async () => {
    const m = await open({ locale: 'es' });
    m.wrapper.getComponent(DataTable).vm.$emit('update:search', 'nadie');
    await flush();
    await m.result(m.call, 'base.approval.list', page([]));
    expect(m.wrapper.text()).toContain('Ninguna acción coincide con la búsqueda o los filtros.');
    expect(m.wrapper.text()).not.toContain('Todavía no hay ninguna acción');
  });

  it('a record that cannot be read says so with «Retry», never «nobody»', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, 'base.approval.list'), 'internal_error'));
    await flush();
    expect(m.wrapper.text()).toContain('Could not load the record of approvals.');
    expect(m.wrapper.text()).not.toContain('There is no action of this kind');
    expect(m.wrapper.find('[data-testid="approvals-retry"]').exists()).toBe(true);
  });
});
