/// <reference types="vite/client" />
// The screens screens-text-fits.spec.ts walks: those of every app of the Hub, among the routes the Hub registers, so a
// new screen or a new app is walked with no list to keep by hand; toast-clear-of-controls.spec.ts walks those of the
// apps the salon's and the restaurant's QA journeys (qa/journeys/) cite. Here the routes are the ones base and the
// apps declare in their routes.ts.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import type { RouteRecordRaw } from 'vue-router';
import { describe, expect, it } from 'vitest';

import { appOf, hubApps, journeyApps, measuredApps, recordScreensAmong, type RouteInfo, screensAmong, withoutSample } from './journey-screens';

const declared = import.meta.glob<{ default: RouteRecordRaw[] }>(['../../base/frontend/routes.ts', '../../apps/*/frontend/routes.ts'], {
  eager: true,
});
const ROUTES: RouteInfo[] = Object.values(declared).flatMap((module) =>
  module.default.map((route) => ({ path: route.path, redirect: 'redirect' in route && !!route.redirect, meta: route.meta ?? {} })),
);

describe('journeyScreens: the screens of the salon and restaurant journeys', () => {
  it('takes the apps from the flows the salon and restaurant journeys cite, base among them, and no other journey’s', () => {
    const apps = journeyApps();
    expect(apps).toEqual(expect.arrayContaining(['appointment', 'service', 'staff', 'customer', 'sale', 'table', 'kitchen', 'base']));
    expect(apps, 'Tasks is only in the tasks journey').not.toContain('task');
    expect(apps, 'Automations is only in the automations journey').not.toContain('flow');
  });

  it('keeps each page of those apps that opens behind a session with no parameter, and nothing that is not such a page', () => {
    const screens = screensAmong(ROUTES, journeyApps());
    expect(screens).toEqual(expect.arrayContaining(['/', '/settings', '/appointment/agenda', '/sale/pos', '/table/floor-plan', '/staff/members']));
    expect(screens, 'a page of one record needs its id').not.toContain('/customer/customers/:id');
    expect(screens, 'a public page is not the business’s').not.toContain('/p/:slug/book');
    expect(screens, 'the way in is not a screen of the business').not.toEqual(expect.arrayContaining(['/login']));
    expect(screens, 'the way in paints its own frame').not.toEqual(expect.arrayContaining(['/switch-user']));
    expect(screens, 'an address that only redirects is not a screen').not.toEqual(expect.arrayContaining(['/import']));
    expect(screens, 'an app of no journey').not.toEqual(expect.arrayContaining(['/task/tasks']));
    expect(new Set(screens).size, 'each screen once').toBe(screens.length);
  });
});

describe('hubApps: every app of the Hub', () => {
  it('takes each app of apps/, those no journey cites too, and base', () => {
    const apps = readdirSync(join(process.cwd(), 'apps')).filter((name) => existsSync(join(process.cwd(), 'apps', name, 'apps.py')));
    expect(hubApps(), 'a folder of apps/ with no app in it, such as Python’s __pycache__, is none').toEqual(['base', ...apps].sort());
    expect(hubApps()).toEqual(expect.arrayContaining(['expense', 'sales_order', 'chat', 'whatsapp_inbox', 'cart_checkout', 'payment', 'reports']));
  });

  it('keeps the pages of the apps no journey cites as screens to walk', () => {
    const screens = screensAmong(ROUTES, hubApps());
    expect(screens).toEqual(expect.arrayContaining(['/task/tasks', '/', '/settings', '/sale/pos']));
    expect(screens.some((screen) => screen.startsWith('/expense/')), 'a page of Expenses').toBe(true);
    expect(screens.some((screen) => screen.startsWith('/sales_order/')), 'a page of Sales orders').toBe(true);
  });
});

describe('recordScreensAmong: the pages of one record, their id in the address', () => {
  it('keeps each page of an app behind a session that takes a parameter, and no public page', () => {
    const records = recordScreensAmong(ROUTES, hubApps());
    expect(records).toEqual(expect.arrayContaining(['/customer/customers/:id', '/expense/expenses/:id', '/employees/:person', '/invoice/quotes/:id/invoice']));
    expect(records.every((route) => route.includes(':')), 'only pages of one record').toBe(true);
    expect(records, 'a public page is the customer’s, not a screen of the business').not.toEqual(expect.arrayContaining(['/p/:slug/book/:token']));
    expect(new Set(records).size, 'each page once').toBe(records.length);
    const catchAll = { path: '/:pathMatch(.*)*', redirect: false, meta: { auth: true } };
    expect(recordScreensAmong([...ROUTES, catchAll], hubApps()), 'the page of an address that does not exist is no record’s').not.toContain(catchAll.path);
  });

  it('names the pages of one record no address opens: the ones with no sample record', () => {
    const records = ['/customer/customers/:id', '/invoice/quotes/:id', '/invoice/quotes/:id/invoice', '/p/:slug/order/:code?'];
    const addresses = ['/customer/customers/0193a4b2-7c1d?tab=sales', '/invoice/quotes/0193/invoice', '/p/bar/order'];
    expect(withoutSample(records, addresses)).toEqual(['/invoice/quotes/:id']);
  });
});

describe('measuredApps: the apps a walk measures', () => {
  it('measures every app when none is named, as the nightly does', () => {
    expect(measuredApps('')).toEqual(hubApps());
    expect(measuredApps('  ')).toEqual(hubApps());
  });

  it('measures only the apps named, as a branch names those whose interface it changes, each once and in order', () => {
    expect(measuredApps(' sale  customer sale ')).toEqual(['customer', 'sale']);
    expect(measuredApps('base')).toEqual(['base']);
  });

  it('fails naming an app the Hub does not have, so a misspelt name never measures nothing', () => {
    expect(() => measuredApps('sale sael')).toThrow(/sael/);
  });
});

describe('appOf: the app of a screen’s address', () => {
  it('takes the app from the first segment of the path, and base when it is no app’s', () => {
    expect(appOf('/sale/pos')).toBe('sale');
    expect(appOf('/expense/expenses/0193a4b2?tab=lines')).toBe('expense');
    expect(appOf('/settings?data=import#data')).toBe('base');
    expect(appOf('/website?tab=preview')).toBe('website');
    expect(appOf('/employees/roles/:role')).toBe('base');
    expect(appOf('/')).toBe('base');
  });
});
