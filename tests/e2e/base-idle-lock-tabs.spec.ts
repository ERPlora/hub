// flow: BASE-F59
// A shared till of a business that asks for the PIN again after a minute nobody uses it, open in two tabs of the same
// browser: the tab nobody touches never closes the session of the one in use, and once neither is used both go back
// to the PIN pad. A business of its own, signed up on the SaaS's screens: a PIN in the hubs `a` or `b` would change
// every other spec's way in.
import { expect, type Page, test } from '@playwright/test';

import { pressPin, userMenu } from './access-door';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { businessOnSaas, type SaasBusiness, type SaasOwner, signUpOnSaas } from './saas-owner';
import { STACK } from './stack';

const OWNER_PIN = '4826';
const AT_PIN_PAD = /\/login(\?|$)/;

let owner: SaasOwner;
let business: SaasBusiness;
let origin: string;

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'idle-tabs-owner');
  business = await businessOnSaas(owner, { name: `Idle tabs ${Date.now().toString(36)}`, country: 'ES' });
  origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
  const pin = await api<{ set: boolean }>(owner.context, origin, 'POST', '/me/pin', { pin: OWNER_PIN });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
  const always = await api(owner.context, origin, 'POST', '/access/settings/update', { pin_policy: 'always', pin_inactivity_minutes: 1 });
  expect(always.status, JSON.stringify(always.data)).toBe(200);
  // On a shared till people enter with their PIN.
  await owner.page.goto(`${origin}/`);
  await userMenu(owner.page, 'logout');
  await expect(owner.page).toHaveURL(AT_PIN_PAD);
  await entersWithPin(owner.page);
  await owner.context.clock.install();
});

test.afterAll(async () => {
  // The till's session, for a sweep of its screens (as base-access-pinpad-fit.spec.ts saves it).
  if (process.env.E2E_SAVE_STORAGE_STATE) await owner?.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await owner?.context.close();
});

/** The owner, the only person with a PIN, already chosen on the PIN pad, enters with it. */
async function entersWithPin(page: Page): Promise<void> {
  await expect(shown(page).getByText(/^e2e-idle-tabs-owner/)).toBeVisible();
  await pressPin(page, OWNER_PIN);
  await expect(page).toHaveURL(`${origin}/`);
}

/** `path` opened in `page`, with the shell mounted (its idle lock armed). */
async function opened(page: Page, path: string): Promise<void> {
  await page.goto(`${origin}${path}`);
  await expect(page.locator('ion-menu [data-testid="user-menu-trigger"]')).toBeVisible();
}

/** Whether `page` leaves for the PIN pad within a few seconds. */
async function leavesForThePinPad(page: Page): Promise<boolean> {
  return page.waitForURL(AT_PIN_PAD, { timeout: 5_000 }).then(
    () => true,
    () => false,
  );
}

test('the tab nobody touches keeps the session of the tab in use; with neither in use, both go back to the PIN pad', async () => {
  const { context } = owner;
  const inUse = owner.page;
  await opened(inUse, '/settings');
  const untouched = await context.newPage();
  await opened(untouched, '/');
  await context.clock.fastForward('00:50');
  await inUse.keyboard.press('Shift');
  // The untouched tab's minute is up; the last key, in the other tab, was 20 seconds ago.
  await context.clock.fastForward('00:20');
  expect(await leavesForThePinPad(untouched), 'the untouched tab went to the PIN pad').toBe(false);
  expect(inUse.url()).not.toMatch(AT_PIN_PAD);
  const me = await api<{ user: unknown }>(context, origin, 'GET', '/me');
  expect(me.data.user, 'the session of the tab in use').not.toBeNull();
  // Nobody touches either tab for a minute.
  await context.clock.fastForward('01:00');
  await expect(untouched).toHaveURL(AT_PIN_PAD, { timeout: 30_000 });
  await expect(inUse).toHaveURL(AT_PIN_PAD, { timeout: 30_000 });
  await untouched.close();
  await entersWithPin(inUse);
});
