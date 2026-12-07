// What the e2e of the Hub adds to the browser's speech recognition of `@erplora/ui/testing/speech`.
import type { BrowserContext, Page } from '@playwright/test';

import { A } from './stack';

/** The Hub in Spanish: its language cookie, as the sign-in sets it. */
export async function inSpanish(context: BrowserContext): Promise<void> {
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
}

/** Inside the installed app, for the next page it loads: Tauri does not run in Playwright, so its bridge is put at
 *  the edge, as `fix-ui-shell-appointment-notices.spec.ts` does. */
export async function insideTheInstalledApp(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke: async () => null } };
  });
}
