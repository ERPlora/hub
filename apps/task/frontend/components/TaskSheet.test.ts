// TASK-F04 to F11 in the task's sheet: «TSK-… — Title» with its status, priority and tags, the description,
// Due (red «Overdue» when past), Completed, Assigned to («Unassigned»), Project, Created and Created by;
// Status and Complete; Assign to (a person, searched) with Assign, Assign to me and Unassign; Edit and
// Delete; the subtasks with Open (and Back) and «Add subtask»; the comments, newest first, signed, with
// «Comment». Everything live; a refusal stays inside the sheet, next to what was typed.
import { Combo, ConfirmDialog, CopyLinkButton, StatusPill } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { click, EMPLOYEE, errorFrame, expectSheetDiscardsOnClose, ionValue, mountTask, OWNER, page, settle } from '../__tests__/mount-task';
import { raceRemoval } from '../../../../base/frontend/__tests__/removal-race';
import { task } from '../__tests__/task';
import TaskFormModal from './TaskFormModal.vue';
import TaskSheet from './TaskSheet.vue';

type Control = HTMLElement & { value?: unknown; disabled?: boolean; label?: string };

const DETAIL = 'task.task.detail';
const SUBTASKS = 'task.task.subtasks';
const COMMENTS = 'task.comment.list';
const MINE = 'staff.member.mine';

const TASK = task({
  description: 'Shelves too',
  status: 'in_progress',
  priority: 'urgent',
  due_date: '2020-01-01',
  assigned_to_id: 'm1',
  assignee_name: 'Ana López',
  project_id: 'p1',
  project_name: 'Opening',
  subtask_count: 1,
  comment_count: 2,
});
const SUB = task({ id: 't2', number: 'TSK-20261015-0002', title: 'Buy bleach', parent_id: 't1', status: 'todo' });
const COMMENTS_PAGE = page([
  { id: 'c2', task_id: 't1', text: 'Half done', author_id: 2, author_name: 'Bea Ruiz', created_at: '2026-10-15T10:30:00Z' },
  { id: 'c1', task_id: 't1', text: 'On it', author_id: null, author_name: null, created_at: '2026-10-15T09:00:00Z' },
]);

