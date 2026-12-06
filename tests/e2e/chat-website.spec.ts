// flow: CHAT-F05 CHAT-F13
// The chat and the business's published website, in a hidden Chrome against the run's fake mail servers
// (chat-helpers.ts): with the chat on and no account, its page is closed with «Go to the website», the website shows no
// chat button and the owner's bell says so, with «Go to Settings», until an account is saved; then the website shows its
// round button at the bottom right, which opens the chat page, and hides it once «Hidden» is saved. The minute the
// website keeps the chat's answer is ended by the spec. Each screen captured in the three sizes, in Spanish.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { closeActionCenter, featureNotice, noticeButton, noticeIn, openActionCenter } from './action-center';
import { ownerAt } from './email-inbox-helpers';
import {
  atEachSize,
  BUSINESS,
  CHAT_ACCOUNT,
  CHAT_APPS,
  chatSettings,
  chatSpec,
  customerBrowser,
  forgetWebsiteChatAnswer,
  openChat,
} from './chat-helpers';
import { type Site, siteBackOffline } from './website-helpers';

test.describe.configure({ mode: 'serial' });

const CLOSED = 'El chat está cerrado para tus clientes';
let found: Site | undefined;

const run = chatSpec({
  apps: [...CHAT_APPS, 'website'],
  open: false,
  before: async (owner) => {
    const site = await api<Site>(owner, A, 'GET', '/website/site');
    expect(site.status).toBe(200);
    found = site.data;
    const published = await api(owner, A, 'POST', '/website/site/publish');
    expect(published.status, JSON.stringify(published.data)).toBe(200);
  },
  after: async (owner) => {
    await chatSettings(owner, { website_button: true });
    if (found) await siteBackOffline(owner, found);
  },
});

/** The chat's round button on the website `page` shows. */
const chatButton = (page: Page) => page.locator('a[data-ep-chat]');

/** The published website as a visitor opens it afresh (nothing kept by an earlier visit), with its chat's latest answer. */
async function website(browser: Browser): Promise<Awaited<ReturnType<typeof customerBrowser>>> {
  forgetWebsiteChatAnswer();
  const visitor = await customerBrowser(browser);
  await visitor.page.goto(`${A}/`);
  await expect(visitor.page.locator('body')).not.toBeEmpty();
  await expect(visitor.page).toHaveURL(`${A}/`);
  return visitor;
}

async function saveSettings(page: Page): Promise<void> {
  await shown(page).getByTestId('chat-settings-save').click();
  await expect(shown(page).getByTestId('chat-settings-saved')).toContainText('Ajustes guardados.');
}

test('CHAT-F13: with no account the page is closed and leads to the website, which has no button, and the bell says it until one is saved', async ({ browser }) => {
  const { page } = run.customer;
  forgetWebsiteChatAnswer();
  await openChat(page);
  const closed = shown(page).getByTestId('chat-door-closed');
  await expect(closed).toContainText(`El chat de ${BUSINESS} no está disponible`);
  await expect(shown(page).getByTestId('chat-start')).toHaveCount(0);
  await expect(shown(page).getByTestId('support-chat-input')).toHaveCount(0);
  await atEachSize(page, 'closed', () => expect(shown(page).getByTestId('chat-door-to-website')).toBeVisible());
  await shown(page).getByTestId('chat-door-to-website').click();
  await expect(page).toHaveURL(`${A}/`);
  await expect(chatButton(page)).toHaveCount(0);

  const { page: owner } = await ownerAt(browser, '/');
  const featured = await featureNotice(owner, CLOSED);
  await atEachSize(owner, 'bell-closed', () => expect(featured).toContainText(CLOSED));
  await noticeButton(featured, 'Ir a Ajustes').click();
  await expect(owner).toHaveURL(/\/chat\/settings$/);
  await shown(owner).getByTestId(`chat-account-${CHAT_ACCOUNT}`).click();
  await saveSettings(owner);
  const panel = await openActionCenter(owner);
  await expect(noticeIn(panel, CLOSED)).toHaveCount(0);
  await closeActionCenter(owner);

  await openChat(page);
  await expect(shown(page).getByTestId('chat-start')).toBeVisible();
});

test('CHAT-F05: the website shows the round chat button while it is «Visible», which opens the chat, and hides it once «Hidden» is saved', async ({ browser }) => {
  const shownTo = await website(browser);
  try {
    const button = chatButton(shownTo.page);
    await expect(button).toHaveAttribute('aria-label', `Escribir a ${BUSINESS}`);
    await expect(button).toHaveAttribute('title', `Escribir a ${BUSINESS}`);
    await expect(button).toHaveText('');
    await atEachSize(shownTo.page, 'website-button', async () => {
      const box = (await button.boundingBox())!;
      const view = shownTo.page.viewportSize()!;
      expect(view.width - box.x - box.width, 'at the right').toBeLessThan(40);
      expect(view.height - box.y - box.height, 'at the bottom').toBeLessThan(40);
    });
    await button.click();
    await expect(shownTo.page).toHaveURL(/\/p\/a\/chat$/);
    await expect(shownTo.page.getByTestId('chat-start')).toBeVisible();
  } finally {
    await shownTo.context.close();
  }

  const { page: owner } = await ownerAt(browser, '/chat/settings');
  const state = shown(owner).getByTestId('chat-website-state');
  await expect(state).toHaveText('Visible');
  await shown(owner).getByTestId('chat-website-toggle').click();
  await expect(state).toHaveText('Oculto');
  await saveSettings(owner);
  await atEachSize(owner, 'settings-button-hidden', () => expect(state).toHaveText('Oculto'));

  const hiddenFrom = await website(browser);
  try {
    await expect(chatButton(hiddenFrom.page)).toHaveCount(0);
  } finally {
    await hiddenFrom.context.close();
  }

  await shown(owner).getByTestId('chat-website-toggle').click();
  await expect(state).toHaveText('Visible');
  await saveSettings(owner);
  const backTo = await website(browser);
  try {
    await expect(chatButton(backTo.page)).toBeVisible();
  } finally {
    await backTo.context.close();
  }
});
