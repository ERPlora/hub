// flow: WHATSAPP_INBOX-F05 WHATSAPP_INBOX-F37
// An open conversation, in three sizes: it opens at its last message, by its link and from the
// list, and stays there when a photo above it finishes loading late; whoever went up to read is not moved; a message
// that comes while the one before is being marked read is left read too; and the button that joins the conversation to
// a card says so. What it creates is named `e2e.…` and deleted after the file.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { noHorizontalScroll, settled } from './service-helpers';
import { SAAS } from './stack';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, pushChannel, receive, restorePhoto } from './whatsapp-helpers';

const PHONE = e2ePhone();
const PICTURE = `${SAAS}/static/public/img/og-image.png`;
const LAST = '¿Me lo confirmas, porfa?';
const PHOTO_LATE_MS = 1500;

let conversationId = '';

const part = (page: Page, name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
const row = (page: Page) => shown(page).locator(`[data-testid=whatsapp-inbox-row][data-id="${conversationId}"]`);

/** How far the thread is from its end, in pixels. */
const fromTheEnd = (page: Page) => part(page, 'thread').evaluate((box) => Math.round(box.scrollHeight - box.scrollTop - box.clientHeight));

/** The thread is long enough to scroll, its photo has loaded and its last message is in its box. */
async function atTheLastMessage(page: Page): Promise<void> {
  await expect(part(page, 'message').last()).toContainText(LAST);
  await expect.poll(() => part(page, 'message-image').evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0))).toBe(1200);
  expect(await part(page, 'thread').evaluate((box) => box.scrollHeight - box.clientHeight)).toBeGreaterThan(100);
  await expect.poll(() => fromTheEnd(page)).toBeLessThanOrEqual(1);
  await expect(part(page, 'message').last()).toBeInViewport();
}

/** The photo comes late, once the thread is already on screen. */
async function photoComesLate(context: BrowserContext): Promise<void> {
  await context.route(PICTURE, async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, PHOTO_LATE_MS));
    await route.fulfill({ response, headers: { ...response.headers(), 'cache-control': 'no-store' } });
  });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  keepPhoto();
  pushChannel({ status: 'connected' });
  const name = `${PREFIX}Clara`;
  const at = (minutesAgo: number) => ({ sent_at: new Date(Date.now() - minutesAgo * 60_000).toISOString() });
  // Few and tall: each message is a process of its own.
  const wishes = ['Hola, ¿tenéis hueco el sábado por la mañana?', ...Array.from({ length: 12 }, (_, i) => `${i + 1}. Lo que quiero hacerme.`)];
  conversationId = receive(PHONE, wishes.join('\n'), name, at(20)).conversation_id;
  receive(PHONE, '', name, { ...at(8), type: 'image', media: { url: PICTURE, mime_type: 'image/png', filename: '', caption: 'Así lo quiero' } });
  receive(PHONE, 'Y el flequillo, como en la foto.', name, at(6));
  receive(PHONE, LAST, name, at(4));
});

test.afterAll(() => {
  cleanUp();
  restorePhoto();
});

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`it opens at the last message, by its link and from the list, with a photo that loads late (${label})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedInSpanish(browser, size, `/whatsapp_inbox/inbox?conversation=${conversationId}`);
    try {
      await saveSessionForTheSweep(context);
      await photoComesLate(context);
      await page.reload();
      await atTheLastMessage(page);
      await expect(part(page, 'detail').locator('[data-testid=customer-search-trigger]')).toHaveText('Unir a una ficha');
      await settled(page);
      await noHorizontalScroll(page, label);
      await capture(page, `whatsapp-open-by-link-${label}`);

      await part(page, 'detail-close').click();
      await expect(part(page, 'detail')).toBeHidden();
      await row(page).click();
      await atTheLastMessage(page);
      await settled(page);
      await capture(page, `whatsapp-open-from-list-${label}`);
    } finally {
      await context.close();
    }
  });
}

test('whoever went up to read stays there when a message arrives, and it is left read', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[1], `/whatsapp_inbox/inbox?conversation=${conversationId}`);
  try {
    await atTheLastMessage(page);
    await part(page, 'thread').hover();
    await page.mouse.wheel(0, -5000);
    await expect.poll(() => part(page, 'thread').evaluate((box) => box.scrollTop)).toBe(0);

    // The first mark is kept by the Hub, and its answer reaches the page only once the next message has come.
    let marks = 0;
    let answerTheFirst: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (answerTheFirst = resolve));
    await context.route('**/api/whatsapp_inbox/conversations/mark_read', async (route) => {
      marks += 1;
      const first = marks === 1;
      const response = await route.fetch();
      if (first) await held;
      await route.fulfill({ response });
    });
    receive(PHONE, 'Estoy aquí:', `${PREFIX}Clara`);
    await expect.poll(() => marks).toBe(1);
    await expect(row(page).locator('[data-testid=whatsapp-inbox-unread]')).toHaveText('—');
    receive(PHONE, 'en la puerta', `${PREFIX}Clara`);
    await expect(row(page).locator('[data-testid=whatsapp-inbox-unread]')).toHaveText('1');
    answerTheFirst();
    await expect(row(page).locator('[data-testid=whatsapp-inbox-unread]')).toHaveText('—');
    expect(marks).toBe(2);

    await expect(part(page, 'message').last()).toContainText('en la puerta');
    expect(await part(page, 'thread').evaluate((box) => box.scrollTop)).toBe(0);
  } finally {
    await context.close();
  }
});