async function setup(options: { session?: typeof OWNER; locale?: 'en' | 'es'; detail?: unknown; timezone?: string } = {}) {
  const m = await mountTask(TaskSheet, { props: { open: true, taskId: 't1' }, session: options.session, locale: options.locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  await m.live();
  await m.result('base.business.get', { timezone: options.timezone ?? 'Europe/Madrid' });
  await m.result(DETAIL, options.detail ?? TASK);
  await m.result(SUBTASKS, page([SUB]));
  await m.result(COMMENTS, COMMENTS_PAGE);
  await m.result(MINE, { member: { id: 'm9' } });
  const text = (id: string) => m.inDoc(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const el = (id: string) => m.inDoc(id) as Control;
  return { ...m, text, el };
}

describe('TaskSheet', () => {
  it("tells when on the business's clock (hub#779)", async () => {
    const s = await setup({ detail: { ...TASK, status: 'done', completed_at: '2026-10-15T09:00:00Z' }, timezone: 'Atlantic/Canary' });
    // 09:00 UTC is 10:00 in the Canaries in October (UTC+1), 11:00 in Madrid.
    expect(s.text('task-sheet-completed')).toBe('Completed: Oct 15, 2026, 10:00 AM');
    // 08:00 UTC, when the task was created.
    expect(s.text('task-sheet-created')).toBe('Created: Oct 15, 2026, 9:00 AM');
    // 10:30 UTC, the newest comment.
    expect(s.text('task-sheet-comment-c2')).toContain('Bea Ruiz · Oct 15, 2026, 11:30 AM');
  });

  it("calls a task late only after the business's midnight (hub#779)", async () => {
    // 02:00 UTC on 3 November is still the 2nd in New York, the 3rd in UTC and in Madrid.
    const s = await setup({ detail: { ...TASK, due_date: '2026-11-02', status: 'todo' }, timezone: 'America/New_York' });
    vi.useFakeTimers({ now: new Date('2026-11-03T02:00:00Z'), toFake: ['Date'] });
    try {
      await s.result('base.business.get', { timezone: 'America/New_York' }, {}, 2);
      await s.result(DETAIL, { ...TASK, due_date: '2026-11-02', status: 'todo', title: 'Again' }, {}, 2);
      expect(s.el('task-sheet-due-value').getAttribute('aria-label')).toBe('Due today');
      expect(s.el('task-sheet-due-value').className).toContain('task-sheet__due--today');
    } finally {
      vi.useRealTimers();
    }
  });

  it('follows the task, its subtasks and its comments live', async () => {
    const s = await setup();
    expect(s.params(DETAIL)).toEqual([{ id: 't1' }]);
    expect(s.params(SUBTASKS)).toEqual([{ id: 't1', limit: 100 }]);
    expect(s.params(COMMENTS)).toEqual([{ task_id: 't1', limit: 100 }]);
  });

  it('paints the head and the data of the task as the old detail', async () => {
    const s = await setup();
    expect(s.text('task-sheet-title')).toBe('TSK-20261015-0001 — Clean the store room');
    expect(s.el('task-sheet-title').querySelector('.ep-text-whole')?.textContent).toBe('TSK-20261015-0001');
    expect(s.wrapper.findAllComponents(StatusPill).slice(0, 2).map((p) => p.props('label'))).toEqual(['In Progress', 'Urgent']);
    expect(s.text('task-sheet-description')).toBe('Shelves too');
    expect(s.text('task-sheet-due')).toBe('Due: Jan 1, 2020');
    expect(s.el('task-sheet-due-value').getAttribute('aria-label')).toBe('Overdue');
    expect(s.text('task-sheet-completed')).toBe('Completed: —');
    expect(s.text('task-sheet-assignee')).toBe('Assigned to: Ana López');
    expect(s.text('task-sheet-project')).toBe('Project: Opening');
    expect(s.text('task-sheet-created-by')).toBe('Created by: Marta Jefa');
    expect(s.text('task-sheet-subtasks-heading')).toBe('Subtasks (1)');
    expect(s.text('task-sheet-comments-heading')).toBe('Comments (2)');
  });

  it('shows the tags typed for the task next to its status and priority (hub#4403)', async () => {
    const s = await setup({ detail: { ...TASK, tags: ['urgente-cliente', 'contrato'] } });
    const tags = s.el('task-sheet-tags');
    expect(tags.getAttribute('aria-label')).toBe('Tags');
    expect([...tags.querySelectorAll('li')].map((tag) => tag.textContent?.trim())).toEqual(['urgente-cliente', 'contrato']);
    expect((await setup()).inDoc('task-sheet-tags')).toBeNull();
  });

  it('changes the status and completes', async () => {
    const s = await setup();
    s.answer(200, TASK);
    await ionValue(s.el('task-sheet-status'), 'blocked', 'ionChange');
    await click(s.el('task-sheet-complete'));
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([
      ['/api/task/tasks/set_status', { id: 't1', status: 'blocked' }],
      ['/api/task/tasks/complete', { id: 't1' }],
    ]);
  });

  it('a refused status goes back to the one the task has', async () => {
    const s = await setup();
    s.answer(404, { error: { code: 'not_found', message: 'That task does not exist in this business.' } });
    await ionValue(s.el('task-sheet-status'), 'blocked', 'ionChange');
    expect(s.text('task-sheet-error')).toContain('That task does not exist in this business.');
    expect(s.el('task-sheet-status').value).toBe(TASK.status);
  });

  it('cannot complete a closed task', async () => {
    const s = await setup({ detail: { ...TASK, status: 'done', completed_at: '2026-10-15T09:00:00Z' } });
    expect(s.el('task-sheet-complete').disabled).toBe(true);
    expect(s.text('task-sheet-completed')).toBe('Completed: Oct 15, 2026, 11:00 AM');
    // A closed task is never painted as late.
    expect(s.el('task-sheet-due-value').getAttribute('aria-label')).toBeNull();
  });

  it('assigns the person chosen, assigns to me and unassigns', async () => {
    const s = await setup();
    s.answer(200, TASK);
    const assignTo = s.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === 'task-sheet-assign-to')!;
    expect(assignTo.props('label')).toBe('Assign to');
    expect(s.el('task-sheet-assign').disabled).toBe(true);
    assignTo.vm.$emit('update:modelValue', { id: 'm2', label: 'Bea Ruiz' });
    await settle();
    await click(s.el('task-sheet-assign'));
    await click(s.el('task-sheet-assign-me'));
    await click(s.el('task-sheet-unassign'));
    expect(s.sent().map((c) => c.body)).toEqual([{ id: 't1', member_id: 'm2' }, { id: 't1', to_me: true }, { id: 't1' }]);
  });

  it('does not offer «Assign to me» when it is already mine, nor «Unassign» when nobody has it', async () => {
    const s = await setup({ detail: { ...TASK, assigned_to_id: 'm9', assignee_name: 'Marta Jefa' } });
    expect(s.inDoc('task-sheet-assign-me')).toBeNull();
    const nobody = await setup({ detail: { ...TASK, assigned_to_id: null, assignee_name: null } });
    expect(nobody.inDoc('task-sheet-unassign')).toBeNull();
    expect(nobody.text('task-sheet-assignee')).toBe('Assigned to: Unassigned');
  });

  it('opens a subtask with Back to its parent', async () => {
    const s = await setup();
    expect(s.text('task-sheet-subtask-t2')).toContain('TSK-20261015-0002 — Buy bleach');
    expect(s.el('task-sheet-subtask-t2').querySelector('.ep-text-whole')?.textContent).toBe('TSK-20261015-0002');
    await click(s.el('task-sheet-subtask-open-t2'));
    await s.reopen();
    expect(s.params(DETAIL)).toEqual([{ id: 't2' }]);
    await s.result(DETAIL, SUB);
    expect(s.text('task-sheet-trail')).toContain('TSK-20261015-0001 › TSK-20261015-0002');
    await click(s.el('task-sheet-back'));
    await s.reopen();
    expect(s.params(DETAIL)).toEqual([{ id: 't1' }]);
    expect(s.inDoc('task-sheet-back')).toBeNull();
  });

  it('carries «Copy link» on the task it opened at its address, and not inside one of its subtasks, which has none', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(CopyLinkButton).exists()).toBe(true);
    await click(s.el('task-sheet-subtask-open-t2'));
    await s.reopen();
    await s.result(DETAIL, SUB);
    expect(s.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    await click(s.el('task-sheet-back'));
    expect(s.wrapper.findComponent(CopyLinkButton).exists()).toBe(true);
  });

  it('adds a subtask under the task and empties the box once accepted', async () => {
    const s = await setup();
    s.answer(201, SUB);
    const box = s.el('task-sheet-new-subtask');
    expect(box.label).toBe('Add subtask');
    await ionValue(box, ' Buy bleach ', 'ionInput');
    await click(s.el('task-sheet-add-subtask'));
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([['/api/task/tasks', { title: 'Buy bleach', parent_id: 't1', attempt_key: expect.stringMatching(/^subtask-[0-9a-f-]{36}$/) }]]);
    expect(s.el('task-sheet-new-subtask').value).toBe('');
  });

  it('lists the comments newest first, signed and dated, and «Comment» empties the box once accepted', async () => {
    const s = await setup();
    expect(s.text('task-sheet-comment-c2')).toContain('Bea Ruiz · Oct 15, 2026, 12:30 PM');
    expect(s.text('task-sheet-comment-c2')).toContain('Half done');
    expect(s.text('task-sheet-comment-c1')).toContain('anonymous');
    s.answer(201, { id: 'c3' });
    await ionValue(s.el('task-sheet-new-comment'), ' Finished ', 'ionInput');
    await click(s.el('task-sheet-add-comment'));
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([['/api/task/comments', { task_id: 't1', text: 'Finished', attempt_key: expect.stringMatching(/^comment-[0-9a-f-]{36}$/) }]]);
    expect(s.el('task-sheet-new-comment').value).toBe('');
  });

  it('a refused comment stays in the box, with the reason inside the sheet', async () => {
    const s = await setup();
    s.answer(404, { error: { code: 'not_found', message: 'That task does not exist in this business.' } });
    await ionValue(s.el('task-sheet-new-comment'), 'Too late', 'ionInput');
    await click(s.el('task-sheet-add-comment'));
    expect(s.el('task-sheet-new-comment').value).toBe('Too late');
    expect(s.text('task-sheet-error')).toContain('That task does not exist in this business.');
  });

  it('Edit opens the form with the task; Delete asks first and closes the sheet', async () => {
    const s = await setup();
    await click(s.el('task-sheet-edit'));
    const form = s.wrapper.findComponent(TaskFormModal);
    expect([form.props('open'), form.props('task')]).toEqual([true, TASK]);
    await click(s.el('task-sheet-delete'));
    const dialog = s.wrapper.findAllComponents(ConfirmDialog).at(-1)!;
    expect([dialog.props('title'), dialog.props('message')]).toEqual([
      'Delete task',
      'TSK-20261015-0001 Clean the store room will be deleted with its subtasks and comments. This cannot be undone.',
    ]);
    s.answer(200, { id: 't1' });
    dialog.vm.$emit('confirm');
    await settle();
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/task/tasks/delete', body: { id: 't1' } });
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an employee who may not change the task sees it, without the buttons that change it or Delete', async () => {
    const s = await setup({ session: EMPLOYEE, detail: { ...TASK, can_change: false } });
    for (const id of ['task-sheet-complete', 'task-sheet-add-comment', 'task-sheet-add-subtask']) expect(s.el(id).disabled, id).toBe(true);
    expect(s.inDoc('task-sheet-edit')).toBeNull();
    expect(s.inDoc('task-sheet-delete')).toBeNull();
  });

  it('says so when the task no longer exists', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(DETAIL), 'not_found'));
    await settle();
    expect(s.text('task-sheet-gone')).toBe('This task no longer exists.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.text('task-sheet-assignee')).toBe('Asignada a: Ana López');
    expect(s.text('task-sheet-subtasks-heading')).toBe('Subtareas (1)');
    expect(s.wrapper.findAllComponents(StatusPill)[0].props('label')).toBe('En curso');
  });
});

