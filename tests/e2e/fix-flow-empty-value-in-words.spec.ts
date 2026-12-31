// flow: FLOW-F11 FLOW-F25
// A condition against an empty text says «empty», never a gap, and what «Ask the assistant» answered is named by the
// step's number and kind, never by everything it is asked. «WhatsApp → appointment booked» (WhatsApp inbox) only
// carries on with a message that has text, and only sends what the assistant answered when it said something: its
// second step reads «… › Body not equal to empty» and its sending steps «Only if: <n>. Ask the assistant › Text not equal
// to empty; <n>. Ask the assistant › Text present: yes» and «… › Text equal to empty», in English and in Spanish
// («vacío»), with <n> the place of the assistant's step among the steps the app gives it. The owner of hub `a` at 390,
// 834 and 1440 px; each size leaves its captures. The automation is removed before each size and after the run.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { expectInWords, signedIn } from './flow-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

const KEY = 'FIX-HUB-FLOW-EMPTY-VALUE-IN-WORDS';
const ANSWER = 'whatsapp_inbox/appointment_from_whatsapp';
const ASSISTANT = 's10';
const SAID = {
  en: {
    guard: 'Body not equal to empty',
    has: (n: number) => `Only if: ${n}. Ask the assistant › Text not equal to empty; ${n}. Ask the assistant › Text present: yes`,
    lacks: 'Text equal to empty',
  },
  es: {
    guard: 'Texto distinto de vacío',
    has: (n: number) => `Solo si: ${n}. Pedírselo al asistente › Texto distinto de vacío; ${n}. Pedírselo al asistente › Texto está presente: sí`,
    lacks: 'Texto igual a vacío',
  },
};

function cleanUp(): void {
  const flows = `select id from flow_flow where recipe = '${ANSWER}'`;
  psql([`delete from flow_flowrun where flow_id in (${flows})`, `delete from flow_flow where id in (${flows})`].join('; '));
}

/** The guard on the message, the send of the answer and the apology when the assistant said nothing, with the
 *  assistant's step `asked`-th. */
async function expectEmptyInWords(page: Page, said: (typeof SAID)['en'], asked: number): Promise<void> {
  await expect(shown(page).locator('[data-testid="flow-step-open-s2"]')).toContainText(said.guard);
  await expect(shown(page).locator('[data-testid="flow-step-summary-s11"]')).toHaveText(said.has(asked));
  await expect(shown(page).locator('[data-testid="flow-step-summary-s14"]')).toContainText(said.lacks);
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F11 a condition says «empty» and names the assistant's step in a few words, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedIn(browser, '/flow/automations', viewport);
    try {
      const enabled = await api<{ flow: { id: string; steps: { id: string }[] } }>(context, A, 'POST', '/flow/recipes/enable', { recipe: ANSWER });
      expect(enabled.status, JSON.stringify(enabled.data)).toBe(200);
      const asked = enabled.data.flow.steps.findIndex((step) => step.id === ASSISTANT) + 1;
      expect(asked, 'the app gives it its assistant\'s step').toBeGreaterThan(0);
      await page.goto(`${A}/flow/automations/${enabled.data.flow.id}`);
      await expectEmptyInWords(page, SAID.en, asked);
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await shown(page).locator('[data-testid="flow-step-open-s2"]').scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-guard-${viewport.label}`);
      await shown(page).locator('[data-testid="flow-step-summary-s11"]').scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-only-if-${viewport.label}`);

      await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
      await page.goto(`${A}/flow/automations/${enabled.data.flow.id}`);
      await expectEmptyInWords(page, SAID.es, asked);
      await expectInWords(page, context);
      await shown(page).locator('[data-testid="flow-step-open-s2"]').scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-guard-es-${viewport.label}`);
      await shown(page).locator('[data-testid="flow-step-summary-s11"]').scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-only-if-es-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
