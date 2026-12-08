// The tools of a list's toolbar as a person uses them: «Download» in a format and «Import» of a file. On a phone (or a
// toolbar with no room) the tools fold into «List actions», whose menu lists them.
import { mkdirSync } from 'node:fs';

import { type Download, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

export type ListFormat = 'xlsx' | 'pdf' | 'csv';

/** Where a spec keeps the files it downloads and its captures, to be looked at. */
export const LIST_FILES = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
export const DESK = { width: 1280, height: 900 };
export const LIST_SIZES = [{ width: 390, height: 844 }, { width: 820, height: 1180 }, DESK] as const;

/** The apps `needed` that are off, turned on before the spec's tests and off again after them. */
export function appsOnDuringTheSpec(needed: readonly string[]): void {
  const turnedOn: string[] = [];
  test.beforeAll(async ({ browser }) => {
    mkdirSync(LIST_FILES, { recursive: true });
    const { context } = await localOwner(browser, DESK);
    await turnOnMissing(context, A, needed, turnedOn);
    await context.close();
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await localOwner(browser, DESK);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  });
}

/** «Download» of the list whose table is `table` in `format`, and the file the browser receives. The menu of a
 *  previous download has gone first: a menu opened while the last one is still closing is closed by it. */
export async function downloadFrom(page: Page, table: string, format: ListFormat): Promise<Download> {
  await expect(page.locator(`[data-testid^="${table}-download-"]:visible`)).toHaveCount(0);
  const own = page.locator(`[data-testid="${table}-download"]:visible`);
  const opener = (await own.count()) ? own : page.locator(`[data-testid="${table}-list-actions"]:visible`);
  await expect(opener).toBeEnabled();
  const downloaded = page.waitForEvent('download');
  await opener.click();
  await page.locator(`[data-testid="${table}-download-${format}"]:visible`).click();
  return downloaded;
}

/** «Import» of `path` into the list whose table is `table`: the file its picker hands over. */
export async function importInto(page: Page, table: string, path: string): Promise<void> {
  await page.locator(`[data-testid="${table}-import-file"]`).setInputFiles(path);
}

/** The piece of the project named `name` on the toolbar of the table `table` («Analizar»), pressed: its own button, or
 *  its row in «List actions» where the tools fold. */
export async function pressPiece(page: Page, table: string, name: string): Promise<void> {
  const own = page.getByRole('button', { name, exact: true });
  if (await own.isVisible()) {
    await own.click();
    return;
  }
  await page.locator(`[data-testid="${table}-list-actions"]:visible`).click();
  await page.locator('ion-popover ion-item', { hasText: name }).click();
}
