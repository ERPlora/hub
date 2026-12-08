// The services' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every service
// with the search, the filters and the order the list has set, never its page, and writes its pricing and its status
// in the person's words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountService, page } from '../__tests__/mount-service';
import ServicesPage from './ServicesPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountService(ServicesPage, { path: '/service/services', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('service.service.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('ServicesPage: the query of the list', () => {
  it('is the services with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { pricing_type: 'hourly', status: 'active', duration_minutes_from: '30' });
    s.table().vm.$emit('update:search', ' cut ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'service.service.list',
      params: { pricing_type: 'hourly', status: 'active', duration_min: 30, search: 'cut', sort: 'name' },
    });
  });

  it('downloads the pricing and the status of each service in the person’s words', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'csv');
    expect(s.exportList).toHaveBeenCalledWith(request);
    const column = (key: string) => request.columns.find((c) => c.key === key);
    expect(column('pricing_type')?.options).toEqual({ fixed: 'Fixed price', hourly: 'Hourly', from: 'From', variable: 'Variable', free: 'Free' });
    expect(column('status')?.options).toEqual({ active: 'Active', unconfigured: 'Not configured', archived: 'Archived' });
  });
});
