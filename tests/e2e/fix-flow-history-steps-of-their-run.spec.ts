// flow: FLOW-F16 FLOW-F27
// A run of the History names its steps as they were when it ran, even after the step that failed is replaced
// (hub#5539). The owner of hub `a` runs a manual automation that calls an address that does not exist (`.invalid`,
// never resolved, so nothing leaves the machine), then replaces that call with a wait of one hour and saves: the run
// still says the call failed, in English and in Spanish, at 390, 834 and 1440 px; each size leaves its captures. Its
// automations are deleted however the test ends.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { deleteFlowsNamed, expectInWords, manualFlow, openRun, ownerOnAutomations, workerCalls } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';
import { A } from './stack';

const KEY = 'FIX-HUB-FLOW-HISTORY-STEPS-OF-THEIR-RUN';
const TAG = 'E2E FlowHistoryStepsOfTheirRun';
const HOST = 'qa-replaced-step.invalid';
const READ = [
  { language: 'en', status: 'Stopped by an error', line: `Call ${HOST}: It could not reach “${HOST}”.` },
  { language: 'es', status: 'Se paró por un error', line: `Llamar a ${HOST}: No ha podido llegar a «${HOST}».` },
];

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

for (const viewport of VIEWPORTS) {
  test(`FLOW-F16 a run still names the call that failed after that step is replaced by a wait, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page, name } = await ownerOnAutomations(browser, viewport, TAG);
    try {
      const call = { id: 's1', kind: 'http', method: 'POST', url: `https://${HOST}/notice`, headers: {}, body: '', timeout: 5 };
      const flowId = await manualFlow(context, name, [call], [`http:https://${HOST}`]);
      expect((await api(context, A, 'POST', '/flow/flows/run', { id: flowId })).status).toBe(200);
      workerCalls(flowId);
      const replaced = await api(context, A, 'POST', '/flow/flows/update', { id: flowId, steps: [{ id: 's1', kind: 'delay', seconds: 3600 }] });
      expect(replaced.status, JSON.stringify(replaced.data)).toBe(200);

      for (const { language, status, line } of READ) {
        await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
        await page.goto(`${A}/flow/automations/${flowId}?tab=history`);
        const ran = await openRun(page, status);
        await expect(ran.locator('[data-testid^=flow-run-steps-] li')).toHaveText([line]);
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
