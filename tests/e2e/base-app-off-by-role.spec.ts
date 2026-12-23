// flow: BASE-F26 and BASE-F118 (base/WORKBOOK.md)
// The addresses of an app the business turned off, by basic role: whoever opens one (an entry of its menu, its settings,
// a record) reads that the app is not available in this business, never «No access» nor anything of the app; the owner,
// the positive control, reads the same. With the app on again, a screen the employee's role does not open says «No
// access». The employee's account of `a` takes each role as erplora.com sends it; `a`'s photo, roles and apps are put
// back after.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { hostPage, signedInSpanish } from './login';
import { testid } from './page-on-view';
import { keepPhotoOfA, type Member, peopleOfA, type PhotoOfA, sendRoles, signedInWithRole } from './saas-photo';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtEachSize } from './screen';
import { A } from './stack';
import { menuApps } from './topbar';

const DESK = { width: 1440, height: 900 };
const OFF = ['website', 'expense'];
const NAMES = ['Página web', 'Gastos'];
const RECORD = '/expense/expenses/01900000-0000-7000-8000-000000000000';
const ADDRESSES = ['/website', '/expense/expenses', RECORD, '/expense/settings'];
const turnedOn: string[] = [];
let photo: PhotoOfA | undefined;
let members: Member[] = [];

test.describe.configure({ mode: 'serial' });

/** Runs `change` as the owner of `a`. */
async function asOwner(browser: Browser, change: (context: Awaited<ReturnType<typeof hostPage>>['context']) => Promise<void>) {
  const { context } = await hostPage(browser, A, { next: '/' });
  await change(context);
  await context.close();
}

test.beforeAll(async ({ browser }) => {
  await asOwner(browser, async (context) => {
    await turnOnMissing(context, A, OFF, turnedOn);
    for (const app of OFF) {
      const off = await api(context, A, 'POST', '/apps/disable', { app });
      expect(off.status, `turn off ${app}: ${JSON.stringify(off.data)}`).toBe(200);
    }
  });
  // The employee's first sign-in makes their row in the Hub, which `peopleOfA` reads.
  await (await hostPage(browser, A, { next: '/', credentials: EMPLOYEE })).context.close();
  photo = keepPhotoOfA('e2e_app_off_by_role_photo_before');
  members = peopleOfA();
});

test.afterAll(async ({ browser }) => {
  if (photo && members.length) await sendRoles(photo, members, {});
  photo?.putBack();
  await asOwner(browser, async (context) => {
    await turnOn(context, A, ...OFF);
    await turnOffTurnedOn(context, A, turnedOn);
  });
});

/** Every address of the apps that are off says so in that same address, and shows nothing else. */
async function readsTheyAreOff(page: Page): Promise<void> {
  const menu = await menuApps(page);
  for (const name of NAMES) expect(menu).not.toContain(name);
  for (const address of ADDRESSES) {
    await page.goto(`${A}${address}`);
    await expect(testid(page, 'app-blocked-missing'), address).toContainText('Esta app no está disponible en este negocio');
    await expect(testid(page, 'app-blocked-to-apps'), address).toBeVisible();
    await expect(testid(page, 'no-access'), address).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(address);
  }
}

test('BASE-F26: the owner opens the addresses of an app that is off and reads that it is not available', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESK, '/');
  await readsTheyAreOff(page);
  await context.close();
});

for (const role of ['hub_admin', 'hub_manager', 'hub_employee', 'hub_accountant']) {
  test(`BASE-F26: ${role} opens the addresses of an app that is off and reads the same as the owner`, async ({ browser }) => {
    const { context, page } = await signedInWithRole(browser, photo as PhotoOfA, members, role);
    await readsTheyAreOff(page);
    if (role === 'hub_employee') {
      await page.goto(`${A}/website`);
      await capturedAtEachSize(page, 'base-app-off-employee', 'app-blocked-missing');
    }
    await context.close();
  });
}

test('BASE-F118: with the app on again, the employee reads «No access» in the address their role does not open', async ({ browser }) => {
  const { context, page } = await signedInWithRole(browser, photo as PhotoOfA, members, 'hub_employee');
  await page.goto(`${A}/website`);
  await expect(testid(page, 'app-blocked-missing')).toBeVisible();
  await asOwner(browser, (owner) => turnOn(owner, A, 'website'));
  await expect(testid(page, 'no-access')).toBeVisible();
  await expect(testid(page, 'app-blocked-missing')).toHaveCount(0);
  await context.close();
});
