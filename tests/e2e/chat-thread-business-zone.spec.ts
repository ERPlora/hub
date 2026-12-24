// flow: CHAT-F03 BASE-F135
// Each message of a conversation says its hour on the business's clock, on a device set thirteen hours ahead of it: the
// owner opens a conversation of the Chat, whose hour is the one its row of the list says, and Support, with what they
// wrote and what support answered, at a phone, a tablet and a desktop. The customer's chat page, read by a visitor
// without an account, keeps the visitor's own clock.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import {
  chatSpec,
  closeWindows,
  type Conversation,
  conversationOf,
  conversationRow,
  conversationWindow,
  messagesBy,
  openChat,
  startChat,
  teamAt,
} from './chat-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, testid, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { OWNER } from './saas-sign-in';
import { A } from './stack';
import { forgetConversation, supportAnswers } from './support-agent';

/** Thirteen hours ahead of the business's Madrid: every hour differs from the business's. */
const DEVICE = 'Pacific/Kiritimati';
test.use({ timezoneId: DEVICE });
test.describe.configure({ mode: 'serial' });

const RUN = Date.now();
const EMAIL = `zona.${RUN}@cliente.example`;
const QUESTION = '¿A qué hora abrís mañana?';
const TO_SUPPORT = '¿Puedo cambiar el horario de la web?';
const ANSWER = 'Sí, desde Página web › Horario.';
let zone = '';
let conversation: Conversation;

const run = chatSpec({
  before: async (owner) => {
    const business = await api<{ timezone: string }>(owner, A, 'GET', '/business');
    expect(business.status, JSON.stringify(business.data)).toBe(200);
    zone = business.data.timezone;
  },
});

const forgetSupport = (): void => {
  forgetConversation(OWNER.email);
  psql('delete from base_supportunread');
};

test.beforeAll(async ({ browser }) => {
  await openChat(run.customer.page);
  await startChat(run.customer.page, EMAIL, QUESTION);
  const { context } = await teamAt(browser, '/');
  const found = await conversationOf(context, EMAIL);
  expect(found, `the conversation of ${EMAIL}`).toBeDefined();
  conversation = found as Conversation;
  forgetSupport();
  await writeToSupport(browser);
  await closeWindows();
  supportAnswers(OWNER.email, ANSWER);
});

test.afterAll(forgetSupport);

/** The owner's first message to support, which opens their conversation there. */
async function writeToSupport(browser: Browser): Promise<void> {
  const { page } = await teamAt(browser, '/support');
  await testid(page, 'support-chat-input').locator('textarea').fill(TO_SUPPORT);
  await testid(page, 'support-chat-send').click();
  await expect(testid(page, 'support-chat-message').filter({ hasText: TO_SUPPORT })).toBeVisible();
}

/** The hour of the message `time` holds, as the page's language writes it on the business's clock and on the device's. */
async function hourOf(page: Page, time: Locator): Promise<{ business: string; device: string; deviceZone: string }> {
  const at = await time.getAttribute('datetime');
  expect(at, 'the instant of the message').toBeTruthy();
  return page.evaluate(
    ([iso, timeZone]) => {
      const lang = document.documentElement.lang || 'en';
      const hour = (on?: string) => new Intl.DateTimeFormat(lang, { timeStyle: 'short', timeZone: on }).format(new Date(iso));
      return { business: hour(timeZone), device: hour(undefined), deviceZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    },
    [at as string, zone] as const,
  );
}

/** `time` shows the business's hour, which on this device is not the device's; answers that hour. */
async function saysTheBusinessHour(page: Page, time: Locator): Promise<string> {
  const hour = await hourOf(page, time);
  expect(hour.deviceZone).toBe(DEVICE);
  expect(hour.business).not.toBe(hour.device);
  await expect(time).toHaveText(hour.business);
  return hour.business;
}

async function snap(page: Page, name: string, size: (typeof THREE_SIZES)[number]): Promise<void> {
  expect(await horizontalOverflow(page), `${name} at ${size.label}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `chat-thread-zone-${name}-${size.label}`);
}

test("the customer's chat page keeps the visitor's own clock", async () => {
  const time = messagesBy(run.customer.page, 'customer').filter({ hasText: QUESTION }).locator('time');
  const hour = await hourOf(run.customer.page, time);
  expect(hour.deviceZone).toBe(DEVICE);
  await expect(time).toHaveText(hour.device);
});

for (const size of THREE_SIZES) {
  test(`at ${size.label}: a conversation of the Chat says its hour on the business's clock, as its row does`, async ({ browser }) => {
    const { page } = await teamAt(browser, '/chat/conversations', size);
    const row = conversationRow(page, conversation.id);
    await expect(row).toBeVisible();
    await row.locator('th').click();
    const time = messagesBy(conversationWindow(page), 'customer').filter({ hasText: QUESTION }).locator('time');
    const hour = await saysTheBusinessHour(page, time);
    await snap(page, 'conversation', size);
    await saveSessionForTheSweep(page.context());
    await conversationWindow(page).getByTestId('chat-window-close').click();
    await expect(row).toContainText(hour);
  });

  test(`at ${size.label}: Support says the hour of each message on the business's clock`, async ({ browser }) => {
    const { page } = await teamAt(browser, '/support', size);
    for (const text of [TO_SUPPORT, ANSWER]) {
      await saysTheBusinessHour(page, testid(page, 'support-chat-message').filter({ hasText: text }).locator('time'));
    }
    await snap(page, 'support', size);
  });
}
