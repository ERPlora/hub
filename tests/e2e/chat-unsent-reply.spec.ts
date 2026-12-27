// flow: CHAT-F08 CHAT-F21
// An answer half written to a customer in Chat, in a computer's, a tablet's and a phone's size: on Conversations it stays
// in its conversation, with its file, while the team closes the window (its close button or the browser's Back) or opens
// another one; leaving the screen («Mis apps», a reload) asks first, and what was discarded is gone. In the topbar's
// window it stays through «Back» to the list and closing the window. A refused send keeps it and the retry after the
// window was closed goes with the same key. Nothing leaves the Hub: the page's send is answered here.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { askedByTheBrowser, browserBack } from './browser-back-helpers';
import { capture } from './captures';
import {
  barRows,
  barWindow,
  chatSpec,
  closeWindows,
  composerBox,
  conversationOf,
  conversationRow,
  conversationWindow,
  draftFiles,
  messagesBy,
  sendButton,
  sendFailed,
  teamAt,
  visitorWrites,
} from './chat-helpers';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { noHorizontalScroll } from './service-helpers';
import { pressBarAction } from './topbar';
import { askedQuestion, discardedOnTheWayOut, noQuestion, sendsRefusedThenKept } from './unsaved-back-helpers';

test.describe.configure({ mode: 'serial' });

chatSpec();

const REPLY = 'Sí, el sábado a las 11 tenemos hueco.';
const FILE = { name: 'tarifas.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') };

let ana = '';
let bea = '';

test.beforeAll(async ({ browser }) => {
  const stamp = Date.now();
  const emails = [`ana.${stamp}@cliente.example`, `bea.${stamp}@cliente.example`];
  await visitorWrites(browser, emails[0], '¿Tenéis hueco el sábado?');
  await visitorWrites(browser, emails[1], '¿Cuánto cuesta el tinte?');
  const { context } = await teamAt(browser, '/');
  [ana, bea] = await Promise.all(emails.map(async (email) => (await conversationOf(context, email))!.id));
  await closeWindows();
});

/** What the page sends, answered here: refused first, then kept. */
const answerSends = (context: BrowserContext) =>
  sendsRefusedThenKept<{ client_key: string; text: string }>(context, '**/api/chat/messages/send', {
    status: 200,
    json: { id: 'm1', author: 'agent', author_name: 'Ioan', text: REPLY, created_at: new Date().toISOString(), attachments: [] },
  });

const barRow = (page: Page, id: string): Locator => barRows(page).and(page.locator(`[data-id="${id}"]`)).locator('th');

async function openRow(page: Page, id: string): Promise<Locator> {
  await conversationRow(page, id).locator('th').click();
  const window = conversationWindow(page);
  await expect(window.getByTestId('chat-team-conversation')).toBeVisible();
  return window;
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`CHAT-F08: what is written stays in its conversation, and leaving Conversations asks (${label})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { context, page } = await teamAt(browser, '/chat/conversations', size);
    await saveSessionForTheSweep(context);
    const sent = await answerSends(context);

    let window = await openRow(page, ana);
    await composerBox(window).fill(REPLY);
    await window.getByTestId('support-chat-attach-input').setInputFiles(FILE);
    await expect(draftFiles(window)).toHaveCount(1);

    // Its close button, the browser's Back and another conversation leave it there, without asking.
    await window.getByTestId('chat-window-close').click();
    await expect(window).toBeHidden();
    await noQuestion(page);
    window = await openRow(page, ana);
    await expect(composerBox(window)).toHaveValue(REPLY);
    await browserBack(page);
    await expect(window).toBeHidden();
    await noQuestion(page);
    window = await openRow(page, bea);
    await expect(composerBox(window)).toHaveValue('');
    await window.getByTestId('chat-window-close').click();
    window = await openRow(page, ana);
    await expect(composerBox(window)).toHaveValue(REPLY);
    await expect(draftFiles(window)).toHaveCount(1);
    await noHorizontalScroll(page, label);
    await capture(page, `chat-unsent-kept-${label}`);

    // Refused, it stays with why; sent again after the window was closed, it goes once, with the same key.
    await sendButton(window).click();
    await expect(sendFailed(window)).toContainText('El Hub no contesta.');
    await window.getByTestId('chat-window-close').click();
    window = await openRow(page, ana);
    await expect(composerBox(window)).toHaveValue(REPLY);
    await window.getByTestId('chat-window-close').click();

    // Leaving the screen asks, and «Seguir editando» keeps it; a reload asks the browser.
    const asked = await askedQuestion(page, () => shown(page).locator('[data-testid=topbar-back]').click(), 'the bar’s Back');
    await capture(page, `chat-unsent-asks-${label}`);
    await asked.locator('.ep-form-modal__cancel').click();
    await noQuestion(page);
    expect(await askedByTheBrowser(page, 'stay', (timeout) => page.reload({ timeout })), 'a reload').toBe(true);
    window = await openRow(page, ana);
    await expect(composerBox(window)).toHaveValue(REPLY);
    await sendButton(window).click();
    await expect(composerBox(window)).toHaveValue('');
    expect(sent.map((one) => one.text)).toEqual([REPLY, REPLY]);
    expect(sent[1].client_key).toBe(sent[0].client_key);

    // Written again and discarded on the way out: it is gone, and nothing asks.
    await composerBox(window).fill(REPLY);
    await window.getByTestId('chat-window-close').click();
    await discardedOnTheWayOut(page, 'Chat');
    window = await openRow(page, ana);
    await expect(composerBox(window)).toHaveValue('');
  });

  test(`CHAT-F21: in the topbar’s window, what is written stays through «Back» and closing it (${label})`, async ({ browser }) => {
    const { page } = await teamAt(browser, '/', size);
    await pressBarAction(page, 'chat-bar-button');
    const window = barWindow(page);
    await barRow(page, ana).click();
    await composerBox(window).fill(REPLY);
    await window.getByTestId('chat-bar-window-back').click();
    await expect(barRows(page).first()).toBeVisible();
    await barRow(page, ana).click();
    await expect(composerBox(window)).toHaveValue(REPLY);
    await window.getByTestId('chat-bar-window-close').click();
    await expect(window).toBeHidden();
    await pressBarAction(page, 'chat-bar-button');
    await barRow(page, ana).click();
    await expect(composerBox(window)).toHaveValue(REPLY);
    await expect(messagesBy(window, 'customer')).toHaveCount(1);
    await capture(page, `chat-unsent-bar-${label}`);
    expect(await askedByTheBrowser(page, 'leave', (timeout) => page.reload({ timeout })), 'a reload').toBe(true);
  });
}
