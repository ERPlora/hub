// flow: FLOW-F10 FLOW-F11 FLOW-F13 FLOW-F16
// The data of a step are filled in by what they take, in Spanish and at the three sizes: «Vence» of «Crear una tarea» is
// chosen in the calendar (hub#4445), «Etiquetas» value by value (hub#4475), and a later condition on the priority the
// task was left with, in its list (hub#4471). «Probar» says them in words and the run creates the task and goes past the
// condition. Everything is named «E2E Datos …» and removed.
import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { openWhenFree } from './busy-page';
import { pickDay } from './date-time-fields';
import { choose, deleteFlowsNamed, manualFlow, triedStep } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const KEY = 'FLOW-F11-values-by-kind';
const TAG = 'E2E Datos';
const PARAM = 'flow-step-param-s1';

function cleanUp(): void {
  deleteFlowsNamed(TAG);
  psql(`delete from task_task where title like '${TAG}%'`);
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

/** What the task `name` of high priority leaves to a condition that asks for a low one, and what follows it. */
const steps = (name: string) => [
  { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: name, priority: 'high' } },
  { id: 's2', kind: 'condition', when: { 'steps.s1.priority': { eq: 'low' } } },
  { id: 's3', kind: 'command', operation: 'task.task.create', params: { title: `${name} después` } },
];

async function add(page: Page, datum: string): Promise<void> {
  await choose(page, 'flow-step-addinfo-s1', datum);
}

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`a day is chosen, a list filled in value by value and what a step leaves compared by its name, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/');
    const turnedOn: string[] = [];
    try {
      await turnOnMissing(context, A, ['flow', 'task'], turnedOn);
      const name = `${TAG} ${at}`;
      const id = await manualFlow(context, name, steps(name), ['task.task.create']);
      await openWhenFree(page, `${A}/flow/automations/${id}`);
      const editor = shown(page);
      await editor.locator('[data-testid=flow-step-open-s1]').click();
      await add(page, 'Vence');
      await pickDay(page, editor.locator(`[data-testid=${PARAM}-due_date-date]`), '2027-01-15');
      await add(page, 'Etiquetas');
      await editor.locator(`[data-testid=${PARAM}-tags-0-text-0]`).fill('urgente');
      await editor.locator(`[data-testid=${PARAM}-tags-add]`).click();
      await editor.locator(`[data-testid=${PARAM}-tags-1-text-0]`).fill('fiscal');
      await editor.locator(`[data-testid=${PARAM}-tags]`).scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-day-and-list-${at}`, at);

      const line = editor.locator('[data-testid=flow-step-open-s2]');
      await expect(line).toContainText('Prioridad igual a Baja');
      await line.click();
      await choose(page, 'flow-step-cond-s2-value-0', 'Alta');
      await expect(line).toContainText('Prioridad igual a Alta');
      await line.scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-condition-${at}`, at);

      await editor.locator('[data-testid=flow-editor-save]').click();
      await expect(editor.locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
      const tried = await triedStep(page, 's1');
      await expect(tried).toContainText('15 ene 2027');
      await expect(tried).toContainText('urgente, fiscal');
      await tried.scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-try-${at}`, at);
      await saveSessionForTheSweep(context);

      const run = await api(context, A, 'POST', '/flow/flows/run', { id, input: {} });
      expect(run.status, JSON.stringify(run.data)).toBeLessThan(300);
      const made = () => psql(`select title || '|' || coalesce(due_date::text, '') || '|' || (tags::jsonb)::text from task_task where title like '${name}%' order by title`);
      await expect.poll(made, { timeout: 30_000 }).toContain(`${name}|2027-01-15|["urgente", "fiscal"]`);
      await expect.poll(made, { timeout: 30_000 }).toContain(`${name} después||[]`);
    } finally {
      await turnOffTurnedOn(context, A, turnedOn);
      await context.close();
    }
  });
}
