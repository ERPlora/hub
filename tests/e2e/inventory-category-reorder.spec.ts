// flow: INVENTORY-F37 — «Sort categories» on Categories: the window lists every category in the till's order, «Move up»
// and «Move down» step one place (the first row cannot go up, the last cannot go down), and «Save» sends the whole strip
// at once: the table and the till's strip show the new order with no reload. A category created meanwhile refuses the
// whole save, says why on the window and loads the current list; moving that list and saving again goes through.
// «Cancel» with something moved asks «Discard changes?» first and saves nothing. What this file creates is deleted
// after it; the cash register goes back as it was.
import { expect, type BrowserContext, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanInventory, createCategory, presentedDialog, stamp } from './inventory-helpers';
import { drawerOff, restoreDrawer } from './sale-helpers';
import { askedQuestion, discardChanges, noQuestion } from './unsaved-back-helpers';

test.afterAll(() => {
  cleanInventory();
  restoreDrawer();
});

/** Past every position the business already uses: a test's rows sit together at the end of the strip, so «up» and
 *  «down» step among them (the strip is the whole list, and an earlier test's categories are still in it). */
const LAST = 1000;

/** Makes one test's categories through the API, placed together at the end of the till's strip, and records them by id. */
async function seed(context: BrowserContext, made: Map<string, string>, names: readonly string[]): Promise<string> {
  const tag = stamp();
  for (const [position, name] of names.entries()) {
    made.set(await createCategory(context, `E2E ${name} ${tag}`, LAST + position), name);
  }
  return tag;
}

/** The id of one of a test's categories, by its short name. */
const idOf = (made: Map<string, string>, name: string): string => [...made.entries()].find(([, each]) => each === name)![0];

/** The ids the Categories table shows, in order. */
const tableIds = (page: Page): Promise<string[]> =>
  shown(page)
    .locator('[data-testid=inventory-categories-row]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-id') ?? ''));

/** The ids the sort window's strip shows, in order. */
const stripIds = (window: Locator): Promise<string[]> =>
  window
    .locator('[data-testid^=inventory-category-reorder-strip-row-]')
    .evaluateAll((rows) => rows.map((row) => (row.getAttribute('data-testid') ?? '').split('-row-')[1] ?? ''));

/** The ids the till's category strip shows, in order. */
const posIds = (page: Page): Promise<string[]> =>
  shown(page)
    .locator('[data-testid^=pos-category-]')
    .evaluateAll((tabs) => tabs.map((tab) => (tab.getAttribute('data-testid') ?? '').replace('pos-category-', '')));

/** The sort window, presented: its button shows for who may change categories, with two or more. */
const openSort = (page: Page): Promise<Locator> =>
  presentedDialog(page, 'inventory-category-reorder', () => shown(page).locator('[data-testid=inventory-categories-reorder]').click());

