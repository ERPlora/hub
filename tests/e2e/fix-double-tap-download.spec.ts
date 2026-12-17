// A tablet often repeats a tap, about 0.15 s after the first. A button that saves a file stays on while it saves, so
// that second tap saved the file again: inside the app, two files in Downloads and two notices «Saved to Download/…»,
// seen on Files › a file's preview › «Download», API documentation › «Download the OpenAPI file» and Website › «Share
// and QR» › «Download PNG». Each case runs inside the app, as the QA's tablet held sideways: a double tap saves one file
// and says it once.
// flow: BASE-F74 BASE-F90 WEBSITE-F09
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { doubleTapSaving } from './click-landing';
import { api } from './hub-api';
import { onTablet } from './login';
import { shown, testid } from './page-on-view';
import { A } from './stack';
import { toasts } from './toast-helpers';

const CSV_NAME = `e2e-tap150-compras-${Date.now()}.csv`;

type AppWindow = Window & { savedByTheApp: string[] };

/** The owner on `next` inside the app, on a touch screen the size of the tablet. The app's bridge answers
 *  `save_download` as ERPlora/app does on Android, a moment later, with the place it saved the file, and keeps the name
 *  of each file it was given. */
async function inTheAppOnTablet(browser: Browser, next: string): Promise<{ page: Page; close(): Promise<void> }> {
  const { page, close } = await onTablet(browser, next);
  await page.context().addInitScript(() => {
    const given: string[] = [];
    Object.assign(window, {
      savedByTheApp: given,
      __TAURI__: {
        core: {
          invoke: async (command: string, args?: { name: string }) => {
            if (command !== 'save_download' || !args) return null;
            given.push(args.name);
            await new Promise((resolve) => setTimeout(resolve, 200));
            return { path: `Download/${args.name}` };
          },
        },
      },
    });
  });
  await page.reload();
  return { page, close };
}

const savedByTheApp = (page: Page) => () => page.evaluate(() => (window as unknown as AppWindow).savedByTheApp.length);

/** A double tap on `button` saves one file, `name`, and says once where. */
async function savesOnce(page: Page, button: Locator, name: RegExp): Promise<void> {
  await expect(button).toBeVisible();
  const saved = await doubleTapSaving(page, button, savedByTheApp(page));

  const given = await page.evaluate(() => (window as unknown as AppWindow).savedByTheApp);
  expect(given, 'the files the double tap saved').toHaveLength(1);
  expect(given[0]).toMatch(name);
  expect(saved).toBe(1);
  await expect(toasts(page).filter({ hasText: `Saved to Download/${given[0]}` })).toHaveCount(1);
}

test('BASE-F74: a double tap on «Download» of a file’s preview saves the file once', async ({ browser }) => {
  const { page, close } = await inTheAppOnTablet(browser, '/files');
  try {
    await testid(page, 'files-upload-input').setInputFiles({
      name: CSV_NAME,
      mimeType: 'text/csv',
      buffer: Buffer.from('proveedor;importe\nQA Proveedor;18,50\n'),
    });
    await shown(page).locator(`[data-item="${CSV_NAME}"] [data-testid="files-item-main"]`).click();
    const preview = page.locator('[data-testid="file-preview"]').last();
    await expect(preview.locator('[data-testid="file-preview-table"]')).toBeVisible();

    await savesOnce(page, preview.locator('[data-testid="file-preview-download"]'), /^e2e-tap150-compras-\d+\.csv$/);
  } finally {
    await api(page.context(), A, 'POST', '/files/delete', { path: CSV_NAME });
    await close();
  }
});

test('BASE-F90: a double tap on «Download the OpenAPI file» saves it once', async ({ browser }) => {
  const { page, close } = await inTheAppOnTablet(browser, '/api-docs');
  try {
    expect((await api(page.context(), A, 'POST', '/api-docs/settings/update', { docs_enabled: true })).status).toBe(200);
    await page.reload();

    await savesOnce(page, shown(page).locator('[data-testid="api-docs-download"]'), /-openapi\.json$/);
  } finally {
    await api(page.context(), A, 'POST', '/api-docs/settings/update', { docs_enabled: false });
    await close();
  }
});

test('WEBSITE-F09: a double tap on «Download PNG» of «Share and QR» saves the QR once', async ({ browser }) => {
  const { page, close } = await inTheAppOnTablet(browser, '/website');
  try {
    await expect(page.getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('website-share').click();
    const qr = page.getByTestId('website-share-qr');
    await expect.poll(() => qr.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    await savesOnce(page, page.getByTestId('website-share-png'), /\.png$/);
  } finally {
    await close();
  }
});
