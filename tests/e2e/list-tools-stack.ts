// What the specs of the lists' toolbar share: the three sizes they look at, where their captures go
// (DT_TOOLBAR_SHOTS, `/tmp/dt-toolbar-hub-shots` by default) and the apps they need on, turned off again after the
// file if the run turned them on.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

export const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
export const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;

/** Turns on, for the tests of the file, the apps of `needed` the business has off, and off again after them. */
export function withAppsOn(needed: readonly string[]): void {
  const turnedOn: string[] = [];
  test.beforeAll(async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const { context } = await localOwner(browser, SIZES[2]);
    await turnOnMissing(context, A, needed, turnedOn);
    await context.close();
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await localOwner(browser, SIZES[2]);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  });
}

/** What a spec captures: `name` of `page` once still (`capture`, named after the spec's `prefix`), kept in SHOTS too. */
export function capturer(prefix: string): (page: Page, name: string) => Promise<void> {
  return async (page, name) => writeFileSync(join(SHOTS, `${name}.png`), await capture(page, `${prefix}-${name}`));
}
