// The tips' list hands its table the query it reads with (BASE-F138): «Download» reads every tip of the period with
// the search, the filters and the order the list has set, never the page on screen; the person it is filtered by is
// named, for the heading of a PDF.
import type { DataTableColumn, DataTableLookupFilter } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { filtersSaid, mountWithDownload } from '../../../../base/frontend/__tests__/list-download';
import { flush, type MountOptions } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import TipsPage from './TipsPage.vue';

const OP = 'tip.tip.list';
const TODAY = { date_from: '2026-11-25', date_to: '2026-11-25' };
const TEAM = { rows: [{ id: 'm-bea', full_name: 'Bea Gil' }], total: 1, limit: 20, offset: 0 };

onTheTwentyFifth();

async function setup() {
  const asManager = (screen: Parameters<typeof mountTip>[0], options: MountOptions) => mountTip(screen, { ...options, session: MANAGER });
  const m = await mountWithDownload(asManager, TipsPage, { path: '/tip/tips', op: OP });
  async function emit(event: string, ...args: unknown[]) {
    m.table().vm.$emit(event, ...args);
    await flush();
    await m.reopen();
  }
  const columns = () => (m.table().props() as { columns: DataTableColumn[] }).columns;
  const member = () => columns().find((column) => column.key === 'member_name')?.filter as DataTableLookupFilter;
  return { ...m, emit, member };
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

  it('says the days of the period picked above the table', async () => {
    const s = await setup();
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Date: Nov 25, 2026']);
  });

  it('gives the file the words of a tip to the pool and of one to nobody, as the list shows them', async () => {
    const s = await setup();
    const { columns } = await downloadList(s.wrapper, 'xlsx');
    expect(columns.filter((column) => column.options?.['']).map((column) => [column.label, column.key, column.options?.['']])).toEqual([
      ['Sale', 'sale_number', 'To the pool'],
      ['For', 'member_name', 'Unassigned'],
    ]);
  });

  it('names the person it is filtered by, as the filter offered them', async () => {
    const s = await setup();
    s.net.onApi(() => Response.json(TEAM));
    await s.member().load('bea');
    await s.emit('update:filters', { member_id: 'm-bea' });
    expect(s.member().selected).toEqual({ value: 'm-bea', label: 'Bea Gil' });
  });

  it('names the person a link or a reload brings, whom nobody searched for', async () => {
    const s = await setup();
    s.net.onApi(({ url }) => Response.json(url.includes('/api/staff/members/detail') ? { id: 'm-bea', full_name: 'Bea Gil' } : {}));
    await s.emit('update:filters', { member_id: 'm-bea' });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toContain('For: Bea Gil');
  });
});
