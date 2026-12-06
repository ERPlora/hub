// What the specs of a business's backup share: the owner's page with the spec's apps on, the screen measured and
// captured once it is still, the file loaded back from Settings › Data › Import, and the rows of one part the file carries.
import { execFileSync } from 'node:child_process';

import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { hostPage } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';

/** The owner of `a`, signed in for the whole spec, and the apps the spec turned on. */
export interface SpecOwner {
  context: BrowserContext;
  page: Page;
  turnedOn: string[];
}

/** The owner of `a` on Settings › Data, with `apps` on: the ones that were off are turned on and noted. */
export async function ownerWith(browser: Browser, apps: readonly string[]): Promise<SpecOwner> {
  const signedIn = await hostPage(browser, A, { next: '/settings#data', viewport: { width: 1440, height: 900 } });
  const turnedOn: string[] = [];
  await turnOnMissing(signedIn.context, A, apps, turnedOn);
  return { ...signedIn, turnedOn };
}

/** After `first` (what the spec puts back), turns off what `ownerWith` turned on, and closes the owner's page always. */
export async function letGo(owner: SpecOwner | undefined, first: () => Promise<void> | void = () => {}): Promise<void> {
  try {
    await first();
    if (owner) {
      const { context, turnedOn } = owner;
      await turnOffTurnedOn(context, A, turnedOn);
    }
  } finally {
    await owner?.context.close();
  }
}

/** The page once nothing loads or moves, without sideways scroll, captured as `name`. */
export async function snap(page: Page, name: string): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
  await untilStill(page);
  expect(await horizontalOverflow(page), `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, name);
}

/** Loads the file `saved` from Import, past its review. */
export async function importBack(page: Page, saved: string): Promise<void> {
  await testid(page, 'data-section-import').click();
  await testid(page, 'import-file').setInputFiles(saved);
  await expect(testid(page, 'review')).toBeVisible();
  await testid(page, 'review-import').click();
}

/** The rows of `part` the file `saved` carries. */
export function rowsIn(saved: string, part: string): Record<string, unknown>[] {
  return JSON.parse(execFileSync('unzip', ['-p', saved, `data/${part}.json`], { encoding: 'utf8' }));
}
