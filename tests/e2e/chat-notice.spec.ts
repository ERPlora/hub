// flow: CHAT-F14
// The team learns of a customer's message from any screen, in a hidden Chrome (chat-helpers.ts): someone of the team is
// on Home or on Sell, the till, and has touched the page; a visitor, in another browser of their own, writes on the
// business's chat page; without reloading, the team's screen rings the common chime (its Web Audio counted, two notes),
// its bell counts one more and the action center's card of the new notice comes; the card leads to the conversations,
// where the visitor's is the newest, unread, and opening it reads it and the bell goes back down. On Home at a desk, on
// Sell on a tablet and on Home on a phone, each card captured, in Spanish.
import { expect, test } from '@playwright/test';

import { arrivalCard, bellSays, bellTotal, holdArrival } from './action-center';
import { capture } from './captures';
import { THREE_SIZES } from './page-on-view';
import {
  chatSpec,
  conversationOf,
  conversationRow,
  conversationWindow,
  countNotes,
  messagesBy,
  notes,
  readEveryConversation,
  teamAt,
  visitorWrites,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

chatSpec({ apps: ['customer', 'chat', 'tax', 'invoice', 'sale'] });

const [PHONE, TABLET, DESK] = THREE_SIZES;
const SCREENS = [
  { name: 'home', path: '/', size: DESK },
  { name: 'till', path: '/sale/pos', size: TABLET },
  { name: 'home', path: '/', size: PHONE },
] as const;

for (const [n, screen] of SCREENS.entries()) {
  test(`CHAT-F14: on ${screen.name} at ${screen.size.label}, a visitor’s message rings, raises the bell and its card opens the conversation`, async ({ browser }) => {
    const email = `visita.${n}.${Date.now()}@cliente.example`;
    const text = `Hola, ¿hacéis encargos para el domingo? (${n})`;
    const { context, page } = await teamAt(browser, screen.path, screen.size);
    await readEveryConversation(context);
    await countNotes(context);
    await page.reload();
    const before = await bellTotal(context);
    await bellSays(page, before);
    // The browser lets a page sound only after a touch or a key on it.
    await page.keyboard.press('Shift');

    await visitorWrites(browser, email, text);
    const card = arrivalCard(page);
    await expect(card).toContainText('1 conversación del chat sin leer', { timeout: 20_000 });
    await holdArrival(page);
    await capture(page, `chat-notice-${screen.name}-${screen.size.label}`);
    await bellSays(page, before + 1);
    await expect.poll(() => notes(page), { message: 'the chime rang its two notes' }).toBe(2);

    await card.locator('.action-arrival__action').click();
    await expect(page).toHaveURL(/\/chat\/conversations/);
    const conversation = (await conversationOf(context, email))!;
    const row = conversationRow(page, conversation.id);
    await expect(row.getByTestId('chat-conversations-unread-name')).toHaveText(email);
    await row.locator('th').click();
    await expect(messagesBy(conversationWindow(page), 'customer')).toHaveCount(1);
    await expect(messagesBy(conversationWindow(page), 'customer')).toContainText(text);
    await bellSays(page, before);
  });
}
