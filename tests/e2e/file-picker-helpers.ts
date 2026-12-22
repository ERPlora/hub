// The sheet of a file field on Android (BASE-F142), as a person uses it: Chrome on an Android device whose file
// explorer answers with a file of the spec's choosing, the sheet and its options, «Photos» answered as Android's photo
// picker does, the window a field sits in, still open after the sheet hands its file, and a folder of Files with a file
// for «Hub files» to hand over.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { PHOTO_PNG } from './inventory-helpers';
import { noQuestion } from './unsaved-back-helpers';
import { androidTablet } from './screen';
import { signedIn } from './signed-in';
import { A } from './stack';

export const TABLET = { width: 820, height: 1180 };

/** What the device's explorer hands over when a spec does not say: a text file. */
const NOTES = { name: 'notes.txt', type: 'text/plain', base64: Buffer.from('notes').toString('base64') };

export interface ExplorerFile {
  name: string;
  type: string;
  base64: string;
}

/** The spec's photo, as the device's explorer hands it over. */
export const PHOTO_FILE: ExplorerFile = { name: 'photo.png', type: 'image/png', base64: PHOTO_PNG.toString('base64') };

/** Chrome on Android at `viewport`: the explorer of `showOpenFilePicker` answers with `file` and says what it was asked. */
export async function androidWithExplorer(
  browser: Browser,
  viewport = TABLET,
  file: ExplorerFile = NOTES,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await androidTablet(browser, viewport);
  await context.addInitScript((given: ExplorerFile) => {
    const bytes = Uint8Array.from(atob(given.base64), (char) => char.charCodeAt(0));
    Object.assign(window, {
      showOpenFilePicker: (options: unknown) => {
        (window as unknown as { explorerAsked: unknown[] }).explorerAsked ??= [];
        (window as unknown as { explorerAsked: unknown[] }).explorerAsked.push(options);
        return Promise.resolve([{ getFile: () => Promise.resolve(new File([bytes], given.name, { type: given.type })) }]);
      },
    });
  }, file);
  return { context, page: await context.newPage() };
}

export const sheetOf = (page: Page, picker: string): Locator => page.locator(`ion-modal[data-testid="${picker}-sheet"]:not(.overlay-hidden)`);
export const option = (page: Page, picker: string, key: string): Locator => sheetOf(page, picker).locator(`[data-testid="${picker}-option-${key}"]`);

/** Taps «Photos» in the sheet and gives it a photo, as Android's photo picker does. */
export async function photoFromPhotos(page: Page, picker: string): Promise<void> {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), option(page, picker, 'photos').tap()]);
  await chooser.setFiles({ name: 'mechas.png', mimeType: 'image/png', buffer: PHOTO_PNG });
}

/** The window is still open, nothing was asked, the picker's step left the address and the window kept its own. */
export async function windowKept(page: Page, form: Locator, address: string): Promise<void> {
  await expect.poll(() => new URL(page.url()).searchParams.get('attach')).toBeNull();
  await noQuestion(page);
  await expect(form).toBeVisible();
  expect(page.url()).toBe(address);
}

/** A folder of Files of the spec file's own, made before its first test with `name` in it for «Hub files» to hand over,
 *  and deleted after its last. */
export function folderAroundTheFile(folder: string, name: string, content: Buffer): void {
  test.beforeAll(async ({ browser }) => {
    const { context } = await signedIn(browser, '/files');
    expect((await api(context, A, 'POST', '/files/folder', { parent: '', name: folder })).status, 'the folder of this run').toBeLessThan(300);
    const sent = await api(context, A, 'POST', '/files/upload', { folder, name, content_base64: content.toString('base64') });
    expect(sent.status, `${name} in Files`).toBeLessThan(300);
    await context.close();
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await signedIn(browser, '/files');
    await api(context, A, 'POST', '/files/delete', { path: folder });
    await context.close();
  });
}
