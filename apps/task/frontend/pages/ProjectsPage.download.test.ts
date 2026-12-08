// The projects' list hands its table the query it reads with (BASE-F138): «Download» writes every project with the
// search, the filters and the order the list has set, never the page on screen.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountTask } from '../__tests__/mount-task';
import ProjectsPage from './ProjectsPage.vue';

describe('ProjectsPage: the download of the list', () => {
  it('downloads the projects searched, filtered and sorted as the list has them', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountTask(ProjectsPage, { path: '/task/projects', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', 'op');
    table.vm.$emit('filtersChange', { is_active: 'false' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'task.project.list', params: { is_active: false, search: 'op', sort: '-created_at' } });
    const request = await downloadList(m.wrapper, 'pdf');
    expect(exportList).toHaveBeenCalledWith(request);
  });
});
