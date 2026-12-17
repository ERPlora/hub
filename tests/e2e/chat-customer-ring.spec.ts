// flow: CHAT-F24
// The customer hears each answer of the business on the chat page, in a hidden Chrome with no session (chat-helpers.ts):
// a visitor starts a conversation, and each answer the team sends rings the page's chime once (its Web Audio counted,
// two notes), also with the tab out of sight. The visitor's own messages ring nothing; two answers that come back
// together after a cut ring once; and the page opened again rings nothing for the answers it opens with, only for the
// next one.
import { expect, type Page, test } from '@playwright/test';

import {
  chatSpec,
  conversationOf,
  countNotes,
  customerBrowser,
  forgetChatLimits,
  messagesBy,
  notes,
  openChat,
  sendText,
  startChat,
  teamAnswers,
  teamAt,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

chatSpec();

/** Long enough for the page's next read, every 10 s. */
const NEXT_READ = { timeout: 20_000 };

/** The page told it went out of sight, as when its tab goes to the background, or back in sight. */
async function inSight(page: Page, shown: boolean): Promise<void> {
  await page.evaluate((visible) => {
    if (visible) {
      delete (document as { visibilityState?: unknown }).visibilityState;
    } else {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    }
    document.dispatchEvent(new Event('visibilitychange'));
  }, shown);
}

test('CHAT-F24: each new answer rings the visitor’s page once, also out of sight, and nothing else rings', async ({ browser }) => {
  const email = `timbre.${Date.now()}@cliente.example`;
  forgetChatLimits();
  const visitor = await customerBrowser(browser);
  try {
    const { context, page } = visitor;
    await countNotes(context);
    await openChat(page);
    await startChat(page, email, 'Hola, ¿abrís el lunes festivo?');
    const team = await teamAt(browser, '/');
    const { id } = (await conversationOf(team.context, email))!;

    await teamAnswers(team.context, id, 'Sí, de 10 a 14.');
    await expect(messagesBy(page, 'agent')).toHaveCount(1, NEXT_READ);
    await expect.poll(() => notes(page), { message: 'the chime rang its two notes' }).toBe(2);

    await inSight(page, false);
    await teamAnswers(team.context, id, 'Y por la tarde, de 17 a 20.');
    await expect(messagesBy(page, 'agent')).toHaveCount(2, NEXT_READ);
    await expect.poll(() => notes(page), { message: 'out of sight it rang too' }).toBe(4);
    await inSight(page, true);

    await sendText(page, 'Perfecto, gracias.');
    expect(await notes(page), 'the visitor’s own message rang nothing').toBe(4);

    await context.setOffline(true);
    await teamAnswers(team.context, id, 'A ti.');
    await teamAnswers(team.context, id, '¡Hasta el lunes!');
    await context.setOffline(false);
    await expect(messagesBy(page, 'agent')).toHaveCount(4, NEXT_READ);
    await expect.poll(() => notes(page), { message: 'what came back after the cut rang once' }).toBe(6);

    await page.reload();
    await expect(messagesBy(page, 'agent')).toHaveCount(4);
    await page.keyboard.press('Shift');
    await teamAnswers(team.context, id, 'Te esperamos.');
    await expect(messagesBy(page, 'agent')).toHaveCount(5, NEXT_READ);
    await expect.poll(() => notes(page), { message: 'only the answer after opening again rang' }).toBe(2);
  } finally {
    await visitor.context.close();
  }
});
