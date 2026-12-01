// @vitest-environment node
// The Playwright config runs `global-setup.ts` before the first spec: the guard that refuses local
// databases with unapplied migrations. Its unit tests prove the guard; this one proves
// Playwright calls it, which a dropped `globalSetup` line would silently undo. Node's environment: it
// loads Playwright (playwright-environment.test.ts).
import { isAbsolute, join } from 'node:path';

import { expect, it } from 'vitest';

import config from './playwright.config';

it('runs the browser on the clock of the test businesses, wherever the run is', () => {
  expect(config.use?.timezoneId).toBe('Europe/Madrid');
});

it('runs the specs on that same clock, so a date they work out is the one the browser shows', () => {
  expect(process.env.TZ).toBe('Europe/Madrid');
  expect(new Date('2026-07-01T00:00:00Z').getHours()).toBe(2);
});

it('runs global-setup.ts before the specs', () => {
  const setup = config.globalSetup;
  expect(typeof setup).toBe('string');
  expect(isAbsolute(setup as string)).toBe(true);
  expect(setup).toMatch(new RegExp(`${join('tests', 'e2e', 'global-setup.ts')}$`));
});
