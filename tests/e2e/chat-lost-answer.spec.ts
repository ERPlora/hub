// flow: CHAT-F08
// An answer of the team whose reply never came back (the connection cut just after «Enviar»), in a computer's, a tablet's
// and a phone's size: it was kept, the box keeps it with why, and another answer written over it goes out as a new
// message, in the thread and in the conversation the customer reads, instead of the box emptying as if it had gone.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import {
  chatSpec,
  composerBox,
  conversationOf,
  conversationRow,
  conversationWindow,
  messagesBy,
  sendButton,
  sendFailed,
  teamAt,
  visitorWrites,
} from './chat-helpers';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES } from './page-on-view';
import { A } from './stack';

test.describe.configure({ mode: 'serial' });

chatSpec();

const LOST = 'Los domingos cerramos a las 2.';
const OTHER = 'Y sí, vendemos productos para el pelo.';

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`CHAT-F08: another answer written after one whose reply was lost goes out as a new message (${label})`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const email = `perdida.${label}.${Date.now()}@cliente.example`;
    await visitorWrites(browser, email, '¿Abrís el domingo?');
    const { context, page } = await teamAt(browser, '/chat/conversations', size);
    await saveSessionForTheSweep(context);
    const id = (await conversationOf(context, email))!.id;
    let cut = true;
    await context.route('**/api/chat/messages/send', async (route) => {
      if (!cut) return route.continue();
      cut = false;
      await route.fetch();
      await route.abort('connectionreset');
    });

    await conversationRow(page, id).locator('th').click();
    const window = conversationWindow(page);
    await composerBox(window).fill(LOST);
    await sendButton(window).click();
    await expect(sendFailed(window)).toBeVisible();
    await expect(composerBox(window)).toHaveValue(LOST);
    await expect(messagesBy(window, 'agent').filter({ hasText: LOST })).toHaveCount(1);

    await composerBox(window).fill(OTHER);
    // The first answer may be lost at once: «Enviar» again within a double tap would be taken for its repeat.
    await afterADoubleTap(page);
    await sendButton(window).click();
    await expect(composerBox(window)).toHaveValue('');
    await expect(messagesBy(window, 'agent').filter({ hasText: OTHER })).toHaveCount(1);
    await expect(messagesBy(window, 'agent')).toHaveCount(2);
    const kept = await api<{ messages: { author: string; text: string }[] }>(context, A, 'GET', `/chat/messages?conversation_id=${id}`);
    expect(kept.data.messages.filter((one) => one.author === 'agent').map((one) => one.text)).toEqual([LOST, OTHER]);
    await capture(page, `chat-lost-answer-${label}`);
  });
}
