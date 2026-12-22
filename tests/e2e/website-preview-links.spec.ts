// flow: WEBSITE-F06, WEBSITE-F10 — the editor's preview of a business whose other apps put pages on its website (a menu
// published in Menus and combos, Online booking's page on, the Chat open with its website button): «Our menus», «Book»
// and «Chat» are in the preview's bar, «Book» leads the header's buttons and the chat's round button is there, as on
// the published page; the preview follows no link, so the button opens no chat window. Captured at the three sizes (on
// a phone or a tablet, on the «Preview» tab). Hub `a`'s draft, its booking page, its chat, the apps the spec turned on
// and the menu with its dish are put back as found, also when a test fails.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { chatSettings } from './chat-helpers';
import { api } from './hub-api';
import { stamp } from './inventory-helpers';
import { A } from './stack';
import {
  baseline,
  bookingPageOn,
  forgetWebsiteAnswer,
  menuPublished,
  menuSpecDone,
  ownerOfTheSite,
  showView,
  type Site,
  threeShots,
  WIDE,
} from './website-helpers';

const RUN = stamp();
const preview = (page: Page) => page.frameLocator('[data-testid="website-preview-frame"]');

test.describe.configure({ mode: 'serial' });

let owner: { context: BrowserContext; page: Page } | undefined;
let found: Site | undefined;
let menuId = '';
let bookingWas: boolean | undefined;
let chatWas: { open: boolean; website_button: boolean } | undefined;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  ({ owner, found } = await ownerOfTheSite(browser, WIDE));
  const { context } = owner;
  await turnOnMissing(context, A, ['customer', 'chat'], turnedOn);
  const booking = await api<{ is_enabled: boolean }>(context, A, 'GET', '/online_booking/settings');
  const chat = await api<{ open: boolean; website_button: boolean }>(context, A, 'GET', '/chat/settings');
  expect([booking.status, chat.status]).toEqual([200, 200]);
  bookingWas = booking.data.is_enabled;
  chatWas = { open: chat.data.open, website_button: chat.data.website_button };
  menuId = await menuPublished(context, `E2E Menú ${RUN}`, RUN);
  await bookingPageOn(context, true);
  await chatSettings(context, { open: true, website_button: true });
  const saved = await api(context, A, 'POST', '/website/site', baseline());
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  // A page an earlier spec opened kept «not there» for a minute.
  for (const page of ['menu', 'book', 'chat'] as const) forgetWebsiteAnswer(page);
});

test.afterAll(async () => {
  try {
    if (owner && chatWas) await chatSettings(owner.context, chatWas);
    if (owner && bookingWas !== undefined) await bookingPageOn(owner.context, bookingWas);
    if (owner && menuId) await api(owner.context, A, 'POST', '/combo/combos/delete', { id: menuId });
    if (owner) await turnOffTurnedOn(owner.context, A, turnedOn);
  } finally {
    await menuSpecDone(owner, found);
  }
});

test('WEBSITE-F06: the preview carries «Our menus», «Book» and «Chat» as the published page, at the three sizes', async () => {
  const page = owner!.page;
  await page.goto(`${A}/website`);
  await expect(page.getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
  const bar = preview(page).locator('#ws-nav');
  await expect(bar.locator('[data-ep-menus]')).toHaveText('Our menus');
  await expect(bar.locator('[data-ep-menus]')).toHaveAttribute('href', '/p/a/menu');
  await expect(bar.locator('[data-ep-book]')).toHaveText('Book');
  await expect(bar.locator('[data-ep-book]')).toHaveAttribute('href', '/p/a/book');
  await expect(bar.locator('[data-ep-chat-link]')).toHaveText('Chat');
  const hero = preview(page).locator('[data-ep-section="hero"] a.btn');
  await expect(hero.first()).toHaveText('Book');
  await expect(hero.first()).toHaveAttribute('href', '/p/a/book');
  await expect(preview(page).locator('a[data-ep-chat]')).toHaveAttribute('href', '/chat');
  await expect(preview(page).locator('[data-ep-chat-window]')).toHaveCount(0);
  // None of them is followed, the round chat button included.
  for (const link of [bar.locator('[data-ep-menus]'), hero.first(), preview(page).locator('a[data-ep-chat]')]) {
    await expect(link).toHaveCSS('pointer-events', 'none');
  }
  await threeShots(page, 'PREVIEW-LINKS', () => preview(page).locator('[data-ep-section="hero"]'), () => showView(page, 'Preview'));
});
