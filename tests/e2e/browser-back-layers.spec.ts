// flow: BASE-F05, SALE-F01, STAFF-F01 — the browser's Back (Chrome's on an Android phone) with a layer the screen itself
// draws open on top, no Ionic window (hub#3990): the till's check drawer and its «Open checks» close one per press and
// the till stays, as with the installed app's Back (sale-pos-system-back.spec.ts); so do the till's ⋮ menu and a list's
// filters panel. With nothing open, Back leaves the screen as always. The topbar's arrow still leaves the till with the
// drawer open: it is the page's own step, not the browser's button. Nothing is written.
import { expect, type Page, test } from '@playwright/test';

import { browserBack, fromHome } from './browser-back-helpers';
import { capture } from './captures';
import { openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { openInside } from './router';
import { openTillCart } from './sale-helpers';
import { A } from './stack';
import { untilStill } from './still';

appsOnForTheFile(['sale', 'appointment', 'staff']);

const AGENDA = '/appointment/agenda';
const TILL = `${A}/sale/pos`;
const PHONE = { width: 390, height: 844 };

const till = (page: Page) => shown(page).locator('[data-testid=pos-till]');

/** The till reached from the agenda, as «Charge» on an appointment does. */
async function tillFromTheAgenda(page: Page): Promise<void> {
  await login(page, A);
  await fromHome(page, AGENDA);
  await openInside(page, '/sale/pos');
  await expect(till(page)).toBeVisible();
  await expect(shown(page).locator('[data-testid^=pos-product-], [data-testid=pos-grid-empty]').first()).toBeVisible();
  await untilStill(page);
}

async function backOnTheAgenda(page: Page): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`^${A}${AGENDA}`));
  await expect(till(page)).toHaveCount(0);
}

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await login(page, A);
  await saveSessionForTheSweep(page.context());
  await page.close();
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('SALE-F01: Back closes «Open checks», then the check drawer, and the till stays; the next one goes back to the agenda', async ({ page }) => {
    await tillFromTheAgenda(page);
    await openTillCart(page);
    await capture(page, 'HUB-3990-DRAWER-OPEN-390');
    const checks = shown(page).locator('[data-testid=pos-checks]');
    await shown(page).locator('[data-testid=pos-open-checks]').click();
    await expect(checks).toBeVisible();

    await browserBack(page);
    await expect(checks).toHaveCount(0);
    await expect(till(page)).toHaveClass(/pos-till--cart-open/);
    await expect(page).toHaveURL(TILL);

    await browserBack(page);
    await expect(till(page)).not.toHaveClass(/pos-till--cart-open/);
    await expect(shown(page).locator('[data-testid=pos-cart-fab]')).toBeVisible();
    await expect(page).toHaveURL(TILL);
    await capture(page, 'HUB-3990-DRAWER-CLOSED-390');

    await browserBack(page);
    await backOnTheAgenda(page);
  });

  test('SALE-F01: the topbar’s arrow leaves the till with the check drawer open', async ({ page }) => {
    // Home is the entry behind the till, so the arrow is a step back in the history.
    await login(page, A);
    await fromHome(page, '/sale/pos');
    await openTillCart(page);

    await shown(page).locator('[data-testid=topbar-back]').click();
    await expect(page).toHaveURL(`${A}/`);
    await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  });
});

for (const size of THREE_SIZES) {
  test(`SALE-F01 ${size.label}: Back closes the till’s ⋮ menu and the till stays; the next one goes back`, async ({ page }) => {
    await page.setViewportSize(size);
    await tillFromTheAgenda(page);
    await shown(page).locator('[data-testid=pos-screen-menu]').click();
    const menu = page.locator('ion-popover [data-testid=pos-fullscreen]');
    await expect(menu).toBeVisible();
    await untilStill(page);

    await browserBack(page);
    await expect(menu).toHaveCount(0);
    await expect(shown(page).locator('[data-testid=pos-screen-menu]')).toHaveAttribute('aria-expanded', 'false');
    await expect(page).toHaveURL(TILL);
    await capture(page, `HUB-3990-TILL-${size.label}`);

    await browserBack(page);
    await backOnTheAgenda(page);
  });

  test(`STAFF-F01 ${size.label}: Back closes a list’s filters panel and the list stays; the next one goes back`, async ({ page }) => {
    await page.setViewportSize(size);
    await login(page, A);
    await fromHome(page, '/staff/members');
    await openFilters(page, 'staff-members');
    const panel = shown(page).locator('[data-testid=staff-members-filters-panel]');
    await expect(page).toHaveURL(`${A}/staff/members?modal=filters`);

    await browserBack(page);
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(`${A}/staff/members`);
    await capture(page, `HUB-3990-FILTERS-${size.label}`);

    // Closed with its own ✕, the panel takes its step back by itself: the list is still the entry on view.
    await openFilters(page, 'staff-members');
    await shown(page).locator('[data-testid=staff-members-filters-close]').click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(`${A}/staff/members`);

    await browserBack(page);
    await expect(page).toHaveURL(`${A}/`);
  });
}
