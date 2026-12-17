// Tasks → Tasks and Projects (TASK-F03, F04, F13): a task's sheet and a project's sheet open over their list with an
// address of their own (`open=<id>&modal=record`, kept by the table): a reload or a link opens them again, also when
// the task or the project is not on the page of the list, read by its id. Closing a sheet takes it out of the address.
// «My tasks» is a view of its own in the address (`?view=mine`), so the sheet of one of my tasks has its link too, under
// that table's prefix. «New task» and «New project» have no address.
import { DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, ionValue, type MountOptions, mountTask, page } from '../__tests__/mount-task';
import { project } from '../__tests__/project';
import { task } from '../__tests__/task';
import ProjectFormModal from '../components/ProjectFormModal.vue';
import ProjectSheet from '../components/ProjectSheet.vue';
import TaskFormModal from '../components/TaskFormModal.vue';
import TaskSheet from '../components/TaskSheet.vue';
import ProjectsPage from './ProjectsPage.vue';
import TasksPage from './TasksPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

/** A screen of the app over its lists, its sheet and the reads of `detail` by id. */
async function opened(screen: Component, path: string, sheet: Component, detail: string, options: MountOptions & { lists: Array<[string, unknown]> }) {
  const m = await mountTask(screen, { path, ...options });
  await m.live();
  for (const [op, data] of options.lists) await m.result(op as never, data);
  await flush();
  const tables = () => m.wrapper.findAllComponents(DataTable as unknown as Component);
  const modal = () => m.wrapper.findComponent(sheet);
  const said = (name: string) => (modal().exists() ? (modal().props() as Record<string, unknown>)[name] : undefined);
  const record = () => (tables()[0].props() as Record<string, unknown>).record;
  const reads = () => m.sent().filter((call) => call.path === detail).map((call) => call.query.id);
  const query = () => ({ ...m.router.currentRoute.value.query });
  async function act(target: 'table' | 'sheet', event: string, payload?: unknown): Promise<void> {
    (target === 'table' ? tables()[0] : modal()).vm.$emit(event, payload);
    await flush();
  }
  return { ...m, tables, modal, said, record, reads, query, act };
}

