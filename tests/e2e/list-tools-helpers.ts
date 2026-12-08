// The tools of a list's toolbar as a person uses them: «Download» in a format and «Import» of a file. On a phone (or a
// toolbar with no room) the tools fold into «List actions», whose menu lists them. And what a spec of those tools sets
// up around its tests: the apps it needs on, and a folder its captures are kept in.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Download, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

export type ListFormat = 'xlsx' | 'pdf' | 'csv';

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
  const folded = page.locator(`[data-testid="${table}-list-actions"]:visible`);
  // A piece loads on demand, after the table's own tools: wait for it, or for the menu it folds into.
  await expect(own.or(folded).first()).toBeVisible();
  if (await own.isVisible()) {
    await own.click();
    return;
  }
  await folded.click();
  await page.locator('ion-popover ion-item', { hasText: name }).click();
}

/** Around the tests of a spec of the lists' tools: `needed` turned on in business `a` before them, and after them turned
 *  off again only what this file turned on. It gives `captured(page, name)`, the capture of `page` once still, kept in
 *  `shots` too as `<name>.png`. */
export function listToolsSpec(needed: readonly string[], shots: string, prefix: string): (page: Page, name: string) => Promise<void> {
  const turnedOn: string[] = [];
  const desk = { width: 1280, height: 900 };
  test.beforeAll(async ({ browser }) => {
    mkdirSync(shots, { recursive: true });
    const { context } = await localOwner(browser, desk);
    await turnOnMissing(context, A, needed, turnedOn);
    await context.close();
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await localOwner(browser, desk);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  });
  return async (page, name) => {
    writeFileSync(join(shots, `${name}.png`), await capture(page, `${prefix}-${name}`));
  };
}
