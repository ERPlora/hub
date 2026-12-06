// The Hub's browser specs, in Chrome, hidden by default; `E2E_HEADED=1` shows it, slowed
// down so it can be followed.
// It drives the dev stack that `manage.py runserver` serves (Django on :8000 + Vite on :5173):
// start it first. A branch beside another session's stack runs its own on other ports and its own e2e
// database (`E2E_HUB_PORT`, `VITE_DEV_PORT`, `SAAS_URL`, `DB_NAME`: `stack.ts`; created by `database.ts`;
// recipe in README.md). One worker: the specs share that server and some of them restart it; `globalSetup`
// refuses `--workers=N` above 1, which would override it.
//
// `globalSetup` (`global-setup.ts`) first stops the run if the local databases of that `DB_NAME` have
// unapplied migrations: it runs `manage.py migrate --check --plan` (control) and `manage.py migrate_hubs
// --check` (the hub databases), which apply nothing, and aborts naming what is
// pending and the command that applies it, `uv run python manage.py migrate && uv run python manage.py
// migrate_hubs` from this checkout. It never migrates them (sessions share them): without it, a database
// behind the code failed the specs with «not valid JSON».
//
// Each run writes into its own folder, `.artifacts/test-results/<PW_RUN_ID>/` (traces, failure
// screenshots and `results.json`, the JSON report), so a run never wipes another's evidence:
// Playwright empties `outputDir` when a run starts, and two sessions may run the suite at once.
// `PW_RUN_ID` is fixed by the first evaluation of this file, in the runner: Playwright evaluates it
// again in every worker process, which inherits the runner's environment and so the same id.
// `E2E_OUTPUT_DIR` overrides the folder. The specs' own evidence keeps its fixed paths
// (`.artifacts/*.png` and `.artifacts/metrics/*.json`, from `shot()` and `record()` in captures.ts);
// an old `.artifacts/results.json` is no longer rewritten.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from '@playwright/test';

import { STACK } from './stack';

const HERE = dirname(fileURLToPath(import.meta.url));

/** The zone of the businesses the specs use, as a business's own devices have it. On a machine in another zone (the
 * CI's runners are in UTC) the screens say so, and the specs would read a notice they never expected; the specs' own
 * clock goes with it, so a date they work out is the one the browser shows. A spec about a device elsewhere sets its
 * own `timezoneId`. */
const BUSINESS_ZONE = 'Europe/Madrid';
process.env.TZ = BUSINESS_ZONE;

/** `20261013-220531-123-4242`: local time to the millisecond and the runner's pid. */
function newRunId(now: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${date}-${time}-${pad(now.getMilliseconds(), 3)}-${process.pid}`;
}

process.env.PW_RUN_ID ??= newRunId(new Date());
const OUTPUT_DIR = resolve(process.env.E2E_OUTPUT_DIR ?? join(HERE, '.artifacts', 'test-results', process.env.PW_RUN_ID));

export default defineConfig({
  globalSetup: join(HERE, 'global-setup.ts'),
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: OUTPUT_DIR,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['json', { outputFile: join(OUTPUT_DIR, 'results.json') }]],
  use: {
    baseURL: STACK.hub('a'),
    channel: 'chrome',
    headless: process.env.E2E_HEADED !== '1',
    launchOptions: { slowMo: process.env.E2E_HEADED === '1' ? 150 : 0 },
    viewport: { width: 1280, height: 860 },
    timezoneId: BUSINESS_ZONE,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
