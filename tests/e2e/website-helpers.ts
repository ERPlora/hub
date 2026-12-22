// What the specs of the website editor (website*.spec.ts and the fixes seen in it) share and the rest of the e2e does not.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { dropPlanFromPhoto, registerBusinessIn, type Registration, registrationOf, restorePhotoFrom } from './business';
import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, login } from './login';
import { horizontalOverflow, scrolledTo, THREE_SIZES } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { A } from './stack';
import { settled } from './still';
import { cleanInventory, createProduct } from './inventory-helpers';

/** The site as `GET /website/site` answers it: what a spec puts back after. */
export interface Site {
  template: string;
  theme: Record<string, unknown>;
  content: Record<string, Record<string, unknown>>;
  is_live: boolean;
  published_version: number;
  reviews: { state: string };
}

/** `site` (template, theme and content) saved as `a`'s site, and published. */
export async function publishSite(context: BrowserContext, site: Record<string, unknown>): Promise<void> {
  const saved = await api(context, A, 'POST', '/website/site', site);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  const published = await api(context, A, 'POST', '/website/site/publish');
  expect(published.status, JSON.stringify(published.data)).toBe(200);
}

/** `found`'s site saved with its catalog showing Inventory's `categoryIds` with their prices, and published. */
export async function publishWithMenuOf(context: BrowserContext, found: Site, categoryIds: string[]): Promise<void> {
  const catalog = { hidden: false, title: '', source: 'inventory', category_ids: categoryIds, show_prices: true };
  await publishSite(context, { template: 'classic', theme: found.theme, content: { ...found.content, catalog } });
}

/** A record of `a` created through `path` with `body`: its id. */
export async function created(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> {
  const res = await api<{ id: string }>(context, A, 'POST', path, body);
  expect(res.status, `${path}: ${JSON.stringify(res.data)}`).toBe(201);
  return res.data.id;
}

/** `menu`, published in Menus and combos with one course of one dish named after `run`: the menu's id. */
export async function menuPublished(context: BrowserContext, menu: string, run: string): Promise<string> {
  const dish = await createProduct(context, { name: `E2E Lentejas ${run}`, sku: `E2E-WML-${run}`, price: 700 });
  const menuId = await created(context, '/combo/combos', { name: menu, price: 1350, tax_category_key: 'product.generic' });
  const course = await created(context, '/combo/groups', { combo_id: menuId, name: 'Primeros' });
  await created(context, '/combo/options', { group_id: course, product_id: dish.id });
  const published = await api(context, A, 'POST', '/combo/combos/publish', { id: menuId });
  expect(published.status, JSON.stringify(published.data)).toBe(200);
  return menuId;
}

/** Online booking's page of `a` turned on or off. */
export async function bookingPageOn(context: BrowserContext, on: boolean): Promise<void> {
  const res = await api(context, A, 'POST', '/online_booking/settings', { is_enabled: on });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
}

/** A customer without a session on `a`'s published page, in Spanish, at `size`. */
export async function customerOnThePage(
  browser: Browser,
  size: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: size, locale: 'es-ES' });
  const page = await context.newPage();
  expect((await page.goto(`${A}/`))?.status()).toBe(200);
  return { context, page };
}

/** The bar's link marked `data-ep-<mark>` in sight: behind the toggler when the bar is folded. */
export async function barLinkShown(page: Page, mark: 'menus' | 'book'): Promise<void> {
  const toggler = page.locator('.navbar-toggler');
  if (await toggler.isVisible()) await toggler.click();
  await expect(page.locator(`#ws-nav [data-ep-${mark}]`)).toBeVisible();
}

/** After a spec that published `a`'s site with its menu, also when a test failed: the site back as `found` and offline,
 *  then `also`, the E2E products gone and the owner's browser closed. */
export async function menuSpecDone(
  owner: { context: BrowserContext } | undefined,
  found: Site | undefined,
  also: () => void = () => undefined,
): Promise<void> {
  try {
    if (owner && found) await siteBackOffline(owner.context, found);
  } finally {
    also();
    cleanInventory();
    await owner?.context.close();
  }
}

