// The run of combo-menus.spec.ts: its names, the products it makes in Inventory, its calls to the API and the
// steps of the builder it repeats. What a run creates is named «E2E Combo …» / «E2E-CMB-…»; `menusAroundTheFile`
// deletes it before and after the file.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { dialog } from './inventory-helpers';
import { shown, THREE_SIZES as VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { painted, untilStill } from './still';
import { fill } from './pricing-helpers';
import { capturedAtSizes, rowAction } from './service-helpers';

export const TAG = 'E2E Combo';
export const STAMP = Date.now().toString(36).toUpperCase();
export const MENU = `${TAG} Menu ${STAMP}`;
export const PACK = `${TAG} Pack ${STAMP}`;
/** The products this file makes, by code: their ids once made. */
export const made: Record<string, string> = {};
export const sku = (code: string): string => `E2E-CMB-${STAMP}-${code}`;

interface Product {
  id: string;
  name: string;
  sku: string;
}

export interface Detail {
  id: string;
  groups: { id: string; name: string; options: { id: string; product_name: string; status: string }[] }[];
}

/** Every menu, course, choice and product this file made, from hub `a`'s database. */
function cleanUp(): void {
  const combos = `select id from combo_combo where name like '${TAG}%'`;
  const groups = `select id from combo_choicegroup where combo_id in (${combos})`;
  const products = `select id from inventory_product where sku like 'E2E-CMB-%'`;
  const categories = `select id from inventory_category where name like '${TAG}%'`;
  psql(
    [
      `delete from combo_choiceoption where group_id in (${groups}) or product_id in (${products})`,
      `delete from combo_choicegroup where combo_id in (${combos})`,
      `delete from combo_combo where name like '${TAG}%'`,
      `delete from inventory_stockmovement where product_id in (${products})`,
      `delete from inventory_productcategory where product_id in (${products}) or category_id in (${categories})`,
      `delete from inventory_product where sku like 'E2E-CMB-%'`,
      `delete from inventory_category where name like '${TAG}%'`,
    ].join('; '),
  );
}

/** «Edit details» of `menu`, from its row of the menus list shown, searched by its name. */
export async function editMenuWindow(page: Page, menu: { id: string; name: string }): Promise<Locator> {
  await shown(page).locator('[data-testid=combo-menus-search] input').fill(menu.name);
  await expect(shown(page).locator(`[data-testid=combo-menus-row][data-id="${menu.id}"]`)).toBeVisible();
  await rowAction(page, 'combo-menus', menu.id, 'edit');
  const form = dialog(page, 'combo-menu-form');
  await expect(form).toBeVisible();
  return form;
}

/** The file runs in order, each test on what the one before left; whatever a run made goes before and after. */
export function menusAroundTheFile(): void {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(cleanUp);
  test.afterAll(cleanUp);
}

export async function call<T>(context: BrowserContext, method: 'GET' | 'POST', path: string, body?: unknown, status = 200): Promise<T> {
  const res = await api<T>(context, A, method, path, body);
  expect(res.status, `${method} ${path} ${JSON.stringify(res.data)}`).toBe(status);
  return res.data;
}

export async function product(context: BrowserContext, code: string, name: string, price: number, tax = 'restaurant.food', categoryIds: string[] = []): Promise<Product> {
  const created = await call<Product>(
    context,
    'POST',
    '/inventory/products',
    { name: `${TAG} ${name} ${STAMP}`, sku: sku(code), price, tax_category_key: tax, category_ids: categoryIds },
    201,
  );
  made[code] = created.id;
  return created;
}

/** The SKU picks of `resolve`'s query string, one JSON object per pick. */
export const picks = (...codes: string[]): string => codes.map((code) => `choices=${encodeURIComponent(JSON.stringify({ product: sku(code) }))}`).join('&');

export interface Line {
  amount: number;
  split: boolean;
  supply_kind: string;
  tax_category_key: string | null;
  components: { product_name: string; tax_category_key: string; amount: number | null }[];
}

export async function menuId(context: BrowserContext): Promise<string> {
  return (await call<Detail>(context, 'GET', `/combo/combos/detail?combo=${encodeURIComponent(MENU)}`)).id;
}

/** When the document was loaded: a different value later means the page was reloaded. */
const loadedAt = (page: Page): Promise<number> => page.evaluate(() => performance.timeOrigin);

/** Picks the option of a `Combo` whose text holds `text`, searching it by `query`, as a person does:
 *  wait until no list of a previous pick is still closing, click the field, wait for its list, type,
 *  choose. Reopening a Combo while its previous popover is still animating out loses the typing: the
 *  late `didDismiss` of the old presentation closes the new one and reverts the text, and no search
 *  reaches the server (seen on the second pick of a course; reported for
 *  `@erplora/ui`'s Combo). The dev server is shared with other sessions: a search cut by its restart
 *  shows the list's own «Retry», which is pressed; a page Vite reloaded is picked again; anything else
 *  fails at once. */
export async function pick(page: Page, testid: string, query: string, text: string): Promise<void> {
  const input = page.locator(`[data-testid=${testid}] input`);
  const option = page.locator(`[data-testid^=${testid}-option-]`, { hasText: text }).first();
  const failed = page.locator(`[data-testid=${testid}-error]`);
  for (let attempt = 1; ; attempt += 1) {
    const before = await loadedAt(page);
    try {
      await expect(page.locator('ion-popover.combo__popover:not(.overlay-hidden)')).toHaveCount(0);
      await input.click();
      await expect(input).toHaveAttribute('aria-expanded', 'true');
      await page
        .locator(`[data-testid=${testid}-loading], [data-testid=${testid}-empty], [data-testid^=${testid}-option-], [data-testid=${testid}-error]`)
        .first()
        .waitFor({ state: 'visible' });
      await input.fill(query);
      await option.or(failed).first().waitFor({ state: 'visible', timeout: 15_000 });
      if (await failed.isVisible()) {
        await page.locator(`[data-testid=${testid}-retry]`).click();
      }
      await option.click({ timeout: 15_000 });
      return;
    } catch (error) {
      const reloaded = (await loadedAt(page).catch(() => before)) !== before;
      if (!reloaded || attempt === 3) throw error;
    }
  }
}

/** Nothing inside `selector` reaches past the window's right edge (clipped content is not a scroll):
 *  the hooks of whatever does, with how far, so a failure says which element it is. */
async function nothingPastTheEdge(page: Page, selector: string, label: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate((css) => {
          const past: string[] = [];
          for (const el of document.querySelectorAll(css)) {
            const box = el.getBoundingClientRect();
            if (box.width > 0 && box.right - window.innerWidth > 1) {
              past.push(`${el.getAttribute('data-testid')} +${Math.round(box.right - window.innerWidth)}px`);
            }
          }
          return past;
        }, selector),
      { message: `nothing past the right edge at ${label}` },
    )
    .toEqual([]);
}

