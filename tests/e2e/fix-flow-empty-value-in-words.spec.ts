// flow: FLOW-F11
// A condition against an empty text says «empty», never a gap: «Tell the customer by WhatsApp when their reservation is
// confirmed» (WhatsApp inbox) only carries on with a reservation that has a phone, and its second step reads «… not equal to
// empty» («distinto de vacío»). The owner of hub `a` at 390, 834 and 1440 px, in English and in Spanish; each size leaves its
// captures.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { expectInWords, signedIn } from './flow-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

const KEY = 'FIX-HUB-FLOW-EMPTY-VALUE-IN-WORDS';
const ANSWER = 'whatsapp_inbox/reservation_confirmed';

function cleanUp(): void {
  const flows = `select id from flow_flow where recipe = '${ANSWER}'`;
  psql([`delete from flow_flowrun where flow_id in (${flows})`, `delete from flow_flow where id in (${flows})`].join('; '));
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F11 a condition against nothing says «empty», at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedIn(browser, '/flow/automations', viewport);
    const guard = shown(page).locator('[data-testid="flow-step-open-s2"]');
    try {
      const enabled = await api<{ flow: { id: string } }>(context, A, 'POST', '/flow/recipes/enable', { recipe: ANSWER });
      expect(enabled.status, JSON.stringify(enabled.data)).toBe(200);
      await page.goto(`${A}/flow/automations/${enabled.data.flow.id}`);
      await expect(guard).toContainText('not equal to empty');
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await guard.scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-guard-${viewport.label}`);

      await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
      await page.goto(`${A}/flow/automations/${enabled.data.flow.id}`);
      await expect(guard).toContainText('distinto de vacío');
      await expectInWords(page, context);
      await guard.scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-guard-es-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
