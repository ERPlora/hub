// flow: WEBSITE-F06 WEBSITE-F05 INVENTORY-F36
// The website's editor shows the catalog as it is when the owner looks at it. Ionic keeps the editor mounted under the
// screens opened after it and shows that same page when it is opened again from «Mis apps», so what changed in
// Inventory meanwhile is there once the owner is back, without pressing «Recargar la vista previa»: a dish hidden from
// the website, shown again with another price or renamed, in the preview, and a new category, under «Categorías». One
// change at each of the three sizes (on a phone or a tablet, the preview on its «Vista previa» tab), with its capture,
// as the owner of `a` in Spanish. Hub `a`'s site and its products are put back after, also when a test fails.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory, createProduct, stamp } from './inventory-helpers';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { openFromMyApps } from './topbar';
import { atRest, openSection, type Site, siteAsFound } from './website-helpers';

const RUN = stamp();
const BESIDE = `E2E Tostada ${RUN}`;
const DISH = `E2E Comida del personal ${RUN}`;
const RENAMED = `E2E Menú del personal ${RUN}`;

const preview = (page: Page) => shown(page).frameLocator('[data-testid="website-preview-frame"]');
const cards = (page: Page) => preview(page).locator('[data-ep-block="catalog"] .card');

/** The «Vista previa» tab chosen where the screen has one, and the preview painted: the dish beside never changes. */
async function onThePreview(page: Page): Promise<void> {
  const tabs = shown(page).getByTestId('website-view');
  if (await tabs.isVisible()) await tabs.locator('ion-segment-button').filter({ hasText: 'Vista previa' }).click();
  await expect(cards(page).filter({ hasText: BESIDE })).toBeVisible({ timeout: 15_000 });
}

/** Inventory opened from «Mis apps» over the website, `change` made there, and the website opened again the same way. */
async function changeInInventory(page: Page, change: () => Promise<void>): Promise<void> {
  await openFromMyApps(page, 'Inventario');
  await page.waitForURL(/\/inventory/);
  await change();
  await openFromMyApps(page, 'Página web');
  await page.waitForURL(/\/website$/);
}

interface OnTheEditor {
  page: Page;
  context: BrowserContext;
  /** The draft saved with its catalog showing Inventory's `categoryIds` (none: all of them), with their prices. */
  showCatalog: (categoryIds: string[]) => Promise<void>;
}

/** `run` with the owner of `a` on the website's editor in Spanish, at the first of the three sizes; the site as it was
 *  and no E2E products after, also when it fails. */
async function onTheEditor(browser: Browser, run: (editor: OnTheEditor) => Promise<void>): Promise<void> {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[0], '/website');
  const site = await api<Site>(context, A, 'GET', '/website/site');
  expect(site.status).toBe(200);
  const found = site.data;
  const showCatalog = async (categoryIds: string[]) => {
    const catalog = { hidden: false, title: '', source: 'inventory', category_ids: categoryIds, show_prices: true };
    const saved = await api(context, A, 'POST', '/website/site', { template: found.template, theme: found.theme, content: { ...found.content, catalog } });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  };
  try {
    await run({ page, context, showCatalog });
  } finally {
    await siteAsFound(context, found);
    cleanInventory();
    await context.close();
  }
}

test('WEBSITE-F06: a dish hidden, shown again or renamed in Inventory is in the preview as it is now on coming back', async ({ browser }) => {
  test.setTimeout(240_000);
  await onTheEditor(browser, async ({ page, context, showCatalog }) => {
    const category = await api<{ id: string }>(context, A, 'POST', '/inventory/categories', { name: `E2E Return ${RUN}` });
    expect(category.status, JSON.stringify(category.data)).toBe(201);
    await createProduct(context, { name: BESIDE, sku: `E2E-RET-T-${RUN}`, price: 350, category_ids: [category.data.id] });
    const dish = await createProduct(context, { name: DISH, sku: `E2E-RET-${RUN}`, price: 500, category_ids: [category.data.id] });
    await showCatalog([category.data.id]);
    const update = async (fields: Record<string, unknown>) => {
      const res = await api(context, A, 'POST', '/inventory/products/update', { id: dish.id, ...fields });
      expect(res.status, JSON.stringify(res.data)).toBe(200);
    };
    await expect(shown(page).getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
    await onThePreview(page);
    const card = (name: string) => cards(page).filter({ hasText: name });
    await expect(card(DISH)).toBeVisible();
    const pricedBefore = await card(DISH).innerText();

    // Each change, and the card that shows it in the preview, brought into sight for the capture.
    const steps: [string, Record<string, unknown>, () => Promise<Locator>][] = [
      ['hidden', { show_on_website: false }, async () => {
        await expect(card(DISH)).toHaveCount(0);
        return card(BESIDE);
      }],
      ['shown-again', { show_on_website: true, price: 625 }, async () => {
        await expect(card(DISH)).toBeVisible();
        await expect(card(DISH)).not.toHaveText(pricedBefore);
        return card(DISH);
      }],
      ['renamed', { name: RENAMED }, async () => {
        await expect(card(RENAMED)).toBeVisible();
        return card(RENAMED);
      }],
    ];
    for (const [index, [name, fields, check]] of steps.entries()) {
      const size = THREE_SIZES[index];
      const label = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await changeInInventory(page, () => update(fields));
      await onThePreview(page);
      await (await check()).scrollIntoViewIfNeeded();
      expect(await horizontalOverflow(page), `sideways scroll at ${label}`).toBeLessThanOrEqual(1);
      await atRest(page);
      await capture(page, `APP-WEBSITE-PREVIEW-RETURN-${name}-${label}`);
    }
  });
});

test('WEBSITE-F05: a category made in Inventory is offered under «Categorías» on coming back to the website', async ({ browser }) => {
  test.setTimeout(240_000);
  await onTheEditor(browser, async ({ page, context, showCatalog }) => {
    await showCatalog([]);
    await expect(shown(page).getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
    await openSection(page, 'catalog');
    const picker = shown(page).getByTestId('website-catalog-categories');
    for (const size of THREE_SIZES) {
      const label = `${size.width}x${size.height}`;
      const name = `E2E Postres ${label} ${RUN}`;
      await page.setViewportSize(size);
      await expect(picker.locator('ion-select-option', { hasText: name })).toHaveCount(0);
      await changeInInventory(page, async () => {
        const made = await api(context, A, 'POST', '/inventory/categories', { name });
        expect(made.status, JSON.stringify(made.data)).toBe(201);
      });
      await expect(picker.locator('ion-select-option', { hasText: name })).toHaveCount(1);
      await picker.click();
      const offered = page.locator('ion-popover ion-checkbox', { hasText: name });
      await expect(offered).toBeVisible();
      expect(await horizontalOverflow(page), `sideways scroll at ${label}`).toBeLessThanOrEqual(1);
      await atRest(page);
      await capture(page, `APP-WEBSITE-CATEGORIES-RETURN-${label}`);
      await page.keyboard.press('Escape');
      await expect(offered).toBeHidden();
    }
  });
});
