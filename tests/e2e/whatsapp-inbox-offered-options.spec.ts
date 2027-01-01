// A guest picks one of the times offered by writing its number (apps/whatsapp_inbox/WORKBOOK.md WHATSAPP_INBOX-F19): they
// ask for 21:00, there is no room and the agent offers a short numbered list; the guest writes «el 2» and, since the agent
// hears what was said before, it books the second time and the Reservations book shows it (WHATSAPP_INBOX-F24). The inbox
// shows the list and the «el 2» in the guest's conversation.
// End to end with the real dependencies, as reservation-whatsapp.spec.ts does. The provider's `E2E-OFFER` marker stands for
// the agent offering the list, and the `E2E-ASK` line in it for its choice of the option the guest names: a choice it can
// only make if the «el 2» comes with the list.
// flow: WHATSAPP_INBOX-F19
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { shown } from './page-on-view';
import { REPO_DIR } from './paths';
import { psql } from './psql';
import { signedIn } from './flow-helpers';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { guestRowInTheBook, madridDay } from './reservation-helpers';
import { noHorizontalScroll, settled, VIEWPORTS } from './schedule-helpers';
import { STACK } from './stack';
import { answerSpec, bookingCleanUp, customerWrites, tablesReviewed } from './whatsapp-answer-helpers';
import { NUMBER_ID, TOKEN } from './whatsapp-graph-answers';
import { e2ePhone, forErplora, metaGraph, restorePhoto, seedErplora } from './whatsapp-helpers';

const TASK = 'CLOSE-WHATSAPP_INBOX';
const GUEST = 'E2E WhatsApp Nora';
/** How many days ahead the booking is: past the minimum notice and within the days ahead of the guest's rules. */
const AHEAD = 3;
const SAAS_DB = process.env.E2E_SAAS_DB ?? (STACK.hubPort === 8000 ? 'saas' : `saas_e2e_${STACK.hubPort + 1}`);
const SAAS_DIR = resolve(process.env.E2E_SAAS_DIR || join(REPO_DIR, 'saas'));
/** The day this spec books on, and how its slot and open day are known again (slots have no name); not
 *  reservation-whatsapp.spec.ts's. */
const BOOK = { day: madridDay(AHEAD), sentinel: 78, reason: 'E2E WhatsApp offered options open' };
const DAY = BOOK.day;

/** erplora.com's seed gives `a`'s number a made-up permission that the run's Meta refuses, so whatever the Hub writes
 *  a customer ends «Not sent» (flow-send-message.spec.ts). A list she never got is not one she can answer (F19), so this
 *  spec gives the number the business's token the run's Graph takes (`TOKEN`, whatsapp-graph-answers.ts): what the
 *  answer writes her gets there. The `afterAll` seeds again, which puts the made-up permission back for the next spec. */
function numberSends(): void {
  const code = `from whatsapp.models import PhoneNumber
for number in PhoneNumber.objects.filter(phone_number_id='${NUMBER_ID}'):
    number.access_token = '${TOKEN}'
    number.needs_reconnect = False
    number.save()`;
  execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '-c', code], { cwd: SAAS_DIR, env: forErplora({ ...process.env, DB_NAME: SAAS_DB }) });
}

/** The guest writes `text` from `phone` and the agent answers: what the model was asked first. */
const writes = async (phone: string, text: string): Promise<string> => (await customerWrites(provider(), phone, text, GUEST)).asked[0];

/** What the Hub last wrote to `phone`. */
const lastWritten = (phone: string): string =>
  psql(
    `select m.body from whatsapp_inbox_message m join whatsapp_inbox_conversation c on c.id = m.conversation_id where c.phone = '${phone}' and m.origin = 'hub' order by m.created_at desc, m.id desc limit 1`,
  );

/** The Reservations book on DAY, and the guest's row in it. */
const bookRow = (page: Page): Promise<Locator> => guestRowInTheBook(page, { ahead: AHEAD, day: DAY }, GUEST);

test.beforeAll(async () => {
  // erplora.com takes `a`'s number (connected) and this Hub keeps its photo; it reaches Meta only through the run's
  // Graph, so what the answer writes the guest gets there (a list that did not is not one she can answer).
  expect(seedErplora()).toEqual({ delivered: true, hub_error: '' });
  await metaGraph();
  numberSends();
});
const provider = answerSpec(() => bookingCleanUp(BOOK));
test.afterAll(() => {
  seedErplora(); // the seed's made-up permission back, for the specs after this one
  restorePhoto();
});

for (const viewport of VIEWPORTS) {
  test(`WHATSAPP_INBOX-F19 a guest who writes «el 2» to the times offered is booked at the second at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(600_000);
    const { context, page } = await signedIn(browser, '/whatsapp_inbox/inbox', viewport);
    try {
      await tablesReviewed(context, BOOK);

      // No room at 21:00: the agent offers two other times and books nothing yet.
      const phone = e2ePhone();
      const booking = { guest_name: GUEST, date: DAY.date, time: '21:30', party_size: 4 };
      const list = ['No table at 21:00, sorry. I have:', '1. 20:00', '2. 21:30', `E2E-ASK reservation__reservation__create ${JSON.stringify(booking)}`];
      const first = await writes(phone, `Table for 4 at 21:00, please\nE2E-OFFER ${list.join(' | ')}`);
      expect(first).toContain('———\\n\\n———'); // nothing was said before
      expect(lastWritten(phone)).toBe(list.join('\n'));
      expect(psql(`select count(*) from reservation_reservation where guest_phone = '${phone}'`)).toBe('0');

      // She writes «el 2»: the agent hears the list it wrote her and books the second time.
      const second = await writes(phone, 'el 2');
      expect(second).toContain('] Customer: el 2\\n———');
      expect(second).toContain(JSON.stringify(list.join('\n  ')).slice(1, -1));

      // The book has the second time, Pending.
      const row = await bookRow(page);
      await expect(row).toHaveCount(1);
      await expect(row).toContainText('9:30 PM');
      await expectInOpenedRow(page, row, (opened) => expect(opened.filter({ hasText: 'Pending' }).first()).toBeVisible(ONE_LOOK));
      expect(psql(`select time::text || ' ' || guest_phone from reservation_reservation where guest_phone = '${phone}'`)).toBe(`21:30:00 ${phone}`);

      // The inbox shows the list and her «el 2» in her conversation.
      const conversation = psql(`select id from whatsapp_inbox_conversation where phone = '${phone}'`);
      await page.goto(`/whatsapp_inbox/inbox?conversation=${conversation}`);
      const bubbles = (side: 'inbound' | 'outbound') => shown(page).locator(`[data-testid=whatsapp-inbox-message][data-side=${side}]`);
      // The list as the business wrote it, one option a line, and it got to her.
      const offered = bubbles('outbound').filter({ hasText: /I have:\s+1\. 20:00\s+2\. 21:30/ });
      await expect(offered).toHaveCount(1);
      await expect(offered).not.toContainText('Not sent');
      const answer = bubbles('inbound').last();
      await expect(bubbles('inbound')).toHaveCount(2);
      await expect(answer).toContainText('el 2');
      await answer.scrollIntoViewIfNeeded();
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await capture(page, `${TASK}-${viewport.label}`);
    } finally {
      await context.close();
    }
  });
}
