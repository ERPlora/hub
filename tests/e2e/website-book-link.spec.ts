// flow: WEBSITE-F10, ONLINE_BOOKING-F01, ONLINE_BOOKING-F07 — the published page of a business whose booking page is on,
// as a customer without a session sees it in Spanish: «Reservar» in the bar (behind its toggler at 375 and 820) and
// first among the header's buttons, ahead of WhatsApp and the address, captured at 375, 820 and 1440 with no sideways
// scroll, and it opens the booking page. That it goes within a minute of turning the booking page off is in
// apps/website/tests/test_public_home.py. Hub `a`'s site and booking page are put back as found, also when a test fails.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow } from './page-on-view';
import { A } from './stack';
import {
  atRest,
  barLinkShown,
  baseline,
  customerOnThePage,
  forgetWebsiteAnswer,
  menuSpecDone,
  ownerOfTheSite,
  PHONE,
  PUBLIC_SIZES,
  publishSite,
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
  await publishSite(context, site);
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
    const { context, page } = await customerOnThePage(browser, size);
    const buttons = page.locator('[data-ep-section="hero"] a.btn');
    await expect(buttons).toHaveText(['Reservar', 'Escríbenos por WhatsApp', 'Cómo llegar']);
    await expect(buttons.first()).toHaveAttribute('href', BOOKING_PAGE);
    for (const button of await buttons.all()) await expect(button).toBeInViewport();
    await atRest(page);
    await capture(page, `${KEY}-header-${size.name}`);
    const bar = page.locator('#ws-nav [data-ep-book]');
    await expect(bar).toHaveText('Reservar');
    await expect(bar).toHaveAttribute('href', BOOKING_PAGE);
    await barLinkShown(page, 'book');
    expect(await horizontalOverflow(page)).toBe(0);
    await atRest(page);
    await capture(page, `${KEY}-bar-${size.name}`);
    await context.close();
  }
});

test(`${KEY}: «Reservar» opens the booking page`, async ({ browser }) => {
  const { context, page } = await customerOnThePage(browser, { width: 375, height: 667 });
  await page.locator('[data-ep-section="hero"] a.btn').first().click();
  await expect(page).toHaveURL(`${A}${BOOKING_PAGE}`);
  await expect(page.getByTestId('ob-preview-title')).toBeVisible();
  await context.close();
});
