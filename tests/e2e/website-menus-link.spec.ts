// flow: WEBSITE-F10, COMBO-F16, COMBO-F17 — the published page of a restaurant with its menu of the day online, as a
// customer without a session sees it in Spanish: «Nuestros menús» leads the bar (behind its toggler at 375 and 820)
// and the footer, captured at 375, 820 and 1440 with no sideways scroll, and it opens the menus' page with the menu.
// That it goes within a minute of taking the last menu off is in apps/website/tests/test_public_home.py. Hub `a`'s
// site is put back as found and offline, and the menu and its dish deleted, also when a test fails.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, stamp } from './inventory-helpers';
import { horizontalOverflow, scrolledTo } from './page-on-view';
import { A } from './stack';
import {
  atRest,
  forgetWebsiteAnswer,
  menuSpecDone,
  ownerOfTheSite,
  PUBLIC_SIZES,
  publishWithMenuOf,
  type Site,
  WIDE,
} from './website-helpers';

const KEY = 'WEBSITE-MENUS-LINK';
const RUN = stamp();
const MENU = `E2E Menú del día ${RUN}`;
const MENUS_PAGE = '/p/a/menu';

test.describe.configure({ mode: 'serial' });

let owner: { context: BrowserContext; page: Page } | undefined;
let found: Site | undefined;
let menuId = '';

async function created(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> {
  const res = await api<{ id: string }>(context, A, 'POST', path, body);
  expect(res.status, `${path}: ${JSON.stringify(res.data)}`).toBe(201);
  return res.data.id;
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
  await expect(page.locator('#ws-nav [data-ep-menus]')).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  ({ owner, found } = await ownerOfTheSite(browser, WIDE));
  const { context } = owner;
  const lentils = await createProduct(context, { name: `E2E Lentejas ${RUN}`, sku: `E2E-WML-${RUN}`, price: 700 });
  menuId = await created(context, '/combo/combos', { name: MENU, price: 1350, tax_category_key: 'product.generic' });
  const course = await created(context, '/combo/groups', { combo_id: menuId, name: 'Primeros' });
  await created(context, '/combo/options', { group_id: course, product_id: lentils.id });
  const published = await api(context, A, 'POST', '/combo/combos/publish', { id: menuId });
  expect(published.status, JSON.stringify(published.data)).toBe(200);
  await publishWithMenuOf(context, found, []);
  // A page an earlier spec opened kept «no menu published» for a minute.
  forgetWebsiteAnswer('menu');
});

test.afterAll(async () => {
  try {
    if (owner && menuId) await api(owner.context, A, 'POST', '/combo/combos/delete', { id: menuId });
  } finally {
    await menuSpecDone(owner, found);
  }
});

test(`${KEY}: «Nuestros menús» leads the bar and the footer, at 375, 820 and 1440`, async ({ browser }) => {
  for (const size of PUBLIC_SIZES) {
    const { context, page } = await customer(browser, size);
    const links = page.locator('[data-ep-menus]');
    await expect(links).toHaveText(['Nuestros menús', 'Nuestros menús']);
    for (const link of await links.all()) await expect(link).toHaveAttribute('href', MENUS_PAGE);
    await expect(page.locator('#ws-nav .nav-link').first()).toHaveAttribute('data-ep-menus', '');
    await barLinkShown(page);
    expect(await horizontalOverflow(page)).toBe(0);
    await atRest(page);
    await capture(page, `${KEY}-bar-${size.name}`);
    await scrolledTo(links.last());
    await expect(links.last()).toBeInViewport();
    await atRest(page);
    await capture(page, `${KEY}-footer-${size.name}`);
    await context.close();
  }
});

test(`${KEY}: the link opens the menus' page with the menu of the day`, async ({ browser }) => {
  const { context, page } = await customer(browser, { width: 375, height: 667 });
  await barLinkShown(page);
  await page.locator('#ws-nav [data-ep-menus]').click();
  await expect(page).toHaveURL(`${A}${MENUS_PAGE}`);
  await expect(page.getByText(MENU)).toBeVisible();
  await context.close();
});