export async function shoot(page: Page, name: string, inside?: string): Promise<void> {
  await capturedAtSizes(page, name, VIEWPORTS, async (viewport) => {
    // The page laid out at its new size, then nothing moving: Ionic's sheets and notices animate in their shadow roots.
    await painted(page);
    await untilStill(page);
    if (inside) await nothingPastTheEdge(page, inside, `${name} ${viewport.label}`);
  });
}

/** Whether the dialog's title and its «Cancel» overlap. */
export async function titleOverCancel(page: Page, dialog: string): Promise<boolean> {
  const title = await page.locator(`ion-modal[data-testid=${dialog}] ion-title`).boundingBox();
  const cancel = await page.locator(`[data-testid=${dialog}-cancel]`).boundingBox();
  if (!title || !cancel) return false;
  const text = await page.locator(`ion-modal[data-testid=${dialog}] ion-title`).evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = range.getBoundingClientRect();
    return { x: box.x, right: box.right, y: box.y, bottom: box.bottom };
  });
  return text.x < cancel.x + cancel.width && cancel.x < text.right && text.y < cancel.y + cancel.height && cancel.y < text.bottom;
}

/** The clear buttons a search field paints: Ionic's own, and whether the input is a native search
 *  field whose own cross the browser paints (unless its appearance is `none`). */
export async function clearCrosses(page: Page, searchbar: string): Promise<{ ionic: number; nativeSearch: boolean; appearance: string }> {
  return page.locator(`[data-testid=${searchbar}]`).evaluate((bar) => {
    const ionic = [...bar.querySelectorAll('.searchbar-clear-button')].filter((el) => (el as HTMLElement).offsetWidth > 0).length;
    const input = bar.querySelector('input');
    return { ionic, nativeSearch: input?.type === 'search', appearance: input ? getComputedStyle(input).appearance : '' };
  });
}

/** The buttons of a course's head and of each choice row smaller than 44×44, with their size. */
export async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small: string[] = [];
    const css = ['.combo-course__actions ion-button', '.combo-course__row-actions ion-button']
      .map((selector) => `.ion-page:not(.ion-page-hidden) ${selector}`)
      .join(', ');
    for (const el of document.querySelectorAll(css)) {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && (box.width < 44 || box.height < 44)) {
        small.push(`${el.getAttribute('data-testid')} ${Math.round(box.width)}×${Math.round(box.height)}`);
      }
    }
    return small;
  });
}

/** Adds a course with the form at the foot of the builder and waits for its card. */
export async function addCourse(page: Page, name: string): Promise<string> {
  await fill(page, 'combo-course-form-name', name);
  await shown(page).locator('[data-testid=combo-course-form-save]').click();
  const title = shown(page).locator('[data-testid$=-name]', { hasText: new RegExp(`^${name}$`) });
  await expect(title).toBeVisible();
  const testid = await title.getAttribute('data-testid');
  return testid!.replace(/^combo-course-/, '').replace(/-name$/, '');
}

/** Adds the product `code` to the course `id`, with `delta` as its supplement. */
export async function addChoice(page: Page, id: string, code: string, text: string, delta = ''): Promise<void> {
  await pick(page, `combo-course-${id}-picker`, sku(code), text);
  if (delta) await fill(page, `combo-course-${id}-delta`, delta);
  await shown(page).locator(`[data-testid=combo-course-${id}-save]`).click();
  await expect(shown(page).locator(`[data-testid=combo-course-${id}] [data-testid^=combo-choice-]`, { hasText: text }).first()).toBeVisible();
}

/** The id of the course called `name` in the builder shown. */
export async function courseId(page: Page, name: string): Promise<string> {
  const title = shown(page).locator('[data-testid^=combo-course-][data-testid$=-name]', { hasText: new RegExp(`^${name}$`) });
  return (await title.getAttribute('data-testid'))!.replace(/^combo-course-/, '').replace(/-name$/, '');
}

/** The products of course `id`, in the order shown. */
export const choicesOf = (page: Page, id: string) =>
  shown(page).locator(`[data-testid=combo-course-${id}] [data-testid^=combo-choice-][data-status] .combo-course__choice-name`).allTextContents();

export const dish = (name: string): string => `${TAG} ${name} ${STAMP}`;
