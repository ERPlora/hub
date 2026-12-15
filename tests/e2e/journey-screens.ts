// The screens of the Hub's walks: of the routes the Hub registers, each page that opens behind a session, with no
// parameter or of one record (its id in the address, and the sample records that open them), of every app or of the
// apps CI names for a branch (screens-text-fits.spec.ts) or of the apps whose flows the salon's and the restaurant's QA journeys (qa/journeys/)
// cite (toast-clear-of-controls.spec.ts). Base's pages are those under no app's path.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Page } from '@playwright/test';

const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const JOURNEYS = join(HUB_DIR, 'qa', 'journeys');
/** The journeys of the two kinds of business the product sells to. */
const KINDS = /^(salon|restaurant)-.+\.md$/;

/** A route as the Hub's router has it. */
export interface RouteInfo {
  path: string;
  redirect: boolean;
  meta: Record<string | number | symbol, unknown>;
}

/** The apps whose flows (`<APP>-F<nn>`) the salon and restaurant journeys cite, in alphabetical order. */
export function journeyApps(): string[] {
  const apps = new Set<string>();
  for (const file of readdirSync(JOURNEYS).filter((name) => KINDS.test(name))) {
    for (const flow of readFileSync(join(JOURNEYS, file), 'utf8').matchAll(/\b([A-Z][A-Z_]*)-F\d+\b/g)) apps.add(flow[1].toLowerCase());
  }
  return [...apps].sort();
}

/** The apps of the Hub: each folder of `apps/` with its app's `apps.py`. */
const APPS = new Set(readdirSync(join(HUB_DIR, 'apps')).filter((name) => existsSync(join(HUB_DIR, 'apps', name, 'apps.py'))));

/** Every app of the Hub, base among them, in alphabetical order. */
export function hubApps(): string[] {
  return ['base', ...APPS].sort();
}

/** The apps a walk measures: those `named`, space apart (TEXT_FITS_APPS: CI names the apps whose interface a branch
 *  changes, scripts/affected_screens.py), or every app. An app the Hub does not have fails. */
export function measuredApps(named = process.env.TEXT_FITS_APPS ?? ''): string[] {
  const apps = [...new Set(named.split(/\s+/).filter(Boolean))].sort();
  const unknown = apps.filter((app) => !hubApps().includes(app));
  if (unknown.length) throw new Error(`TEXT_FITS_APPS names apps the Hub does not have: ${unknown.join(', ')}`);
  return apps.length ? apps : hubApps();
}

/** The app a screen's address belongs to (`/sale/pos` → `sale`), or `base` when it is under no app. */
export const appOf = (address: string): string => {
  const first = address.split(/[/?#]/)[1] ?? '';
  return APPS.has(first) ? first : 'base';
};

/** A segment of a path that names a parameter, such as a record's id; the page of an address that does not exist
 *  matches any path with a pattern of its own (`/:pathMatch(.*)*`). */
const NAMED = /\/:\w+\??(\/|$)/;

/** The pages of `apps` among `routes` behind a session, in the app's frame and with no redirect: those of one record
 *  (a parameter in the path, their record's id) or those with no parameter. */
function pagesAmong(routes: RouteInfo[], apps: string[], ofOneRecord: boolean): string[] {
  const wanted = new Set(apps);
  const fits = (path: string): boolean => (ofOneRecord ? NAMED.test(path) : !path.includes(':'));
  const pages = routes.filter(
    (route) => route.meta.auth === true && route.meta.chrome !== false && !route.redirect && fits(route.path) && wanted.has(appOf(route.path)),
  );
  return [...new Set(pages.map((route) => route.path))];
}

/** The pages of `apps` among `routes` with no parameter. */
export const screensAmong = (routes: RouteInfo[], apps: string[]): string[] => pagesAmong(routes, apps, false);

/** The pages of one record of `apps` among `routes` (`/customer/customers/:id`). */
export const recordScreensAmong = (routes: RouteInfo[], apps: string[]): string[] => pagesAmong(routes, apps, true);

/** Whether `address` opens the page `route`: `/customer/customers/:id` opens at `/customer/customers/0193…?tab=sales`. */
function opens(route: string, address: string): boolean {
  const pattern = route.replace(/\/:[^/]+\?/g, '(?:/[^/]+)?').replace(/:[^/]+/g, '[^/]+');
  return new RegExp(`^${pattern}$`).test(address.split(/[?#]/)[0]);
}

/** The pages of one record among `records` that none of `addresses` opens. */
export const withoutSample = (records: string[], addresses: string[]): string[] =>
  records.filter((route) => !addresses.some((address) => opens(route, address)));

/** The routes the Hub's router registered, read from the mounted app in the page. */
export async function registeredRoutes(page: Page): Promise<RouteInfo[]> {
  await page.waitForFunction(() => !!(document.querySelector('#app') as { __vue_app__?: unknown } | null)?.__vue_app__);
  return page.evaluate(() => {
    const mounted = document.querySelector('#app') as (Element & { __vue_app__?: { config: { globalProperties: Record<string, unknown> } } }) | null;
    const router = mounted?.__vue_app__?.config.globalProperties.$router as
      | { getRoutes(): { path: string; redirect?: unknown; meta: Record<string, unknown> }[] }
      | undefined;
    if (!router) throw new Error('registeredRoutes: the Hub’s router is not mounted on #app');
    return router.getRoutes().map((route) => ({ path: route.path, redirect: !!route.redirect, meta: { ...route.meta } }));
  });
}