/** One test's categories as the server holds them now, in the till's order. */
async function savedOrder(context: BrowserContext, tag: string, names: (ids: string[]) => string[]): Promise<string[]> {
  const res = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/inventory/categories?sort=order&search=${tag}&limit=100`);
  expect(res.status).toBe(200);
  return names(res.data.rows.map((row) => row.id));
}

test('INVENTORY-F37: «Move up» reorders the strip and «Save» moves the table and the till with no reload', async ({ page, context }) => {
  const made = new Map<string, string>();
  const names = (ids: string[]) => ids.flatMap((id) => made.get(id) ?? []);
  await login(page, A, '/inventory/categories');
  const tag = await seed(context, made, ['Starters', 'Mains', 'Desserts']);
  await shown(page).locator('[data-testid=inventory-categories-search] input').fill(tag);
  await expect.poll(async () => names(await tableIds(page))).toEqual(['Starters', 'Mains', 'Desserts']);

  const window = await openSort(page);
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Starters', 'Mains', 'Desserts']);
  const rows = window.locator('[data-testid^=inventory-category-reorder-strip-row-]');
  await expect(rows.first().locator('[data-testid*=-strip-up-]')).toHaveAttribute('aria-disabled', 'true');
  await expect(rows.last().locator('[data-testid*=-strip-down-]')).toHaveAttribute('aria-disabled', 'true');

  const up = window.locator(`[data-testid=inventory-category-reorder-strip-up-${idOf(made, 'Desserts')}]`);
  await up.click();
  await up.click();
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Desserts', 'Starters', 'Mains']);
  await window.locator('[data-testid=inventory-category-reorder-submit]').click();
  await expect(window).toBeHidden();

  // The table follows through the stream, with no reload; the server holds the same order.
  await expect.poll(async () => names(await tableIds(page))).toEqual(['Desserts', 'Starters', 'Mains']);
  expect(await savedOrder(context, tag, names)).toEqual(['Desserts', 'Starters', 'Mains']);

  // The till's strip shows the new order too.
  await drawerOff(context);
  await page.goto('/sale/pos');
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await expect.poll(async () => names(await posIds(page))).toEqual(['Desserts', 'Starters', 'Mains']);
});

test('INVENTORY-F37: a category created meanwhile refuses the whole save and the window loads the current list', async ({ page, context }) => {
  const made = new Map<string, string>();
  const names = (ids: string[]) => ids.flatMap((id) => made.get(id) ?? []);
  await login(page, A, '/inventory/categories');
  const tag = await seed(context, made, ['Coffees', 'Teas']);
  const window = await openSort(page);
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Coffees', 'Teas']);
  const down = window.locator(`[data-testid=inventory-category-reorder-strip-down-${idOf(made, 'Coffees')}]`);
  await down.click();
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Teas', 'Coffees']);

  // Someone creates a category while the window is open: nothing is saved, the reason stays and the list is the current one.
  made.set(await createCategory(context, `E2E Wines ${tag}`, LAST + made.size), 'Wines');
  await window.locator('[data-testid=inventory-category-reorder-submit]').click();
  await expect(window.locator('[data-testid=inventory-category-reorder-error]')).toContainText(
    /changed while you were ordering|han cambiado mientras las ordenabas/,
  );
  await expect(window).toBeVisible();
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Coffees', 'Teas', 'Wines']);
  expect(await savedOrder(context, tag, names)).toEqual(['Coffees', 'Teas', 'Wines']);

  // The current list, moved again, saves.
  await down.click();
  await window.locator('[data-testid=inventory-category-reorder-submit]').click();
  await expect(window).toBeHidden();
  expect(await savedOrder(context, tag, names)).toEqual(['Teas', 'Coffees', 'Wines']);
});

test('INVENTORY-F37: «Cancel» with something moved asks first and saves nothing', async ({ page, context }) => {
  const made = new Map<string, string>();
  const names = (ids: string[]) => ids.flatMap((id) => made.get(id) ?? []);
  await login(page, A, '/inventory/categories');
  const tag = await seed(context, made, ['Juices', 'Sodas']);
  await shown(page).locator('[data-testid=inventory-categories-search] input').fill(tag);
  await expect.poll(async () => names(await tableIds(page))).toEqual(['Juices', 'Sodas']);

  const window = await openSort(page);
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Juices', 'Sodas']);
  await window.locator(`[data-testid=inventory-category-reorder-strip-down-${idOf(made, 'Juices')}]`).click();
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Sodas', 'Juices']);

  const cancel = window.locator('[data-testid=inventory-category-reorder-cancel]');
  const asked = await askedQuestion(page, () => cancel.click());
  await asked.locator('.ep-form-modal__cancel').click(); // «Keep editing»: the window stays, the move with it.
  await expect(window).toBeVisible();
  await expect.poll(async () => names(await stripIds(window))).toEqual(['Sodas', 'Juices']);

  await discardChanges(page, () => cancel.click());
  await expect(window).toBeHidden();
  await noQuestion(page);
  expect(await savedOrder(context, tag, names)).toEqual(['Juices', 'Sodas']);
  await expect.poll(async () => names(await tableIds(page))).toEqual(['Juices', 'Sodas']);
});
