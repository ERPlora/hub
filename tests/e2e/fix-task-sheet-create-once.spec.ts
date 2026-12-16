// flow: TASK-F09 TASK-F10
// A double click on «Add subtask» or on «Comment» in a task's sheet made two subtasks or two comments: each click sent
// its own request before the button showed itself off. Now a double click makes one; clicking again later, on purpose,
// makes another (once a double tap has passed).
import { type Browser, expect, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { psql } from './psql';
import { cleanUp, named, post, rowOf, signedIn } from './task-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

/** How many POSTs the page sends to `path` from now on. */
function posts(page: Page, path: string): () => number {
  let sent = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === path) sent += 1;
  });
  return () => sent;
}

/** How many rows of `table` hold `text` in `column`, in the hub's database. */
const stored = (table: string, column: string, text: string): number =>
  Number(psql(`select count(*) from ${table} where ${column} = '${text}'`));

/** The owner, with the sheet of a new task open. */
async function sheetOfANewTask(browser: Browser) {
  const { context, page } = await signedIn(browser, '/task/tasks');
  const title = named('Paint the terrace');
  await post(context, '/task/tasks', { title });
  await rowOf(page, 'task-tasks', title).click();
  const sheet = page.locator('ion-modal[data-testid=task-sheet]');
  await expect(sheet.locator('[data-testid=task-sheet-title]')).toContainText(title);
  return { context, page, sheet };
}

test('TASK-F09 a double click on «Add subtask» adds one subtask, and a click later adds another', async ({ browser }) => {
  const { context, page, sheet } = await sheetOfANewTask(browser);
  try {
    const sent = posts(page, '/api/task/tasks');
    const subtitle = named('Measure the terrace');
    const box = sheet.locator('[data-testid=task-sheet-new-subtask] input');
    const heading = sheet.locator('[data-testid=task-sheet-subtasks-heading]');
    await box.fill(subtitle);
    await sheet.locator('[data-testid=task-sheet-add-subtask]').dblclick();
    await expect(box).toHaveValue('');
    await expect(heading).toHaveText('Subtasks (1)');
    expect(sent()).toBe(1);
    expect(stored('task_task', 'title', subtitle)).toBe(1);

    await afterADoubleTap(page);
    await box.fill(subtitle);
    await sheet.locator('[data-testid=task-sheet-add-subtask]').click();
    await expect(heading).toHaveText('Subtasks (2)');
    expect(sent()).toBe(2);
    expect(stored('task_task', 'title', subtitle)).toBe(2);
  } finally {
    await context.close();
  }
});

test('TASK-F10 a double click on «Comment» adds one comment, and a click later adds another', async ({ browser }) => {
  const { context, page, sheet } = await sheetOfANewTask(browser);
  try {
    const sent = posts(page, '/api/task/comments');
    const text = named('First quote 1250 with the fitting');
    const box = sheet.locator('[data-testid=task-sheet-new-comment] textarea');
    const heading = sheet.locator('[data-testid=task-sheet-comments-heading]');
    await box.fill(text);
    await sheet.locator('[data-testid=task-sheet-add-comment]').dblclick();
    await expect(box).toHaveValue('');
    await expect(heading).toHaveText('Comments (1)');
    expect(sent()).toBe(1);
    expect(stored('task_comment', 'text', text)).toBe(1);

    await afterADoubleTap(page);
    await box.fill(text);
    await sheet.locator('[data-testid=task-sheet-add-comment]').click();
    await expect(heading).toHaveText('Comments (2)');
    expect(sent()).toBe(2);
    expect(stored('task_comment', 'text', text)).toBe(2);
  } finally {
    await context.close();
  }
});
