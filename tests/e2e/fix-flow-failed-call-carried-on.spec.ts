// flow: FLOW-F16 FLOW-F25 FLOW-F27
// A call to another system that fails with «If it fails, carry on» says in History why it failed and that the run
// went on, never also that it stopped (hub#3892). The owner of hub `a` runs a manual automation that calls an address
// that does not exist (`.invalid`, never resolved, so nothing leaves the machine) and then creates a task, and reads
// its steps in English and in Spanish, at 390, 834 and 1440 px; each size leaves its captures. Its automations and
// their tasks are deleted however the test ends.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { deleteFlowsNamed, expectInWords, manualFlow, openRun, ownerOnAutomations, workerCalls } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';
import { A } from './stack';

const KEY = 'FIX-HUB-FLOW-FAILED-CALL-CARRIED-ON';
const TAG = 'E2E FlowCallCarriedOn';
const HOST = 'qa-carried-on.invalid';
const READ = [
  {
    language: 'en',
    status: 'Finished well',
    steps: [`Call ${HOST}: It could not reach “${HOST}”. It carried on with the next steps.`, 'Did: Create a task'],
  },
  {
    language: 'es',
    status: 'Terminó bien',
    steps: [`Llamar a ${HOST}: No ha podido llegar a «${HOST}». Siguió con los pasos siguientes.`, 'Hizo: Crear una tarea'],
  },
];

function cleanUp(): void {
  deleteFlowsNamed(TAG);
  psql(`delete from task_task where title like '${TAG}%'`);
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F25 a call that failed and let the run go on does not say that it stopped, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page, name } = await ownerOnAutomations(browser, viewport, TAG);
    try {
      const call = { id: 's1', kind: 'http', method: 'POST', url: `https://${HOST}/notice`, headers: {}, body: '', timeout: 5, on_error: 'continue' };
      const task = { id: 's2', kind: 'command', operation: 'task.task.create', params: { title: `${TAG} follow-up` } };
      const flowId = await manualFlow(context, name, [call, task], [`http:https://${HOST}`, 'task.task.create']);
      expect((await api(context, A, 'POST', '/flow/flows/run', { id: flowId })).status).toBe(200);
      workerCalls(flowId);

      for (const { language, status, steps } of READ) {
        await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
        await page.goto(`${A}/flow/automations/${flowId}?tab=history`);
        const ran = await openRun(page, status);
        await expect(ran.locator('[data-testid^=flow-run-steps-] li')).toHaveText(steps);
        await expectInWords(page, context);
        await noHorizontalScroll(page, viewport.label);
        await capture(page, `${KEY}-${language}-${viewport.label}`);
      }
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
