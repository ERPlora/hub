// flow: SALE-F01 SALE-F38 (apps/sale/WORKBOOK.md) — with Services on, «All», the chip the till opens on, shows the
// services with the articles and its count counts both: a haircut for a walk-in is a tap away, with no change of chip.
// The magnifier finds it by name too, without saying first that no product matches. A business with services and no
// articles sees its services in «All» without «No products.» under them (hub#5451). Screenshots of the till in the
// three viewports. What this file creates is deleted after it, and the articles it hides are shown again.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { drawerOff, linesOf, openTillCart, restoreDrawer, tillGrid, tillReady } from './sale-helpers';
import { cleanUp, named, post } from './service-helpers';

const turnedOn: string[] = [];

/** How many rows a list of the hub has (its first page of one row says the total). */
async function totalOf(context: Parameters<typeof api>[0], path: string): Promise<number> {
  const res = await api<{ total: number }>(context, A, 'GET', path);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(200);
  return res.data.total;
}

const allChip = (page: Page) => shown(page).locator('[data-testid=pos-category-all]');

/** Inventory's active articles of `a` set inactive, for a business that only sells services; `back` shows them again. */
function withoutArticles(): { back: () => void } {
  const ids = psql(`select string_agg(quote_literal(id::text), ',') from inventory_product where is_active`);
  if (ids) psql(`update inventory_product set is_active = false where id in (${ids})`);
  return { back: () => void (ids && psql(`update inventory_product set is_active = true where id in (${ids})`)) };
}

/** A new haircut on offer, and the till open at 1440 on «All», the chip it opens on. */
async function haircutOnTill(page: Page, context: BrowserContext): Promise<{ id: string; name: string }> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  const haircut = await post<{ id: string; name: string }>(context, '/service/services', {
    name: named('Corte'),
    price: 2500,
    tax_category_key: 'service.generic',
  });
  await page.goto(`${A}/sale/pos`);
  await tillReady(page);
  return haircut;
}

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/sale/pos' });
  await turnOnMissing(context, A, ['service'], turnedOn);
  // The till opens without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(context);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanUp();
  restoreDrawer();
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('SALE-F38 (hub#2627): «All» shows the services with the articles, counts them and sells one', async ({ page, context }) => {
  const haircut = await haircutOnTill(page, context);
  const articles = await totalOf(context, '/inventory/products?is_active=true&include_sold_out=true&limit=1&offset=0');
  const services = await totalOf(context, '/service/services/for_sale?limit=1&offset=0');

  await expect(allChip(page)).toHaveClass(/segment-button-checked/);
  const tile = tillGrid(page).locator(`[data-testid=pos-service-${haircut.id}]`);
  await expect(tile).toBeVisible();
  const all = articles + services;
  await expect(allChip(page)).toContainText(all === 1 ? '1 item' : `${all} items`);

  await tile.click();
  await expect(linesOf(page, haircut)).toHaveCount(1);

  for (const size of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await expect(tile).toBeVisible();
    await capture(page, `SALE-ALL-SERVICES-${size.label}`);
  }
  await openTillCart(page);
  await expect(linesOf(page, haircut)).toHaveCount(1);
});

test('SALE-F38 (hub#2627): in «All», the magnifier finds a service by its name', async ({ page, context }) => {
  const haircut = await haircutOnTill(page, context);
  await shown(page).locator('[data-testid=pos-search-trigger]').click();
  await shown(page).locator('[data-testid=pos-search] input').fill(haircut.name);
  await expect(shown(page).locator(`[data-testid=pos-search-service-${haircut.id}]`)).toBeVisible();
  await expect(shown(page).locator('[data-testid=pos-search-empty]')).toHaveCount(0);
});

test('SALE-F01 (hub#5451): with services and no articles, «All» shows the service without «No products.» under it', async ({ page, context }) => {
  const articles = withoutArticles();
  try {
    const haircut = await haircutOnTill(page, context);
    await expect(tillGrid(page).locator(`[data-testid=pos-service-${haircut.id}]`)).toBeVisible();
    for (const size of FLOW_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await expect(tillGrid(page).locator('[data-testid=pos-open-price-tile]')).toBeVisible();
      await expect(tillGrid(page).locator('[data-testid=pos-grid-empty]')).toHaveCount(0);
      await capture(page, `SALE-ALL-SERVICES-NO-ARTICLES-${size.label}`);
    }
    await saveSessionForTheSweep(context);
  } finally {
    articles.back();
  }
});
