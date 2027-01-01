// Shared steps of the service e2e (service-*.spec.ts): an owner's page in English, the apps' APIs for
// setup and server-side evidence (never the check itself), a Combo pick, a row action (a button, or
// inside «⋮» when the row folds them: the one every spec of the e2e takes, hub#1302) and the icon it wears, a column
// filter through the table's «Filters» panel and the cleanup every spec runs before and after it: what a run creates is
// named «E2E Svc …» and deleted from the hub's database, the appointments of its customers included.
import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { capture } from './captures';
import { clickLanding } from './click-landing';
import { api } from './hub-api';
import { login } from './login';
import { expectRowShows } from './opened-row';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

/** Every name a service spec gives starts like this. */
export const TAG = 'E2E Svc';

/** `E2E Svc <label> <base36 time>`: unique per run. */
export const named = (label: string): string => `${TAG} ${label} ${Date.now().toString(36)}`;

/** The three viewports the screens are checked and captured in. */
export const VIEWPORTS = {
  desktop: { width: 1280, height: 860 },
  tablet: { width: 820, height: 1180 },
  phone: { width: 390, height: 844 },
} as const;

/** Waits until nothing moves and the page is painted: still.ts's, the one every spec takes. */
export { settled } from './still';

/** The page does not scroll sideways: everything fits its width. */
export async function noHorizontalScroll(page: Page, label: string): Promise<void> {
  await expect
    .poll(() => horizontalOverflow(page), { message: `no horizontal scroll at ${label}` })
    .toBeLessThanOrEqual(0);
}

/** The three sizes a change is seen at before it is delivered, and the tablet the hub is used on, in landscape. */
export const REVIEW_SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1180x820', width: 1180, height: 820 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;

/** `name` captured at each of `sizes` once `ready` has set the page there, with nothing scrolling sideways; back to
 *  1280×860 after. */
export async function capturedAtSizes(
  page: Page,
  name: string,
  sizes: readonly { label: string; width: number; height: number }[],
  ready: (viewport: { label: string; width: number; height: number }) => Promise<void>,
): Promise<void> {
  for (const viewport of sizes) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(viewport);
    await noHorizontalScroll(page, `${name} ${viewport.label}`);
    await capture(page, `${name}-${viewport.label}`);
  }
  await page.setViewportSize({ width: 1280, height: 860 });
}

export async function ownerPage(browser: Browser, next: string, viewport: { width: number; height: number } = VIEWPORTS.desktop) {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, next);
  return { context, page };
}

/** POST to the hub's API with the page's session; fails the test on anything but `status`. */
export async function post<T>(context: BrowserContext, path: string, body: unknown, status = 201): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(status);
  return res.data;
}

/** Picks the option of a `Combo` whose text holds `text`, searching it by `query`; its list closes. */
export async function pick(page: Page, testid: string, query: string, text: string): Promise<void> {
  const input = page.locator(`[data-testid=${testid}] input`);
  await input.click();
  await input.fill(query);
  await page.locator(`[data-testid^=${testid}-option-]`, { hasText: text }).first().click();
  await expect(page.locator(`[data-testid^=${testid}-option-]`)).toHaveCount(0);
}

/**
 * Runs a row action: its button, or the same entry inside «⋮» when the row folds its actions. The table folds them by
 * measuring its box, a frame or more after a resize or new rows (`DataTable`), so what the row showed a moment ago
 * is not what the click finds: the click goes to whichever of the two the row shows when it lands, and the entry is
 * looked for in «⋮» only when that is where it landed. Deciding first and clicking after waited for an «Edit» the table
 * had folded meanwhile until the test's time ran out (service-helpers.spec.ts). It is the one every spec of the
 * e2e takes, with its table's hook prefix (`inventory-products`, `tax-rules`, `members`…): nineteen copies of the old
 * one hung the same way, and row-action.test.ts keeps a second one from coming back. A table inside a sheet
 * passes the sheet as `within`: the page on screen does not hold its overlays. It starts once the «⋮» of an action
 * before has closed: Ionic keeps a closing menu on screen, its entries out of reach, and they would pass for the ones of
 * the menu the next «⋮» opens.
 */
export async function rowAction(page: Page, table: string, id: string, action: string, within: Locator = shown(page)): Promise<void> {
  const { hook, menuHook } = rowHooks(table, id, action);
  await expect(page.locator('ion-popover.data-table__row-menu:visible')).toHaveCount(0);
  const landed = await clickLanding(page, within.locator(`[data-testid="${hook}"]`).or(within.locator(`[data-testid="${menuHook}"]`)).first());
  if (landed === hook) return;
  if (landed !== menuHook) throw new Error(`rowAction ${hook}: the click landed on ${landed ?? 'nothing'}, neither the button nor «⋮»`);
  const entry = page.locator(`ion-popover [data-testid="${hook}"]`);
  const inRow = within.locator(`[data-testid="${hook}"]`);
  // «⋮» was pressed as the row unfolded its actions after a resize: the entry left the menu for a button of the row.
  await expect(entry.or(inRow).first()).toBeVisible();
  if (await entry.isVisible()) return entry.click();
  const menu = page.locator('ion-popover.data-table__row-menu').last();
  await menu.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  await inRow.click();
}

