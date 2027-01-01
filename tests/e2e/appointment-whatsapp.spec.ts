// An appointment that comes by WhatsApp, seen where the salon works: the Diary and the customer's card
// (apps/whatsapp_inbox/WORKBOOK.md WHATSAPP_INBOX-F21, F22; apps/customer/WORKBOOK.md CUSTOMER-F26). The salon reviews new
// appointments (F16). A customer with no card writes for a haircut at 10:00: the agent books it on a card whose origin is
// WhatsApp, and the Diary shows it on its day, Pending. She asks to come at 12:00 and the Diary shows it; then she cancels,
// which waits for the yes of the team over her conversation, and after «Approve» the Diary shows it Cancelled, by her.
// End to end with the real dependencies, as reservation-whatsapp.spec.ts does. The provider's `E2E-ASK` marker stands for what
// the agent chooses; whose card it goes on and that she herself asks, the Hub says.
// flow: WHATSAPP_INBOX-F14 WHATSAPP_INBOX-F16 WHATSAPP_INBOX-F21 WHATSAPP_INBOX-F22 CUSTOMER-F26 APPOINTMENT-F18
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { shown } from './page-on-view';
import { psql } from './psql';
import { aMonday, salonCleanUp } from './appointment-helpers';
import { emptyMonth } from './assistant-real';
import { cardDeletes } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { signedIn } from './flow-helpers';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { noHorizontalScroll, settled, VIEWPORTS } from './schedule-helpers';
import { post } from './service-helpers';
import { answerSpec, cancellationWaiting, customerWrites, written } from './whatsapp-answer-helpers';
import { cleanUp as inboxCleanUp, e2ePhone, keepPhoto, restorePhoto } from './whatsapp-helpers';

const TASK = 'FIX-HUB-WHATSAPP-INBOX-OFFER-BOOK-APPOINTMENTS';
const THANKS = 'Thanks for writing! Let me look and I will come straight back to you.';
const TAG = 'E2E WaAppt';
const CUSTOMER = `${TAG} Marta`;
const DAY = aMonday();

/** This spec's appointments, cards, service,
 *  professional and open day, the conversations and channel of the inbox's specs, and the month's messages of `a`. */
function cleanUp(): void {
  psql(salonCleanUp(TAG).join('; '));
  inboxCleanUp();
  psql(cardDeletes(`select id from customer_customer where name like '${TAG}%'`).join('; '));
  emptyMonth();
}

test.beforeAll(keepPhoto);
const provider = answerSpec(cleanUp);
test.afterAll(restorePhoto);

/** The salon: a haircut Bea performs, on `DAY` open from 09:00 to 18:00, reviewing every appointment a customer books
 *  herself (F16), through each app's own API. */
async function theSalon(context: BrowserContext, stamp: string): Promise<{ service: { id: string; name: string }; member: { id: string; full_name: string } }> {
  const service = await post<{ id: string; name: string }>(context, '/service/services', {
    name: `${TAG} Haircut ${stamp}`,
    price: 2000,
    duration_minutes: 30,
    tax_category_key: 'service.generic',
  });
  const member = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: `${TAG} Bea ${stamp}`, last_name: 'Stylist' });
  await post(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id }, 200);
  await post(context, '/schedule/special_days', {
    date: DAY,
    name: `${TAG} open`,
    is_closed: false,
    intervals: [{ open_time: '09:00', close_time: '18:00' }],
  });
  await post(context, '/appointment/settings', { auto_confirm_online: false }, 200);
  return { service, member };
}

/** The Diary on `DAY`, and her appointment's row in it. */
async function diaryRow(page: Page, id: string) {
  await page.goto('/appointment/agenda');
  const view = shown(page);
  await pickDay(page, view.locator('[data-testid=appointment-toolbar-calendar]'), DAY);
  await expect(view.locator('[data-testid=appointment-toolbar-date]')).not.toBeEmpty();
  return view.locator(`[data-testid=appointment-list-row][data-id="${id}"]`).first();
}

