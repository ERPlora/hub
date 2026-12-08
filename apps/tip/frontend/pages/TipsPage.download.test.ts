// The tips' list hands its table the query it reads with (BASE-F138): «Download» reads every tip of the period with
// the search, the filters and the order the list has set, never the page on screen; the person it is filtered by is
// named, for the heading of a PDF.
import { DataTable, type DataTableColumn, type DataTableLookupFilter } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import TipsPage from './TipsPage.vue';

const OP = 'tip.tip.list';
const TODAY = { date_from: '2026-11-25', date_to: '2026-11-25' };
const TEAM = { rows: [{ id: 'm-bea', full_name: 'Bea Gil' }], total: 1, limit: 20, offset: 0 };

onTheTwentyFifth();

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountTip(TipsPage, { path: '/tip/tips', session: MANAGER, provide: provideListTools({ exportList }) });
  await m.live();
  await m.result(OP, { rows: [], total: 0, limit: 50, offset: 0 });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  async function emit(event: string, ...args: unknown[]) {
    table().vm.$emit(event, ...args);
    await flush();
    await m.reopen();
  }
  const columns = () => (table().props() as { columns: DataTableColumn[] }).columns;
  const member = () => columns().find((column) => column.key === 'member_name')?.filter as DataTableLookupFilter;
  return { ...m, emit, member, exportList };
}

describe('TipsPage: the query of the list', () => {
  it('offers to download the tips of the period with the search, the filters and the order it has set, never its page', async () => {
    const s = await setup();
    await s.emit('update:filters', { member_id: 'm-bea', status: 'voided' });
    await s.emit('update:search', ' 0007 ');

    expect(offeredListTools(s.wrapper)).toContain('download');
    const params = { ...TODAY, member_id: 'm-bea', status: 'voided', search: '0007', sort: 'created_at', dir: 'desc' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: OP, params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: OP, params, format: 'xlsx' });
    expect(request.columns.find((column) => column.key === 'status')?.options).toMatchObject({ voided: 'Voided' });
  });

  it('names the person it is filtered by, as the filter offered them', async () => {
    const s = await setup();
    s.net.onApi(() => Response.json(TEAM));
    await s.member().load('bea');
    await s.emit('update:filters', { member_id: 'm-bea' });
    expect(s.member().selected).toEqual({ value: 'm-bea', label: 'Bea Gil' });
  });
});