/** The service's window on «Edit», opened from its row of Services, found by its name. */
export async function editServiceForm(page: Page, service: { id: string; name: string }): Promise<Locator> {
  await login(page, A, '/service/services');
  await shown(page).locator('[data-testid=service-services-search] input').fill(service.name);
  await expect(shown(page).locator('[data-testid=service-services-row]', { hasText: service.name })).toBeVisible();
  await rowAction(page, 'service-services', service.id, 'edit');
  const form = page.locator('ion-modal[data-testid=service-form]');
  await expect(form).toBeVisible();
  return form;
}

/** `table`'s row `id` offers `action`: its button, or an entry of its «⋮» (a row shows two buttons at most), which is
 *  opened to look and closed again. A table inside a sheet passes the sheet as `within`. */
export async function offersRowAction(page: Page, table: string, id: string, action: string, within: Locator = shown(page)): Promise<boolean> {
  const { hook, menuHook } = rowHooks(table, id, action);
  if (await within.locator(`[data-testid="${hook}"]:visible`).count()) return true;
  const menu = within.locator(`[data-testid="${menuHook}"]:visible`).first();
  if (!(await menu.count())) return false;
  await menu.click();
  const popover = page.locator('ion-popover.data-table__row-menu').last();
  await popover.waitFor({ state: 'visible' });
  const offered = (await popover.locator(`[data-testid="${hook}"]`).count()) > 0;
  await page.keyboard.press('Escape');
  await popover.waitFor({ state: 'hidden' });
  return offered;
}

/** The actions `table`'s row `id` offers inside its «⋮» and takes now, which is opened to look and closed again. */
export async function rowMenuActions(page: Page, table: string, id: string): Promise<string[]> {
  const { hook: head, menuHook } = rowHooks(table, id, '');
  await shown(page).locator(`[data-testid="${menuHook}"]:visible`).click();
  const menu = page.locator('ion-popover.data-table__row-menu').last();
  await menu.locator('ion-item').first().waitFor({ state: 'visible' });
  const hooks = await menu.locator(`ion-item[data-testid^="${head}"]:not([aria-disabled=true])`).evaluateAll((items) => items.map((item) => item.getAttribute('data-testid') ?? ''));
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  return hooks.map((hook) => hook.slice(head.length));
}

/** The hooks `DataTable` gives a row action of `table`: its button (and its entry inside «⋮»), and the row's «⋮»; quoted
 *  where they are used, as a row's id may hold a dot (a tax category's key). */
function rowHooks(table: string, id: string, action: string): { hook: string; menuHook: string } {
  return { hook: `${table}-row-${id}-${action}`, menuHook: `${table}-row-${id}-menu` };
}

/** What a check of an icon reads of an `ion-icon`: the shell registered `name` (Ionicons' map), the icon names it (its
 *  `name`, or in `icon` the data URL registered for it, which a DataTable action hands), its SVG is drawn and it is
 *  visible as Playwright's `toBeVisible` reads it (not hidden by CSS, laid out, with a box). */
export interface IconPaint {
  registered: boolean;
  named: boolean;
  drawn: boolean;
  visible: boolean;
}

/** An icon painted as it should be. */
export const PAINTED: IconPaint = { registered: true, named: true, drawn: true, visible: true };

/** What `paintIn` found: the icon's paint, the action only inside a closed «⋮», or nothing on the page. */
export type IconShown = IconPaint | 'in «⋮»' | 'not shown';

/** In the page, in one go: the paint of the icon `name` on the first of `found` that is not «⋮» (`menu`), `found`
 *  being `ion-icon`s or what holds one; `'in «⋮»'` when «⋮» is all there is. */
function paintIn(found: Element[], { name, menu }: { name: string; menu: string | null }): IconShown {
  const holder = found.find((el) => menu === null || el.getAttribute('data-testid') !== menu);
  if (!holder) return found.length > 0 ? 'in «⋮»' : 'not shown';
  const ion = (holder.localName === 'ion-icon' ? holder : holder.querySelector('ion-icon')) as (HTMLElement & { name?: string; icon?: string }) | null;
  const src = (window as unknown as { Ionicons?: { map?: Map<string, string> } }).Ionicons?.map?.get(name);
  const svg = ion?.shadowRoot?.querySelector('.icon-inner svg');
  const box = ion?.getBoundingClientRect();
  return {
    registered: typeof src === 'string',
    named: ion !== null && (ion.name === name || (src !== undefined && ion.icon === src)),
    drawn: (svg?.childElementCount ?? 0) > 0,
    visible: (ion?.checkVisibility({ visibilityProperty: true }) ?? false) && (box?.width ?? 0) > 0 && (box?.height ?? 0) > 0,
  };
}

/** The paint of the icon `name` on `icon` (an `ion-icon`, or what holds one), or `'not shown'` while it is not there. */
export function iconPaint(icon: Locator, name: string): Promise<IconShown> {
  return icon.evaluateAll(paintIn, { name, menu: null });
}

