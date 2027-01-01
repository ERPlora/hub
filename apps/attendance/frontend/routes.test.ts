// The attendance app's `routes.ts`: Clock in, Records and Settings → their pages, behind a session, and
// nothing else (main.ts reads the default export; menu, permissions and active apps come from the server).
import { describe, expect, it, vi } from 'vitest';

import { menuPaths, routeChecks } from '../../../base/frontend/__tests__/app-routes';
import routes from './routes';

// The pages, stubbed: `routeChecks` checks which one each route loads (app-routes.ts says why).
vi.mock('./pages/ClockPage.vue', () => ({ default: { name: 'ClockPage' } }));
vi.mock('./pages/RecordsPage.vue', () => ({ default: { name: 'RecordsPage' } }));
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));

describe('attendance routes.ts', () => {
  it('maps Clock in, Records and Settings, all behind a session', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth])).toEqual([
      ['/attendance/clock', true],
      ['/attendance/records', true],
      ['/attendance/settings', true],
    ]);
  });

  routeChecks(import.meta.url, routes, ['ClockPage', 'RecordsPage', 'SettingsPage']);

  it('matches the navigation of apps.py, entry for entry', () => {
    expect(menuPaths('attendance')).toEqual(routes.map((r) => r.path));
  });
});
