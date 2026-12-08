// «All» of Tasks hands its table the query it reads with (BASE-F138): «Download» writes every task with the search, the
// filters and the order the list has set, never the page on screen, and its status and priority in words. «My tasks»,
// one person's open work kept in place as it is done, offers no download: those tasks download from «All».
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, ionValue, mountTask } from '../__tests__/mount-task';
import TasksPage from './TasksPage.vue';

async function setup() {
  const exportList = vi.fn(async () => undefined);
  const m = await mountTask(TasksPage, { path: '/task/tasks', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  await m.result('staff.member.mine', { member: { id: 'm9' } });
  return { ...m, exportList, table: () => m.wrapper.findComponent(DataTable as unknown as Component) };
}

describe('TasksPage: the download of the list', () => {
  it('downloads all the tasks searched, filtered and sorted as the list has them, with status and priority in words', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'store');
    s.table().vm.$emit('filtersChange', { status: 'blocked', due_date: '2026-10-20' });
    await flush();

    expect(offeredListTools(s.wrapper, 'task-tasks')).toEqual(['download']);
    expect(listQueryOf(s.wrapper, 'task-tasks')).toEqual({
      operation: 'task.task.list',
      params: { status: 'blocked', due_from: '2026-10-20', due_to: '2026-10-20', search: 'store', sort: '-created_at' },
    });
    const request = await downloadList(s.wrapper, 'xlsx', 'task-tasks');
    expect(s.exportList).toHaveBeenCalledWith(request);
    const options = (key: string) => request.columns.find((column) => column.key === key)?.options;
    expect([options('status'), options('priority')]).toEqual([expect.objectContaining({ blocked: 'Blocked' }), expect.objectContaining({ high: 'High' })]);
  });

  it('offers no download in «My tasks»', async () => {
    const s = await setup();
    await ionValue(s.wrapper.find('[data-testid="task-views"]').element, 'mine', 'ionChange');
    await flush();
    expect(offeredListTools(s.wrapper, 'task-mine')).toEqual([]);
  });
});
