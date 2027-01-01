// flow: WEBSITE-F05 WEBSITE-F10
// A business with a common name of 28 letters: on a 375 px phone the public page's top bar takes two rows («Log in» and
// the menu's button do not fit beside the name). Jumping from the page's links lands each title just under the bar,
// whatever its height: a category's pill of the catalog, in the four designs and in the three sizes; a section's link
// of the bar's menu; and the catalog's address (the tables' QR, `#catalog`) opened afresh. Before, the gap was a fixed
// 88 px and a bar of two rows (116 px) covered the title. The motion is reduced, so a jump lands at once and is
// measured where it ends. Hub `a`'s site is put back offline and its E2E products removed after, also when a test fails.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { createCategory, createProduct, stamp } from './inventory-helpers';
import { A } from './stack';
import { atRest, baseline, menuSpecDone, ownerOfTheSite, PUBLIC_SIZES, publishSite, type Site, WIDE } from './website-helpers';

const KEY = 'WEBSITE-BAR-ANCHOR';
const NAME = 'Restaurante La Brasa de Pepe';
const RUN = stamp();
const CATEGORIES = ['Entrantes', 'Principales', 'Postres'] as const;
const TEMPLATES = ['classic', 'modern', 'minimal', 'bold'] as const;
const PHONE = PUBLIC_SIZES[0];
/** How far below the bar a jump may land a title when the page can still scroll: the page's own small gap. */
const GAP_MAX_PX = 16;

test.describe.configure({ mode: 'serial' });

let found: Site | undefined;
let owner: { context: BrowserContext; page: Page } | undefined;
let categoryIds: string[] = [];

/** `a`'s site in `template`, its bar with the long name and its catalog with the three categories of Inventory. */
async function publishIn(template: string): Promise<void> {
  if (!owner) throw new Error('No owner of a.');
  const site = baseline(template) as { template: string; theme: unknown; content: Record<string, Record<string, unknown>> };
  const catalog = { hidden: false, title: '', source: 'inventory', category_ids: categoryIds, show_prices: true };
  const content = { ...site.content, topbar: { ...site.content.topbar, name: NAME }, catalog };
  await publishSite(owner.context, { ...site, content });
}

/** A visitor without a session at `size`, with the motion reduced, on `a`'s published page at `path`, once the bundle
 *  has painted the catalog again from the live read. */
async function visitorAt(browser: Browser, size: { width: number; height: number }, path = '/'): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, locale: 'en-GB', reducedMotion: 'reduce' });
  const page = await context.newPage();
  const refreshed = page.waitForResponse((answer) => answer.url().endsWith('/api/website/public/catalog'));
  expect((await page.goto(`${A}${path}`))?.status()).toBe(200);
  await refreshed;
  await expect(page.locator('[data-ep-block="catalog"] h3').filter({ hasText: CATEGORIES[2] })).toBeVisible();
  return { context, page };
}

/** Where a jump left `target`'s `title`: how much of the title the bar covers (0 when none), how far under the bar the
 *  target starts, whether the page is scrolled to its end (then the target can only sit lower) and the bar's height. */
async function landing(page: Page, target: Locator, title: Locator) {
  const bar = await page.locator('header[data-ep-section="topbar"]').boundingBox();
  const box = await target.boundingBox();
  const heading = await title.boundingBox();
  if (!bar || !box || !heading) throw new Error('The bar, the target or its title is not on the page.');
  const atEnd = await page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1);
  const barBottom = bar.y + bar.height;
  return { covered: Math.max(0, barBottom - heading.y), gap: box.y - barBottom, atEnd, barHeight: bar.height };
}

/** The title sits whole under the bar, in sight, and, unless the page cannot scroll further, just under it. */
async function landedUnderBar(page: Page, target: Locator, title: Locator, where: string): Promise<void> {
  await expect(title, where).toBeInViewport();
  const landed = await landing(page, target, title);
  expect(landed.covered, `${where}: the bar covers the title`).toBe(0);
  if (!landed.atEnd) expect(landed.gap, `${where}: lands far under the bar`).toBeLessThanOrEqual(GAP_MAX_PX);
}

const group = (page: Page, name: string): Locator => page.locator('[data-ep-block="catalog"] [id]').filter({ has: page.locator('h3', { hasText: name }) });

test.beforeAll(async ({ browser }) => {
  ({ owner, found } = await ownerOfTheSite(browser, WIDE));
  const { context } = owner;
  categoryIds = [];
  for (const [index, name] of CATEGORIES.entries()) {
    const id = await createCategory(context, `E2E ${name} ${RUN}`, index + 1);
    categoryIds.push(id);
    await createProduct(context, { name: `E2E ${name} plato`, sku: `E2E-BAR-${index}-${RUN}`, price: 900 + index * 100, category_ids: [id] });
  }
});

test.afterAll(async () => {
  await menuSpecDone(owner, found);
});

test(`${KEY}: on a phone, the third category's pill lands its title under a bar of two rows, in the four designs`, async ({ browser }) => {
  for (const template of TEMPLATES) {
    await publishIn(template);
    const { context, page } = await visitorAt(browser, PHONE);
    const pill = page.locator('[data-ep-block="catalog"] .nav-pills a').filter({ hasText: CATEGORIES[2] });
    const target = group(page, CATEGORIES[2]);
    expect((await landing(page, target, target.locator('h3'))).barHeight, `${template}: the bar takes two rows`).toBeGreaterThan(100);
    await pill.click();
    await expect(page).toHaveURL(/#ws-cat-3$/);
    await landedUnderBar(page, target, target.locator('h3'), template);
    await context.close();
  }
});

test(`${KEY}: the third category's pill lands its title under the bar at 375, 820 and 1440`, async ({ browser }) => {
  await publishIn('classic');
  for (const size of PUBLIC_SIZES) {
    const { context, page } = await visitorAt(browser, size);
    const target = group(page, CATEGORIES[2]);
    await page.locator('[data-ep-block="catalog"] .nav-pills a').filter({ hasText: CATEGORIES[2] }).click();
    await landedUnderBar(page, target, target.locator('h3'), size.name);
    await atRest(page);
    await capture(page, `${KEY}-pill-${size.name}`);
    await context.close();
  }
});

test(`${KEY}: on a phone, a section's link in the bar's menu lands its title under the bar`, async ({ browser }) => {
  await publishIn('classic');
  const { context, page } = await visitorAt(browser, PHONE);
  await page.locator('.navbar-toggler').click();
  const link = page.locator('#ws-nav a[href$="#location"]');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/#location$/);
  const section = page.locator('section#location');
  await landedUnderBar(page, section, section.locator('h2'), 'location');
  await context.close();
});

test(`${KEY}: on a phone, the catalog's address (the tables' QR) opens the page with the catalog's title under the bar`, async ({ browser }) => {
  await publishIn('classic');
  const { context, page } = await visitorAt(browser, PHONE, '/#catalog');
  const section = page.locator('section#catalog');
  await landedUnderBar(page, section, section.locator('h2'), 'catalog');
  await context.close();
});
