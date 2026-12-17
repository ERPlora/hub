// A record opened from a list of Staff or Tasks has an address of its own, in a window over the list
// (`open=<id>&modal=record`, kept by the list's DataTable): a person's record, a role and a time-off request of Staff, and
// a project's and a task's sheet of Tasks, also one of «My tasks», a view kept in the address whose table writes the
// record under its prefix (`mine.open`). At 390, 834 and 1440 each one comes back after a reload, opens from its link in
// a new tab, closes with Back and copies its link with «Copy link», which says so in a toast. Opened from a link with no
// list behind it, closing it puts the list in its place instead of adding an entry.
// flow: STAFF-F02, STAFF-F04, STAFF-F08, STAFF-F18
// flow: TASK-F03, TASK-F04, TASK-F13
import { expect, type Locator, type Page, test } from '@playwright/test';

import { login, saveSessionForTheSweep } from './login';
import { allowsTheClipboard, holds, modal, opensInItsWindow, rowOf } from './record-address-helpers';
import { OWNER } from './saas-sign-in';
import { A } from './stack';
import { recordOf, staffCleanUp } from './staff-helpers';
import { cleanUp as cleanTasks, named, post } from './task-helpers';

/** Every person and role this spec makes starts like this. */
const STAFF = 'E2E Addr';
const stamp = (): string => Date.now().toString(36);

allowsTheClipboard();

test.afterAll(() => {
  cleanTasks();
  staffCleanUp(STAFF);
});

/** The list at `path`, searched down to `text` (with the prefix of its table). */
const searched = (path: string, text: string, prefix = ''): string => `${A}${path}${path.includes('?') ? '&' : '?'}${prefix}search=${encodeURIComponent(text)}`;
/** The row of `id` in the table `testid`, by its name: on a narrow screen the middle of a Tasks row is the arrow that
 *  opens the row, not the row. */
const byName = (testid: string, id: string) => (tab: Page) => rowOf(testid, id)(tab).locator('th');
/** Waits until `window` shows `text` in its part `testid`. */
const titled = (window: (tab: Page) => Locator, testid: string, text: string) => (tab: Page) =>
  expect(window(tab).locator(`[data-testid=${testid}]`)).toContainText(text);

test('STAFF-F02: a person’s record opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/staff/members');
  await saveSessionForTheSweep(context);
  const first = `${STAFF} ${stamp()}`;
  const person = await post<{ id: string }>(context, '/staff/members', { first_name: first, last_name: 'Gil' });
  const window = modal('staff-member-form');
  await opensInItsWindow(page, context, {
    list: searched('/staff/members', first),
    id: person.id,
    row: rowOf('staff-members', person.id),
    window,
    shows: (tab) => holds(window(tab), 'staff-member-form-first_name', first),
    copy: 'staff-member-form-copy-link',
    close: 'staff-member-form-close',
    shot: 'staff-member',
  });
});

test('STAFF-F04: a role opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/staff/roles');
  const name = `${STAFF} ${stamp()}`;
  const role = await post<{ id: string }>(context, '/staff/roles', { name });
  const window = modal('staff-role-form');
  await opensInItsWindow(page, context, {
    list: searched('/staff/roles', name),
    id: role.id,
    row: rowOf('staff-roles', role.id),
    window,
    shows: (tab) => holds(window(tab), 'staff-role-form-name', name),
    copy: 'staff-role-form-copy-link',
    close: 'staff-role-form-close',
    shot: 'staff-role',
  });
});

test('STAFF-F18: a time-off request opens with its reason at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/staff/time-off');
  const first = `${STAFF} ${stamp()}`;
  const person = await post<{ id: string }>(context, '/staff/members', { first_name: first, last_name: 'Ruiz' });
  const reason = `Wedding ${stamp()}`;
  const request = await post<{ id: string }>(context, '/staff/time_off', {
    member_id: person.id,
    leave_type: 'vacation',
    start_date: '2031-03-02',
    end_date: '2031-03-06',
    is_full_day: true,
    reason,
  });
  const window = modal('staff-time-off-detail');
  await opensInItsWindow(page, context, {
    list: searched('/staff/time-off', first),
    id: request.id,
    row: rowOf('staff-time-off', request.id),
    window,
    shows: titled(window, 'staff-time-off-detail-fields', reason),
    copy: 'staff-time-off-detail-copy-link',
    close: 'staff-time-off-detail-close',
    shot: 'staff-time-off',
  });
});

test('TASK-F13: a project’s sheet opens at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/task/projects');
  const name = named('Addr');
  const project = await post<{ id: string }>(context, '/task/projects', { code: `e2e-addr-${stamp()}`, name });
  const window = modal('task-project-sheet');
  await opensInItsWindow(page, context, {
    list: searched('/task/projects', name),
    id: project.id,
    row: byName('task-projects', project.id),
    window,
    shows: titled(window, 'task-project-sheet-title', name),
    copy: 'task-project-sheet-copy-link',
    close: 'task-project-sheet-close',
    shot: 'task-project',
  });
});

test('TASK-F04: a task’s sheet opens at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/task/tasks');
  const title = named('Addr');
  const task = await post<{ id: string }>(context, '/task/tasks', { title });
  const window = modal('task-sheet');
  await opensInItsWindow(page, context, {
    list: searched('/task/tasks', title),
    id: task.id,
    row: byName('task-tasks', task.id),
    window,
    shows: titled(window, 'task-sheet-title', title),
    copy: 'task-sheet-copy-link',
    close: 'task-sheet-close',
    shot: 'task',
  });
});

test('TASK-F03: «My tasks» is in the address, and one of my tasks opens at its own address under its table’s prefix', async ({ page, context }) => {
  await login(page, A, '/task/tasks');
  const me = await recordOf(context, OWNER.email, `${STAFF} Owner`);
  const title = named('Mine');
  const task = await post<{ id: string }>(context, '/task/tasks', { title, assigned_to_id: me.id });
  const window = modal('task-sheet');
  await opensInItsWindow(page, context, {
    prefix: 'mine.',
    list: searched('/task/tasks?view=mine', title, 'mine.'),
    id: task.id,
    row: byName('task-mine', task.id),
    window,
    shows: titled(window, 'task-sheet-title', title),
    copy: 'task-sheet-copy-link',
    close: 'task-sheet-close',
    shot: 'task-mine',
  });
});
