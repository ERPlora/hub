// flow: WEBSITE-F10, ONLINE_BOOKING-F01, ONLINE_BOOKING-F07 — the published page of a business whose booking page is on,
// as a customer without a session sees it in Spanish: «Reservar» in the bar (behind its toggler at 375 and 820) and
// first among the header's buttons, ahead of WhatsApp and the address, captured at 375, 820 and 1440 with no sideways
// scroll, and it opens the booking page. That it goes within a minute of turning the booking page off is in
// apps/website/tests/test_public_home.py. Hub `a`'s site and booking page are put back as found, also when a test fails.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow } from './page-on-view';
import { A } from './stack';
import {
  atRest,
  baseline,
  forgetWebsiteAnswer,
  menuSpecDone,
  ownerOfTheSite,
  PHONE,
  PUBLIC_SIZES,
  type Site,
  WIDE,
} from './website-helpers';

const KEY = 'WEBSITE-BOOK-LINK';
const BOOKING_PAGE = '/p/a/book';

test.describe.configure({ mode: 'serial' });

let owner: { context: BrowserContext; page: Page } | undefined;
let found: Site | undefined;
let wasEnabled: boolean | undefined;

async function bookingPageOn(context: BrowserContext, on: boolean): Promise<void> {
  const res = await api(context, A, 'POST', '/online_booking/settings', { is_enabled: on });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
}

/** The baseline site, with a WhatsApp number, published: the header offers to write and to come besides «Reservar». */
async function publishWithWhatsApp(context: BrowserContext): Promise<void> {
  const site = baseline();
  const content = site.content as Record<string, Record<string, unknown>>;
  content.contact = { ...content.contact, whatsapp: PHONE };
  const saved = await api(context, A, 'POST', '/website/site', site);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  const published = await api(context, A, 'POST', '/website/site/publish');
  expect(published.status, JSON.stringify(published.data)).toBe(200);
}

async function customer(browser: Browser, size: { width: number; height: number }): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: size, locale: 'es-ES' });
  const page = await context.newPage();
  expect((await page.goto(`${A}/`))?.status()).toBe(200);
  return { context, page };
}

/** The bar's link in sight: behind the toggler when the bar is folded. */
async function barLinkShown(page: Page): Promise<void> {
  const toggler = page.locator('.navbar-toggler');
  if (await toggler.isVisible()) await toggler.click();
  await expect(page.locator('#ws-nav [data-ep-book]')).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  ({ owner, found } = await ownerOfTheSite(browser, WIDE));
  const settings = await api<{ is_enabled: boolean }>(owner.context, A, 'GET', '/online_booking/settings');
  expect(settings.status).toBe(200);
  wasEnabled = settings.data.is_enabled;
  await bookingPageOn(owner.context, true);
  await publishWithWhatsApp(owner.context);
  // A page an earlier spec opened kept «no booking page» for a minute.
  forgetWebsiteAnswer('book');
});

test.afterAll(async () => {
  try {
    if (owner && wasEnabled !== undefined) await bookingPageOn(owner.context, wasEnabled);
  } finally {
    await menuSpecDone(owner, found);
  }
});

test(`${KEY}: «Reservar» is in the bar and leads the header's buttons, at 375, 820 and 1440`, async ({ browser }) => {
  for (const size of PUBLIC_SIZES) {
    const { context, page } = await customer(browser, size);
    const buttons = page.locator('[data-ep-section="hero"] a.btn');
    await expect(buttons).toHaveText(['Reservar', 'Escríbenos por WhatsApp', 'Cómo llegar']);
    await expect(buttons.first()).toHaveAttribute('href', BOOKING_PAGE);
    for (const button of await buttons.all()) await expect(button).toBeInViewport();
    await atRest(page);
    await capture(page, `${KEY}-header-${size.name}`);
    const bar = page.locator('#ws-nav [data-ep-book]');
    await expect(bar).toHaveText('Reservar');
    await expect(bar).toHaveAttribute('href', BOOKING_PAGE);
    await barLinkShown(page);
    expect(await horizontalOverflow(page)).toBe(0);
    await atRest(page);
    await capture(page, `${KEY}-bar-${size.name}`);
    await context.close();
  }
});

test(`${KEY}: «Reservar» opens the booking page`, async ({ browser }) => {
  const { context, page } = await customer(browser, { width: 375, height: 667 });
  await page.locator('[data-ep-section="hero"] a.btn').first().click();
  await expect(page).toHaveURL(`${A}${BOOKING_PAGE}`);
  await expect(page.getByTestId('ob-preview-title')).toBeVisible();
  await context.close();
});
