// flow: TASK-F01 TASK-F09 TASK-F10 TASK-F13
// The answer of a write of Tasks lost on its way in Chrome (hub#4538), the connection cut after the server did it: a new
// task, a subtask, a comment and a task added to a project. The screen says that it could not be confirmed and keeps what
// was typed, and pressing again is answered with what the first try made: there is one of each. Everything is named
// «E2E Task …» and removed after.
import { expect, test } from '@playwright/test';

import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanUp, named, openedProject, openedTask, rowOf, signedIn } from './task-helpers';
import { toastSaying } from './toast-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

const TASK_SAID = 'We couldn’t confirm whether the task was created. Creating it again won’t duplicate it.';
const tasksCalled = (title: string) => psql(`select count(*) from task_task where title = '${title}'`);

test('TASK-F01: «Create task» after a lost answer leaves one task', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/task/tasks');
  try {
    const title = named('Lost task');
    await shown(page).locator('[data-testid=task-tasks-add]').click();
    const form = page.locator('ion-modal[data-testid=task-form]');
    await form.locator('[data-testid=task-form-title] input').fill(title);
    const at = { submit: form.locator('[data-testid=task-form-submit]'), notice: form.locator('[data-testid=task-form-error]') };
    await pressedTwice(page, at, { path: '/task/tasks', status: 201, said: TASK_SAID, capture: 'task-create' });
    await expect(form).toBeHidden();
    await expect(rowOf(page, 'task-tasks', title)).toHaveCount(1);
    expect(tasksCalled(title)).toBe('1');
  } finally {
    await context.close();
  }
});

for (const { flow, what, box, submit, path, said, rows } of [
  {
    flow: 'TASK-F09',
    what: 'subtask',
    box: 'task-sheet-new-subtask] input',
    submit: 'task-sheet-add-subtask',
    path: '/task/tasks',
    said: 'We couldn’t confirm whether the subtask was added. Adding it again won’t duplicate it.',
    rows: tasksCalled,
  },
  {
    flow: 'TASK-F10',
    what: 'comment',
    box: 'task-sheet-new-comment] textarea',
    submit: 'task-sheet-add-comment',
    path: '/task/comments',
    said: 'We couldn’t confirm whether the comment was added. Commenting again won’t duplicate it.',
    rows: (text: string) => psql(`select count(*) from task_comment where text = '${text}'`),
  },
]) {
  test(`${flow}: a ${what} added again after a lost answer is one ${what}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/task/tasks');
    try {
      const sheet = await openedTask(context, page, named(`Holds a ${what}`));
      const typed = named(`Lost ${what}`);
      const input = sheet.locator(`[data-testid=${box}`);
      await input.first().fill(typed);
      const at = { submit: sheet.locator(`[data-testid=${submit}]`), notice: sheet.locator('[data-testid=task-sheet-error]'), scrolls: true };
      await pressedTwice(page, at, { path, status: 201, said, capture: `task-${what}` });
      await expect(input.first()).toHaveValue('');
      await expect(at.notice).toHaveCount(0);
      await expect(sheet.getByText(typed)).toHaveCount(1);
      expect(rows(typed)).toBe('1');
    } finally {
      await context.close();
    }
  });
}

test('TASK-F13: «Add task» after a lost answer leaves one task in the project', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/task/projects');
  try {
    const sheet = await openedProject(context, page, named('Lost project'));
    const title = named('Lost in a project');
    const input = sheet.locator('[data-testid=task-project-sheet-new-task] input');
    await input.fill(title);
    const at = { submit: sheet.locator('[data-testid=task-project-sheet-add-task]'), notice: toastSaying(page, TASK_SAID), scrolls: true };
    await pressedTwice(page, at, { path: '/task/tasks', status: 201, said: TASK_SAID, capture: 'task-in-project' });
    await expect(input).toHaveValue('');
    await expect(sheet.locator('tbody').getByText(title)).toHaveCount(1);
    expect(tasksCalled(title)).toBe('1');
  } finally {
    await context.close();
  }
});
