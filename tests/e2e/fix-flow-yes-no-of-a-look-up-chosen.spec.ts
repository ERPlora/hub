// flow: FLOW-F11 FLOW-F25
// A condition on a datum of yes or no a look-up leaves («1. Buscar clientes › Activo igual a») offers «Sí» and «No» to
// choose, never a box to type in, in «Solo sigue si…» and in a step's «Solo si…», and holds for an active customer: the
// task is created. One saved before with «Sí» typed opens with «Sí» chosen and holds the same. In Spanish, at the three
// sizes; everything is named «E2E Sí o no …» and removed.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { cleanUp as cleanCustomers, createCard, e2eName } from './customer-helpers';
import { choose, confirmDialog, deleteFlowsNamed, manualFlow, openRun, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const KEY = 'FIX-FLOW-YES-NO-OF-A-LOOK-UP';
const TAG = 'E2E Sí o no';
const ACTIVE = 'steps.s1.is_active';
const GRANTS = ['customer.customer.list', 'task.task.create'];

const lookUpOf = (customer: string) => ({ id: 's1', kind: 'query', operation: 'customer.customer.list', params: { search: customer }, result: 'first' });
const taskCalled = (id: string, title: string) => ({ id, kind: 'command', operation: 'task.task.create', params: { title } });
const tasksCalled = (title: string): string => psql(`select count(*) from task_task where title = '${title}'`);

function cleanUp(): void {
  deleteFlowsNamed(TAG);
  psql(`delete from task_task where title like '${TAG}%'`);
  cleanCustomers();
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

/** Puts «Activo» of the customer found in the first row of the conditions `cond`, sees that its value is a list of «Sí»
 *  and «No», captured as `shot`, and chooses «No» and then «Sí» in it. */
async function activeIsChosen(page: Page, cond: string, shot: string, at: string): Promise<void> {
  const editor = shown(page);
  await editor.locator(`[data-testid=${cond}-add]`).click();
  await choose(page, `${cond}-path-0`, '1. Buscar clientes › Activo');
  const value = editor.locator(`[data-testid=${cond}-value-0]`);
  await expect(value.locator('.select-text')).toHaveText('Sí');
  await value.click();
  const list = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
  await expect(list.locator('ion-radio')).toHaveText(['Sí', 'No']);
  await capturedFitting(page, `${shot}-list-${at}`, at);
  await list.locator('ion-radio').nth(1).click();
  await expect(list).toHaveCount(0);
  await expect(value.locator('.select-text')).toHaveText('No');
  await choose(page, `${cond}-value-0`, 'Sí');
  await expect(value.locator('.select-text')).toHaveText('Sí');
  await value.scrollIntoViewIfNeeded();
  await capturedFitting(page, `${shot}-${at}`, at);
}

async function save(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=flow-editor-save]').click();
  await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
}

/** Runs the automation on view by hand: its history says it finished well. */
async function runsWell(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=flow-editor-run]').click();
  await confirmDialog(page, '¿Ejecutarla ahora?');
  await shown(page).locator('[data-testid=flow-editor-tab-history]').click();
  await openRun(page, 'Terminó bien');
}

/** An automation that looks up `customer` and creates the task `title`, switched on and open in its editor. */
async function opened(context: BrowserContext, page: Page, name: string, steps: unknown[]): Promise<void> {
  const id = await manualFlow(context, name, steps, GRANTS);
  await openWhenFree(page, `${A}/flow/automations/${id}`);
}

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`a yes or no a look-up leaves is compared with one chosen, and holds, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow', 'customer', 'task'], spanish: true }, async (page, context) => {
      const customer = e2eName('Rosa');
      await createCard(context, { name: customer });
      const stamp = `${at} ${Date.now().toString(36)}`;

      // «Solo si…» of the task that is there, and «Solo sigue si…» added after it with another task.
      const [first, second] = [`${TAG} uno ${stamp}`, `${TAG} dos ${stamp}`];
      await opened(context, page, `${TAG} elegido ${stamp}`, [lookUpOf(customer), taskCalled('s2', first)]);
      const editor = shown(page);
      await editor.locator('[data-testid=flow-step-open-s2]').click();
      await editor.locator('[data-testid=flow-step-options-toggle-s2]').click();
      await editor.locator('[data-testid=flow-step-runif-s2]').click();
      await activeIsChosen(page, 'flow-step-runif-cond-s2', `${KEY}-only-if`, at);
      await editor.locator('[data-testid=flow-editor-add-condition]').click();
      await activeIsChosen(page, 'flow-step-cond-s3', `${KEY}-continue`, at);
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await editor.locator('[data-testid=flow-step-action-s4] input').click();
      await page.locator('[data-testid="flow-step-action-s4-option-task.task.create"]').click();
      await editor.locator('[data-testid=flow-step-param-s4-title-text-0]').fill(second);
      await save(page);
      await runsWell(page);
      expect([tasksCalled(first), tasksCalled(second)]).toEqual(['1', '1']);

      // Saved before with «Sí» typed: it opens chosen, and holds.
      const typed = `${TAG} escrito ${stamp}`;
      await opened(context, page, typed, [lookUpOf(customer), { id: 's2', kind: 'condition', when: { [ACTIVE]: { eq: 'Sí' } } }, taskCalled('s3', typed)]);
      await shown(page).locator('[data-testid=flow-step-open-s2]').click();
      const value = shown(page).locator('[data-testid=flow-step-cond-s2-value-0]');
      await expect(value.locator('.select-text')).toHaveText('Sí');
      await value.scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-typed-before-${at}`, at);
      await saveSessionForTheSweep(context);
      await runsWell(page);
      expect(tasksCalled(typed)).toBe('1');
    });
  });
}
