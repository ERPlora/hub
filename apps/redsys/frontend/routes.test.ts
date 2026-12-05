// Redsys's `routes.ts`: its Payments and Settings screens behind a session and loaded on demand, on the paths of its
// menu entries in apps.py, and nothing else.
import { describe, expect, it, vi } from 'vitest';

import { appMenu } from '../../../base/frontend/__tests__/app-menu';
import { routeChecks } from '../../../base/frontend/__tests__/app-routes';
import routes from './routes';

// The page, stubbed: `routeChecks` checks which one each route loads (app-routes.ts says why).
vi.mock('./pages/PaymentsPage.vue', () => ({ default: { name: 'PaymentsPage' } }));
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));

describe('redsys routes.ts', () => {
  it('maps the payments and settings behind a session', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth, r.meta?.chrome])).toEqual([
      ['/redsys/payments', true, undefined],
      ['/redsys/settings', true, undefined],
    ]);
  });

  routeChecks(import.meta.url, routes, ['PaymentsPage', 'SettingsPage']);

  it('every menu entry of apps.py has its page, payments first and settings only for whoever changes them', () => {
    expect(appMenu('redsys').map((entry) => [entry.path, entry.permission])).toEqual([
      ['/redsys/payments', 'redsys.view_payment'],
      ['/redsys/settings', 'redsys.manage_settings'],
    ]);
    for (const entry of appMenu('redsys')) expect(routes.some((r) => r.path === entry.path), entry.path).toBe(true);
  });
});
