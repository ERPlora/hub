// flow: COMBO-F17
// The menus' page with a tab per menu and in the look of the business's website, as a customer without a session sees
// it in Spanish, in a hidden Chrome against the real Menus, Inventory and Website apps:
//   - without a published website the page keeps the app's look, without the website's bar; a tab per menu shows
//     one at a time and the address names the one open (`?menu=`), which a reload or a shared link opens again;
//   - with the website published (Minimal, Terracotta, always light), the page wears the website's bar and footer, its
//     colours, also on a device in dark mode, and its letters, the same the website's own page paints with; captured at
//     375, 820 and 1440 with no sideways scroll;
//   - with a single menu published there are no tabs.
// Hub `a`'s site is put back as found and offline, and the menus and their dishes deleted, also when a test fails.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { createProduct, stamp } from './inventory-helpers';
import { scrolledTo } from './page-on-view';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';
import { forgetWebsiteAnswer, menuSpecDone, ownerOfTheSite, publishSite, type Site, WIDE } from './website-helpers';

test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const DAY = `E2E Menú del día ${RUN}`;
const KIDS = `E2E Menú infantil ${RUN}`;
const PAGE = '/p/a/menu';
/** Minimal's letters (apps/website/look.py): a reading serif for the text, a sans for the headings, as the browser
 *  writes them back (a name of several words between quotes). */
const TEXT_FAMILY = /^Charter, "Bitstream Charter",/;
const DISPLAY_FAMILY = /^"Avenir Next", Avenir,/;
/** Terracotta's light page (apps/website/palettes.json), which a site always in light keeps on a device in dark mode. */
const TERRACOTTA_PAGE = '#fffaf6';

let owner: { context: BrowserContext; page: Page } | undefined;
let found: Site | undefined;
let dayId = '';
let kidsId = '';

async function created(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> {
  const res = await api<{ id: string }>(context, A, 'POST', path, body);
  expect(res.status, `${path}: ${JSON.stringify(res.data)}`).toBe(201);
  return res.data.id;
}

async function publishedMenu(context: BrowserContext, name: string, dish: string): Promise<string> {
  const menu = await created(context, '/combo/combos', { name, price: 1350, tax_category_key: 'product.generic' });
  const course = await created(context, '/combo/groups', { combo_id: menu, name: 'Primeros' });
  await created(context, '/combo/options', { group_id: course, product_id: dish });
  const published = await api(context, A, 'POST', '/combo/combos/publish', { id: menu });
  expect(published.status, JSON.stringify(published.data)).toBe(200);
  return menu;
}

async function customer(browser: Browser, colorScheme: 'light' | 'dark' = 'light', path = PAGE) {
  const context = await browser.newContext({ locale: 'es-ES', colorScheme, viewport: WIDE });
  const page = await context.newPage();
  expect((await page.goto(`${A}${path}`))?.status()).toBe(200);
  return { context, page };
}

const card = (page: Page, id: string) => page.getByTestId(`combo-door-menu-${id}`);
const fontOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);

test.beforeAll(async ({ browser }) => {
  ({ owner, found } = await ownerOfTheSite(browser, WIDE));
  const { context } = owner;
  const lentils = await createProduct(context, { name: `E2E Lentejas ${RUN}`, sku: `E2E-CPL-${RUN}-1`, price: 700 });
  const macaroni = await createProduct(context, { name: `E2E Macarrones ${RUN}`, sku: `E2E-CPL-${RUN}-2`, price: 600 });
  dayId = await publishedMenu(context, DAY, lentils.id);
  kidsId = await publishedMenu(context, KIDS, macaroni.id);
  // A page an earlier spec opened kept «no menu published» for a minute.
  forgetWebsiteAnswer('menu');
});

test.afterAll(async () => {
  try {
    for (const id of [dayId, kidsId]) if (owner && id) await api(owner.context, A, 'POST', '/combo/combos/delete', { id });
  } finally {
    await menuSpecDone(owner, found);
  }
});

