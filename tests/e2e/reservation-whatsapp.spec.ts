// A table that comes by WhatsApp, seen where the restaurant works: the Reservations book (apps/reservation/WORKBOOK.md
// RESERVATION-F17 and F18). A guest with no card writes for a table for 4 at 21:00 and the agent books it: the book, which
// reviews new reservations, shows it Pending, under the guest's name and number, on a card made from WhatsApp
// (WHATSAPP_INBOX-F24). They ask to come at 22:00 and the book shows it; then they cancel, which waits for the yes of the
// team over their conversation, and after «Approve» the book shows it Cancelled (WHATSAPP_INBOX-F25).
// End to end with the real dependencies: the Hub of this stack, its SaaS's gateway and, behind it, the e2e's provider
// (assistant-provider.ts, started by this spec; README «El asistente») and Meta's Graph (README «WhatsApp»). The provider's
// `E2E-ASK` marker stands for what the agent chooses; whose card and number it goes on, the Hub says.
// flow: RESERVATION-F17 RESERVATION-F18 WHATSAPP_INBOX-F24 WHATSAPP_INBOX-F25
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { signedIn } from './flow-helpers';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { shown } from './page-on-view';
import { psql } from './psql';
import { guestRowInTheBook, madridDay } from './reservation-helpers';
import { noHorizontalScroll, settled, VIEWPORTS } from './schedule-helpers';
import { answerSpec, bookingCleanUp, cancellationWaiting, customerWrites, tablesReviewed, written } from './whatsapp-answer-helpers';
import { e2ePhone, keepPhoto, restorePhoto } from './whatsapp-helpers';

const TASK = 'CLOSE-RESERVATION';
const GUEST = 'E2E WhatsApp Marta';
const THANKS = 'Thanks for writing! Let me look and I will come straight back to you.';
/** How many days ahead the booking is: past the minimum notice and within the days ahead of the guest's rules. */
const AHEAD = 3;
/** The day this spec books on, and how its slot and open day are known again (slots have no name). */
const BOOK = { day: madridDay(AHEAD), sentinel: 79, reason: 'E2E Reservation WhatsApp open' };
const DAY = BOOK.day;

/** The Reservations book on DAY, and the guest's row in it. */
const bookRow = (page: Page): Promise<Locator> => guestRowInTheBook(page, { ahead: AHEAD, day: DAY }, GUEST);

test.beforeAll(keepPhoto);
const provider = answerSpec(() => bookingCleanUp(BOOK));
test.afterAll(restorePhoto);

/** `row` shows `text`, in the row or, where its column does not fit, under it. */
const expectShows = (page: Page, row: Locator, text: string) =>
  expectInOpenedRow(page, row, (opened) => expect(opened.filter({ hasText: text }).first()).toBeVisible(ONE_LOOK));

for (const viewport of VIEWPORTS) {
  test(`RESERVATION-F17 RESERVATION-F18 a table booked, moved and cancelled by WhatsApp shows in the Reservations book at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(600_000);
    const { context, page } = await signedIn(browser, '/reservation/reservations', viewport);
    try {
      await tablesReviewed(context, BOOK);
      const phone = e2ePhone();
      const ask = (text: string, tool: string, data: object) => customerWrites(provider(), phone, `${text}\nE2E-ASK ${tool} ${JSON.stringify(data)}`, GUEST);

      // F17: a guest with no card yet asks for a table for 4 at 21:00, and the book has it.
      const booking = { guest_name: GUEST, date: DAY.date, time: '21:00', party_size: 4 };
      const { conversation } = await ask('Table for 4 at 21:00, please', 'reservation__reservation__create', booking);
      expect(written(conversation)[0]).toBe(THANKS);
      const row = await bookRow(page);
      await expect(row).toHaveCount(1);
      await expect(row).toContainText('9:00 PM');
      await expectShows(page, row, 'Pending');
      const id = (await row.getAttribute('data-id'))!;
      expect(
        psql(
          `select r.party_size || ' ' || r.source || ' ' || r.guest_phone || ' ' || c.source from reservation_reservation r join customer_customer c on c.id = r.customer_id where r.id = '${id}'`,
        ),
      ).toBe(`4 whatsapp ${phone} whatsapp`);
      await settled(page);
      await capture(page, `${TASK}-${viewport.label}`);

      // F18: they ask to come at 22:00, and the book shows the new time.
      await ask('Can we come at 22:00?', 'reservation__reservation__update', { id, time: '22:00' });
      const moved = await bookRow(page);
      await expect(moved).toContainText('10:00 PM');
      await expect(moved).not.toContainText('9:00 PM');

      // F18: they cannot come; it waits for the yes of the team, saying whose table it is and never its id.
      await ask("We can't make it, please cancel", 'reservation__reservation__cancel', { id, reason: 'The guest asked by WhatsApp' });
      expect(psql(`select status from reservation_reservation where id = '${id}'`)).toBe('pending');
      const waiting = await cancellationWaiting(page, conversation);
      await expect(waiting).toContainText('Cancel a reservation');
      await expect(waiting).toContainText(GUEST);
      await expect(waiting).not.toContainText(id);
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await capture(page, `${TASK}-waiting-${viewport.label}`);
      await shown(page).locator('[data-testid=whatsapp-inbox-proposal-yes]').click();
      await expect(waiting).toHaveCount(0);

      const cancelled = await bookRow(page);
      await expectShows(page, cancelled, 'Cancelled');
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${TASK}-cancelled-${viewport.label}`);
    } finally {
      await context.close();
    }
  });
}
