// The counts of a session (CASH_REGISTER-F06, F11; the old detail's «Counts» table): newest first, 50 a
// page — When, Count type, Total counted, Notes. They re-run by themselves on a count.
import { DataTable } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { PHONE_TABLE_PX, tableBox } from '../../../../frontend/testing/table-box';
import { mountCash } from '../__tests__/mount-cash-register';
import { plain } from '../lib/money';
import SessionCounts from './SessionCounts.vue';

const OP = 'cash_register.count.list';
const CLOSING = { id: 'c1', session_id: 's1', type: 'closing', total: 10015, denominations: {}, notes: 'evening', counted_at: '2026-10-14T20:00:00Z', counted_by: 'ana' };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountCash(SessionCounts, { props: { sessionId: 's1' }, locale });
  await m.live();
  const cells = (id: string) => rowCells(m.wrapper, id).map(plain);
  return { ...m, cells };
}

describe('SessionCounts', () => {
  it('follows the session’s counts newest first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ session_id: 's1', sort: 'counted_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.wrapper.findComponent(DataTable as unknown as Component).props()).toMatchObject({ serverSide: true, pageSize: 50 });
  });

  it('paints the type, the total as money and the notes; empty says so', async () => {
    const s = await setup();
    await s.result(OP, { rows: [CLOSING], total: 1, limit: 50, offset: 0 });
    expect(s.cells('c1').slice(1)).toEqual(['Closing', '€100.15', 'evening']);
    await s.result(OP, { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.find('cash-register-session-counts-empty').text()).toContain('No counts in this session.');
  });

  it('on a phone keeps when and the total counted; the type and the notes wait under the row', async () => {
    tableBox(PHONE_TABLE_PX);
    const s = await setup();
    await s.result(OP, { rows: [CLOSING], total: 1, limit: 50, offset: 0 });
    expect(columnHeaders(s.wrapper)).toEqual(['When', 'Total counted']);
    expect(await openRow(s.wrapper, 'c1')).toEqual({ 'Count type': 'Closing', Notes: 'evening' });
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.result(OP, { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.find('cash-register-session-counts-empty').text()).toContain('Sin arqueos en esta sesión.');
  });
});
