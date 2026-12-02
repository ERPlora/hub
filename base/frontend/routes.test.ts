import type { RouteComponent } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';

import routes from './routes';

// The pages, stubbed: this file checks which page each route loads and that it loads it on demand (their own
// tests mount them).
vi.mock('./pages/HomePage.vue', () => ({ default: { name: 'HomePage' } }));
vi.mock('./pages/AppsPage.vue', () => ({ default: { name: 'AppsPage' } }));
vi.mock('./pages/SystemPage.vue', () => ({ default: { name: 'SystemPage' } }));
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));
vi.mock('./pages/EmployeesPage.vue', () => ({ default: { name: 'EmployeesPage' } }));
vi.mock('./pages/PersonPage.vue', () => ({ default: { name: 'PersonPage' } }));
vi.mock('./pages/RolePage.vue', () => ({ default: { name: 'RolePage' } }));
vi.mock('./pages/ApiDocsPage.vue', () => ({ default: { name: 'ApiDocsPage' } }));
vi.mock('./pages/SupportPage.vue', () => ({ default: { name: 'SupportPage' } }));

async function page(path: string): Promise<string> {
  const route = routes.find((r) => r.path === path);
  const loader = route?.component as () => Promise<{ default: RouteComponent }>;
  return ((await loader()).default as { name: string }).name;
}

describe('base routes', () => {
  it("puts the Home at `/`, under a name of its own (the shell's grid keeps `home`), Apps, System and Settings", () => {
    expect(routes.filter((r) => r.component).map((r) => [r.path, r.name, r.meta?.auth])).toEqual([
      ['/', 'base-home', true],
      ['/apps', 'base-apps', true],
      ['/system', 'base-system', true],
      // The way in (routes.access.test.ts).
      ['/login', 'base-login', false],
      ['/pin/setup', 'base-pin-setup', true],
      ['/switch-user', 'base-switch-user', true],
      ['/profile', 'base-profile', true],
      ['/settings', 'base-settings', true],
      // Employees and a person's page: the tab in the hash (`#roles`, `#apikeys`, `#approvals`).
      ['/employees', 'base-employees', true],
      ['/employees/roles/:role', 'base-role', true],
      ['/employees/:person', 'base-person', true],
      ['/api-docs', 'base-api-docs', true],
      // Where the bell and the device's notice of an answer lead too.
      ['/support', 'base-support', true],
      // Files: routes.files.test.ts.
      ['/files', 'base-files', true],
    ]);
  });

  it('loads Apps on demand: its tabs are the address hash (`#all`, `#paid`), so one route', async () => {
    const loader = routes[1].component as () => Promise<{ default: RouteComponent }>;
    expect(((await loader()).default as { name: string }).name).toBe('AppsPage');
  });

  it('loads each page on demand', async () => {
    expect(await page('/')).toBe('HomePage');
    expect(await page('/settings')).toBe('SettingsPage');
    expect(await page('/employees')).toBe('EmployeesPage');
    expect(await page('/employees/:person')).toBe('PersonPage');
    expect(await page('/employees/roles/:role')).toBe('RolePage');
    expect(await page('/api-docs')).toBe('ApiDocsPage');
    expect(await page('/support')).toBe('SupportPage');
  });

  it('takes the old `/import` and `/export` pages to Settings › Data, Export already open for the second', () => {
    const redirects = Object.fromEntries(routes.filter((r) => r.redirect).map((r) => [r.path, r.redirect]));
    expect(redirects).toEqual({
      '/import': { path: '/settings', hash: '#data' },
      '/export': { path: '/settings', query: { data: 'export' }, hash: '#data' },
    });
  });

  it('loads System on demand', async () => {
    const loader = routes[2].component as () => Promise<{ default: RouteComponent }>;
    expect(((await loader()).default as { name: string }).name).toBe('SystemPage');
  });
});
