// flow: BASE-F70, BASE-F58, BASE-F52 (base/WORKBOOK.md) · ACCOUNTS-F28 of the SaaS (accounts/WORKBOOK.md)
// A device removed from Settings › General stays out until somebody signs in on it. The owner entered with their account
// on two browsers and removes one from the other: opening the business on the removed one, whose erplora.com session was
// still open, ends at erplora.com's sign-in form instead of inside as the owner. Signing in there lets it in, and
// removing the device in hand asks for the account the same way. The owner's session elsewhere stays.
// The real Hub and the real SaaS of this run's stack, with a fresh account and a business on the Free plan, which
// covers one device at a time and where nobody has a PIN.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { login } from './login';
import { loginTimeout } from './login-trip';
import { HELD_QUESTION } from './landing';
import { shown } from './page-on-view';
import { businessOnSaas, type SaasOwner, signUpOnSaas } from './saas-owner';
import { signInOnView } from './saas-sign-in';
import { SAAS, STACK } from './stack';

/** allauth's headless session of erplora.com: 200 with someone signed in in this browser, 401 with nobody. */
const SAAS_SESSION = `${SAAS}/_allauth/browser/v1/auth/session`;

/** The lost browser is a phone: «Devices» tells its row from the owner's («Chrome · Android»). */
const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const PHONE_ROW = 'Chrome · Android';

test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let origin: string;
let lost: Page;

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'removed-device');
  const business = await businessOnSaas(owner, { name: `Removed ${Date.now().toString(36)}`, country: 'ES' });
  origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
  // The browser that gets lost signs in with the form, so its erplora.com session is its own.
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 }, userAgent: PHONE });
  lost = await context.newPage();
  await lost.goto(`${origin}/`);
  await signInOnView(lost, origin, owner.credentials);
  await enterAnyway(lost);
});

test.afterAll(async () => {
  await lost?.context().close();
  await owner?.context.close();
});

async function saasSession(context: BrowserContext): Promise<number> {
  return (await context.request.get(SAAS_SESSION)).status();
}

/** The Free plan covers one device: whoever enters on another is asked first, and enters anyway. */
async function enterAnyway(page: Page): Promise<void> {
  await page.locator(HELD_QUESTION).click({ timeout: loginTimeout() });
  await expect(page).toHaveURL(`${origin}/`, { timeout: loginTimeout() });
  await expect(shown(page)).toBeVisible();
}

async function expectSignInForm(page: Page): Promise<void> {
  await expect(page.getByTestId('login-form')).toBeVisible({ timeout: loginTimeout() });
  expect(new URL(page.url()).origin).toBe(SAAS);
}

const phoneRow = (page: Page) => shown(page).getByTestId('device-row').filter({ hasText: PHONE_ROW });

/** Settings › General on `page`: the phone removed from «Devices». */
async function removeThePhone(page: Page): Promise<void> {
  await page.goto(`${origin}/settings`);
  await expect(phoneRow(page)).toHaveCount(1);
  await phoneRow(page).getByTestId('device-remove').click();
  await phoneRow(page).getByTestId('device-remove-confirm').click();
}

test('BASE-F70: a removed device is asked for the account, never let in with the erplora.com session it still had', async () => {
  await owner.page.goto(`${origin}/`);
  // The lost browser's entry ended this one's session: its Access page says so and offers the account.
  await shown(owner.page).getByTestId('access-account').click({ timeout: loginTimeout() });
  await enterAnyway(owner.page);
  // Checked before the removal: once removed, the lost page, still open, may already be on its way to the account.
  expect(await saasSession(lost.context()), 'the lost browser is still signed in to erplora.com').toBe(200);
  await removeThePhone(owner.page);
  await expect(phoneRow(owner.page)).toHaveCount(0);

  await lost.goto(`${origin}/settings`);
  await expectSignInForm(lost);
  expect(await saasSession(lost.context())).toBe(401);
  expect(await saasSession(owner.context), 'the owner’s session on their own browser').toBe(200);
});

test('BASE-F52: signing in there lets it in, on a device the business knows again', async () => {
  await signInOnView(lost, origin, owner.credentials);
  await lost.locator(HELD_QUESTION).click({ timeout: loginTimeout() });
  await expect(lost).toHaveURL(`${origin}/settings`, { timeout: loginTimeout() });
  await expect(phoneRow(lost)).toContainText('The one you are using');
  expect(await saasSession(lost.context())).toBe(200);
});

test('BASE-F58: removing the device in hand ends at the sign-in form too', async () => {
  await removeThePhone(lost);
  await expectSignInForm(lost);
  expect(await saasSession(lost.context())).toBe(401);
});
