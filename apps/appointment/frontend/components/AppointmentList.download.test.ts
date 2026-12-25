// The agenda's «List» hands its table the query of the appointments it shows (BASE-F138): «Download» reads the day's
// (or the week's) appointments with the status the agenda filters by and the search typed in the table, the status in
// the words of the screen. Without a query (the bookings to confirm) the table offers no download.
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { mountAppointment, settle } from '../__tests__/mount-appointment';
import AppointmentList from './AppointmentList.vue';

const OP = 'appointment.appointment.list';
const DAY = { date_from: '2026-10-19', date_to: '2026-10-19', sort: 'start', status: 'confirmed' };

async function setup(listQuery?: { operation: string; params: Record<string, unknown> }) {
  const exportList = vi.fn(async () => {});
  const m = await mountAppointment(AppointmentList, {
    props: { rows: [], now: new Date('2026-10-19T12:00:00+02:00'), canAdd: true, canDelete: true, listQuery },
    provide: provideListTools({ exportList }),
  });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

describe('AppointmentList: the query of the list', () => {
  it('offers to download the appointments it shows, with the search typed in the table and the status in words', async () => {
    const s = await setup({ operation: OP, params: DAY });
    s.table().vm.$emit('update:search', ' lucía ');
    await settle();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { ...DAY, search: 'lucía' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: OP, params });
    const request = await downloadList(s.wrapper, 'pdf');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: OP, params, format: 'pdf' });
    expect(request.columns.find((column) => column.label === 'Status')?.key).toBe('status_label');
  });

  it('says the status and the days the agenda’s own bar filters by, as the bar shows them', async () => {
    const s = await setup({ operation: OP, params: { ...DAY, date_to: '2026-10-25' } });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Status: Confirmed', 'Date: Oct 19 – 25, 2026']);
    const everyStatus = await setup({ operation: OP, params: { ...DAY, status: undefined } });
    expect(filtersSaid(await downloadList(everyStatus.wrapper, 'pdf'))).toEqual(['Date: Oct 19, 2026']);
  });

  it('without a query of its own, offers no download', async () => {
    const s = await setup();
    expect([listQueryOf(s.wrapper), offeredListTools(s.wrapper)]).toEqual([undefined, []]);
  });
});
