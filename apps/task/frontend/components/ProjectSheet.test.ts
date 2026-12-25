// TASK-F13 and F14 in the project's sheet: its name with its colour, Active or Inactive and
// its code; Name and Color editable with Save (only what changed); Deactivate / Activate, which keeps
// the saved name and colour; Delete, asked first; the project's tasks in a server-side table, the most recent first,
// a page at a time, and «Add task», which creates it inside the project. A refusal stays inside the sheet. An employee
// only reads it.
import { ConfirmDialog, CopyLinkButton, DataTable, EmptyState, StatusPill } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { clearLayout, columnHeaders, layOutBox, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';

import { click, EMPLOYEE, errorFrame, expectSheetDiscardsOnClose, flush, ionValue, mountTask, OWNER, page, settle } from '../__tests__/mount-task';
import { raceRemoval } from '../../../../base/frontend/__tests__/removal-race';
import { project } from '../__tests__/project';
import { task } from '../__tests__/task';
import ProjectSheet from './ProjectSheet.vue';

type Control = HTMLElement & { value?: unknown; disabled?: boolean; label?: string };

const DETAIL = 'task.project.detail';
const TASKS = 'task.task.list';
const TWO = page([task({ id: 't1', title: 'Paint' }), task({ id: 't2', number: 'TSK-20261015-0002', title: 'Sign', status: 'done' })]);

async function setup(options: { session?: typeof OWNER; locale?: 'en' | 'es'; detail?: unknown; tasks?: unknown } = {}) {
  const m = await mountTask(ProjectSheet, {
    props: { open: true, projectId: 'p1' },
    session: options.session,
    locale: options.locale,
    path: '/task/projects',
  });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  await m.live();
  await m.result(DETAIL, options.detail ?? project());
  if (options.tasks !== null) await m.result(TASKS, options.tasks ?? TWO);
  const text = (id: string) => m.inDoc(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const el = (id: string) => m.inDoc(id) as Control;
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...m, text, el, table, prop };
}

/** The box the sheet gives its table on a tablet or a desk: Ionic's 600 px sheet, its padding and the table's border. */
const SHEET_BOX_PX = 566;
const FIRST = { project_id: 'p1', sort: '-created_at', limit: 50, offset: 0 };

describe('ProjectSheet', () => {
  it('carries «Copy link», beside «Close»: the sheet is open at the address of its project', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(CopyLinkButton).exists()).toBe(true);
  });

  it('follows the project, and lists its tasks from the server, the most recent first, under «Tasks in this project»', async () => {
    const s = await setup();
    expect(s.params(DETAIL)).toEqual([{ id: 'p1' }]);
    expect(s.params(TASKS)).toEqual([FIRST]);
    expect(s.text('task-project-sheet-title')).toBe('Opening');
    expect(s.text('task-project-sheet-state')).toBe('Active');
    expect(s.text('task-project-sheet-code')).toBe('Code: opening');
    expect([s.prop('title'), s.prop('serverSide'), s.prop('total')]).toEqual(['Tasks in this project', true, 2]);
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Title', 'Status', 'No.']);
    expect(rowCells(s.wrapper, 't2')).toEqual(['Sign', 'Done', 'TSK-20261015-0002']);
    expect(s.wrapper.findAllComponents(StatusPill).map((pill) => pill.props('label'))).toContain('Done');
  });

  it('reaches every task of the project a page at a time, and sorts them on the server', async () => {
    const s = await setup({ tasks: page([task()], 70, 50) });
    expect(s.prop('total')).toBe(70);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params(TASKS)).toEqual([{ ...FIRST, offset: 50 }]);
    expect(s.prop<Array<{ key: string; sortable?: boolean }>>('columns').filter((c) => c.sortable).map((c) => c.key)).toEqual([
      'title',
      'status',
      'number',
    ]);
    s.table().vm.$emit('sortChange', { sort: 'status', dir: 'asc' });
    await flush();
    expect(s.params(TASKS)).toEqual([{ ...FIRST, sort: 'status' }]);
  });

  it('on a phone, each task by its title with its status first', async () => {
    layOutPhone();
    const s = await setup();
    expect(columnHeaders(s.wrapper).slice(0, 2)).toEqual(['Title', 'Status']);
  });

  it('in the sheet of a tablet or a desk, its number too', async () => {
    layOutBox(SHEET_BOX_PX, 1280);
    onTestFinished(clearLayout);
    const s = await setup();
    expect(columnHeaders(s.wrapper)).toEqual(['Title', 'Status', 'No.']);
  });

  it('says when the project has no tasks', async () => {
    const empty = await setup({ tasks: page([]) });
    expect(empty.wrapper.findComponent(EmptyState).props('heading')).toBe('No tasks in this project yet.');
  });

  it('says it is loading, and when the tasks cannot be loaded says so, and why, instead of «no tasks»', async () => {
    const s = await setup({ tasks: null });
    expect(s.prop('loading')).toBe(true);
    s.net.lastStream().push(errorFrame(s.subId(TASKS), 'boom'));
    await settle();
    const box = s.wrapper.find('.data-table__error');
    expect(box.text().startsWith("Could not load this project's tasks")).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(false);
  });

  it('Save sends only the name and colour that changed, trimmed', async () => {
    const s = await setup();
    s.answer(200, project({ name: 'Grand opening' }));
    expect(s.el('task-project-sheet-name').value).toBe('Opening');
    await ionValue(s.el('task-project-sheet-name'), ' Grand opening ', 'ionInput');
    await click(s.el('task-project-sheet-save'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/task/projects/update', query: {}, body: { id: 'p1', name: 'Grand opening' } }]);
  });

  it('never overwrites what someone else saved meanwhile: it sends only what this person changed', async () => {
    const s = await setup();
    s.answer(200, project({ color: '#000000' }));
    // Another person renames the project while the sheet is open: the untouched name follows it.
    await s.result(DETAIL, project({ name: 'Renamed by someone else' }), {}, 2);
    expect(s.el('task-project-sheet-name').value).toBe('Renamed by someone else');
    await ionValue(s.el('task-project-sheet-color'), '#000000', 'ionInput');
    await click(s.el('task-project-sheet-save'));
    expect(s.sent().map((c) => c.body)).toEqual([{ id: 'p1', color: '#000000' }]);
  });

  it('a name being typed is kept when someone else saves the project', async () => {
    const s = await setup();
    await ionValue(s.el('task-project-sheet-name'), 'Mine, half typed', 'ionInput');
    await s.result(DETAIL, project({ name: 'Renamed by someone else' }), {}, 2);
    expect(s.el('task-project-sheet-name').value).toBe('Mine, half typed');
  });

  it('«Save» with a blank name marks it and sends nothing, until it is written', async () => {
    const s = await setup();
    await ionValue(s.el('task-project-sheet-name'), '  ', 'ionInput');
    const name = () => s.el('task-project-sheet-name') as Control & { errorText?: string };
    expect(name().classList.contains('ion-invalid')).toBe(false);
    const broughtIntoView = vi.fn();
    name().scrollIntoView = broughtIntoView;
    await click(s.el('task-project-sheet-save'));
    expect(broughtIntoView).toHaveBeenCalledOnce();
    expect([name().classList.contains('ion-invalid'), name().errorText]).toEqual([true, 'Fill in this field.']);
    expect(s.sent()).toEqual([]);
    await ionValue(s.el('task-project-sheet-name'), 'Opening day', 'ionInput');
    expect(name().classList.contains('ion-invalid')).toBe(false);
  });

  it('Deactivate sends only is_active, whatever was typed, and an inactive project offers Activate', async () => {
    const s = await setup();
    s.answer(200, project({ is_active: false }));
    await ionValue(s.el('task-project-sheet-name'), 'Typed, not saved', 'ionInput');
    expect(s.text('task-project-sheet-toggle')).toBe('Deactivate');
    await click(s.el('task-project-sheet-toggle'));
    expect(s.sent().map((c) => c.body)).toEqual([{ id: 'p1', is_active: false }]);
    const inactive = await setup({ detail: project({ is_active: false }) });
    expect(inactive.text('task-project-sheet-state')).toBe('Inactive');
    expect(inactive.text('task-project-sheet-toggle')).toBe('Activate');
  });

  it('a task the server refuses to add is said in a toast, and what was typed stays', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'task.project_inactive', message: 'That project is inactive: activate it to add tasks.' } });
    await ionValue(s.el('task-project-sheet-new-task'), 'Hang the sign', 'ionInput');
    await click(s.el('task-project-sheet-add-task'));
    expect(toastError).toHaveBeenCalledWith('That project is inactive: activate it to add tasks.');
    expect(s.el('task-project-sheet-new-task').value).toBe('Hang the sign');
  });

  it('a refusal is said in a toast and the sheet stays open, its list where it is', async () => {
    const s = await setup();
    s.answer(404, { error: { code: 'not_found', message: 'That project does not exist in this business.' } });
    await ionValue(s.el('task-project-sheet-name'), 'New name', 'ionInput');
    await click(s.el('task-project-sheet-save'));
    expect(toastError).toHaveBeenCalledWith('That project does not exist in this business.');
    expect(s.wrapper.find('[data-testid="task-project-sheet-error"]').exists()).toBe(false);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('«Add task» creates the task in this project and empties its box', async () => {
    const s = await setup();
    s.answer(201, task());
    await ionValue(s.el('task-project-sheet-new-task'), ' Hang the sign ', 'ionInput');
    await click(s.el('task-project-sheet-add-task'));
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([['/api/task/tasks', { title: 'Hang the sign', project_id: 'p1', attempt_key: expect.stringMatching(/^task-[0-9a-f-]{36}$/) }]]);
    expect(s.el('task-project-sheet-new-task').value).toBe('');
  });

  it('Delete asks first, then closes the sheet', async () => {
    const s = await setup();
    await click(s.el('task-project-sheet-delete'));
    const dialog = s.wrapper.findComponent(ConfirmDialog);
    expect([dialog.props('title'), dialog.props('message')]).toEqual([
      'Delete project',
      'Opening will be deleted. Its tasks stay, without a project.',
    ]);
    s.answer(200, { id: 'p1' });
    dialog.vm.$emit('confirm');
    await settle();
    await settle();
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([['/api/task/projects/delete', { id: 'p1' }]]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('says so when the project no longer exists', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(DETAIL), 'not_found'));
    await settle();
    expect(s.inDoc('task-project-sheet-gone')).not.toBeNull();
  });

  // Deleted from the sheet, the live notice that the project is gone may arrive before the answer or while the sheet
  // closes: it is this deletion, so the sheet never says that the project no longer exists.
  it.each(['notice', 'answer'] as const)('deleted there with the live notice arriving first by the %s: closes without saying it no longer exists', async (first) => {
    const s = await setup();
    const saidGone = await raceRemoval(first, {
      net: s.net,
      saysGone: () => s.inDoc('task-project-sheet-gone') !== null,
      root: s.wrapper.element.parentElement!,
      remove: async () => {
        await click(s.el('task-project-sheet-delete'));
        s.wrapper.findComponent(ConfirmDialog).vm.$emit('confirm');
        await settle();
      },
      record: 'p1',
      code: 'not_found',
      filtered: [TASKS],
      answer: { id: 'p1' },
      settle: async () => {
        await settle();
        await settle();
      },
    });
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    expect(saidGone).toBe(false);
  });

  it('an employee reads the project and may add a task, but not change or delete it', async () => {
    const s = await setup({ session: EMPLOYEE });
    for (const id of ['task-project-sheet-name', 'task-project-sheet-save', 'task-project-sheet-toggle', 'task-project-sheet-delete']) {
      expect(s.inDoc(id), id).toBeNull();
    }
    expect(s.inDoc('task-project-sheet-add-task')).not.toBeNull();
  });

  it('Name and Color are a group of their own, and Save, Deactivate and Delete sit together on their own row', async () => {
    const s = await setup();
    const siblings = (id: string) => [...(s.el(id).parentElement?.children ?? [])].map((child) => child.getAttribute('data-testid'));
    expect(siblings('task-project-sheet-name')).toEqual(['task-project-sheet-name', 'task-project-sheet-color']);
    expect(siblings('task-project-sheet-save')).toEqual(['task-project-sheet-save', 'task-project-sheet-toggle', 'task-project-sheet-delete']);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.prop('title')).toBe('Tareas de este proyecto');
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Título', 'Estado', 'Nº']);
    expect(s.text('task-project-sheet-toggle')).toBe('Desactivar');
  });
});


