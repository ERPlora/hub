// flow: FLOW-F09, FLOW-F15, FLOW-F06
// The answer of a write of Automations lost on its way in Chrome (hub#4538), the connection cut after the server made
// it. The screen says that it could not be confirmed, and pressing again answers with what the first try made: one
// automation saved, one run of «Run now» (one task made by its step), one copy. What this file makes is deleted after it.
import { expect, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { confirmDialog, deleteFlowsNamed, manualFlow, signedIn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { loseTheAnswer, pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { capturedAtSizes, REVIEW_SIZES } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const TAG = `E2E Lost flow ${stamp()}`;
const DESK = { width: 1440, height: 900 };

const forget = () => {
  deleteFlowsNamed(TAG);
  deleteFlowsNamed(`Copy of ${TAG}`);
  psql(`delete from task_task where title like '${TAG}%'`);
};
test.beforeAll(forget);
test.afterAll(forget);

const count = (sql: string) => Number(psql(sql));

test('FLOW-F09: «Save» of a new automation after a lost answer leaves one automation', async ({ browser }) => {
  const name = `${TAG} new ${stamp()}`;
  const { context, page } = await signedIn(browser, '/flow/automations/new', DESK);
  try {
    await shown(page).locator('[data-testid=flow-editor-name] input').fill(name);
    const submit = shown(page).locator('[data-testid=flow-editor-save]');
    await pressedTwice(
      page,
      { submit, notice: shown(page).locator('[data-testid=flow-editor-error]') },
      {
        path: '/flow/flows',
        status: 201,
        said: 'We couldn’t confirm whether the automation was created. Saving again won’t create it twice.',
        capture: 'flow-new',
      },
    );
    await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/);
    await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Saved.');
    expect(count(`select count(*) from flow_flow where name = '${name}'`)).toBe(1);
  } finally {
    await context.close();
  }
});

test('FLOW-F15: «Run now» after a lost answer runs it once', async ({ browser }) => {
  const name = `${TAG} run ${stamp()}`;
  const { context, page } = await signedIn(browser, '/flow/automations', DESK);
  try {
    await saveSessionForTheSweep(context);
    const step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: name } };
    const id = await manualFlow(context, name, [step], ['task.task.create']);
    await page.goto(`${A}/flow/automations/${id}`);
    const run = shown(page).locator('[data-testid=flow-editor-run]');
    const notice = shown(page).locator('[data-testid=flow-editor-error]');
    const answer = await loseTheAnswer(page, '/flow/flows/run');
    await run.click();
    await confirmDialog(page, 'Run it now?');
    await expect(notice).toHaveText('We couldn’t confirm whether the automation ran. Running it again won’t run it twice.');
    expect(answer().status).toBe(200);
    await capturedAtSizes(page, 'lost-answer-flow-run', REVIEW_SIZES, async () => {
      await expect(run).toBeInViewport();
    });
    await run.click();
    await confirmDialog(page, 'Run it now?');
    await expect(toastSaying(page, 'Run. See it in History.')).toBeVisible();
    expect(count(`select count(*) from task_task where title = '${name}'`)).toBe(1);
    expect(count(`select count(*) from flow_flowrun where flow_id = '${id}'`)).toBe(1);
  } finally {
    await context.close();
  }
});

test('FLOW-F06: «Make a copy» after a lost answer leaves one copy', async ({ browser }) => {
  const name = `${TAG} copy ${stamp()}`;
  const { context, page } = await signedIn(browser, '/flow/automations', DESK);
  try {
    const id = await manualFlow(context, name, [], []);
    await page.reload();
    await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
    await expect(shown(page).locator('[data-testid=flow-list-row]')).toHaveCount(1);
    const copy = shown(page).locator(`[data-testid=flow-list-row-${id}-duplicate]`);
    const answer = await loseTheAnswer(page, '/flow/flows/duplicate');
    await copy.click();
    await expect(toastSaying(page, 'We couldn’t confirm whether the copy was made. Copying again won’t make it twice.')).toBeVisible();
    expect(answer().status).toBe(201);
    await afterADoubleTap(page);
    await copy.click();
    await expect(toastSaying(page, 'Copied, and the copy is paused.')).toBeVisible();
    expect(count(`select count(*) from flow_flow where name like 'Copy of ${name}%'`)).toBe(1);
  } finally {
    await context.close();
  }
});
