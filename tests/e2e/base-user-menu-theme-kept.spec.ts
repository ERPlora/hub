// flow: BASE-F64 (hub#4987) — the theme chosen in the user menu («Theme»: light, dark or the system's) is the person's,
// kept in their profile as «My profile» keeps it: after reloading the page it is still the one chosen, also with the
// device in the other one. Dark with the device light, then light with the device dark, at the three sizes (below
// 992 px the menu is a drawer). The owner of `a` gets back the appearance they had, since other specs sign in as them.
// On the way in, with nobody signed in, the moon of «Access» only paints the mode: there is no profile to keep it in.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { openUserCard } from './access-door';
import { capture } from './captures';
import { signedIn } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { THREE_SIZES } from './page-on-view';
import { A } from './stack';

type Appearance = { theme_mode: string; palette: string };
type Mode = 'light' | 'dark';

/** Each choice's name, as the menu says it in English. */
const NAMES: Record<Mode, string> = { light: 'Light', dark: 'Dark' };

const themeIn = (page: Page) => page.locator('ion-popover [data-testid="user-menu-theme"]');

async function kept(context: BrowserContext): Promise<Appearance> {
  const answer = await api<Appearance>(context, A, 'GET', '/me/profile');
  expect(answer.status, JSON.stringify(answer.data)).toBe(200);
  return { theme_mode: answer.data.theme_mode, palette: answer.data.palette };
}

async function painting(page: Page, mode: Mode): Promise<void> {
  const html = expect(page.locator('html'));
  await (mode === 'dark' ? html.toHaveClass(/\bion-palette-dark\b/) : html.not.toHaveClass(/\bion-palette-dark\b/));
}

/** `mode` tapped in the user menu's «Theme», with the device in the other one, and painted at once. */
async function chosenInMenu(page: Page, mode: Mode): Promise<void> {
  await page.emulateMedia({ colorScheme: mode === 'dark' ? 'light' : 'dark' });
  await openUserCard(page);
  await themeIn(page).getByTitle(NAMES[mode], { exact: true }).click();
  await painting(page, mode);
}

for (const size of THREE_SIZES) {
  test(`BASE-F64: the theme chosen in the user menu is still the one on view after reloading, at ${size.label}`, async ({
    browser,
  }) => {
    const { context, page } = await signedIn(browser, '/profile', size);
    await saveSessionForTheSweep(context);
    const before = await kept(context);
    try {
      // As the QA found it: «System» kept in the profile, which every load paints again over the device's last mode.
      expect((await api(context, A, 'POST', '/me/preferences', { theme_mode: 'system' })).status).toBe(200);
      for (const mode of ['dark', 'light'] as const) {
        await page.reload();
        await chosenInMenu(page, mode);
        await expect.poll(async () => (await kept(context)).theme_mode, 'kept in their profile').toBe(mode);
        await page.reload();
        await painting(page, mode);
        await openUserCard(page);
        await expect(themeIn(page).locator('ion-segment')).toHaveJSProperty('value', mode);
        await capture(page, `BASE-F64-menu-theme-${mode}-${size.label}`);
      }
    } finally {
      expect((await api(context, A, 'POST', '/me/preferences', before)).status).toBe(200);
      await context.close();
    }
  });
}

test('BASE-F64: on the way in, the moon paints the other mode and asks to save nothing, without a notice', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  const page = await context.newPage();
  const saves: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/me/preferences') saves.push(request.method());
  });
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`${A}/login`);
    await painting(page, 'light');
    await page.getByTestId('access-theme').click();
    await painting(page, 'dark');
    await expect(page.getByTestId('toast')).toHaveCount(0);
    expect(saves).toEqual([]);
  } finally {
    await context.close();
  }
});
