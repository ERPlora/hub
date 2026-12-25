// The installed ERPlora app (ERPlora/app) stood in at the edge, for a page that only needs to know it runs inside it.
import type { Page } from '@playwright/test';

/** `page`'s next loads as the app's window: its bridge (`window.__TAURI__`) answers every command with nothing. */
export async function asTheInstalledApp(page: Page): Promise<void> {
  await page.addInitScript(() => Object.assign(window, { __TAURI__: { core: { invoke: async () => null } } }));
}
