// «An approval is needed» has no screen of its own: it opens over an app's screen when the app asks for it; its dialog
// is ApprovalDialog.test.ts's and the server's base/tests/test_approvals.py's.
// flow: BASE-F85
import { readFileSync } from 'node:fs';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { hostPage } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { collectProblems } from './problems';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { untilStill } from './still';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { api } from './hub-api';
import { downloadFrom } from './list-tools-helpers';

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

/** A card's number, one per run: a badge opens one person's door only. */
const BADGE = `55${String(Date.now()).slice(-8)}`;

function hideTheDocs(): void {
  psql('delete from base_apisettings');
}

test.beforeAll(hideTheDocs);
test.afterAll(hideTheDocs);
test.describe.configure({ mode: 'serial' });

/** The capture of a flow, once the screen settled. */
async function snap(page: Page, key: string, width: number): Promise<void> {
  await page.mouse.move(0, 0);
  await expect(shown(page).locator('[data-testid$="-loading"]:visible')).toHaveCount(0);
  await untilStill(page);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${key} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-5-${key}-${width}`) });
}

const testid = (page: Page, id: string) => shown(page).locator(`[data-testid="${id}"]`);

async function signedIn(browser: Browser, viewport: { width: number; height: number }, next: string, employee = false) {
  return hostPage(browser, A, { viewport, next, credentials: employee ? EMPLOYEE : undefined });
}

/** No console error nor uncaught error on the page. */
async function noProblems(problems: Awaited<ReturnType<typeof collectProblems>>): Promise<void> {
  const seen = await problems();
  expect(seen.console).toEqual([]);
  expect(seen.page).toEqual([]);
}

/** The side menu's entries, in order (`nav-<id>`), painted or folded away. */
async function menuIds(page: Page): Promise<string[]> {
  return page.locator('ion-menu.dash-menu ion-item.nav-item').evaluateAll((items) => items.map((item) => item.getAttribute('data-testid') ?? ''));
}

/** The side menu captured: pinned on a desktop; on a phone or a tablet, opened from the bar and closed again. */
async function snapMenu(page: Page, key: string, width: number): Promise<void> {
  const pinned = width >= 992;
  if (!pinned) {
    await shown(page).locator('ion-menu-button').click();
    await expect(page.locator('ion-menu.dash-menu')).toHaveClass(/show-menu/);
  }
  await snap(page, key, width);
  if (!pinned) {
    await page.locator('ion-menu.dash-menu').evaluate((menu) => (menu as HTMLElement & { close(): Promise<boolean> }).close());
    await expect(page.locator('ion-menu.dash-menu')).not.toHaveClass(/show-menu/);
  }
}

/** The owner's menu with the API documentation hidden: every platform entry with a screen, «API» not. */
const OWNER_MENU = ['nav-home', 'nav-employees', 'nav-agent', 'nav-files', 'nav-apps', 'nav-system', 'nav-settings'];

/** Opens a tab of the footer tabbar (`tab-<id>`). */
async function tab(page: Page, id: string): Promise<void> {
  await testid(page, `tab-${id}`).click();
  await expect(testid(page, `tab-${id}`)).toHaveClass(/segment-button-checked/);
}

// «Staff» lists who has entered the hub and whoever erplora.com says belongs to it. The stack's erplora.com may not have
// said it yet, so the employee enters here and no other file is needed for them to be listed.
test.beforeAll(async ({ browser }) => {
  const { context } = await signedIn(browser, VIEWPORTS[1440], '/', true);
  await context.close();
});

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`Employees, its people and its roles at ${width}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, viewport, '/employees');
    const problems = await collectProblems(page);
    await expect(page.getByRole('heading', { name: 'Employees' }).first()).toBeVisible();
    // «Staff»: the plan's places, invitations on erplora.com, and how each person gets in.
    await expect(testid(page, 'people-seats')).toBeVisible();
    await expect(testid(page, 'people-invite')).toHaveAttribute('href', /\/members$/);
    const people = shown(page).locator('[data-testid="people-row"]');
    await expect(people.first()).toBeVisible();
    // How the employee gets in and, as the owner sees the team's contact details, their address (BASE-F119): in the
    // row, or under it on a phone.
    const staff = await api<{ people: { id: string; role: string }[] }>(context, A, 'GET', '/people');
    const employee = staff.data.people.find((one) => one.role === 'hub_employee')!;
    await expectInOpenedRow(page, people.and(shown(page).locator(`[data-id="${employee.id}"]`)), async (opened) => {
      await expect(opened.getByText(/Account/).first()).toBeVisible(ONE_LOOK);
      await expect(opened.getByText('employee@example.com', { exact: true })).toBeVisible(ONE_LOOK);
    });
    await snap(page, 'BASE-G142', width);
    // The side menu: whoever runs the business sees every entry with a screen; «API» only with the docs shown.
    await expect.poll(() => menuIds(page)).toEqual(OWNER_MENU);
    await snapMenu(page, 'FIX-SIDEBAR-owner', width);
    // «Roles»: the five of erplora.com.
    await tab(page, 'roles');
    await expect(page).toHaveURL(/\/employees#roles$/);
    await expect(shown(page).locator('[data-testid="roles-row"]')).toHaveCount(5);
    await expect(testid(page, 'roles-change')).toHaveAttribute('href', /\/members$/);
    await snap(page, 'BASE-G143', width);
    await noProblems(problems);
    if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    await context.close();
  });

  test(`API keys and Approvals at ${width}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, viewport, '/employees#apikeys');
    const problems = await collectProblems(page);
    // Its keys can be made, and the way to the documentation. None is made here: the business stays as the other
    // specs find it.
    await expect(testid(page, 'api-keys-new')).toBeVisible();
    await expect(testid(page, 'api-keys-docs')).toHaveAttribute('href', '/api-docs');
    await snap(page, 'BASE-G146', width);
    await tab(page, 'approvals');
    await expect(page).toHaveURL(/\/employees#approvals$/);
    // BASE-F85: the record filters by day, action, how and whether it was done, behind its funnel (as the old hub's).
    await expect(shown(page).locator('[data-testid=approvals-filters-toggle]')).toBeVisible();
    // BASE-F85: «Download» › CSV of the table downloads what the search and the filters keep, in the person's language:
    // here, a search nothing answers, its header alone. What it keeps when something does is
    // base-approvals-record.spec.ts's.
    await shown(page).locator('[data-testid=approvals-search] input').fill('e2e nothing on the record says this');
    await expect(shown(page).locator('.data-table__empty')).toBeVisible();
    const download = await downloadFrom(page, 'approvals', 'csv');
    expect(download.suggestedFilename()).toBe('approvals.csv');
    expect(readFileSync(await download.path(), 'utf8')).toBe('\ufeffWhen,Action,Approved by,Who,With,State\r\n');
    await shown(page).locator('[data-testid=approvals-search] input').fill('');
    await snap(page, 'BASE-G145', width);
    await noProblems(problems);
    await context.close();
  });

  test(`the API's documentation, hidden, shown and read at ${width}`, async ({ browser }) => {
    hideTheDocs();
    const { context, page } = await signedIn(browser, viewport, '/api-docs');
    const problems = await collectProblems(page);
    await expect(testid(page, 'api-docs-hidden')).toContainText('The API documentation is hidden in this business.');
    await testid(page, 'api-docs-show').click();
    await expect(page).toHaveURL(/\/settings/);
    const card = testid(page, 'api-docs-card');
    await card.scrollIntoViewIfNeeded();
    // «API» in the side menu comes and goes with the switch, live (the old hub's, between System and Settings).
    const apiEntry = page.locator('ion-menu.dash-menu [data-testid="nav-api"]');
    await expect(apiEntry).toHaveCount(0);
    await testid(page, 'api-docs-toggle').click();
    await expect(testid(page, 'api-docs-open')).toBeVisible();
    await expect(apiEntry).toHaveCount(1);
    expect(await menuIds(page)).toEqual([...OWNER_MENU.slice(0, -1), 'nav-api', 'nav-settings']);
    await snapMenu(page, 'BASE-G100-menu-api', width);
    await testid(page, 'api-docs-toggle').click();
    await expect(testid(page, 'api-docs-open')).toHaveCount(0);
    await expect(apiEntry).toHaveCount(0);
    await testid(page, 'api-docs-toggle').click();
    await expect(apiEntry).toHaveCount(1);
    // The connection for AI assistants has its own switch, and on it gives its address to copy.
    await testid(page, 'mcp-toggle').click();
    await expect(testid(page, 'mcp-address-url')).toHaveText(`${A}/api/mcp`);
    await testid(page, 'mcp-address-copy').scrollIntoViewIfNeeded();
    await snap(page, 'BASE-G100', width);
    await testid(page, 'api-docs-open').click();
    await expect(page).toHaveURL(/\/api-docs$/);
    await expect(testid(page, 'api-docs-mcp')).toContainText(`${A}/api/mcp`);
    await expect(shown(page).locator('[data-testid="api-docs-section"]').first()).toBeVisible();
    const route = shown(page).locator('[data-testid="api-docs-route"]').first();
    await route.locator('summary').click();
    await expect(route).toHaveAttribute('open', '');
    await snap(page, 'BASE-G150', width);
    await noProblems(problems);
    await context.close();
  });

  test(`the employee has no API keys nor Approvals at ${width}`, async ({ browser }) => {
    // The documentation hidden, whatever the test before left: then «API» is not in the employee's menu either.
    hideTheDocs();
    const { context, page } = await signedIn(browser, viewport, '/employees#apikeys', true);
    const problems = await collectProblems(page);
    await expect(shown(page).locator('[data-testid="people-row"]').first()).toBeVisible();
    await expect(shown(page).locator('ion-segment-button[data-testid^="tab-"]')).toHaveCount(2);
    await expect(testid(page, 'tab-personal')).toHaveClass(/segment-button-checked/);
    await expect(testid(page, 'tab-apikeys')).toHaveCount(0);
    await expect(testid(page, 'tab-approvals')).toHaveCount(0);
    // An employee does not see the team's contact details: nobody's address, not even their own, nor in a name that
    // erplora.com made of it (BASE-F119).
    await expect(shown(page).getByText('@example.com')).toHaveCount(0);
    await snap(page, 'BASE-G11-employee', width);
    // The menu never offers what the employee cannot open (System is for
    // whoever runs the business; Square and Toast hide it the same).
    await expect.poll(() => menuIds(page)).toEqual(['nav-home', 'nav-employees', 'nav-files', 'nav-apps', 'nav-settings']);
    await snapMenu(page, 'FIX-SIDEBAR-employee', width);
    await noProblems(problems);
    await context.close();
  });
}

