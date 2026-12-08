// The saved reports' list hands its table the query it reads with (BASE-F138, REPORTS-F09): the table's «Download»
// and the pieces of its toolbar read every report with the search and the order it has set, never the page on screen.
import { DataTable } from '@erplora/ui/components';
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountReports } from '../__tests__/mount-reports';
import ReportsPage from './ReportsPage.vue';

describe('ReportsPage: the query of the list', () => {
  it('is the reports with the search and the order the list has set, never its page', async () => {
    const m = await mountReports(ReportsPage);
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'reports.report.list', params: { sort: '-updated_at' } });
    table.vm.$emit('update:search', ' caja ');
    table.vm.$emit('sortChange', { sort: 'title', dir: 'asc' });
    await flush();
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'reports.report.list', params: { search: 'caja', sort: 'title' } });
  });
});
