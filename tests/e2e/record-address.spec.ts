// A record opened from a list has an address of its own, as in Odoo, Shopify or Linear. Services → Categories opens a
// category in a window over the list (`open=<id>&modal=record`, kept by the list's DataTable) and Cash register opens a
// session as its own page (`/cash_register/sessions/<id>`). At 390, 834 and 1440 each one comes back after a reload,
// opens from its link in a new tab, closes with Back and copies its link with «Copy link», which says so in a toast.
// Opened from a link with no list behind it, closing it puts the list in its place instead of adding an entry.
// flow: SERVICE-F07
// flow: CASH_REGISTER-F11
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { cleanUp, named, post } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const COPIED = /^(Link copied|Enlace copiado)$/;
const opened = new Set<string>();

test.afterAll(() => {
  cleanUp();
  forgetSessions(opened);
});

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
});

/** «Copy link» copies the address on view and says so. On a narrow page the bar's actions are in its «⋮». */
async function copiesItsLink(page: Page, button: string): Promise<void> {
  const copy = page.locator(`[data-testid=${button}]:visible`);
  if (!(await copy.isVisible())) await shown(page).getByTestId('topbar-more').click();
  await copy.click();
  await expect(toastSaying(page, COPIED)).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
}

/** A new tab of the same browser on `url`, at `size`. */
async function newTab(context: BrowserContext, url: string, size: { width: number; height: number }): Promise<Page> {
  const tab = await context.newPage();
  await tab.setViewportSize(size);
  await tab.goto(url);
  return tab;
}

const entries = (page: Page): Promise<number> => page.evaluate(() => window.history.length);

test('SERVICE-F07: a category opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/service/categories');
  const name = named('Record');
  const category = await post<{ id: string }>(context, '/service/categories', { name });
  const windowOf = (tab: Page) => tab.locator('ion-modal[data-testid=service-category-form]');
  const nameIn = (tab: Page) => windowOf(tab).locator('[data-testid=service-category-form-name] input');
  const row = (tab: Page) => shown(tab).locator(`[data-testid=service-categories-row][data-id="${category.id}"]`);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${A}/service/categories?search=${encodeURIComponent(name)}`);
    await row(page).click();
    await expect(nameIn(page)).toHaveValue(name);
    await expect(page).toHaveURL(new RegExp(`[?&]open=${category.id}&modal=record$`));
    await expect(page).toHaveURL(/[?&]search=/);

    await page.reload();
    await expect(nameIn(page)).toHaveValue(name);
    await capture(page, `RECORD-ADDRESS-category-${size.label}`);
    await copiesItsLink(page, 'service-category-form-copy-link');
    const link = page.url();

    // Reloaded over its list, its own button goes back to the list: Forward opens the category again, which a
    // second entry of the list put in its place would not.
    await windowOf(page).locator('[data-testid=service-category-form-close]').click();
    await expect(windowOf(page)).toBeHidden();
    await expect(page).not.toHaveURL(/open=|modal=/);
    await expect(page).toHaveURL(/[?&]search=/);
    await page.goForward();
    await expect(page).toHaveURL(link);
    await expect(nameIn(page)).toHaveValue(name);

    const shared = await newTab(context, link, size);
    await expect(nameIn(shared)).toHaveValue(name);
    const before = await entries(shared);
    await windowOf(shared).locator('[data-testid=service-category-form-close]').click();
    await expect(windowOf(shared)).toBeHidden();
    await expect(shared).not.toHaveURL(/open=|modal=/);
    await expect(row(shared)).toBeVisible();
    expect(await entries(shared)).toBe(before);
    await shared.close();

    await page.goBack();
    await expect(windowOf(page)).toBeHidden();
    await expect(page).not.toHaveURL(/open=|modal=/);
    await expect(page).toHaveURL(/[?&]search=/);
    await expect(row(page)).toBeVisible();
  }
});

test('CASH_REGISTER-F11: a session opens as its own page, comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/cash_register/sessions');
  const session = await freshSession(context, opened);
  const title = (tab: Page) => shown(tab).locator('[data-testid=cash-register-detail-title]');
  const list = (tab: Page) => shown(tab).locator(`[data-testid=cash-register-sessions-row][data-id="${session}"]`);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${A}/cash_register/sessions`);
    await list(page).click();
    await expect(page).toHaveURL(new RegExp(`/cash_register/sessions/${session}$`));
    await expect(title(page)).toBeVisible();

    await page.reload();
    await expect(title(page)).toBeVisible();
    await capture(page, `RECORD-ADDRESS-session-${size.label}`);
    await copiesItsLink(page, 'cash-register-detail-copy-link');

    const shared = await newTab(context, page.url(), size);
    await expect(title(shared)).toBeVisible();
    const before = await entries(shared);
    await shown(shared).locator('[data-testid=topbar-back]').click();
    await expect(shared).toHaveURL(/\/cash_register\/sessions$/);
    await expect(list(shared)).toBeVisible();
    expect(await entries(shared)).toBe(before);
    await shared.close();

    await page.goBack();
    await expect(page).toHaveURL(/\/cash_register\/sessions$/);
    await expect(list(page)).toBeVisible();
  }
});