// One badge per run, given and taken away once on the phone (where its form is tightest), and the page seen with it and
// without it at the three sizes, its field and buttons usable at each one. Every badge given counts against who gives
// it, the accepted ones too (`BADGE_CHANGE_LIMIT`, 30 an hour), as a PIN chosen does: the approvals' specs choose theirs
// once per run, in `beforeAll`. A badge per size would spend three per run, and the eleventh run within the hour would
// fail with «Too many badges tried».
/** The badge's field takes a number and `buttons` take a click at this size, without spending a badge: a trial click runs
 *  every check of a real one (shown, still, enabled, nothing over it) and sends nothing. */
async function badgeFormUsable(page: Page, ...buttons: string[]): Promise<void> {
  const field = testid(page, 'person-badge-input').locator('input');
  await expect(field).toBeEditable();
  await field.click({ trial: true, timeout: 5_000 });
  for (const id of buttons) await testid(page, id).click({ trial: true, timeout: 5_000 });
}

test("a person's page, a badge given and taken away once, seen at 390, 834 and 1440", async ({
  browser,
}) => {
  // The employee enters once, so the business has them (a fresh e2e database has only who entered).
  const visit = await signedIn(browser, VIEWPORTS[390], '/', true);
  await visit.context.close();
  const { context, page } = await signedIn(browser, VIEWPORTS[390], '/employees');
  const problems = await collectProblems(page);
  // On a phone the row shows the person and their state; their role waits under it.
  const staff = await api<{ people: { id: string; role: string }[] }>(context, A, 'GET', '/people');
  const employeeId = staff.data.people.find((one) => one.role === 'hub_employee')!.id;
  await shown(page).locator(`[data-testid="people-row"][data-id="${employeeId}"]`).click();
  await expect(page).toHaveURL(/\/employees\/[^/#]+$/);
  await expect(testid(page, 'person-pin')).toContainText('No PIN');
  await testid(page, 'person-badge-input').locator('input').fill(BADGE);
  await testid(page, 'person-badge-save').click();
  await expect(testid(page, 'person-badge')).toContainText('Has a badge since');
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await expect(testid(page, 'person-badge')).toContainText('Has a badge since');
    await badgeFormUsable(page, 'person-badge-save', 'person-badge-remove');
    await snap(page, 'BASE-G140', Number(label));
  }
  await page.setViewportSize(VIEWPORTS[390]);
  await testid(page, 'person-badge-remove').click();
  await expect(testid(page, 'person-badge')).toContainText('No badge.');
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await expect(testid(page, 'person-badge')).toContainText('No badge.');
    await badgeFormUsable(page, 'person-badge-save');
    await snap(page, 'BASE-G139', Number(label));
  }
  await noProblems(problems);
  await context.close();
});