describe('Projects: a project’s sheet has its own address', () => {
  const PROJECTS = [project(), project({ id: 'p2', code: 'audit', name: 'Audit' })];
  const DETAIL = '/api/task/projects/detail';
  const setup = (options: MountOptions = {}) =>
    opened(ProjectsPage, '/task/projects', ProjectSheet, DETAIL, { lists: [['task.project.list', page(PROJECTS)]], ...options });
  const shown = (s: Awaited<ReturnType<typeof setup>>) => [s.record(), s.said('open'), s.said('projectId')];

  it('a tap on a row, or its «Open», opens its sheet and names it to the table, without asking for it again', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', PROJECTS[1]);
    expect(shown(s)).toEqual(['p2', true, 'p2']);
    expect(s.query()).toEqual({ open: 'p2', modal: 'record' });
    await s.act('sheet', 'update:open', false);
    expect([s.record(), s.said('open')]).toEqual([null, false]);
    await s.act('table', 'action', { actionId: 'open', row: PROJECTS[0] });
    expect(shown(s)).toEqual(['p1', true, 'p1']);
    expect(s.reads()).toEqual([]);
  });

  it('a link to a project not on the page of the list reads it by its id and opens its sheet, for an employee too', async () => {
    const shop = project({ id: 'p9', code: 'shop', name: 'Shop' });
    const s = await setup({ session: EMPLOYEE, path: '/task/projects?open=p9&modal=record', answers: { [DETAIL]: [200, shop] } });
    expect(s.reads()).toEqual(['p9']);
    expect(shown(s)).toEqual(['p9', true, 'p9']);
  });

  it('the link of a deleted project says why, opens nothing and leaves the list', async () => {
    const gone = { error: { code: 'not_found', message: 'That project does not exist in this business.' } };
    const s = await setup({ path: '/task/projects?open=p9&modal=record', answers: { [DETAIL]: [404, gone] } });
    expect([s.record(), s.said('open') ?? false]).toEqual([null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That project does not exist in this business.');
  });

  it('«+» opens «New project», without an address', async () => {
    const s = await setup();
    await s.act('table', 'add');
    expect([s.record(), s.wrapper.findComponent(ProjectFormModal).props('open'), s.query()]).toEqual([null, true, {}]);
  });
});

describe('Tasks: a task’s sheet has its own address, in «All» and in «My tasks»', () => {
  const ROWS = [task(), task({ id: 't2', number: 'TSK-20261015-0002', title: 'Order dye' })];
  const ELSEWHERE = task({ id: 't9', number: 'TSK-20261015-0009', title: 'Paint the door' });
  const DETAIL = '/api/task/tasks/detail';
  const BASE: Array<[string, unknown]> = [
    ['base.business.get', { timezone: 'Europe/Madrid' }],
    ['staff.member.mine', { member: { id: 'm9' } }],
  ];
  const setup = (options: MountOptions & { mine?: boolean } = {}) =>
    opened(TasksPage, '/task/tasks', TaskSheet, DETAIL, {
      lists: [...BASE, [options.mine ? 'task.task.mine' : 'task.task.list', page(ROWS)]],
      ...options,
    });
  const shown = (s: Awaited<ReturnType<typeof setup>>) => [s.record(), s.said('open'), s.said('taskId')];

  it('a tap on a row, or its «Detail», opens its sheet and names it to the table, without asking for it again', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', ROWS[1]);
    expect(shown(s)).toEqual(['t2', true, 't2']);
    expect(s.query()).toEqual({ open: 't2', modal: 'record' });
    await s.act('sheet', 'update:open', false);
    expect([s.record(), s.said('open')]).toEqual([null, false]);
    await s.act('table', 'action', { actionId: 'detail', row: ROWS[0] });
    expect(shown(s)).toEqual(['t1', true, 't1']);
    expect(s.reads()).toEqual([]);
  });

  it('a link to a task not on the page of the list reads it by its id and opens its sheet', async () => {
    const s = await setup({ path: '/task/tasks?open=t9&modal=record', answers: { [DETAIL]: [200, ELSEWHERE] } });
    expect(s.reads()).toEqual(['t9']);
    expect(shown(s)).toEqual(['t9', true, 't9']);
  });

  it('the link of a task the person does not see says why, opens nothing and leaves the list', async () => {
    const gone = { error: { code: 'not_found', message: 'That task does not exist in this business.' } };
    const s = await setup({ session: EMPLOYEE, path: '/task/tasks?open=t9&modal=record', answers: { [DETAIL]: [404, gone] } });
    expect([s.record(), s.said('open') ?? false]).toEqual([null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That task does not exist in this business.');
  });

  it('«My tasks» goes in the address, and a task opened there names itself under its table’s prefix', async () => {
    const s = await setup();
    await ionValue(s.find('task-views').element, 'mine', 'ionChange');
    expect(s.query()).toEqual({ view: 'mine' });
    await s.result('task.task.mine', page(ROWS));
    await s.act('table', 'rowClick', ROWS[1]);
    expect([(s.tables()[0].props() as Record<string, unknown>).testid, ...shown(s)]).toEqual(['task-mine', 't2', true, 't2']);
    expect(s.query()).toEqual({ view: 'mine', 'mine.open': 't2', 'mine.modal': 'record' });
  });

  it('a link to one of my tasks opens «My tasks» with its sheet', async () => {
    const path = '/task/tasks?view=mine&mine.open=t2&mine.modal=record';
    const s = await setup({ mine: true, path, answers: { [DETAIL]: [200, ROWS[1]] } });
    expect([(s.tables()[0].props() as Record<string, unknown>).testid, ...shown(s)]).toEqual(['task-mine', 't2', true, 't2']);
    expect(s.query()).toEqual({ view: 'mine', 'mine.open': 't2', 'mine.modal': 'record' });
  });

  it('«+» opens «New task», without an address', async () => {
    const s = await setup();
    await s.act('table', 'add');
    expect([s.record(), s.wrapper.findComponent(TaskFormModal).props('open'), s.query()]).toEqual([null, true, {}]);
  });
});
