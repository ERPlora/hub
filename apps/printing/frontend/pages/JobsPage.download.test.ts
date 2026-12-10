// The print queue hands its table the query it reads with (BASE-F138): «Download» writes every job with the search, the
// filters and the order the list has set, never the page on screen: its role and status in words, its document and its
// number, and its printer by its name. The printers and the devices, the printing's setup, offer no download.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountPrinting } from '../__tests__/mount-printing';
import DevicesPage from './DevicesPage.vue';
import JobsPage from './JobsPage.vue';
import PrintersPage from './PrintersPage.vue';

const tools = () => provideListTools({ exportList: async () => undefined });

describe('JobsPage: the download of the list', () => {
  it('downloads the queue searched, filtered and sorted as the list has it, each column with its words', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountPrinting(JobsPage, { path: '/printing/jobs', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', 'T-0001');
    table.vm.$emit('update:filters', { status: 'failed', usage: 'kitchen' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({
      operation: 'printing.job.list',
      params: { status: 'failed', usage: 'kitchen', search: 'T-0001', sort: 'created_at', dir: 'desc' },
    });
    const request = await downloadList(m.wrapper, 'xlsx');
    expect(exportList).toHaveBeenCalledWith(request);
    const column = (label: string) => request.columns.find((c) => c.label === label);
    expect([column('Document')?.key, column('Printer')?.key]).toEqual(['label', 'printer_name']);
    expect(column('Printer')?.options).toEqual({ '': 'No printer' });
    expect(column('Status')?.options).toMatchObject({ failed: 'Failed' });
    expect(column('Role')?.options).toMatchObject({ kitchen: 'Kitchen' });
  });

  it.each([
    ['printers', PrintersPage, '/printing/printers'],
    ['devices', DevicesPage, '/printing/devices'],
  ])('offers no download on the %s', async (_, page, path) => {
    const m = await mountPrinting(page, { path, provide: tools() });
    await m.live();
    expect(offeredListTools(m.wrapper)).toEqual([]);
  });
});
