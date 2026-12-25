// flow: BASE-F60
// An open till's «Switch user» follows its business: the owner opens a shared device while nobody has a PIN, so the user
// menu does not offer it; somebody chooses their PIN elsewhere (here the owner, from another request of the same
// browser) and the open menu offers it at once; the business turns the PIN pad off and it goes; all without reloading.
// A business of its own, signed up on the SaaS's screens: a PIN in the hubs `a` or `b` would change every other spec's way in.
import { expect, test } from '@playwright/test';

import { openUserCard } from './access-door';
import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { businessOnSaas, type SaasOwner, signUpOnSaas } from './saas-owner';
import { THREE_SIZES } from './screen';
import { STACK } from './stack';

const LIVE_STEP = 15_000;
const entry = (id: string) => `ion-popover [data-testid="user-menu-${id}"]`;

let owner: SaasOwner;
let origin: string;

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'switch-live-owner');
  const business = await businessOnSaas(owner, { name: `Switch live ${Date.now().toString(36)}`, country: 'ES' });
  origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
});

test.afterAll(async () => {
  await owner?.context.close();
});

test('BASE-F60: «Switch user» comes to an open till once somebody chooses a PIN and goes with the PIN pad, unreloaded', async () => {
  const till = owner.page;
  const settings = await api<{ pin_policy: string }>(owner.context, origin, 'GET', '/access/settings');
  await till.setViewportSize({ width: 1440, height: 900 });
  await till.evaluate(() => Object.assign(window, { e2eNotReloaded: true }));
  await openUserCard(till);
  await expect(till.locator(entry('profile'))).toBeVisible();
  await expect(till.locator(entry('switch-user'))).toHaveCount(0);

  const pin = await api(owner.context, origin, 'POST', '/me/pin', { pin: '4826' });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
  await expect(till.locator(entry('switch-user'))).toBeVisible({ timeout: LIVE_STEP });

  const off = await api(owner.context, origin, 'POST', '/access/settings/update', { pin_policy: 'never' });
  expect(off.status, JSON.stringify(off.data)).toBe(200);
  await expect(till.locator(entry('switch-user'))).toHaveCount(0, { timeout: LIVE_STEP });
  expect(await till.evaluate(() => (window as { e2eNotReloaded?: boolean }).e2eNotReloaded)).toBe(true);

  const on = await api(owner.context, origin, 'POST', '/access/settings/update', { pin_policy: settings.data.pin_policy });
  expect(on.status, JSON.stringify(on.data)).toBe(200);
  for (const size of THREE_SIZES) {
    await till.setViewportSize(size);
    await till.goto(`${origin}/`);
    await openUserCard(till);
    await expect(till.locator(entry('switch-user'))).toBeVisible();
    await capture(till, `BASE-F60-user-menu-${size.width}x${size.height}`);
  }
});