test('COMBO-F17: without a website, a tab per menu shows one at a time and the address names it', async ({ browser }) => {
  const { context, page } = await customer(browser);
  await expect(page.getByTestId('combo-door-title')).toHaveText('Nuestros menús');
  await expect(page.getByTestId('combo-door-site-bar')).toHaveCount(0);
  await expect(page.getByTestId('combo-door-site-footer')).toHaveCount(0);
  await expect(page.getByTestId('combo-door-tabs').locator('ion-segment-button')).toHaveText([DAY, KIDS]);
  await expect(card(page, dayId)).toBeVisible();
  await expect(card(page, kidsId)).toHaveCount(0);
  await page.getByTestId(`combo-door-tabs-${kidsId}`).click();
  await expect(page).toHaveURL(`${A}${PAGE}?menu=${kidsId}`);
  await expect(card(page, kidsId)).toBeVisible();
  await expect(card(page, dayId)).toHaveCount(0);
  await page.reload();
  await expect(card(page, kidsId)).toBeVisible();
  await capturedAtEachSize(page, 'combo-public-menu-tabs', `combo-door-menu-${kidsId}`);
  await context.close();
});

test('COMBO-F17: with the website published, the page wears its bar, footer, colours and letters', async ({ browser }) => {
  if (!owner || !found) throw new Error('beforeAll did not run');
  await publishSite(owner.context, { template: 'minimal', theme: { palette: 'terracotta', mode: 'light' }, content: found.content });
  const site = await customer(browser, 'dark', '/');
  const websiteText = await fontOf(site.page, 'body');
  const websiteHeading = await fontOf(site.page, '.ws-display');
  expect(websiteText).toMatch(TEXT_FAMILY);
  expect(websiteHeading).toMatch(DISPLAY_FAMILY);
  await site.context.close();

  const { context, page } = await customer(browser, 'dark', `${PAGE}?menu=${kidsId}`);
  const bar = page.getByTestId('combo-door-site-bar');
  await expect(bar).toBeVisible();
  await expect(page.getByTestId('combo-door-site-home')).toHaveAttribute('href', '/');
  await expect(bar.locator('nav a')).toHaveText(['Nuestros menús']);
  await expect(bar.locator('nav a')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('combo-door-business-name')).toHaveCount(0);
  await expect(page.getByTestId('combo-door-title')).toHaveText('Nuestros menús');
  await expect(card(page, kidsId)).toBeVisible();
  expect(await fontOf(page, '.combo-door')).toBe(websiteText);
  expect(await fontOf(page, `[data-testid=combo-door-menu-${kidsId}-name]`)).toBe(websiteHeading);
  const pageColour = await page.locator('.public-site').evaluate((el) => getComputedStyle(el).getPropertyValue('--ion-background-color'));
  expect(pageColour.trim()).toBe(TERRACOTTA_PAGE);
  await capturedAtEachSize(page, 'combo-public-menu-website', `combo-door-menu-${kidsId}`);
  const footer = page.getByTestId('combo-door-site-footer');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await scrolledTo(footer);
    await expect(footer).toBeInViewport();
    await capturedFitting(page, `combo-public-menu-website-footer-${size.width}x${size.height}`, `${size.width}x${size.height}`);
  }
  await context.close();
});

test('COMBO-F17: with a single menu published there are no tabs', async ({ browser }) => {
  if (!owner) throw new Error('beforeAll did not run');
  const off = await api(owner.context, A, 'POST', '/combo/combos/unpublish', { id: kidsId });
  expect(off.status, JSON.stringify(off.data)).toBe(200);
  const { context, page } = await customer(browser, 'light', `${PAGE}?menu=${kidsId}`);
  await expect(card(page, dayId)).toBeVisible();
  await expect(page.getByTestId('combo-door-tabs')).toHaveCount(0);
  await expect(card(page, kidsId)).toHaveCount(0);
  await capturedAtEachSize(page, 'combo-public-menu-single', `combo-door-menu-${dayId}`);
  await context.close();
});
