// flow: WEBSITE-F09 and BASE-F05 (apps/website/WORKBOOK.md and base/WORKBOOK.md)
// Who opens Website, by basic role: the owner and an admin edit it; a manager has it in «My apps» and shares its address
// and QR, without the editor; an employee has neither its tile nor its screen. The employee's account of `a` takes each
// role as erplora.com sends it (`PUT /internal/hubs/{id}/state`), and `a`'s photo and roles are put back after.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { hostPage, signedInSpanish } from './login';
import { qrWindow } from './online-order-helpers';
import { testid } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { keepPhotoOfA, type Member, peopleOfA, type PhotoOfA, sendRoles } from './saas-photo';
import { capturedAtEachSize } from './screen';
import { A } from './stack';
import { menuApps } from './topbar';

const DESK = { width: 1440, height: 900 };
const APP = 'Página web';
const ONLY_THE_OWNER = 'Solo el propietario o un administrador pueden cambiar la página web.';
const turnedOn: string[] = [];
let photo: PhotoOfA | undefined;
let members: Member[] = [];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const owner = await hostPage(browser, A, { next: '/' });
  await turnOnMissing(owner.context, A, ['website'], turnedOn);
  await owner.context.close();
  // The employee's first sign-in makes their row in the Hub, which `peopleOfA` reads.
  await (await hostPage(browser, A, { next: '/', credentials: EMPLOYEE })).context.close();
  photo = keepPhotoOfA('e2e_website_by_role_photo_before');
  members = peopleOfA();
});

test.afterAll(async ({ browser }) => {
  if (photo && members.length) await sendRoles(photo, members, {});
  photo?.putBack();
  const owner = await hostPage(browser, A, { next: '/' });
  await turnOffTurnedOn(owner.context, A, turnedOn);
  await owner.context.close();
});

/** The employee's account of `a` with `role`, signed in on Home. */
async function withRole(browser: Browser, role: string) {
  const account = psql(`select substr(username, 6) from auth_user where email = '${EMPLOYEE.email}'`);
  await sendRoles(photo as PhotoOfA, members, { [account]: role });
  return signedInSpanish(browser, DESK, '/', EMPLOYEE);
}

/** The screen opened by its address, with the editor. */
async function editsTheWebsite(page: Page): Promise<void> {
  expect(await menuApps(page)).toContain(APP);
  await page.goto(`${A}/website`);
  await expect(testid(page, 'website-editor')).toBeVisible();
  await expect(testid(page, 'website-publish')).toBeVisible();
  await expect(testid(page, 'website-read-only')).toHaveCount(0);
}

test('the owner has Website in «My apps» and edits it', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESK, '/');
  await editsTheWebsite(page);
  await context.close();
});

test('an admin has Website in «My apps» and edits it', async ({ browser }) => {
  const { context, page } = await withRole(browser, 'hub_admin');
  await editsTheWebsite(page);
  await context.close();
});

test('WEBSITE-F09: a manager has Website in «My apps», and sees its status and shares its address and QR without the editor', async ({
  browser,
}) => {
  const { context, page } = await withRole(browser, 'hub_manager');
  expect(await menuApps(page)).toContain(APP);
  await page.goto(`${A}/website`);
  await expect(testid(page, 'website-read-only')).toContainText(ONLY_THE_OWNER);
  await expect(page.locator('[data-testid^="website-status-"]').first()).toBeVisible();
  for (const own of ['website-editor', 'website-save', 'website-publish', 'website-unpublish', 'no-access']) {
    await expect(testid(page, own), own).toHaveCount(0);
  }
  await capturedAtEachSize(page, 'website-manager', 'website-share');
  const qr = qrWindow(page, 'website-share');
  await testid(page, 'website-share').click();
  await expect(qr.sheet).toBeVisible();
  expect(await qr.cards()).toEqual([{ words: 'Escanea para visitar nuestra web Página web', drawn: true }]);
  const download = page.waitForEvent('download');
  await qr.part('png').click();
  expect((await download).suggestedFilename()).toBe('qr-web-a.png');
  await context.close();
});

test('an employee has no Website in «My apps» and its address says «No access»', async ({ browser }) => {
  const { context, page } = await withRole(browser, 'hub_employee');
  expect(await menuApps(page)).not.toContain(APP);
  await page.goto(`${A}/website`);
  await expect(testid(page, 'no-access')).toBeVisible();
  await context.close();
});
