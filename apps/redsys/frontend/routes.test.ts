// Redsys's `routes.ts`: its Settings screen behind a session and loaded on demand, on the path of its menu entry in
// apps.py, and nothing else.
import { describe, expect, it, vi } from 'vitest';

import { appMenu } from '../../../base/frontend/__tests__/app-menu';
import { routeChecks } from '../../../base/frontend/__tests__/app-routes';
import routes from './routes';

// The page, stubbed: `routeChecks` checks which one each route loads (app-routes.ts says why).
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));

describe('redsys routes.ts', () => {
  it('maps the settings behind a session', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth, r.meta?.chrome])).toEqual([['/redsys/settings', true, undefined]]);
  });

  routeChecks(import.meta.url, routes, ['SettingsPage']);

  it('every menu entry of apps.py has its page, opened by whoever may change the settings', () => {
    expect(appMenu('redsys').map((entry) => [entry.path, entry.permission])).toEqual([
      ['/redsys/settings', 'redsys.manage_settings'],
    ]);
    for (const entry of appMenu('redsys')) expect(routes.some((r) => r.path === entry.path), entry.path).toBe(true);
  });
});
