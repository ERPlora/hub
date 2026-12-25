// flow: FLOW-F36 FLOW-F37 FLOW-F10
// What the app of a ready-made automation fixes is shown, chosen and refused in the words of the screen, never with
// its internal names. «WhatsApp → appointment booked» (WhatsApp inbox) fixes data of its «Ask the assistant» step: its
// «Origin» is chosen as «WhatsApp» and its «On behalf of customer» as «Yes», never «whatsapp» or «true»; emptying the
// «Customer» it fixes and saving says «“WhatsApp inbox” fixes “Customer” of “Book an appointment”…», in English and
// in Spanish. «Fill the gap when a customer cancels» (Appointments) puts «By customer · equal to · Yes» on its «Only
// when…», chosen as Yes or No. A value an app fixes there is chosen from the list its app gives, by its words: «WhatsApp →
// appointment booked» compares the message's «Direction» with «From the customer» and its «Source» with «Live», never
// «inbound» or «live» in a box to type in, and «Reservation confirmed» the reservation's «Status» with «Confirmed».
// Nothing on those screens, their fields included, is an internal code (`expectInWords`). The owner of hub `a` at 390,
// 834 and 1440 px; each size leaves its captures. The automations are removed before each size and after the run.
import { expect, type BrowserContext, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { settled } from './still';
import { expectInWords, signedIn } from './flow-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

const KEY = 'FIX-HUB-FLOW-FIXED-BY-APP-IN-WORDS';
const ANSWER = 'whatsapp_inbox/appointment_from_whatsapp';
const GAP = 'appointment/customer_cancelled';
const CONFIRMED = 'whatsapp_inbox/reservation_confirmed';
const BOOK = 'appointment.appointment.create';
const MOVE = 'appointment.appointment.reschedule';
const REFUSED = {
  en: '“WhatsApp inbox” fixes “Customer” of “Book an appointment”: give it another value, take “Book an appointment” off what it may use or make a copy.',
  es: '«Bandeja de WhatsApp» fija «Cliente» de «Reservar una cita»: dale otro valor, quita «Reservar una cita» de lo que puede usar o haz una copia.',
};

function cleanUp(): void {
  const flows = `select id from flow_flow where recipe in ('${ANSWER}', '${GAP}', '${CONFIRMED}')`;
  psql([`delete from flow_flowrun where flow_id in (${flows})`, `delete from flow_flow where id in (${flows})`].join('; '));
}

async function turnedOn(context: BrowserContext, recipe: string): Promise<string> {
  const enabled = await api<{ flow: { id: string } }>(context, A, 'POST', '/flow/recipes/enable', { recipe });
  expect(enabled.status, JSON.stringify(enabled.data)).toBe(200);
  return enabled.data.flow.id;
}

const pin = (page: Page, tool: string, field: string, part: string) =>
  shown(page).locator(`[data-testid="flow-assistant-pin-s10-${tool}-${field}-${part}"]`);

/** The value of the «Only when…» row on the datum the screen calls `datum` («Direction»), wherever the row is. */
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

/** Opens its «Ask the assistant» step, empties the «Customer» its app fixes on «Book an appointment» and saves. */
async function emptyTheCustomerAndSave(page: Page): Promise<void> {
  await shown(page).locator('[data-testid="flow-step-open-s10"]').click();
  for (let pill = 0; pill < 2; pill += 1) {
    if (pill > 0) await afterADoubleTap(page);
    await pin(page, BOOK, 'customer_id', 'unpill-1').click();
  }
  await expect(pin(page, BOOK, 'customer_id', 'pill-1')).toHaveCount(0);
  await settled(page);
  await shown(page).locator('[data-testid="flow-editor-save"]').click();
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F36 what its app fixes is chosen and refused in words, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedIn(browser, '/flow/automations', viewport);
    try {
      const answer = await turnedOn(context, ANSWER);
      await page.goto(`${A}/flow/automations/${answer}`);
      await shown(page).locator('[data-testid="flow-step-open-s10"]').click();
      await expect(pin(page, BOOK, 'source', 'choice').locator('.select-text')).toHaveText('WhatsApp');
      await expect(pin(page, MOVE, 'on_behalf_of_customer', 'choice').locator('.select-text')).toHaveText('Yes');
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await pin(page, BOOK, 'source', 'choice').scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-fixed-data-${viewport.label}`);

      await page.goto(`${A}/flow/automations/${answer}`);
      await emptyTheCustomerAndSave(page);
      const refused = shown(page).locator('[data-testid="flow-assistant-pinned-error-s10"]');
      await expect(refused).toHaveText(REFUSED.en);
      await expectInWords(page, context);
      await refused.scrollIntoViewIfNeeded();
      await capture(page, `${KEY}-refused-${viewport.label}`);

      await triggerOf(page, answer);
      await expect(onlyWhen(page, 'Direction').locator('.select-text')).toHaveText('From the customer');
      await expect(onlyWhen(page, 'Source').locator('.select-text')).toHaveText('Live');
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-only-when-${viewport.label}`);
      await onlyWhen(page, 'Direction').click();
      const list = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
      await expect(list.locator('ion-radio')).toHaveText(['From the customer', 'From the business']);
      await capture(page, `${KEY}-only-when-list-${viewport.label}`);
      await page.keyboard.press('Escape');
      await expect(list).toHaveCount(0);

      await triggerOf(page, await turnedOn(context, CONFIRMED));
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
      await page.goto(`${A}/flow/automations/${answer}`);
      await emptyTheCustomerAndSave(page);
      await expect(shown(page).locator('[data-testid="flow-assistant-pinned-error-s10"]')).toHaveText(REFUSED.es);
      await expect(pin(page, BOOK, 'source', 'choice').locator('.select-text')).toHaveText('WhatsApp');
      await expectInWords(page, context);
      await capture(page, `${KEY}-refused-es-${viewport.label}`);
      await triggerOf(page, answer);
      await expect(onlyWhen(page, 'Dirección').locator('.select-text')).toHaveText('Del cliente');
      await expect(onlyWhen(page, 'Origen').locator('.select-text')).toHaveText('En vivo');
      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-only-when-es-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