/** The owner of `a` on the website's editor at `viewport`, and the site as the run finds it. */
export async function ownerOfTheSite(
  browser: Browser,
  viewport: { width: number; height: number },
): Promise<{ owner: { context: BrowserContext; page: Page }; found: Site }> {
  const owner = await hostPage(browser, A, { next: '/website', viewport });
  const site = await api<Site>(owner.context, A, 'GET', '/website/site');
  expect(site.status).toBe(200);
  return { owner, found: site.data };
}

/** The owner of `a` on the website's editor at `viewport`, with the Hub in `lang`. */
export async function ownerOnTheEditorIn(
  browser: Browser,
  lang: 'es' | 'en',
  viewport: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport, locale: lang === 'es' ? 'es-ES' : 'en-GB' });
  const page = await context.newPage();
  await login(page, A, '/website');
  await context.addCookies([{ name: 'django_language', value: lang, domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`${A}/website`);
  await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${lang}`));
  // The owner's session in this language for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
  if (process.env.E2E_SAVE_STORAGE_STATE && lang === 'es') await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  return { context, page };
}

/** The three sizes the public page is seen at: a small phone, a tall tablet and a computer. */
export const PUBLIC_SIZES = [
  { name: '375', width: 375, height: 667 },
  { name: '820', width: 820, height: 1180 },
  { name: '1440', width: 1440, height: 900 },
] as const;
export const WIDE = { width: 1440, height: 900 };

/**
 * The page at rest for its capture: no focus ring (the website's own step), then the harness's one wait, `settled`
 * (still.ts): nothing moving, in the document or in any shadow root (Bootstrap's buttons fade 150 ms, the dev server
 * injects the stylesheets after the first paint, and in the editor Ionic animates its dialogs in theirs and a toast in the document),
 * and the page painted as it is now.
 */
export async function atRest(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await settled(page);
}

/** The editor's section `name` (`website-section-<name>`) opened, if it was not already. */
export async function openSection(page: Page, name: string): Promise<void> {
  const accordion = page.getByTestId(`website-section-${name}`);
  if ((await accordion.getAttribute('class'))?.includes('accordion-expanded')) return;
  await accordion.locator('ion-item[slot="header"]').click();
  await expect(accordion).toHaveClass(/accordion-expanded/);
}

/** A photo drawn in the page (no binary in the repository): a gradient with `label` in a corner, as a JPEG. */
export async function photo(page: Page, label: string, hue: number): Promise<Buffer> {
  const url = await page.evaluate(
    ({ label, hue }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const draw = canvas.getContext('2d') as CanvasRenderingContext2D;
      const gradient = draw.createLinearGradient(0, 0, 600, 600);
      gradient.addColorStop(0, `hsl(${hue}, 70%, 70%)`);
      gradient.addColorStop(1, `hsl(${hue + 40}, 60%, 35%)`);
      draw.fillStyle = gradient;
      draw.fillRect(0, 0, 600, 600);
      draw.fillStyle = 'rgba(255, 255, 255, 0.9)';
      draw.font = '600 48px Georgia, serif';
      draw.fillText(label, 40, 560);
      return canvas.toDataURL('image/jpeg', 0.86);
    },
    { label, hue },
  );
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

/** The minute the published page keeps another app's answer for its link to that app's `page` (`chat`, its button;
 *  `menu`, «Our menus»; `book`, «Book»), over: the next visit of `a` asks that app again. */
export function forgetWebsiteAnswer(page: 'chat' | 'menu' | 'book'): void {
  const code = `from django.core.cache import cache\ncache.delete("website:${page}:a")`;
  execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, encoding: 'utf8' });
}
/** The site as it was, with a service `name` at 15,50 and Services' whole catalog with its prices shown, published: the
 *  site as it was, to put it back. */
export async function publishedWithAService(context: BrowserContext, name: string): Promise<Site> {
  const site = await api<Site>(context, A, 'GET', '/website/site');
  expect(site.status).toBe(200);
  const found = site.data;
  const created = await api(context, A, 'POST', '/service/services', { name, price: 1550, duration_minutes: 30, tax_category_key: 'service.generic' });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const content = {
    ...found.content,
    catalog: { ...found.content.catalog, hidden: false, source: 'service', category_ids: [], show_prices: true },
  };
  const saved = await api(context, A, 'POST', '/website/site', { template: found.template, theme: found.theme, content });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  const published = await api(context, A, 'POST', '/website/site/publish');
  expect(published.status, JSON.stringify(published.data)).toBe(200);
  return found;
}

/** The draft saved again as a spec found it (`found`). */
export async function siteAsFound(context: BrowserContext, found: Site): Promise<void> {
  const restored = await api(context, A, 'POST', '/website/site', { template: found.template, theme: found.theme, content: found.content });
  expect(restored.status, JSON.stringify(restored.data)).toBe(200);
}

/** The site put back as it was (`found`) and offline: the other specs on hub `a` expect `/` to jump to the login. */
export async function siteBackOffline(context: BrowserContext, found: Site): Promise<void> {
  await siteAsFound(context, found);
  const offline = await api(context, A, 'POST', '/website/site/unpublish');
  expect(offline.status, JSON.stringify(offline.data)).toBe(200);
}

/** What a spec of the public page keeps to put back: `a`'s registration, the owner on the editor and the site as found. */
export interface KeptSite {
  original: Registration;
  owner: { context: BrowserContext; page: Page };
  found: Site;
}

/** `a`'s registration kept, the owner on the website's editor at a desk's size, and the site published with a service
 *  `name` (`publishedWithAService`). */
export async function publishedSiteOf(browser: Browser, name: string): Promise<KeptSite> {
  const original = registrationOf('a');
  const owner = await hostPage(browser, A, { next: '/website', viewport: { width: 1440, height: 900 } });
  return { original, owner, found: await publishedWithAService(owner.context, name) };
}

/** Registers the hooks of a spec of the public page: `cleanUp` and the site published with the service `name`
 *  (`publishedSiteOf`) before its tests, and everything put back after them (`siteAndCountryBack`). Gives what it kept,
 *  filled once the first hook has run. */
export function publishedSiteSpec(name: string, cleanUp: () => void): Partial<KeptSite> {
  const kept: Partial<KeptSite> = {};
  test.beforeAll(async ({ browser }) => {
    cleanUp();
    Object.assign(kept, await publishedSiteOf(browser, name));
  });
  test.afterAll(() => siteAndCountryBack(kept, cleanUp));
  return kept;
}

/** After the spec: `a` registered where it was, its site put back and offline, `cleanUp`, and the owner's context closed. */
export async function siteAndCountryBack(kept: Partial<KeptSite>, cleanUp: () => void): Promise<void> {
  try {
    if (kept.original) await registerBusinessIn(kept.original, kept.original.country);
    if (kept.owner && kept.found) await siteBackOffline(kept.owner.context, kept.found);
  } finally {
    cleanUp();
    await kept.owner?.context.close();
  }
}

/** The label of the price of the service `name` in the public catalog, as the bundle reads it: no session, and in the
 *  visitor's `language` when one is given. */
export async function publicPriceLabel(context: BrowserContext, name: string, language?: string): Promise<string> {
  const answer = await context.request.get(`${A}/api/website/public/catalog`, language ? { headers: { 'Accept-Language': language } } : undefined);
  expect(answer.status()).toBe(200);
  const catalog = (await answer.json()) as { groups: { items: { name: string; price_label: string }[] }[] };
  const item = catalog.groups.flatMap((group) => group.items).find((row) => row.name === name);
  expect(item, `${name} in the public catalog`).toBeTruthy();
  return item?.price_label ?? '';
}

// The flows' specs (website-flows.editor.spec.ts and website-flows.spec.ts): the site every test starts from, the owner of
// hub `a` they all use, their steps in the editor and their hooks (`websiteFlowsSpec`).
//
// Google is never asked (Places is paid): the stack has no `GOOGLE_PLACES_API_KEY` (checked before the first test),
// and WEBSITE-F12 shows the reviews from a last good answer written straight into the site's row. At the end the site
// is offline again and its reviews gone: the other specs on hub `a` expect `/` to jump to the login.
//
// WEBSITE-F10 signs the owner in from a second browser, so `a` has no plan while the spec runs, whatever plan the
// seed left in its photo (erplora.com's Free covers one device: that entry would end the session the rest of the spec
// and its `afterAll` use); its photo is put back at the end.

export const HERO = 'Fresh bread every morning';
export const PHONE = '+34 600 123 456';
/** Where `a`'s photo waits while the spec runs without its plan (`dropPlanFromPhoto`). */
const PHOTO_BACKUP = 'e2e_backup_website_flows_photo';

interface Rows<T> {
  rows: T[];
}

/** The site every test starts from: classic, «Ocean» in light, a title, a phone and an address, nothing else. */
export function baseline(template: string = 'classic'): Record<string, unknown> {
  return {
    template,
    theme: { palette: 'ocean', custom: null, mode: 'light' },
    content: {
      topbar: { name: "Pepe's Bakery", logo: null },
      hero: { title: HERO, tagline: 'Since 1998 in Gran Vía', cover: null },
      about: { hidden: true, title: '', text: '', image: null },
      catalog: { hidden: true, title: '', source: null, category_ids: [], show_prices: true },
      gallery: { hidden: false, title: '', images: [] },
      reviews: { hidden: false, title: '', place_ref: '' },
      contact: {
        hidden: false,
        title: '',
        phone: PHONE,
        whatsapp: '',
        email: '',
        socials: { instagram: '', facebook: '', tiktok: '', x: '' },
        hours: [
          { day: 'mon', intervals: [{ opens: '08:00', closes: '14:00' }] },
          { day: 'sun', intervals: [] },
        ],
      },
      location: { hidden: false, title: '', address_lines: ['Gran Vía 1', 'Madrid'], map_url: '' },
      footer: { text: "Pepe's Bakery S.L." },
    },
  };
}

/** The owner of `a` on the editor, signed in by the `beforeAll` of `websiteFlowsSpec`. */
export let owner: { context: BrowserContext; page: Page };

/** Saves `body` as the draft through the API (the editor's own operation) and checks it was taken. */
async function saveSite(body: Record<string, unknown>): Promise<Site> {
  const saved = await api<Site>(owner.context, A, 'POST', '/website/site', body);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  return saved.data;
}

export async function publishApi(): Promise<void> {
  const published = await api<{ is_live: boolean }>(owner.context, A, 'POST', '/website/site/publish');
  expect(published.status, JSON.stringify(published.data)).toBe(200);
  expect(published.data.is_live).toBe(true);
}

async function unpublishApi(): Promise<void> {
  const offline = await api<{ is_live: boolean }>(owner.context, A, 'POST', '/website/site/unpublish');
  expect(offline.status, JSON.stringify(offline.data)).toBe(200);
  expect(offline.data.is_live).toBe(false);
}

export async function getSite(): Promise<Site> {
  const site = await api<Site>(owner.context, A, 'GET', '/website/site');
  expect(site.status).toBe(200);
  return site.data;
}

/** The baseline saved, offline, no reviews kept; then the editor opened afresh at a computer's width. */
export async function reset(page: Page, body: Record<string, unknown> = baseline()): Promise<void> {
  await page.goto('about:blank');
  await saveSite(body);
  await unpublishApi();
  psql(`update website_site set reviews_snapshot = '{}'::jsonb`);
  await page.setViewportSize(WIDE);
  await page.goto(`${A}/website`);
  await expect(page.getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('website-save-state')).toHaveText(/All changes saved/);
}

/** The catalog the page lists: four services of Services in two categories, through its API, created once (the stack
 *  keeps its rows between runs; the website's specs count them). */
export async function seedServices(context: BrowserContext): Promise<void> {
  const MENU = [
    { category: 'Menus', name: 'Lunch menu', price: 1650, duration_minutes: 60 },
    { category: 'Menus', name: 'Tasting menu', price: 4800, duration_minutes: 120 },
    { category: 'Events', name: 'Private dining room', price: 35000, duration_minutes: 180 },
    { category: 'Events', name: 'Cooking class', price: 6500, duration_minutes: 90 },
  ];
  const categories = await api<Rows<{ name: string }>>(context, A, 'GET', '/service/categories?limit=100');
  expect(categories.status).toBe(200);
  for (const name of new Set(MENU.map((service) => service.category))) {
    if (categories.data.rows.some((category) => category.name === name)) continue;
    const created = await api(context, A, 'POST', '/service/categories', { name });
    expect(created.status, `category ${name}: ${JSON.stringify(created.data)}`).toBe(201);
  }
  const services = await api<Rows<{ name: string }>>(context, A, 'GET', '/service/services?limit=100');
  expect(services.status).toBe(200);
  for (const service of MENU) {
    if (services.data.rows.some((row) => row.name === service.name)) continue;
    const created = await api(context, A, 'POST', '/service/services', { ...service, tax_category_key: 'service.generic' });
    expect(created.status, `service ${service.name}: ${JSON.stringify(created.data)}`).toBe(201);
  }
}

export const field = (page: Page, testid: string): Locator => page.getByTestId(testid).locator('input, textarea').first();

export async function setToggle(page: Page, testid: string, on: boolean): Promise<void> {
  const toggle = page.getByTestId(testid);
  if ((await toggle.evaluate((el) => (el as HTMLElement & { checked: boolean }).checked)) !== on) await toggle.click();
  await expect.poll(() => toggle.evaluate((el) => (el as HTMLElement & { checked: boolean }).checked)).toBe(on);
}

/** Saves what is unsaved (the autosave may have done it already: then «Save» is off) and waits for the server. */
export async function save(page: Page): Promise<void> {
  const state = page.getByTestId('website-save-state');
  if ((await state.textContent())?.includes('Unsaved')) await page.getByTestId('website-save').click();
  await expect(state).toHaveText(/All changes saved/, { timeout: 15_000 });
}

/** The editor's view on a phone or a tablet («Edit» or «Preview»); a computer shows both side by side. */
export async function showView(page: Page, view: 'Edit' | 'Preview'): Promise<void> {
  const tabs = page.getByTestId('website-view');
  if (await tabs.isVisible()) await tabs.locator('ion-segment-button').filter({ hasText: view }).click();
}

/** At each of the three sizes: `target` in sight (after `before`, for a view that changes with the width), no sideways
 * scroll, and, once nothing moves (a toast entering, the views' segment), the screenshot `APP-WEBSITE-<key>-<width>`. */
export async function threeShots(
  page: Page,
  key: string,
  target: () => Locator,
  before?: () => Promise<void>,
  name: (label: string) => string = (label) => `APP-WEBSITE-${key}-${label}`,
): Promise<void> {
  for (const vp of THREE_SIZES) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    if (before) await before();
    const seen = target();
    await scrolledTo(seen);
    await expect(seen, `${key} at ${vp.label}`).toBeInViewport();
    await expect.poll(() => horizontalOverflow(page), `${key} at ${vp.label}: sideways scroll`).toBeLessThanOrEqual(1);
    await settled(page);
    await capture(page, name(vp.label));
  }
  await page.setViewportSize(WIDE);
}

/** A visitor: a fresh context without a session, at `width`, speaking `locale`. */
export async function visitor(
  browser: Browser,
  viewport: { width: number; height: number } = WIDE,
  locale = 'en-GB',
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport, locale });
  return { context, page: await context.newPage() };
}

/** Registers the hooks of a flows' spec: its tests one after another, the stack checked and `a` and its owner ready
 *  before them, and the site, offline, and `a`'s photo put back after them. */
export function websiteFlowsSpec(): void {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async ({ browser }) => {
    // Places is paid: this spec must run where the Hub cannot ask Google at all.
    const env = join(HUB_DIR, '.env');
    const configured = existsSync(env) && /^[ \t]*GOOGLE_PLACES_API_KEY[ \t]*=[ \t]*\S/m.test(readFileSync(env, 'utf8'));
    if (configured || process.env.GOOGLE_PLACES_API_KEY) {
      throw new Error('website-flows.spec.ts never asks Google: run it on a stack without GOOGLE_PLACES_API_KEY.');
    }
    dropPlanFromPhoto(PHOTO_BACKUP);
    owner = await hostPage(browser, A, { next: '/website', viewport: WIDE });
    // The owner's session for the fleet's visual sweep of the editor (`ui-clip-sweep.sh --storage-state`), when asked.
    if (process.env.E2E_SAVE_STORAGE_STATE) await owner.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    await seedServices(owner.context);
  });

  test.afterAll(async () => {
    try {
      if (!owner) return;
      await saveSite(baseline());
      await unpublishApi();
      psql(`update website_site set reviews_snapshot = '{}'::jsonb`);
      await owner.context.close();
    } finally {
      restorePhotoFrom(PHOTO_BACKUP);
    }
  });
}
