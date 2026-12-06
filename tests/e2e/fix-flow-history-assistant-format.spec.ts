// flow: FLOW-F16 FLOW-F38
// What the assistant answered at a step of an automation reads in its History with the format of the assistant's
// panel: a table with its header and rows, a list and a quote, never their «|», «---» or «>» (hub#2600). The owner of
// hub `a` has a manual automation whose run ended as the assistant leaves one, asked and then answered (set through
// the database: the real turn with the assistant is fix-flow-assistant-step.spec.ts's); its History is opened in
// English and in Spanish, captured at the three sizes. Its automations are deleted however the test ends.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { A } from './stack';
import { deleteFlowsNamed, manualFlow, openRun, ownerOnAutomations } from './flow-helpers';
import { capturedAtEachSize } from './screen';

const KEY = 'FIX-HUB-FLOW-HISTORY-ASSISTANT-FORMAT';
const TAG = 'E2E FlowAnswerFormat';
const ANSWER = [
  'Three customers have «QA» in their name:',
  '',
  '| Customer | Stage | Purchases |',
  '|---|---|---|',
  '| Carmen Ruiz QA | Active | 2 |',
  '| Pedro QA | First purchase | 1 |',
  '| Rosa QA | Potential | 0 |',
  '',
  '- Tell me who has a birthday today',
  '- I will write the greeting for them',
  '',
  '> Happy birthday! Today you have a gift waiting at the counter.',
].join('\n');

/** The run of `flowId` ended as the assistant leaves one: asked, and then what it answered. */
function answeredByTheAssistant(flowId: string): string {
  // Built by Postgres, not as a JSON literal: `psql` hands the statement to the shell inside double quotes.
  const entry = (outcome: string, more = '') => `jsonb_build_object('step', 's1', 'kind', 'assistant', 'outcome', '${outcome}', 'at', now()${more})`;
  const log = `jsonb_build_array(${entry('thinking')}, ${entry('assistant_answered', `, 'text', '${ANSWER}'`)})`;
  psql(`delete from flow_question where flow_id = '${flowId}'`);
  psql(`update flow_flowrun set status = 'succeeded', finished_at = now(), log = ${log} where flow_id = '${flowId}'`);
  return psql(`select id from flow_flowrun where flow_id = '${flowId}'`);
}

/** The steps of the run that finished well, opened: the answer painted as a table, a list and a quote. */
async function answerPainted(page: Page, status: string, lead: string): Promise<Locator> {
  const steps = (await openRun(page, status)).locator('[data-testid^=flow-run-steps-]');
  await expect(steps).toContainText(lead);
  await expect(steps.locator('table th')).toHaveText(['Customer', 'Stage', 'Purchases']);
  await expect(steps.locator('table tbody tr')).toHaveCount(3);
  await expect(steps.locator('li li')).toHaveText(['Tell me who has a birthday today', 'I will write the greeting for them']);
  await expect(steps.locator('blockquote')).toHaveText('Happy birthday! Today you have a gift waiting at the counter.');
  await expect(steps).not.toContainText('|');
  await expect(steps).not.toContainText('---');
  await expect(steps).not.toContainText('>');
  return steps;
}

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

test('FLOW-F16 what the assistant answered reads in the History with its format, in English and in Spanish', async ({ browser }) => {
  test.setTimeout(180_000);
  const desk = { label: '1440', width: 1440, height: 900 };
  const { context, page, name } = await ownerOnAutomations(browser, desk, TAG);
  try {
    const flowId = await manualFlow(context, name, [{ id: 's1', kind: 'ask', title: `${name}?` }], []);
    expect((await api(context, A, 'POST', '/flow/flows/run', { id: flowId, input: {} })).status).toBe(200);
    const runId = answeredByTheAssistant(flowId);

    await page.goto(`${A}/flow/automations/${flowId}?tab=history`);
    await answerPainted(page, 'Finished well', 'The assistant answered:');
    await capturedAtEachSize(page, `${KEY}-en`, `flow-run-steps-${runId}`);

    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await page.goto(`${A}/flow/automations/${flowId}?tab=history`);
    await answerPainted(page, 'Terminó bien', 'El asistente ha contestado:');
    await capturedAtEachSize(page, `${KEY}-es`, `flow-run-steps-${runId}`);
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});
