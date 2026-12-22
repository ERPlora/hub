// flow: FLOW-F09 FLOW-F11 FLOW-F28
// A wait below its least is not saved, and its field says why (hub#3442). The owner of hub `a`, in Spanish, opens an
// automation that asks someone first, waiting 5 hours, and then waits an hour. In «Cuánto esperar la respuesta» they
// type 0 and press «Guardar»: the reason shows in red under that field, which still says 0, and the automation keeps
// its 5 hours, as it does on opening it again. Correcting it to 6 takes the reason away and saves 6. The same with the
// wait: 0 hours is refused under its field in the words of a wait, its unit stays in hours, and it keeps its hour. At
// 390, 834 and 1440 px, each size with its captures; what it creates is deleted however the test ends.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { deleteFlowsNamed, expectInWords, manualFlow } from './flow-helpers';
import { asSpanishOwner } from './flow-flows-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

const KEY = 'FIX-HUB-FLOW-WAIT-BELOW-MINIMUM';
const TAG = 'E2E FlowWaitMin';
const AT_LEAST_ONE = 'Debe ser mayor o igual que 1.';
const A_WAIT = 'Una espera va de un minuto a 30 días.';

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

type Kept = { steps: { kind: string; hours?: number; seconds?: number }[] };

/** What the automation `id` keeps, as its editor reads it on opening. */
async function kept(context: BrowserContext, id: string): Promise<Kept['steps']> {
  const detail = await api<Kept>(context, A, 'GET', `/flow/flows/detail?id=${id}`);
  expect(detail.status).toBe(200);
  return detail.data.steps;
}

/** Types `amount` in the number field `testid` and presses «Guardar». */
async function typeAndSave(page: Page, testid: string, amount: string): Promise<Locator> {
  const field = shown(page).locator(`[data-testid=${testid}]`);
  await field.locator('input').fill(amount);
  await afterADoubleTap(page);
  await shown(page).locator('[data-testid=flow-editor-save]').click();
  return field;
}

for (const viewport of VIEWPORTS) {
  test(`FLOW-F28 and FLOW-F11: a wait below its least shows why under its field and is not saved, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(150_000);
    await asSpanishOwner(browser, viewport, async (page) => {
      const context = page.context();
      const ask = { id: 's1', kind: 'ask', title: `${TAG} ¿devolvemos?`, details: '', role: '', hours: 5, on_no: 'stop', on_timeout: 'no' };
      const id = await manualFlow(context, `${TAG} ${viewport.label} ${Date.now().toString(36)}`, [ask, { id: 's2', kind: 'delay', seconds: 3600 }], []);
      await page.goto(`${A}/flow/automations/${id}`);
      await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
      const notice = shown(page).locator('[data-testid=flow-editor-notice]');

      await shown(page).locator('[data-testid=flow-step-open-s1]').click();
      const hours = await typeAndSave(page, 'flow-ask-hours-s1', '0');
      await expect(hours.locator('.error-text')).toHaveText(AT_LEAST_ONE);
      await expect(hours).toHaveClass(/ion-invalid/);
      await expect(hours.locator('input')).toHaveValue('0');
      await expect(notice).toHaveCount(0);
      expect((await kept(context, id))[0].hours).toBe(5);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-ask-${viewport.label}`);

      await hours.locator('input').fill('6');
      await expect(hours.locator('.error-text')).toBeHidden();
      await afterADoubleTap(page);
      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await expect(notice).toHaveText('Guardada.');
      expect((await kept(context, id))[0].hours).toBe(6);

      await shown(page).locator('[data-testid=flow-step-open-s2]').click();
      const amount = await typeAndSave(page, 'flow-step-amount-s2', '0');
      await expect(amount.locator('.error-text')).toHaveText(A_WAIT);
      await expect(amount.locator('input')).toHaveValue('0');
      await expect(shown(page).locator('[data-testid=flow-step-unit-s2]')).toHaveJSProperty('value', 'hours');
      await expect(shown(page).locator('[data-testid=flow-step-open-s2]')).toHaveText('Esperar 0 horas');
      await expect(notice).toHaveCount(0);
      expect((await kept(context, id))[1].seconds).toBe(3600);
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-wait-${viewport.label}`);
      await saveSessionForTheSweep(context);
    });
  });
}
