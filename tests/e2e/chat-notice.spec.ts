// flow: CHAT-F14
// The team learns of a customer's message from any screen, and answers it without leaving that screen, in a hidden
// Chrome (chat-helpers.ts): someone of the team is on Home or on Sell, the till, and has touched the page; a visitor, in
// another browser of their own, writes on the business's chat page; without reloading, the team's screen rings the
// common chime (its Web Audio counted, two notes), its bell counts one more and the action center's card of the new
// notice comes; the card opens the topbar's chat window over that same screen, where the visitor's conversation is the
// newest, unread, and opening it reads it and the bell goes back down. On Home at a desk, on Sell on a tablet and on Home
// on a phone, each card captured, in Spanish. At the till with a dish on the check, the team answers from that window,
// closes it and the check and its total are still there; in the installed app, the device's notice of the message opens
// the window straight on its conversation, over the till.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { arrivalCard, bellSays, bellTotal, holdArrival } from './action-center';
import { capture } from './captures';
import { nativeApp, notified, startDeviceNotices, tapNotification } from './device-notice-helpers';
import { createProduct, type Product } from './inventory-helpers';
import { shown, THREE_SIZES } from './page-on-view';
import { addToTill, cleanTill, drawerOff, linesOf, tillReady } from './sale-helpers';
import {
  barRows,
  barWindow,
  chatSpec,
  conversationOf,
  messagesBy,
  readEveryConversation,
  sendText,
  teamAt,
  visitorWrites,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

const RUN = Date.now().toString(36).toUpperCase();
let dish: Product;

chatSpec({
  apps: ['customer', 'chat', 'tax', 'invoice', 'inventory', 'sale'],
  before: async (owner) => {
    await drawerOff(owner);
    dish = await createProduct(owner, { name: `E2E Chat Dish ${RUN}`, sku: `E2E-CHAT-${RUN}`, price: 700, tax_category_key: 'restaurant.food' });
  },
  after: async () => cleanTill(),
});

const [PHONE, TABLET, DESK] = THREE_SIZES;
const SCREENS = [
  { name: 'home', path: '/', size: DESK },
  { name: 'till', path: '/sale/pos', size: TABLET },
  { name: 'home', path: '/', size: PHONE },
] as const;

/** Counts the notes the page's Web Audio is asked to play, and still plays them: what the chime rings. */
async function countNotes(context: BrowserContext, page: Page): Promise<void> {
  await context.addInitScript(() => {
    const scope = window as unknown as { __chatNotes: number; AudioContext: typeof AudioContext };
    scope.__chatNotes = 0;
    const Real = scope.AudioContext;
    scope.AudioContext = class extends Real {
      createOscillator(): OscillatorNode {
        scope.__chatNotes += 1;
        return super.createOscillator();
      }
    };
  });
  await page.reload();
}

const notes = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __chatNotes: number }).__chatNotes);

/** The topbar's chat window is open over `path`, which the page never left. */
async function windowOver(page: Page, path: string): Promise<void> {
  await expect(barWindow(page)).toBeVisible();
  expect(new URL(page.url()).pathname, 'over the screen, not instead of it').toBe(path);
}

/** The check of the till on view: the dish's line and the total it makes. */
async function checkHolds(page: Page): Promise<void> {
  await expect(linesOf(page, dish)).toHaveCount(1);
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/7[.,]00/);
}

for (const [n, screen] of SCREENS.entries()) {
  test(`CHAT-F14: on ${screen.name} at ${screen.size.label}, a visitor’s message rings, raises the bell and its card opens the chat over the screen`, async ({ browser }) => {
    const email = `visita.${n}.${Date.now()}@cliente.example`;
    const text = `Hola, ¿hacéis encargos para el domingo? (${n})`;
    const { context, page } = await teamAt(browser, screen.path, screen.size);
    await readEveryConversation(context);
    await countNotes(context, page);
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
    await windowOver(page, screen.path);
    const conversation = (await conversationOf(context, email))!;
    await expect(barRows(page).first()).toHaveAttribute('data-id', conversation.id);
    await expect(barRows(page).first().getByTestId('chat-bar-conversations-unread-name')).toHaveText(email);
    await barRows(page).first().locator('th').click();
    await expect(messagesBy(barWindow(page), 'customer')).toHaveCount(1);
    await expect(messagesBy(barWindow(page), 'customer')).toContainText(text);
    await bellSays(page, before);
  });
}

test('CHAT-F14: at the till with a dish on the check, the team answers a visitor from the chat window and the check stays', async ({ browser }) => {
  const email = `caja.${Date.now()}@cliente.example`;
  const { context, page } = await teamAt(browser, '/sale/pos', TABLET);
  await readEveryConversation(context);
  await tillReady(page);
  await addToTill(page, dish);
  await checkHolds(page);
  const till = page.url();

  await visitorWrites(browser, email, '¿Os queda mesa para cuatro esta noche?');
  const card = arrivalCard(page);
  await expect(card).toContainText('1 conversación del chat sin leer', { timeout: 20_000 });
  await card.locator('.action-arrival__action').click();
  await windowOver(page, '/sale/pos');
  const conversation = (await conversationOf(context, email))!;
  await expect(barRows(page).first()).toHaveAttribute('data-id', conversation.id);
  await barRows(page).first().locator('th').click();
  await sendText(barWindow(page), 'Sí, a las nueve', 'agent');
  await expect.poll(async () => (await conversationOf(context, email))?.unread).toBe(false);

  await barWindow(page).getByTestId('chat-bar-window-close').click();
  await expect(barWindow(page)).toBeHidden();
  await expect(page, 'still at the till, as it was').toHaveURL(till);
  await checkHolds(page);
});

test('CHAT-F14: in the installed app, the device’s notice of a message opens its conversation over the till', async ({ browser }) => {
  const email = `aviso.${Date.now()}@cliente.example`;
  const text = '¿Abrís el lunes festivo?';
  const { context, page } = await teamAt(browser, '/sale/pos', TABLET);
  await readEveryConversation(context);
  await context.addInitScript(nativeApp);
  await startDeviceNotices(page);
  await tillReady(page);

  await visitorWrites(browser, email, text);
  await expect.poll(() => notified(page).then((sent) => sent.length), { timeout: 20_000 }).toBe(1);
  const [notice] = await notified(page);
  const conversation = (await conversationOf(context, email))!;
  expect(notice.path).toBe(`/chat/window?conversation=${conversation.id}`);

  await tapNotification(page, notice.id);
  await windowOver(page, '/sale/pos');
  await expect(messagesBy(barWindow(page), 'customer')).toContainText(text);
  await barWindow(page).getByTestId('chat-bar-window-close').click();
  await expect(barWindow(page)).toBeHidden();
  await expect(page).toHaveURL(/\/sale\/pos$/);
});