for (const viewport of VIEWPORTS) {
  test(`WHATSAPP_INBOX-F21 F22 CUSTOMER-F26 a new customer books, moves and cancels her appointment by WhatsApp, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(900_000);
    const stamp = `${viewport.label}${Date.now().toString(36)}`;
    const { context, page } = await signedIn(browser, '/whatsapp_inbox/settings', viewport);
    try {
      const { service, member } = await theSalon(context, stamp);

      // F14, F16: the agent answers from the start, and how what it books confirms is Citas' own rule, read from it.
      await expect(shown(page).locator('[data-testid=whatsapp-inbox-autoreply-on]')).toContainText('The agent answers your customers');
      await expect(shown(page).locator('[data-testid=whatsapp-inbox-autoreply-appointments-review]')).toHaveText(
        'Each new appointment waits for you in the Diary with “Confirm”.',
      );
      await shown(page).locator('[data-testid=whatsapp-inbox-autoreply]').scrollIntoViewIfNeeded();
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await capture(page, `${TASK}-settings-${viewport.label}`);

      const phone = e2ePhone();
      const ask = (text: string, tool: string, data: object) => customerWrites(provider(), phone, `${text}\nE2E-ASK ${tool} ${JSON.stringify(data)}`, CUSTOMER);

      // F21, CUSTOMER-F26: she has no card yet and asks for a haircut at 10:00.
      const booking = { services: [{ service_id: service.id }], staff_id: member.id, start: `${DAY}T10:00` };
      const { conversation } = await ask('A haircut at 10:00, please', 'appointment__appointment__create', booking);
      expect(written(conversation)[0]).toBe(THANKS);
      expect(psql(`select name || ' ' || source from customer_customer where phone = '${phone}'`)).toBe(`${CUSTOMER} whatsapp`);
      const cardId = psql(`select id from customer_customer where phone = '${phone}'`);
      const id = psql(`select id from appointment_appointment where customer_id = '${cardId}'`);
      expect(psql(`select source || ' ' || status || ' ' || customer_phone from appointment_appointment where id = '${id}'`)).toBe(`whatsapp pending ${phone}`);

      // Her card, with its origin, in Customers.
      await page.goto(`/customer/customers/${cardId}`);
      await expect(shown(page).locator('[data-testid=customer-facts]')).toContainText('WhatsApp');
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await capture(page, `${TASK}-card-${viewport.label}`);

      // In the Diary, on its day and at its time, waiting for the salon.
      const row = await diaryRow(page, id);
      await expectInOpenedRow(page, row, async (opened) => {
        for (const text of ['10:00', 'Pending', CUSTOMER]) await expect(opened.getByText(text).first()).toBeVisible(ONE_LOOK);
      });
      await row.scrollIntoViewIfNeeded();
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await capture(page, `${TASK}-diary-${viewport.label}`);

      // F22: she asks to come at 12:00, with the same professional.
      await ask('Can I come at 12:00?', 'appointment__appointment__reschedule', { id, start: `${DAY}T12:00` });
      const moved = await diaryRow(page, id);
      await expect(moved).toContainText('12:00');
      await expect(moved).not.toContainText('10:00');
      expect(psql(`select staff_id from appointment_appointment where id = '${id}'`)).toBe(member.id);

      // F22: she cannot come; it waits for the yes of the team, and then the appointment is cancelled, by her.
      await ask("I can't make it, please cancel", 'appointment__appointment__cancel', { id, reason: 'She asked by WhatsApp' });
      expect(psql(`select status from appointment_appointment where id = '${id}'`)).toBe('pending');
      const waiting = await cancellationWaiting(page, conversation);
      await expect(waiting).toContainText('Cancel an appointment');
      await expect(waiting).toContainText(CUSTOMER);
      await expect(waiting).not.toContainText(id);
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await capture(page, `${TASK}-waiting-${viewport.label}`);
      await shown(page).locator('[data-testid=whatsapp-inbox-proposal-yes]').click();
      await expect(waiting).toHaveCount(0);
      expect(psql(`select status || ' ' || cancelled_by_customer::text from appointment_appointment where id = '${id}'`)).toBe('cancelled true');
    } finally {
      await context.close();
    }
  });
}
