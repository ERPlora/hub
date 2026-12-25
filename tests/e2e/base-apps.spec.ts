// A paid app without its right cannot be reached here: no module of the deployment is premium; the Vitest of AppsPage
// and AppBlockedPage and base/tests/test_entitlement.py cover it.
// The photo is sent the way the SaaS sends it (`PUT /internal/hubs/{id}/state`, signed) and `a`'s photo is put
// back after the run.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { shot } from './captures';
import { hostPage } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { untilStill } from './still';
import { expectInOpenedRow, ONE_LOOK, openedRow } from './opened-row';
import { keepPhotoOfA, type PhotoOfA, seatsEnteredInA } from './saas-photo';
import { rowAction } from './service-helpers';

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

let photo: PhotoOfA | undefined;

/** The SaaS's photo of hub `a`, with `plan` (its limits; 0 = none) or without one. */
async function pushPhoto(plan?: { slug: string; max_users: number; max_devices: number; max_apps?: number }): Promise<void> {
  if (!photo) throw new Error('No photo of a was kept before the run.');
  await photo.send(plan ? { plan } : {});
}

test.beforeAll(() => {
  photo = keepPhotoOfA('e2e_base_apps_photo_before');
});

test.afterAll(() => {
  photo?.putBack();
});

/** The capture of a flow, once the screen settled and nothing of it is still loading. */
async function snap(page: Page, key: string, width: number): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible, [data-testid="apps-loading"]:visible')).toHaveCount(0);
  await untilStill(page);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${key} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-4-${key}-${width}`) });
}

const testid = (page: Page, id: string) => shown(page).locator(`[data-testid="${id}"]`);
const appRow = (page: Page, id: string) => shown(page).locator(`[data-testid="apps-row"][data-id="${id}"]`);

async function signedIn(browser: Browser, viewport: { width: number; height: number }, next: string, employee = false) {
  return hostPage(browser, A, { viewport, next, credentials: employee ? EMPLOYEE : undefined });
}

test.describe.configure({ mode: 'serial' });

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`Apps at ${width}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, viewport, '/apps');
    // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
    if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    // A business is born with every app off: the demo is turned on first, so «My apps»
    // has it whatever this run's `a` was left with (`seed_local_hubs` leaves every app on; then this changes nothing).
    await turnOn(context, A, 'demo');
    await page.reload();

    // «My apps»: the apps on, the demo among them, each with its state.
    await expect(page).toHaveURL(`${A}/apps`);
    await expect(testid(page, 'tab-mine')).toHaveClass(/segment-button-checked/);
    const demo = appRow(page, 'demo');
    await expect(demo).toBeVisible();
    await expectInOpenedRow(page, demo, (opened) => expect(opened.locator('[data-testid="apps-state"]').first()).toContainText('Active', ONE_LOOK));
    await snap(page, 'BASE-G67', width);

    // Gratis's 20 limits, and Starter's 40, with fewer apps in the store, never stops anyone: «… · Unlimited», as
    // erplora.com says it, never «2 of 40 in your plan»; each photo moves the counter without a reload.
    await pushPhoto({ slug: 'free', max_users: 0, max_devices: 0, max_apps: 20 });
    await expect(testid(page, 'apps-counter')).toContainText('of 20 in your plan');
    await pushPhoto({ slug: 'starter', max_users: 0, max_devices: 0, max_apps: 40 });
    await expect(testid(page, 'apps-counter')).toHaveText(/^\d+ apps? turned on · Unlimited$/);
    await snap(page, 'BASE-G67-starter', width);

    // «Open», in the row's «⋮», leads to the app's first screen.
    await rowAction(page, 'apps', 'demo', 'open');
    await expect(page).toHaveURL(`${A}/demo/items`);
    await snap(page, 'BASE-G68', width);

    // «Add apps» (`#all`): the whole catalogue and its search; a search with no match says so.
    await page.goto(`${A}/apps#all`);
    await expect(testid(page, 'tab-all')).toHaveClass(/segment-button-checked/);
    const search = testid(page, 'apps-search').locator('input');
    await search.fill('Demo');
    await expect(shown(page).locator('[data-testid="apps-row"]')).toHaveCount(1);
    await expect(appRow(page, 'demo')).toBeVisible();
    await snap(page, 'BASE-G69', width);
    await search.fill('zz-no-such-app-zz');
    await expect(testid(page, 'apps-empty')).toContainText('No apps match your search.');
    await search.fill('');
    await expect(appRow(page, 'demo')).toBeVisible();

    // Every app in every plan: nothing is sold apart, so there is no «Paid» tab and «Add apps»
    // has no «Price» (it would say «Free» on every row), neither in the table nor under a row opened on a narrow
    // screen; «Comes with» still names what an app brings (BASE-F19). The demo is «Active» in the catalogue.
    const opened = await openedRow(page, appRow(page, 'demo'));
    const labels = shown(page).locator('thead th.data-table__cell--header').or(opened.locator('dt'));
    await expect(labels.filter({ hasText: /^Category$/ }).first()).toHaveText('Category');
    await expect(labels.filter({ hasText: /^Price$/ })).toHaveCount(0);
    await expect(shown(page).locator('[data-testid="apps-price"]')).toHaveCount(0);
    await expect(testid(page, 'tab-all')).toBeVisible();
    await expect(testid(page, 'tab-paid')).toHaveCount(0);
    await expectInOpenedRow(page, appRow(page, 'demo'), (opened) => expect(opened.locator('[data-testid="apps-state"]').first()).toContainText('Active', ONE_LOOK));
    await snap(page, 'BASE-G70', width);
    // An old link to «Paid» (`#paid`) opens «Add apps», where whatever was sold apart would be.
    await page.goto(`${A}/apps#paid`);
    await expect(testid(page, 'tab-all')).toHaveClass(/segment-button-checked/);
    await expect(appRow(page, 'demo')).toBeVisible();
    await expect(testid(page, 'tab-paid')).toHaveCount(0);
    await snap(page, 'BASE-G70-paid', width);
    // «My apps» takes the hash away again.
    await testid(page, 'tab-mine').click();
    await expect(page).toHaveURL(`${A}/apps`);
    await expect(appRow(page, 'demo')).toBeVisible();

    await context.close();
  });

  test(`BASE-F40 — what the plan includes at ${width}, followed live`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, viewport, '/system#usage');
    // A photo without a plan: the limits are not known yet, never a made-up figure.
    await pushPhoto();
    await page.reload();
    await expect(testid(page, 'system-usage-unknown')).toBeVisible();
    await expect(testid(page, 'system-usage-verdict')).toHaveCount(0);
    const used = seatsEnteredInA();
    expect(used, 'the owner is a member of a').toBeGreaterThan(0);
    const peopleRow = testid(page, 'system-usage-row-people');
    await expect(peopleRow).toContainText(String(used));
    await snap(page, 'BASE-G81-unknown', width);

    // A plan with no limit (0), without a reload: the people of the business and «No limit».
    await pushPhoto({ slug: 'standard', max_users: 0, max_devices: 0 });
    await expect(testid(page, 'system-usage-unknown')).toHaveCount(0);
    await expect(peopleRow).toContainText(`${used} · No limit`);
    await expect(testid(page, 'system-usage-verdict')).toHaveAttribute('data-tone', 'success');

    // The SaaS's photo with every place taken moves the screen without a reload: the bar and «Full», and the line stays
    // green, because a business with all its people in is fine.
    await pushPhoto({ slug: 'starter', max_users: used, max_devices: 999 });
    await expect(peopleRow).toContainText(`${used} of ${used}`);
    await expect(peopleRow).toContainText('Full');
    await expect(testid(page, 'system-usage-verdict')).toHaveAttribute('data-tone', 'success');
    await expect(testid(page, 'system-usage-verdict')).toContainText('People at the limit: to add more, upgrade the plan.');
    await snap(page, 'BASE-G81', width);

    // Room again: within the plan.
    await pushPhoto({ slug: 'standard', max_users: used + 5, max_devices: 999 });
    await expect(peopleRow).toContainText(`${used} of ${used + 5}`);
    await expect(testid(page, 'system-usage-verdict')).not.toContainText('at the limit');
    await snap(page, 'BASE-G81-room', width);

    await context.close();
  });
}

test('the employee reads the apps on a phone', async ({ browser }) => {
  const viewport = VIEWPORTS[390];
  const { context, page } = await signedIn(browser, viewport, '/apps', true);
  try {
    // Nothing above the list cuts it on a phone: the demo's row and its «⋮», with «Open», are in view.
    const demo = appRow(page, 'demo');
    await expect(demo).toBeVisible();
    await expect(testid(page, 'apps-row-demo-menu')).toBeInViewport();
    await snap(page, 'BASE-G67-employee', 390);
  } finally {
    await (context as BrowserContext).close();
  }
});
