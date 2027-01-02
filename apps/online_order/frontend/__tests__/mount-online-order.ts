// Test helper of Online orders' pages and components: `mountInShell` with the app's catalogues, an owner who sees and
// regenerates the tables' QR codes, an employee who decides on the tables' orders, the rows the lists answer, and what
// both list pages do alike (their live DataTable).
import { DataTable, EmptyState } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { rowCells } from '@erplora/ui/testing/data-table';
import { expect, it } from 'vitest';
import type { Component } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business } from '../../../../base/frontend/__tests__/business';
import {
  BYE,
  type BusinessMountOptions,
  errorFrame,
  flush,
  mountInShell,
  type MountOptions,
  overBase,
  page,
} from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { TableCodeOut, WaitingOrderOut } from '../../../../frontend/generated/operation-types/online_order';

/** Owner, admin or manager: both permissions of the app (apps.py `role_permissions`), and Tables' to read and add tables. */
export const OWNER: SessionMe = withMenu('online_order', {
  user: { id: '1', label: 'Ana' },
  permissions: ['online_order.view_qr_code', 'online_order.change_qr_code', 'table.view_table', 'table.add_table'],
  menu: [],
  apps: [],
  language: 'en',
});

/** Someone who sees the codes but may not regenerate them. */
export const VIEWER: SessionMe = withMenu('online_order', {
  ...OWNER,
  permissions: ['online_order.view_qr_code', 'table.view_table'],
});

/** Whoever serves the tables: sees the orders waiting and accepts or rejects them, never the QR codes. */
export const STAFF: SessionMe = withMenu('online_order', {
  ...OWNER,
  permissions: ['online_order.view_order', 'online_order.change_order', 'table.view_table'],
});

/** Someone who sees the orders waiting but may not decide on them. */
export const ORDER_VIEWER: SessionMe = withMenu('online_order', {
  ...OWNER,
  permissions: ['online_order.view_order', 'table.view_table'],
});

export function waitingRow(overrides: Partial<WaitingOrderOut> = {}): WaitingOrderOut {
  const number = overrides.number === undefined ? '4' : overrides.number;
  return {
    id: `o${number}`,
    channel: 'dine_in',
    table_id: `t${number}`,
    table: number ? `${number} (Terrace)` : null,
    number,
    zone_name: number ? 'Terrace' : null,
    customer_name: null,
    customer_phone: null,
    pickup_at: null,
    address: null,
    postal_code: null,
    delivery_fee: null,
    lines: [
      { name: 'Croquettes', quantity: '2.000', unit: 'ud', picks: ['Aioli'], notes: 'No salt' },
      { name: 'Menu of the day', quantity: '1.000', unit: 'ud', picks: ['Lentils', '2× Hake'], notes: '' },
    ],
    total: 2950,
    created_at: '2026-11-20T13:05:00Z',
    ...overrides,
  };
}

export function codeRow(overrides: Partial<TableCodeOut> = {}): TableCodeOut {
  const number = overrides.number ?? '4';
  const code = overrides.code === undefined ? `code-${number}` : overrides.code;
  return {
    table_id: `t${number}`,
    table: `${number} (Terrace)`,
    number,
    zone_name: 'Terrace',
    code,
    url: code ? `http://tenant-a.localhost/p/tenant-a/order/${code}` : null,
    issued_at: code ? '2026-11-20T10:30:00Z' : null,
    ...overrides,
  };
}

export async function mountOnlineOrder(component: Component, options: BusinessMountOptions = {}) {
  return mountInShell(component, options, {
    path: '/online_order/qr-codes',
    session: OWNER,
    messages: overBase(en, es),
    // A business in Spain, in euros: the orders' totals are painted in its money.
    business: business(),
  });
}

/** A list of the app: the `testid` of its DataTable and the live operation it reads. */
export interface ListOf {
  testid: string;
  op: OpName;
}

/** A list page of the app mounted with its stream open: its DataTable, a prop of it, the text of each cell of a row
 *  (`<testid>-row`) and the rows of `op` shown in one window. */
export async function mountListPage<Row>(component: Component, { testid, op }: ListOf, options: MountOptions = {}) {
  const m = await mountOnlineOrder(component, options);
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (i: number) => rowCells(m.wrapper, m.wrapper.findAll(`[data-testid="${testid}-row"]`)[i].attributes('data-id') ?? '');
  const show = (rows: Row[]) => m.result(op, page(rows, rows.length, 100, 0));
  const emptySays = async () => {
    await show([]);
    const empty = m.wrapper.findComponent(EmptyState);
    return [empty.props('heading'), empty.props('message')];
  };
  return { ...m, table, prop, cells, show, emptySays };
}

type ListPage<Row> = Awaited<ReturnType<typeof mountListPage<Row>>>;

/** A list page follows its stream as every live list does: it says «Reconnecting…» while the stream recovers and keeps
 *  what it painted, and a list that does not load says why and is read again from the start on «Retry». */
export function itFollowsTheListLive<Row>(
  setup: () => Promise<ListPage<Row>>,
  { op, testid, rows, firstCell }: ListOf & { rows: Row[]; firstCell: string },
): void {
  it('says it is reconnecting while the stream recovers, and keeps what it painted', async () => {
    const s = await setup();
    await s.show(rows);
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.find(`${testid}-reconnecting`).text()).toBe('Reconnecting…');
    expect(s.cells(0)[0]).toBe(firstCell);
  });

  it('a list that does not load says why and retries', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(op), 'base.unavailable'));
    await flush();
    expect(s.prop('error')).toBe('msg base.unavailable');
    const streams = s.net.streams.length;
    s.table().vm.$emit('retry');
    await flush();
    await s.reopen();
    expect(s.net.streams.length).toBeGreaterThan(streams);
    expect(s.params(op)).toEqual([{ limit: 100, offset: 0 }]);
    await s.show(rows);
    expect(s.prop('error')).toBeUndefined();
    expect(s.cells(0)[0]).toBe(firstCell);
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
