// What base-app-activation.spec.ts shares around its tests: `a`'s photo sent the way the SaaS sends it, `a`'s rows of
// `base_appactivation` kept at the start of the file and put back after each test, and the steps the tests repeat.
import { execFileSync } from 'node:child_process';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { hostPage } from './login';
import { shown, testid } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { A } from './stack';
import { appRowsWriter } from './app-rows-helpers';
import { cleanInvoices, snapshotSeries } from './invoice-helpers';
import { keepPhotoOfA, type PhotoOfA } from './saas-photo';

export const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

/** The copy the run keeps of `a`'s photo. */
const BACKUP = 'e2e_base_app_activation_photo_before';
/** Gratis: 20 apps the business chooses. */
export const GRATIS = { slug: 'free', max_users: 0, max_devices: 0, max_apps: 20 };
export const writeApps = appRowsWriter();

export let hubId = '';
let photo: PhotoOfA | undefined;

export async function pushPhoto(plan: Record<string, unknown>): Promise<void> {
  if (!photo) throw new Error('No photo of a was kept before the run.');
  await photo.send({ plan });
}

/** The copy the run keeps of `a`'s rows with every app on (`seed_local_hubs`). */
const ROWS = 'e2e_base_app_activation_rows';
/** The apps on in that copy: the counter's first figure before a test turns one off, whatever apps the Hub has. */
export let everyApp = 0;

/** `a` back to every app on, its roots chosen: the rows `seed_local_hubs` wrote, kept at the start of the run. */
const baseline = () =>
  writeApps(`delete from base_appactivation where host = 'a'; insert into base_appactivation select * from ${ROWS}`);

/** The apps these specs turn on and off by name: they stay chosen. */
const NAMED = ['flow', 'online_order', 'printing', 'reservation', 'task', 'verifactu', 'website'];

/** `a` chooses as many apps as Gratis allows, as these tests count: the roots `seed_local_hubs` chose beyond them (how
 *  many depends on what each app requires) stay on without being chosen, as in a business born with them. */
async function chooseAsManyAsGratis(): Promise<void> {
  const chosen = "select app from base_appactivation where host = 'a' and state = 'on' and chosen";
  const count = () => Number(psql(`select count(*) from (${chosen}) as chosen`));
  const surplus = count() - GRATIS.max_apps;
  if (surplus > 0) {
    const named = NAMED.map((app) => `'${app}'`).join(', ');
    await writeApps(
      `update base_appactivation set chosen = false where host = 'a' and app in ` +
        `(${chosen} and app not in (${named}) order by app limit ${surplus})`,
    );
  }
  expect(count(), `a chooses Gratis's ${GRATIS.max_apps} apps`).toBe(GRATIS.max_apps);
}

async function keepHubA(): Promise<void> {
  photo = keepPhotoOfA(BACKUP);
  hubId = photo.hubId;
  // Every app on in `a`, whatever a run before left: its rows cleared and written again by `seed_local_hubs` (this
  // checkout's, on this run's database), then kept for `baseline`.
  psql("delete from base_appactivation where host = 'a'");
  execFileSync('uv', ['run', 'python', 'manage.py', 'seed_local_hubs'], {
    cwd: HUB_DIR,
    env: { ...process.env, DEBUG: 'True' },
    encoding: 'utf8',
  });
  // The development reference stays on without taking a chosen place of Gratis; Reports is a customer app now.
  await writeApps("update base_appactivation set chosen = false where host = 'a' and app = 'demo'");
  await chooseAsManyAsGratis();
  psql(`drop table if exists ${ROWS}; create table ${ROWS} as select * from base_appactivation where host = 'a'`);
  everyApp = Number(psql(`select count(*) from ${ROWS} where state = 'on'`));
  expect(everyApp, 'seed_local_hubs wrote every app of a, on').toBeGreaterThan(0);
  snapshotSeries();
}

function putHubABack(): void {
  // The ticket BASE-F25 issued, with its VeriFactu record, and the numbering as the run found it.
  cleanInvoices();
  photo?.putBack();
  psql(`drop table ${ROWS}`);
}

/** Once per spec file and worker: `a`'s photo and its rows with every app on are kept before the file, the rows put
 *  back after each test, and the photo and the ticket BASE-F25 issued after the file. */
export function hubAAroundTheFile(): void {
  test.beforeAll(keepHubA);
  test.afterAll(putHubABack);
  test.afterEach(baseline);
}

/** The list searched for `name`: the rows are paged, an app far down the list is not on screen. */
export async function search(page: Page, name: string): Promise<void> {
  await testid(page, 'apps-search').locator('input').fill(name);
}

export async function signedIn(browser: Browser, viewport: { width: number; height: number }, next: string) {
  return hostPage(browser, A, { viewport, next });
}

/** The app names on screen that do not fit their cell and are cut without «…» (a long name such as «Ventas / TPV»
 *  or «Facturación» in a narrow column): each one is whole, or ends in an ellipsis. */
export async function namesCutShort(page: Page): Promise<string[]> {
  return shown(page)
    .locator('[data-testid="apps-row"] .apps-name')
    .evaluateAll((names) =>
      names.flatMap((box) => {
        const text = box.lastElementChild as HTMLElement | null;
        const cell = box.closest('td, th') as HTMLElement | null;
        if (!text || !cell || !text.textContent?.trim()) return [];
        const edge = cell.getBoundingClientRect().right - parseFloat(getComputedStyle(cell).paddingRight) + 1;
        const ellipsis = getComputedStyle(text).textOverflow === 'ellipsis' && text.scrollWidth > text.clientWidth;
        const inside = text.getBoundingClientRect().right <= edge;
        return inside && (ellipsis || text.scrollWidth <= text.clientWidth + 1) ? [] : [text.textContent.trim()];
      }),
    );
}

/** `a`'s row of `app` as `state:chosen`, or `none`. */
export const stored = (app: string) =>
  psql(`select coalesce((select state || ':' || chosen from base_appactivation where host = 'a' and app = '${app}'), 'none')`);

/** The copy the run keeps of what control knows `a`'s database has. */
const SCHEMA = 'e2e_base_app_activation_schema_apps';
export const PRINTING = 'printing';

/** Control believes `a`'s database lacks Printing, and Printing is off. */
export async function printingNotMadeYet(): Promise<void> {
  psql(
    [
      `drop table if exists ${SCHEMA}`,
      `create table ${SCHEMA} as select id, schema_apps from base_hub where slug = 'a'`,
      `update base_hub set schema_apps = schema_apps - '${PRINTING}' where slug = 'a'`,
    ].join('; '),
  );
  await writeApps(`update base_appactivation set state = 'off', chosen = false where host = 'a' and app = '${PRINTING}'`);
}

export function schemaBack(): void {
  psql(
    [
      `update base_hub h set schema_apps = s.schema_apps from ${SCHEMA} s where s.id = h.id`,
      `drop table if exists ${SCHEMA}`,
    ].join('; '),
  );
}

/** The worker is told `a` has work due now, as `base.app.enable` tells it after its COMMIT: due, and its notice. */
export function ring(): void {
  psql(
    `insert into control_hubdue (hub_id, due_at, lease_owner) values ('${hubId}', now(), '') ` +
      "on conflict (hub_id) do update set due_at = least(control_hubdue.due_at, excluded.due_at); select pg_notify('live_platform_registry', '*')",
  );
}

/** How long the run's worker may take to set an app up: one tick (5 s), the clone-free migration and its settle. */
export const SET_UP_MS = 30_000;