// Deleted from the sheet, the live notice that the task is gone may arrive before the answer or while the sheet closes:
// it is this deletion, so the sheet says neither that the task no longer exists nor that it could not be loaded.
describe('TaskSheet: deleted from the sheet itself', () => {
  async function deleteHere(s: Awaited<ReturnType<typeof setup>>, id: string, first: 'notice' | 'answer') {
    return raceRemoval(first, {
      net: s.net,
      saysGone: () => s.inDoc('task-sheet-gone') !== null,
      root: s.wrapper.element.parentElement!,
      remove: async () => {
        await click(s.el('task-sheet-delete'));
        s.wrapper.findAllComponents(ConfirmDialog).at(-1)!.vm.$emit('confirm');
        await settle();
      },
      record: id,
      code: 'not_found',
      answer: { id },
      settle: async () => {
        await settle();
        await settle();
      },
    });
  }

  it.each(['notice', 'answer'] as const)('the live notice arriving first by the %s: the sheet closes without saying it no longer exists', async (first) => {
    const s = await setup();
    expect(await deleteHere(s, 't1', first)).toBe(false);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('not deleted here, a read that fails says the task could not be loaded, with why; its absence, only that it no longer exists', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(DETAIL, { id: 't1' }), 'permission_denied'));
    await settle();
    const failure = s.inDoc('task-sheet-load-error');
    expect([failure?.querySelector('.heading')?.textContent?.trim(), failure?.querySelector('.body')?.textContent?.trim()]).toEqual([
      'The task could not be loaded.',
      'msg permission_denied',
    ]);
    expect(s.inDoc('task-sheet-gone')).toBeNull();
    s.net.lastStream().push(errorFrame(s.subId(DETAIL, { id: 't1' }), 'not_found'));
    await settle();
    expect(s.text('task-sheet-gone')).toBe('This task no longer exists.');
    expect(s.inDoc('task-sheet-load-error')).toBeNull();
  });

  it('a subtask deleted there goes back to its parent, which still says so when someone else deletes it', async () => {
    const s = await setup();
    await click(s.el('task-sheet-subtask-open-t2'));
    await s.reopen();
    await s.result(DETAIL, SUB);
    expect(await deleteHere(s, 't2', 'notice')).toBe(false);
    await s.reopen();
    expect(s.params(DETAIL)).toEqual([{ id: 't1' }]);
    await s.result(DETAIL, TASK);
    s.net.lastStream().push(errorFrame(s.subId(DETAIL, { id: 't1' }), 'not_found'));
    await settle();
    expect(s.text('task-sheet-gone')).toBe('This task no longer exists.');
  });
});

