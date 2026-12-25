// flow: FLOW-F13, FLOW-F28
// «Try it» showed a question that carries a datum of an earlier look-up cut short («¿Felicitamos hoy a»), under «Título».
// It names «La pregunta» as what comes from a step that has not run, still says who it would ask, and keeps the details it
// does know; the same for what the assistant is asked. At the three sizes; everything is named «E2E Pregunta …».
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { deleteFlowsNamed, expectInWords, manualFlow, triedStep, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const TAG = 'E2E Pregunta';
const STEPS = [
  { id: 's1', kind: 'query', operation: 'customer.customer.list', params: {}, result: 'first' },
  { id: 's2', kind: 'ask', title: '¿Felicitamos hoy a {{steps.s1.name}}?', details: 'Cumple años', role: '', hours: 2 },
  { id: 's3', kind: 'assistant', prompt: 'Felicita a {{steps.s1.name}}', tools: [], mode: 'ask' },
];

test.afterEach(() => deleteFlowsNamed(TAG));

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`«Probar» says that a question misses a datum of a step that has not run, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow', 'customer'], spanish: true }, async (page, context) => {
      const id = await manualFlow(context, `${TAG} ${at}`, STEPS, []);
      await openWhenFree(page, `${A}/flow/automations/${id}`);
      const question = await triedStep(page, 's2');
      await expect(question.locator('.flow-test__verdict')).toHaveText('Preguntaría a quien lleva el negocio y esperaría hasta 2 horas');
      await expect(question.locator('.flow-test__note')).toHaveText('Sale de un paso anterior que no ha corrido: La pregunta');
      await expect(question.locator('.flow-test__value')).toHaveText(['DetallesCumple años']);
      const assistant = shown(page).locator('[data-testid=flow-test-step-s3]');
      await expect(assistant.locator('.flow-test__note')).toHaveText('Sale de un paso anterior que no ha corrido: Qué le pides');
      await assistant.scrollIntoViewIfNeeded();
      await expectInWords(page, context);
      await capturedFitting(page, `FLOW-F13-question-missing-datum-${at}`, at);
      await saveSessionForTheSweep(context);
    });
  });
}
