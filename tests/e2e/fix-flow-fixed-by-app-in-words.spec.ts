// flow: FLOW-F36 FLOW-F10
// What the app of a ready-made automation puts on its «Only when…» is chosen in the words of the screen, never with its
// internal names. «Fill the gap when a customer cancels» (Appointments) puts «By customer · equal to · Yes», chosen as Yes or
// No, and «Reservation confirmed» (WhatsApp inbox) compares the reservation's «Status» with «Confirmed», chosen from the list
// its app gives. Nothing on those screens, their fields included, is an internal code (`expectInWords`). The owner of hub
// `a` at 390, 834 and 1440 px, in English and in Spanish; each size leaves its captures.
import { expect, type BrowserContext, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { expectInWords, signedIn } from './flow-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

const KEY = 'FIX-HUB-FLOW-FIXED-BY-APP-IN-WORDS';
const GAP = 'appointment/customer_cancelled';
const CONFIRMED = 'whatsapp_inbox/reservation_confirmed';

function cleanUp(): void {
  const flows = `select id from flow_flow where recipe in ('${GAP}', '${CONFIRMED}')`;
  psql([`delete from flow_flowrun where flow_id in (${flows})`, `delete from flow_flow where id in (${flows})`].join('; '));
}

async function turnedOn(context: BrowserContext, recipe: string): Promise<string> {
  const enabled = await api<{ flow: { id: string } }>(context, A, 'POST', '/flow/recipes/enable', { recipe });
  expect(enabled.status, JSON.stringify(enabled.data)).toBe(200);
  return enabled.data.flow.id;
}

/** The value of the «Only when…» row on the datum the screen calls `datum` («Status»), wherever the row is. */
function onlyWhen(page: Page, datum: string) {
  const path = page.locator('[data-testid^="flow-trigger-filter-path-"] .select-text', { hasText: new RegExp(`^${datum}$`) });
  return shown(page).locator('[data-testid^="flow-trigger-filter-row-"]', { has: path }).locator('[data-testid^="flow-trigger-filter-value-"]');
}

/** Opens the automation `id` on its «When this happens…» card. */
async function triggerOf(page: Page, id: string): Promise<void> {
  await page.goto(`${A}/flow/automations/${id}`);
  await shown(page).locator('[data-testid="flow-trigger-open"]').click();
  await expect(shown(page).locator('[data-testid="flow-trigger-filter-value-0"]')).toBeVisible();
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F36 what its app puts on when it starts is chosen in words, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedIn(browser, '/flow/automations', viewport);
    try {
      const confirmed = await turnedOn(context, CONFIRMED);
      await triggerOf(page, confirmed);
      await expect(onlyWhen(page, 'Status').locator('.select-text')).toHaveText('Confirmed');
      await expectInWords(page, context);
      await capture(page, `${KEY}-only-when-reservation-${viewport.label}`);

      const gap = await turnedOn(context, GAP);
      await page.goto(`${A}/flow/automations/${gap}`);
      await shown(page).locator('[data-testid="flow-trigger-open"]').click();
      await expect(shown(page).locator('[data-testid="flow-trigger-filter-path-0"] .select-text')).toHaveText('By customer');
      await expect(shown(page).locator('[data-testid="flow-trigger-filter-value-0"] .select-text')).toHaveText('Yes');
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-condition-${viewport.label}`);

      await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
      await triggerOf(page, confirmed);
      await expect(onlyWhen(page, 'Estado').locator('.select-text')).toHaveText('Confirmada');
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-only-when-es-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
