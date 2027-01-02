// The lines of a session (CASH_REGISTER-F11) — or those that fell in none (F17) — in a server-side
// DataTable, newest first, 50 a page: When, Type, Amount with its sign, Method, Concept (a
// sale named by its document, a void «Void of …», a refund «Refund of …», a line by hand its concept) and Who
// recorded it, as the server names them. A line another app recorded (Tips, CASH_REGISTER-F18) says that app as its type.
// They re-run by themselves on a sale, a movement or a close: nothing here refetches.
import { DataTable } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { mountCash } from '../__tests__/mount-cash-register';
import { plain } from '../lib/money';
import type { MovementRow } from '../../../../frontend/generated/operation-types/cash_register';
import SessionLines from './SessionLines.vue';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'cash_register.movement.list';

const line = (key: string, over: Partial<MovementRow> = {}): MovementRow => ({
  key,
  session_id: 's1',
  type: 'sale',
  amount: 300,
  signed_amount: 300,
  method_type: 'cash',
  method_name: 'Cash',
  description: '',
  app: '',
  app_name: '',
  sale_id: 'v1',
  sale_number: '20261014-0007',
  document_number: '',
  document_type: 'ticket',
  gift_total: 0,
  created_at: '2026-10-14T10:05:00Z',
  created_by: 'ana',
  by_platform: false,
  ...over,
});

async function setup(query: Record<string, unknown> = { session_id: 's1' }, locale: 'en' | 'es' = 'en') {
  const m = await mountCash(SessionLines, { props: { query, testid: 'lines', emptyMessage: 'Nothing here.' }, locale });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const cells = (key: string) => rowCells(m.wrapper, key).map(plain);
  return { ...m, table, cells };
}

describe('SessionLines', () => {
  it('follows the session’s lines newest first, 50 a page', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ session_id: 's1', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.table().props()).toMatchObject({ serverSide: true, testid: 'lines', pageSize: 50, loading: true });
  });

  it('names each line: its type, its signed amount, its method, its document and who recorded it', async () => {
    const s = await setup();
    await s.result(OP, {
      rows: [
        line('sale-p1'),
        line('void-p1', { type: 'void', signed_amount: -300, method_type: 'card', method_name: 'Card' }),
        line('refund-r1', { type: 'refund', signed_amount: -150, method_name: 'Bizum', method_type: 'other', document_type: 'invoice' }),
        line('m1', { type: 'out', amount: 500, signed_amount: -500, method_name: '', description: 'Bread supplier', sale_id: null, sale_number: '', created_by: 'Marta Ruiz' }),
      ],
      total: 4,
      limit: 50,
      offset: 0,
    });
    expect(s.cells('sale-p1').slice(1)).toEqual(['Sale', '+€3.00', 'Cash', 'Receipt 20261014-0007', 'ana']);
    expect(s.cells('void-p1').slice(1)).toEqual(['Void', '-€3.00', 'Card', 'Void of Receipt 20261014-0007', 'ana']);
    expect(s.cells('refund-r1').slice(1)).toEqual(['Refund', '-€1.50', 'Bizum', 'Refund of Invoice 20261014-0007', 'ana']);
    expect(s.cells('m1').slice(1)).toEqual(['Cash out', '-€5.00', 'Cash', 'Bread supplier', 'Marta Ruiz']);
    expect(columnHeaders(s.wrapper)).toEqual(['When', 'Type', 'Amount', 'Method', 'Concept', 'Who']);
  });

  it.each([
    ['en', 'Done by the platform'],
    ['es', 'Lo hizo la plataforma'],
  ] as const)('says the platform recorded what no person did, never the mark it signs with (%s)', async (locale, said) => {
    const s = await setup({ session_id: 's1' }, locale);
    const marks = { online: 'system', flow: 'flow_run:0199e7a0-0000-7000-8000-000000000001', copy: 'copy_recovery:0199e7a0-0000-7000-8000-000000000002', unsigned: '' };
    const rows = Object.entries(marks).map(([key, created_by]) => line(key, { created_by, by_platform: true }));
    await s.result(OP, { rows, total: rows.length, limit: 50, offset: 0 });
    expect(rows.map((row) => s.cells(row.key).at(-1))).toEqual(rows.map(() => said));
  });

  it('a line another app recorded says that app as its type, in English and in Spanish', async () => {
    const tip = { type: 'in', amount: 500, signed_amount: 500, method_name: '', description: 'Tip · 20261014-0007', sale_id: null, sale_number: '' } as const;
    for (const [locale, name, said] of [['en', 'Tips', ['Tips', '+€5.00', 'Cash', 'Tip · 20261014-0007', 'ana']], ['es', 'Propinas', ['Propinas', '+5,00 €', 'Efectivo', 'Tip · 20261014-0007', 'ana']]] as const) {
      const s = await setup({ session_id: 's1' }, locale);
      await s.result(OP, { rows: [line('m2', { ...tip, app: 'tip', app_name: name })], total: 1, limit: 50, offset: 0 });
      expect(s.cells('m2').slice(1)).toEqual(said);
    }
  });

  it('on a phone keeps when and the signed amount; the document a line is comes back first as the box widens (F11, F17)', async () => {
    layOutPhone();
    const s = await setup({ unassigned: true });
    await s.result(OP, { rows: [line('sale-p1')], total: 1, limit: 50, offset: 0 });
    expect(columnHeaders(s.wrapper)).toEqual(['When', 'Amount']);
    expect(await openRow(s.wrapper, 'sale-p1')).toEqual({ Type: 'Sale', Method: 'Cash', Concept: 'Receipt 20261014-0007', Who: 'ana' });
    layOutTables(440);
    const wider = await setup({ unassigned: true });
    await wider.result(OP, { rows: [line('sale-p1')], total: 1, limit: 50, offset: 0 });
    expect(columnHeaders(wider.wrapper)).toEqual(['When', 'Amount', 'Concept']);
  });

  it('the unassigned lines are the same table over another query', async () => {
    const s = await setup({ unassigned: true });
    expect(s.params(OP)).toEqual([{ unassigned: true, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    await s.result(OP, { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.find('lines-empty').text()).toContain('Nothing here.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ session_id: 's1' }, 'es');
    // The server says the payment method in the reader's language.
    await s.result(OP, { rows: [line('sale-p1', { method_name: 'Efectivo' })], total: 1, limit: 50, offset: 0 });
    expect(s.cells('sale-p1').slice(1)).toEqual(['Venta', '+3,00 €', 'Efectivo', 'Tique 20261014-0007', 'ana']);
    expect(columnHeaders(s.wrapper).at(-1)).toBe('Quién');
  });
});
