// The way in of a shared till, as a person goes through it: the keys of the PIN pad on screen and the user card of the
// side menu, whose entries are «Switch user» and «Sign out».
import { type Browser, type BrowserContext, type BrowserContextOptions, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { OWNER } from './saas-sign-in';
import { A } from './stack';
import { PINNED_MENU_MIN } from './topbar';

/** The owner of hub `a` on a till of their own, with the PIN `digits`, and their username in the hub (for `forgetPin`).
 *  Its session is its own: signing out of it ends none that other specs reuse (login.ts, `login`). */
export async function ownersTillWithPin(
  browser: Browser,
  digits: string,
  options: BrowserContextOptions = {},
): Promise<{ context: BrowserContext; page: Page; username: string }> {
  const context = await browser.newContext({ baseURL: A, ...options });
  const page = await context.newPage();
  await login(page, A, '/', OWNER, { fresh: true });
  const me = await api<{ user: { id: string } | null }>(context, A, 'GET', '/me');
  expect(me.status, 'GET /api/me').toBe(200);
  const username = psql(`SELECT username FROM base_hubuser WHERE id = '${me.data.user?.id ?? ''}'`);
  expect(username, 'the owner, in this hub').not.toBe('');
  forgetPin(username);
  const pin = await api<{ set: boolean }>(context, A, 'POST', '/me/pin', { pin: digits });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
  return { context, page, username };
}

/** `username` without a PIN in hub `a`: a PIN there turns every browser's way in into the PIN pad. */
export function forgetPin(username: string): void {
  if (username) psql(`UPDATE base_credential SET pin_hash = '', pin_set_at = NULL WHERE username = '${username}'`);
}

/** Types `digits` on the PIN pad of the screen on view. */
export async function pressPin(page: Page, digits: string): Promise<void> {
  for (const digit of digits) await shown(page).getByTestId(`pinpad-key-${digit}`).click();
}

/** On «Choose your PIN» (`/pin/setup`): `digits` typed, then typed again to confirm them. */
export async function choosePin(page: Page, digits: string): Promise<void> {
  await pressPin(page, digits);
  await expect(shown(page).getByTestId('pin-setup-step')).toHaveText('Confirm your PIN');
  await pressPin(page, digits);
}

/** The person of `page`, signed in on erplora.com, enters `origin` for the first time while another device holds the only
 *  place of the Free plan: they enter anyway, choose the PIN `digits` they are asked for and land on the Home. */
export async function entersChoosingPin(page: Page, origin: string, digits: string): Promise<void> {
  await page.goto(`${origin}/`);
  await page.getByTestId('entry-hold-submit').click({ timeout: 30_000 });
  await expect(page).toHaveURL(`${origin}/pin/setup?next=%2F`, { timeout: 30_000 });
  await pressPin(page, digits);
  await expect(shown(page).getByTestId('pin-setup-step')).toHaveText('Confirm your PIN');
  await pressPin(page, digits);
  await expect(page).toHaveURL(`${origin}/`);
}

/** The person at the top of the side menu tapped, on their name (the drawer opened first where the menu is one; on the
 *  pinned menu folded to its icons, on their initials): their menu presented. */
export async function openUserCard(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? PINNED_MENU_MIN) < PINNED_MENU_MIN) {
    const opened = page.evaluate(() => new Promise<void>((resolve) => document.addEventListener('ionDidOpen', () => resolve(), { once: true })));
    await shown(page).locator('ion-menu-button').click();
    await opened;
  }
  const presented = page.evaluate(
    () => new Promise<void>((resolve) => document.addEventListener('ionPopoverDidPresent', () => resolve(), { once: true })),
  );
  const card = page.locator('ion-menu [data-testid="user-menu-trigger"]');
  const name = card.locator('.sidebar-user-name');
  await ((await name.isVisible()) ? name : card).click();
  await presented;
}

/** The user menu of the side menu (pinned at 1440), and the entry `id` in it. */
export async function userMenu(page: Page, id: string): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openUserCard(page);
  await page.locator(`ion-popover [data-testid="user-menu-${id}"]`).click();
}
