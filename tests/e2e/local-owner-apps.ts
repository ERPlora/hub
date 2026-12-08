// The apps a spec file needs on in business `a`, turned on by its local owner (`localOwner`, no SaaS login): those
// that are off before its first test, and only those turned off again after its last one.
import { test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const DESK = { width: 1280, height: 900 };

/** Registers, in the spec file that calls it, the `beforeAll` that turns on the apps of `needed` that are off, in their
 *  order, and the `afterAll` that turns off what it turned on, last first. */
export function appsOnForTheFile(needed: readonly string[]): void {
  const turnedOn: string[] = [];
  test.beforeAll(async ({ browser }) => {
    const { context } = await localOwner(browser, DESK);
    try {
      await turnOnMissing(context, A, needed, turnedOn);
    } finally {
      await context.close();
    }
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await localOwner(browser, DESK);
    try {
      await turnOffTurnedOn(context, A, turnedOn);
    } finally {
      await context.close();
    }
  });
}
