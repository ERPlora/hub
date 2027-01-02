// Transferring a check to a table its reservations paint Reserved asks whose party it is before moving it, as
// seating there does (TABLE-F15, TABLE-F28).
import { describe, expect, it, vi } from 'vitest';

import { click, flush, mountTable, page } from '../__tests__/mount-table';
import { occupied, reservedByTwo, SETTINGS, tableRow, zoneRow } from '../__tests__/tables';
import FloorCanvas from '../components/FloorCanvas.vue';
import TableSheet from '../components/TableSheet.vue';
import type { TableOut } from '../../../../frontend/generated/operation-types/table';
import FloorPlanPage from './FloorPlanPage.vue';

vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));

const BUSY = occupied({ id: 't4', number: '4' });
const RESERVED = reservedByTwo({ id: 't1', number: '1' });

async function transferringTo(target: TableOut, locale: 'en' | 'es' = 'en', mode: 'transfer' | 'merge' = 'transfer') {
  const m = await mountTable(FloorPlanPage, { path: '/table/floor-plan', locale });
  await m.live();
  await m.result('table.settings.get', SETTINGS);
  await m.result('table.zone.list', page([zoneRow({ id: 'z1' })]));
  await flush();
  await m.reopen();
  await m.result('table.table.list', page([target, BUSY], 2, 100));
  m.wrapper.findComponent(TableSheet).vm.$emit('pick', { mode, table: BUSY, check: BUSY.checks[0] });
  await flush();
  m.wrapper.findComponent(FloorCanvas).vm.$emit('select', target);
  await flush();
  const party = (name: string) => m.inDoc(`table-party-${name}`);
  const picking = () => m.wrapper.find('[data-testid="table-floor-pick"]').exists();
  const asked = () => m.sent().map((call) => [call.path, call.body]);
  return { ...m, party, picking, asked };
}

const TRANSFER = '/api/table/sessions/transfer';

describe('FloorPlanPage: whose party a check transferred to a Reserved table is', () => {
  it('asks before moving anything, in a window named after the table', async () => {
    const s = await transferringTo(RESERVED);
    expect(s.asked()).toEqual([]);
    expect(s.party('question')?.textContent).toContain('Whose party is it?');
    expect(s.party('r-ana')?.textContent).toContain('Ana · 7:00 PM · 2 pax');
    expect(s.party('r-bea')?.textContent).toContain('Bea · 9:00 PM · 4 pax');
    expect(s.inDoc('table-party')?.getAttribute('aria-label')).toBe('Table 1');
  });

  it('asks it in Spanish too', async () => {
    const s = await transferringTo(RESERVED, 'es');
    expect(s.party('question')?.textContent).toContain('¿De quién es el grupo?');
    expect(s.party('walk-in')?.textContent).toContain('Sin reserva');
  });

  it('a reservation picked moves the check for it and ends the transfer', async () => {
    const s = await transferringTo(RESERVED);
    s.answer(200, { id: 's9' });
    await click(s.party('r-bea'));
    expect(s.asked()).toEqual([[TRANSFER, { id: 's1', to_table_id: 't1', reservation_id: 'r-bea' }]]);
    expect(s.picking()).toBe(false);
  });

  it('«No reservation» moves it as a walk-in', async () => {
    const s = await transferringTo(RESERVED);
    s.answer(200, { id: 's9' });
    await click(s.party('walk-in'));
    expect(s.asked()).toEqual([[TRANSFER, { id: 's1', to_table_id: 't1', walk_in: true }]]);
  });

  it('a refusal closes the question and stays on the plan in the words of the server, to pick another table', async () => {
    const s = await transferringTo(RESERVED);
    s.answer(409, { error: { code: 'table.table_not_available', message: 'Table out of service.' } });
    await click(s.party('r-ana'));
    expect(s.wrapper.find('[data-testid="table-floor-error"]').text()).toContain('Table out of service.');
    expect(s.picking()).toBe(true);
  });

  it('closing the question moves nothing and the plan still waits for a table', async () => {
    const s = await transferringTo(RESERVED);
    await click(s.party('close'));
    expect(s.asked()).toEqual([]);
    expect(s.picking()).toBe(true);
  });

  it('a table no reservation paints takes the check at once', async () => {
    const s = await transferringTo(tableRow({ id: 't1', number: '1', status: 'reserved' }));
    expect(s.asked()).toEqual([[TRANSFER, { id: 's1', to_table_id: 't1' }]]);
  });

  it('merging into a table whose reservations still wait asks nothing: nobody new sits there', async () => {
    const waiting = occupied({ id: 't1', number: '1', reservations: RESERVED.reservations });
    const s = await transferringTo(waiting, 'en', 'merge');
    expect(s.party('question')).toBeNull();
    expect(s.asked()).toEqual([['/api/table/sessions/merge', { id: 's1', into_table_id: 't1' }]]);
  });
});
