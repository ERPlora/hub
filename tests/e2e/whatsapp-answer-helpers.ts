// What the e2e of the agent's answers by WhatsApp shares (WHATSAPP_INBOX-F14, F19 to F25): the real dependencies of an
// answer, around each spec's own cleaning. The Hub of the stack, its SaaS's gateway and, behind it, the
// e2e's provider (provider-helpers.ts), with the channel connected before each test. `a`'s photo stays each spec's: it
// keeps it before `answerSpec` and puts it back after, in hooks of its own, where whatsapp-photo.test.ts looks for them.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { type Provider } from './assistant-provider';
import { agentAtRest, agentInThePlan } from './agent-at-work';
import { emptyMonth } from './assistant-real';
import { cardDeletes } from './customer-helpers';
import { chats, relay, seededProvider } from './provider-helpers';
import { type OpenBook, openTheBook } from './reservation-helpers';
import { cleanUp as inboxCleanUp, pushChannel, receive } from './whatsapp-helpers';

/** Registers the hooks of a spec of an answer of the agent, and gives its provider once they have run. */
export function answerSpec(cleanUp: () => void): () => Provider {
  let provider: Provider;
  test.beforeAll(async () => {
    provider = await seededProvider();
  });
  test.beforeEach(() => {
    cleanUp();
    pushChannel({ status: 'connected' });
    agentInThePlan();
  });
  test.afterAll(async () => {
    cleanUp();
    agentAtRest();
    await provider?.close();
  });
  return () => provider;
}

/** The reservations and cards the agent made, the book's slot and open day of the spec (`book`), the conversations and
 *  channel of the inbox's specs, and the month's messages of the business `a`. */
export function bookingCleanUp(book: OpenBook): void {
  const reservations = "select id from reservation_reservation where guest_phone like '+3469900%'";
  psql(
    [
      `delete from table_hold where source_ref in (${reservations.replace('select id', 'select id::text')})`,
      `delete from reservation_reservation where id in (${reservations})`,
      `delete from reservation_timeslot where max_reservations = ${book.sentinel}`,
      `delete from schedule_overrideinterval where override_id in (select id from schedule_override where reason = '${book.reason}')`,
      `delete from schedule_override where reason = '${book.reason}'`,
    ].join('; '),
  );
  inboxCleanUp();
  psql(cardDeletes("select id from customer_customer where source = 'whatsapp' and phone like '%69900%'").join('; '));
  emptyMonth();
}

/** The book open (`book`), reviewing every new reservation. */
export async function tablesReviewed(context: BrowserContext, book: OpenBook): Promise<void> {
  await openTheBook(context, book);
  const rules = await api(context, A, 'POST', '/reservation/settings', { auto_confirm: false });
  expect(rules.status, JSON.stringify(rules.data)).toBe(200);
}

/** The customer writes `text` from `phone`, as erplora.com pushes it, and the relay hands it to the agent, which answers:
 *  her conversation and what the model was asked in each round of that turn. */
export async function customerWrites(provider: Provider, phone: string, text: string, name: string): Promise<{ conversation: string; asked: string[] }> {
  const before = chats(provider).length;
  const message = receive(phone, text, name);
  const received = psql(`select id from live_outboxevent where name = 'whatsapp_inbox.message.received' and payload->>'id' = '${message.id}'`);
  expect(received, 'whatsapp_inbox.message.received of the message in the outbox').not.toBe('');
  await relay(received, 'whatsapp_inbox');
  const asked = chats(provider).slice(before).map((turn) => JSON.stringify(turn.body));
  return { conversation: message.conversation_id, asked };
}

/** What the business wrote in the conversation, the oldest first. */
export const written = (conversation: string): string[] =>
  JSON.parse(
    psql(`select coalesce(json_agg(body order by created_at, id), '[]') from whatsapp_inbox_message where conversation_id = '${conversation}' and direction = 'outbound'`),
  ) as string[];

/** The cancellation that waits for a yes over the thread of the open `conversation`. */
export async function cancellationWaiting(page: Page, conversation: string): Promise<Locator> {
  await page.goto(`/whatsapp_inbox/inbox?conversation=${conversation}`);
  const waiting = shown(page).locator('[data-testid=whatsapp-inbox-proposal]');
  await expect(waiting).toBeVisible();
  return waiting;
}
