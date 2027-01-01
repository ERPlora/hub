// flow: MODIFIER-F05 — «Applies to › Products» of the group form (apps/modifier/WORKBOOK.md) with a catalogue of dozens
// of products, in Chrome on hub `a` with the real Inventory. At each size, and with the largest interface size, the
// list opens inside the screen with room for several rows, off the field's floating label, and leaves the form's
// «Cancel» and «Save» uncovered; a product far down the list, marked there and saved, applies the group to it. Its
// data are named `E2E ModList …` / `E2E-MODLIST-…` and `afterAll` deletes exactly them.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { interfaceSize, LARGEST_INTERFACE } from './screen';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';

const STAMP = Date.now().toString(36).toUpperCase();
/** More products than any screen shows at once: the list has to scroll, as a restaurant's catalogue does. */
const PRODUCTS = 30;
const productName = (n: number) => `E2E ModList ${String(n).padStart(2, '0')} ${STAMP}`;
const groupName = (what: string) => `E2E ModList ${what} ${STAMP}`;
/** The fewest options a list shows whole: fewer is a strip, not a list to scroll. */
const FEWEST_ROWS = 4;

const SIZES = [
  { label: '1440x900', width: 1440, height: 900, zoom: 100 },
  { label: '1280x720', width: 1280, height: 720, zoom: 100 },
  { label: '820x1180', width: 820, height: 1180, zoom: 100 },
  { label: '375x667', width: 375, height: 667, zoom: 100 },
  { label: '1280x720-zoom', width: 1280, height: 720, zoom: LARGEST_INTERFACE },
] as const;

const OWN_GROUPS = "select id from modifier_modifiergroup where name like 'E2E ModList %'";
const OWN_PRODUCTS = "select id from inventory_product where sku like 'E2E-MODLIST-%'";

function cleanUp(): void {
  psql(
    [
      `delete from modifier_modifierlink where group_id in (${OWN_GROUPS}) or product_id in (${OWN_PRODUCTS})`,
      `delete from modifier_modifieroption where group_id in (${OWN_GROUPS})`,
      "delete from modifier_modifiergroup where name like 'E2E ModList %'",
      `delete from inventory_stockmovement where product_id in (${OWN_PRODUCTS})`,
      `delete from inventory_productcategory where product_id in (${OWN_PRODUCTS})`,
      "delete from inventory_product where sku like 'E2E-MODLIST-%'",
    ].join('; '),
  );
}

const productIds: string[] = [];

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const owner = await hostPage(browser, A, { next: '/modifier/groups' });
  for (let n = 1; n <= PRODUCTS; n++) {
    const made = await api<{ id: string }>(owner.context, A, 'POST', '/inventory/products', {
      name: productName(n),
      sku: `E2E-MODLIST-${STAMP}-${n}`,
      price: 500,
      tax_category_key: 'restaurant.food',
    });
    expect(made.status).toBe(201);
    productIds.push(made.data.id);
  }
  await saveSessionForTheSweep(owner.context);
  await owner.context.close();
});

test.afterAll(cleanUp);

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} has no box on screen`);
  return { top: box.y, bottom: box.y + box.height, left: box.x, right: box.x + box.width };
}

const overlaps = (a: Box, b: Box): boolean => a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;

/** The options the open list shows whole, inside its scrolling box (in the popover's shadow root; the options are its
 *  slotted children). */
async function rowsShownWhole(popover: Locator): Promise<number> {
  return popover.evaluate((host) => {
    const content = host.shadowRoot?.querySelector('.popover-content');
    if (!content) return 0;
    const shown = content.getBoundingClientRect();
    const items = [...(host.querySelectorAll('ion-item') as NodeListOf<HTMLElement>)];
    return items.filter((item) => {
      const box = item.getBoundingClientRect();
      return box.height > 0 && box.top >= shown.top - 1 && box.bottom <= shown.bottom + 1;
    }).length;
  });
}

async function openGroupForm(page: Page, groupId: string): Promise<Locator> {
  await login(page, A, '/modifier/groups');
  await shown(page).locator('[data-testid=modifier-groups-row], [data-testid=modifier-groups-empty]').first().waitFor({ state: 'visible' });
  await shown(page).locator('[data-testid=modifier-groups-search] input').fill(STAMP);
  await rowAction(page, 'modifier-groups', groupId, 'edit');
  const form = page.locator('ion-modal[data-testid=modifier-group-form]');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=modifier-group-form-applies]')).toHaveAttribute('aria-busy', 'false');
  return form;
}

for (const [index, size] of SIZES.entries()) {
  test(`MODIFIER-F05: at ${size.label}, «Products» opens with room to scroll, leaves Cancel and Save uncovered and applies the one marked`, async ({ page, context }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/modifier/groups');
    const made = await api<{ id: string }>(context, A, 'POST', '/modifier/groups', { name: groupName(size.label) });
    expect(made.status).toBe(201);
    const form = await openGroupForm(page, made.data.id);
    if (size.zoom !== 100) await interfaceSize(page, size.zoom);
    // Ionic places the list where the field is as it opens: opened while the window still slides in, the window's
    // last pixels carry the field's label up under the list.
    await untilStill(page);

    await form.locator('[data-testid=modifier-group-form-products]').click();
    const popover = page.locator('ion-popover.select-popover:visible').last();
    await expect(popover.locator('ion-checkbox').first()).toBeVisible();
    await untilStill(page);
    const list = popover.locator('.popover-content');
    const shownList = await boxOf(list);
    expect(shownList.top, 'the list starts inside the screen').toBeGreaterThanOrEqual(0);
    expect(shownList.bottom, 'the list ends inside the screen').toBeLessThanOrEqual(size.height + 1);
    expect(await rowsShownWhole(popover), `the list shows at least ${FEWEST_ROWS} whole rows`).toBeGreaterThanOrEqual(FEWEST_ROWS);
    for (const button of ['cancel', 'submit']) {
      const box = await boxOf(form.locator(`[data-testid=modifier-group-form-${button}]`));
      expect(overlaps(shownList, box), `the list leaves «${button}» uncovered`).toBe(false);
    }
    const label = await boxOf(form.locator('[data-testid=modifier-group-form-products] .label-text-wrapper'));
    expect(overlaps(shownList, label), 'the list leaves the field\'s floating label readable').toBe(false);
    await capture(page, `APP-MODIFIER-F05-products-list-${size.label}`);

    // The one marked is far down the list: reaching it is scrolling the list, then the form saves it.
    const wanted = PRODUCTS - index;
    await popover.locator('ion-checkbox').filter({ hasText: productName(wanted) }).click();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(form.locator('[data-testid=modifier-group-form-products] .select-text')).toContainText(productName(wanted));
    await form.locator('[data-testid=modifier-group-form-submit]').click();
    await expect(form).toBeHidden();
    const links = await api<{ rows: { product_id: string | null }[] }>(context, A, 'GET', `/modifier/links?group_id=${made.data.id}`);
    expect(links.data.rows.map((row) => row.product_id)).toEqual([productIds[wanted - 1]]);
  });
}
