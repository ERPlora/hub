// flow: COMBO-F17
// The menus' page with a tab per menu and in the look of the business's website, as a customer without a session sees
// it in Spanish, in a hidden Chrome against the real Menus, Inventory and Website apps:
//   - without a published website the page keeps the app's look, without the website's bar; a tab per menu shows
//     one at a time and the address names the one open (`?menu=`), which a reload or a shared link opens again;
//   - with the website published in each of its four templates (Terracotta, always light, on a device in dark mode), the
//     page wears the website's bar and footer as the website paints them: measured on both at 375, 820 and 1440, the
//     same edges, colours, letters of the name, links, «Entrar» and «Menú»; and its letters; captured at each size with
//     no sideways scroll;
//   - with a single menu published there are no tabs.
// Hub `a`'s site is put back as found and offline, and the menus and their dishes deleted, also when a test fails.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { call } from './combo-menus-helpers';
import { api } from './hub-api';
import { createProduct, stamp } from './inventory-helpers';
import { scrolledTo } from './page-on-view';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
import { chromeOf, pageChrome, WEBSITE_CHROME } from './public-site-chrome';
import { A } from './stack';
import { baseline, forgetWebsiteAnswer, menuSpecDone, ownerOfTheSite, publishSite, type Site, WIDE } from './website-helpers';

test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const DAY = `E2E Menú del día ${RUN}`;
const KIDS = `E2E Menú infantil ${RUN}`;
const PAGE = '/p/a/menu';
const TEMPLATES = ['classic', 'modern', 'minimal', 'bold'] as const;
/** Each template's letters (apps/website/look.py) as the browser writes them back: the text's, the headings'. */
const LETTERS: Record<(typeof TEMPLATES)[number], { text: RegExp; display: RegExp }> = {
  classic: { text: /^"Avenir Next", Avenir,/, display: /^"Iowan Old Style", "Palatino Linotype",/ },
  modern: { text: /^"Avenir Next", Avenir,/, display: /^"Avenir Next", Avenir,/ },
  minimal: { text: /^Charter, "Bitstream Charter",/, display: /^"Avenir Next", Avenir,/ },
  bold: { text: /^"Avenir Next", Avenir,/, display: /^"Avenir Next Condensed", "Bahnschrift SemiCondensed",/ },
};

let owner: { context: BrowserContext; page: Page } | undefined;
let found: Site | undefined;
let dayId = '';
let kidsId = '';

async function created(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> {
  return (await call<{ id: string }>(context, 'POST', path, body, 201)).id;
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

test('COMBO-F17: with the website published, in each template, the page wears its bar, footer, colours and letters', async ({ browser }) => {
  if (!owner) throw new Error('beforeAll did not run');
  for (const template of TEMPLATES) {
    await publishSite(owner.context, { ...baseline(template), theme: { palette: 'terracotta', custom: null, mode: 'light' } });
    // A browser of its own per template: the website lets a browser keep its page a minute. On a device in dark mode,
    // the website in light keeps its page light, and so does the menus' page.
    const context = await browser.newContext({ locale: 'es-ES', colorScheme: 'dark', viewport: WIDE });
    const website = await context.newPage();
    const menus = await context.newPage();
    for (const size of THREE_SIZES) {
      const where = `${template} ${size.width}x${size.height}`;
      await website.setViewportSize(size);
      await menus.setViewportSize(size);
      expect((await website.goto(`${A}/`))?.status()).toBe(200);
      expect((await menus.goto(`${A}${PAGE}?menu=${kidsId}`))?.status()).toBe(200);
      await expect(card(menus, kidsId)).toBeVisible();
      const own = await chromeOf(website, WEBSITE_CHROME);
      const worn = await chromeOf(menus, pageChrome('combo-door'));
      expect.soft(worn.bar, `bar, ${where}`).toEqual(own.bar);
      expect.soft(worn.footer, `footer, ${where}`).toEqual(own.footer);
      expect.soft([own.bar.left, own.bar.right, own.footer.left, own.footer.right], `edges, ${where}`).toEqual([0, size.width, 0, size.width]);
      expect.soft(worn.name, `name, ${where}`).toEqual(own.name);
      expect.soft(worn.footerName, `footer name, ${where}`).toEqual(own.footerName);
      expect.soft(worn.links, `bar links, ${where}`).toEqual(own.links);
      expect.soft(worn.linkStarts, `where the bar links start, ${where}`).toEqual(own.linkStarts);
      expect.soft(worn.footerLinks, `footer links, ${where}`).toEqual(own.footerLinks);
      expect.soft([worn.login, worn.toggle], `log in and menu, ${where}`).toEqual([own.login, own.toggle]);
    }
    expect.soft(await fontOf(menus, '.combo-door'), `text, ${template}`).toMatch(LETTERS[template].text);
    expect.soft(await fontOf(menus, `[data-testid=combo-door-menu-${kidsId}-name]`), `headings, ${template}`).toMatch(LETTERS[template].display);
    await capturedAtEachSize(menus, `combo-public-menu-${template}`, `combo-door-menu-${kidsId}`);
    const footer = menus.getByTestId('combo-door-site-footer');
    for (const size of THREE_SIZES) {
      await menus.setViewportSize(size);
      await scrolledTo(footer);
      await expect(footer).toBeInViewport();
      await capturedFitting(menus, `combo-public-menu-${template}-footer-${size.width}x${size.height}`, `${size.width}x${size.height}`);
    }
    await context.close();
  }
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