describe('ProjectSheet: unsaved changes ask before closing (hub#1046, hub#1233, BASE-F05)', () => {
  it('a changed name: Back, «Close», Escape and a tap outside ask «Discard changes?»; «Keep editing» keeps it', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('task-project-sheet'),
      change: () => ionValue(s.el('task-project-sheet-name'), 'Grand opening', 'ionInput'),
      restore: () => ionValue(s.el('task-project-sheet-name'), 'Opening', 'ionInput'),
    });
  });

  it('a half-written new task asks on «Close» too; «Discard changes» closes it', async () => {
    await expectSheetDiscardsOnClose(await setup(), 'task-project-sheet', 'task-project-sheet-new-task', 'Hang the sign');
  });

  it('as opened, «Close», Escape and a tap outside close it without asking', async () => {
    const { expectUntouchedWindowClosesAtOnce } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUntouchedWindowClosesAtOnce(await setup(), 'task-project-sheet');
  });

  it('closing after discarding clears the edited fields and the half-written new task', async () => {
    const s = await setup();
    await ionValue(s.el('task-project-sheet-name'), 'Grand opening', 'ionInput');
    await ionValue(s.el('task-project-sheet-new-task'), 'Hang the sign', 'ionInput');
    await s.wrapper.setProps({ open: false });
    await settle();
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.el('task-project-sheet-name').value).toBe('Opening');
    expect(s.el('task-project-sheet-new-task').value).toBe('');
  });
});