/**
 * Reads the icon `name` of a row action without running it, for `expect.poll`: on its button, or on the same entry
 * inside «⋮» when the row folds its actions. The table can fold the button away before its icon is drawn, so each call
 * finds the action and reads its icon in one go in the page. When the action is only inside a closed «⋮», the call
 * opens «⋮» (it stays open; Escape shuts it) and says `'in «⋮»'`; the next call reads the entry.
 */
export async function rowActionIcon(page: Page, table: string, id: string, action: string, name: string): Promise<IconShown> {
  const { hook, menuHook } = rowHooks(table, id, action);
  const menu = shown(page).locator(`[data-testid="${menuHook}"]`);
  const where = shown(page).locator(`[data-testid="${hook}"]`).or(page.locator(`ion-popover [data-testid="${hook}"]`)).or(menu);
  const seen = await where.evaluateAll(paintIn, { name, menu: menuHook });
  if (seen === 'in «⋮»') await menu.click();
  return seen;
}

/** Picks `option` in the column filter `filter` of `table`, through its «Filters» panel, and applies it. */
export async function filterBy(page: Page, table: string, filter: string, option: string): Promise<void> {
  await shown(page).locator(`[data-testid=${table}-filters-toggle]`).click();
  const panel = shown(page).locator(`[data-testid=${table}-filters-panel]`);
  await expect(panel).toBeVisible();
  await panel.locator(`[data-testid=${table}-filter-${filter}]`).click();
  await page.locator('ion-popover.select-popover ion-radio').filter({ hasText: new RegExp(`^\\s*${option}\\s*$`) }).click();
  await page.locator('ion-popover.select-popover').waitFor({ state: 'detached' });
  await panel.locator(`[data-testid=${table}-filters-apply]`).click();
  await expect(panel).toBeHidden();
}

/** Lifts every column filter of `table` from its «Filters» panel. */
export async function clearFilters(page: Page, table: string): Promise<void> {
  await shown(page).locator(`[data-testid=${table}-filters-toggle]`).click();
  const panel = shown(page).locator(`[data-testid=${table}-filters-panel]`);
  await panel.locator(`[data-testid=${table}-filters-clear]`).click();
  await expect(shown(page).locator(`[data-testid=${table}-filters-count]`)).toHaveCount(0);
  await panel.locator(`[data-testid=${table}-filters-close]`).click();
  await expect(panel).toBeHidden();
}

/** Deletes everything a service spec created, its customers, professionals and appointments included. */
export function cleanUp(): void {
  const packages = `select id from service_package where name like '${TAG}%'`;
  const services = `select id from service_service where name like '${TAG}%'`;
  const grants = `select id from service_grant where package_id in (${packages})`;
  const customers = `select id from customer_customer where name like '${TAG}%'`;
  const appointments = `select id from appointment_appointment where customer_id in (${customers})`;
  psql(
    [
      `delete from appointment_history where appointment_id in (${appointments})`,
      `delete from appointment_appointmentservice where appointment_id in (${appointments})`,
      `delete from appointment_appointment where id in (${appointments})`,
      `delete from schedule_specialdayinterval where special_day_id in (select id from schedule_specialday where name like '${TAG}%')`,
      `delete from schedule_specialday where name like '${TAG}%'`,
      // Sales' copy of a session spent outside the checkout (SERVICE-F21) would keep counting in a production.
      `delete from sale_vouchersession where session_id in (select id from service_redemption where grant_id in (${grants}))`,
      `delete from service_redemption where grant_id in (${grants})`,
      `delete from service_grantadjustment where grant_id in (${grants})`,
      `delete from service_grant where package_id in (${packages}) or customer_id in (${customers})`,
      `delete from service_packageitem where package_id in (${packages}) or service_id in (${services})`,
      `delete from service_package where name like '${TAG}%'`,
      `delete from service_assignment where service_id in (${services})`,
      `delete from service_service where name like '${TAG}%'`,
      `update service_category set parent_id = null where parent_id in (select id from service_category where name like '${TAG}%')`,
      `delete from service_category where name like '${TAG}%'`,
      `delete from staff_member where first_name like '${TAG}%'`,
      `delete from customer_activity where customer_id in (${customers})`,
      `delete from customer_consent where customer_id in (${customers})`,
      `delete from customer_customer where name like '${TAG}%'`,
    ].join('; '),
  );
}

/** The customer `customerId` deleted in Customers: her voucher `voucherId` shows among the ones with no customer, with
 *  her reference and its 5 sessions left. That sheet, open. */
export async function voucherWithNoCustomer(page: Page, context: BrowserContext, customerId: string, voucherId: string): Promise<Locator> {
  await post(context, '/customer/customers/delete', { id: customerId }, 200);
  await shown(page).locator('[data-testid=service-packages-orphans-open]').click();
  const orphans = page.locator('ion-modal[data-testid=service-orphans]');
  await expectRowShows(page, 'service-orphans', voucherId, customerId, orphans);
  await expectRowShows(page, 'service-orphans', voucherId, '5 sessions left', orphans);
  return orphans;
}