describe('TaskSheet: one subtask or comment per tap, however fast the second one comes (hub#3440)', () => {
  /** Every API call from now on waits until the test answers it: `reply` answers the last one held. */
  function holdAnswers(s: Awaited<ReturnType<typeof setup>>) {
    const held: Array<(response: Response) => void> = [];
    s.net.onApi(() => new Promise<Response>((resolve) => held.push(resolve)));
    return { reply: (status: number, body: unknown) => held.shift()?.(Response.json(body, { status })) };
  }
  const tap = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
  const enter = (el: Element) => el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
  const spinnerIn = (s: Awaited<ReturnType<typeof setup>>, id: string) => s.el(id).querySelector('ion-spinner');

  it('«Add subtask» tapped twice in a row adds one, and waits with a spinner meanwhile; tapped again later, it adds another', async () => {
    const s = await setup();
    const { reply } = holdAnswers(s);
    const created = () => s.sent().filter((call) => call.path === '/api/task/tasks');
    await ionValue(s.el('task-sheet-new-subtask'), 'Buy bleach', 'ionInput');
    // Two taps before Vue or Ionic paint anything in between, then Enter twice in the box.
    tap(s.el('task-sheet-add-subtask'));
    tap(s.el('task-sheet-add-subtask'));
    enter(s.el('task-sheet-new-subtask'));
    enter(s.el('task-sheet-new-subtask'));
    await settle();
    expect(created()).toHaveLength(1);
    expect(s.el('task-sheet-add-subtask').disabled).toBe(true);
    expect(spinnerIn(s, 'task-sheet-add-subtask')).not.toBeNull();
    expect(spinnerIn(s, 'task-sheet-add-comment')).toBeNull();

    reply(201, SUB);
    await settle();
    expect(s.el('task-sheet-new-subtask').value).toBe('');
    expect(spinnerIn(s, 'task-sheet-add-subtask')).toBeNull();

    await ionValue(s.el('task-sheet-new-subtask'), 'Buy bleach', 'ionInput');
    await click(s.el('task-sheet-add-subtask'));
    expect(created().map((call) => call.body)).toEqual([
      { title: 'Buy bleach', parent_id: 't1', attempt_key: expect.stringMatching(/^subtask-[0-9a-f-]{36}$/) },
      { title: 'Buy bleach', parent_id: 't1', attempt_key: expect.stringMatching(/^subtask-[0-9a-f-]{36}$/) },
    ]);
  });

  it('«Comment» tapped twice in a row sends one, and waits with a spinner meanwhile; tapped again later, it sends another', async () => {
    const s = await setup();
    const { reply } = holdAnswers(s);
    const sentComments = () => s.sent().filter((call) => call.path === '/api/task/comments');
    await ionValue(s.el('task-sheet-new-comment'), 'Finished', 'ionInput');
    tap(s.el('task-sheet-add-comment'));
    tap(s.el('task-sheet-add-comment'));
    await settle();
    expect(sentComments()).toHaveLength(1);
    expect(s.el('task-sheet-add-comment').disabled).toBe(true);
    expect(spinnerIn(s, 'task-sheet-add-comment')).not.toBeNull();
    expect(spinnerIn(s, 'task-sheet-add-subtask')).toBeNull();

    reply(201, { id: 'c3' });
    await settle();
    expect(s.el('task-sheet-new-comment').value).toBe('');
    expect(spinnerIn(s, 'task-sheet-add-comment')).toBeNull();

    await ionValue(s.el('task-sheet-new-comment'), 'Finished', 'ionInput');
    await click(s.el('task-sheet-add-comment'));
    expect(sentComments().map((call) => call.body)).toEqual([
      { task_id: 't1', text: 'Finished', attempt_key: expect.stringMatching(/^comment-[0-9a-f-]{36}$/) },
      { task_id: 't1', text: 'Finished', attempt_key: expect.stringMatching(/^comment-[0-9a-f-]{36}$/) },
    ]);
  });

  it('a comment longer than one line is sent with «Comment», never with Enter', async () => {
    const s = await setup();
    s.answer(201, { id: 'c3' });
    await ionValue(s.el('task-sheet-new-comment'), 'First line', 'ionInput');
    enter(s.el('task-sheet-new-comment'));
    await settle();
    expect(s.sent().filter((call) => call.path === '/api/task/comments')).toHaveLength(0);
  });
});

