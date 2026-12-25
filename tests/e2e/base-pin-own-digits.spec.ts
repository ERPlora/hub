// flow: BASE-F66, BASE-F55, BASE-F60, BASE-F65
// hub#4388: after the business changes how many digits a PIN has, whoever chose theirs before still enters with it. The
// owner of hub `a` chooses a four-digit PIN, the business goes to six digits, and on a shared device the owner's pad
// waits for four, on Access and on «Switch user». A PIN changed afterwards in My profile, typing the four-digit current
// one, takes the six digits, and the pad then waits for six. The owner's PIN and the business's digits exist only while
// this file runs (a PIN in hub `a` turns every browser's way in into the PIN pad: base-access.spec.ts) and go with it.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { forgetPin, ownersTillWithPin, pressPin, userMenu } from './access-door';
import { capture } from './captures';
import { api } from './hub-api';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const KEY = 'FIX-HUB-4388-PIN-OWN-DIGITS';
const FOUR = '4826';
const SIX = '482613';

test.describe.configure({ mode: 'serial' });

let till: { context: BrowserContext; page: Page };
let username = '';

/** The owner without a PIN and the business back to four digits: every other spec's way in stays erplora.com's. */
function putBack(): void {
  forgetPin(username);
  psql('UPDATE base_accesssettings SET pin_length = 4');
}

/** The circles of the pad on screen, and how many are filled. */
function dots(page: Page) {
  const all = shown(page).getByTestId('pinpad').getByTestId('pinpad-dot');
  return { all, filled: shown(page).getByTestId('pinpad').locator('[data-testid=pinpad-dot].is-filled') };
}

test.beforeAll(async ({ browser }) => {
  // Four digits while the business still asks for four: the PIN is taken as it is chosen.
  psql('UPDATE base_accesssettings SET pin_length = 4');
  const owner = await ownersTillWithPin(browser, FOUR);
  till = { context: owner.context, page: owner.page };
  username = owner.username;
  const six = await api(till.context, A, 'POST', '/access/settings/update', { pin_length: 6 });
  expect(six.status, JSON.stringify(six.data)).toBe(200);
});

test.afterAll(async () => {
  putBack();
  // The till's device and session, for a sweep of its screens (as base-access-pinpad-fit.spec.ts saves its till's).
  if (process.env.E2E_SAVE_STORAGE_STATE) await till?.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await till?.context.close();
});

test('BASE-F55: with the business at six digits, the owner enters with the four of the PIN chosen before', async () => {
  const { page } = till;
  await userMenu(page, 'logout');
  await expect(page).toHaveURL(/\/login(\?|$)/);
  await expect(shown(page).getByTestId('pin-door-chosen')).toBeVisible();
  for (const { width, height } of FLEET_SIZES) {
    await page.setViewportSize({ width, height });
    await expect(dots(page).all).toHaveCount(4);
    await capture(page, `${KEY}-access-${width}x${height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await pressPin(page, FOUR);
  await expect(page).toHaveURL(`${A}/`);
});

test('BASE-F60: «Switch user» waits for the same four digits', async () => {
  const { page } = till;
  await userMenu(page, 'switch-user');
  await expect(shown(page).getByTestId('switch-user-title')).toBeVisible();
  await expect(dots(page).all).toHaveCount(4);
  await pressPin(page, FOUR.slice(0, 3));
  await expect(dots(page).filled).toHaveCount(3);
  await pressPin(page, FOUR.slice(3));
  await expect(page).toHaveURL(`${A}/`);
});

test('BASE-F65: in My profile the current PIN takes its four digits, and the new one takes the business’s six', async () => {
  const { page } = till;
  await page.goto(`${A}/profile`);
  const profile = shown(page);
  await profile.getByTestId('profile-pin-current').locator('input').pressSequentially(FOUR);
  await profile.getByTestId('profile-pin-new').locator('input').pressSequentially(SIX);
  await profile.getByTestId('profile-pin-repeat').locator('input').pressSequentially(SIX);
  await expect(profile.getByTestId('profile-pin-current').locator('input')).toHaveValue(FOUR);
  await profile.getByTestId('profile-pin-save').click();
  await expect(profile.getByTestId('profile-pin-saved')).toBeVisible();
  await userMenu(page, 'logout');
  await expect(page).toHaveURL(/\/login(\?|$)/);
  await expect(dots(page).all).toHaveCount(6);
  await pressPin(page, SIX);
  await expect(page).toHaveURL(`${A}/`);
});