describe('TaskSheet: unsaved changes ask before closing (hub#1046, hub#1233, BASE-F05)', () => {
  it('a half-written comment: Back, «Close», Escape and a tap outside ask «Discard changes?»; «Keep editing» keeps it', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('task-sheet'),
      change: () => ionValue(s.el('task-sheet-new-comment'), 'Half done', 'ionInput'),
      restore: () => ionValue(s.el('task-sheet-new-comment'), '', 'ionInput'),
    });
  });

  it('a person chosen to assign and not assigned asks too', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    const choose = async (option: { id: string; label: string } | null) => {
      s.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === 'task-sheet-assign-to')!.vm.$emit('update:modelValue', option);
      await settle();
    };
    await expectUnsavedFormAsksBeforeClosing({ overlay: () => s.inDoc('task-sheet'), change: () => choose({ id: 'm2', label: 'Bea Ruiz' }), restore: () => choose(null) });
  });

  it('a half-written subtask asks on «Close» too; «Discard changes» closes it', async () => {
    await expectSheetDiscardsOnClose(await setup(), 'task-sheet', 'task-sheet-new-subtask', 'Buy bleach');
  });

  it('as opened, «Close», Escape and a tap outside close it without asking', async () => {
    const { expectUntouchedWindowClosesAtOnce } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUntouchedWindowClosesAtOnce(await setup(), 'task-sheet');
  });

  it('closing after discarding clears the half-written comment and subtask', async () => {
    const s = await setup();
    await ionValue(s.el('task-sheet-new-comment'), 'Half done', 'ionInput');
    await ionValue(s.el('task-sheet-new-subtask'), 'Buy bleach', 'ionInput');
    await s.wrapper.setProps({ open: false });
    await settle();
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.el('task-sheet-new-comment').value).toBe('');
    expect(s.el('task-sheet-new-subtask').value).toBe('');
  });
});
