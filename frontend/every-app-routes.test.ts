// What every app's `routes.ts` keeps, checked once for all of them: its paths are its own (or a public page under
// `/p/`, shown without a session), each page loads on demand, the file imports types only, and every path its apps.py
// names has its page. Which page each path opens stays in the app's own `routes.test.ts`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import type { RouteRecordRaw } from 'vue-router';

import { menuPaths, namedPaths, valueImports } from '../base/frontend/__tests__/app-routes';

const HUB = join(dirname(fileURLToPath(import.meta.url)), '..');

const MODULES = import.meta.glob<RouteRecordRaw[]>('../apps/*/frontend/routes.ts', { eager: true, import: 'default' });

const APPS = Object.entries(MODULES).map(([file, routes]) => ({ app: file.split('/')[2], routes }));

/** Whether `path` is a page of `app`: `/<app>` or below it. */
const ownPath = (app: string, path: string): boolean => path === `/${app}` || path.startsWith(`/${app}/`);

it('reads the routes.ts of every app that has one', () => {
  const onDisk = readdirSync(join(HUB, 'apps')).filter((app) => existsSync(join(HUB, 'apps', app, 'frontend', 'routes.ts')));
  expect(APPS.map(({ app }) => app).sort()).toEqual(onDisk.sort());
  expect(onDisk.length).toBeGreaterThan(30);
});

for (const { app, routes } of APPS) {
  describe(`${app} routes.ts`, () => {
    it('opens its own paths behind a session, and its public pages under /p/ without one and without the chrome', () => {
      for (const { path, meta } of routes) {
        if (path.startsWith('/p/')) expect([path, meta?.auth, meta?.chrome]).toEqual([path, false, false]);
        else expect([path, ownPath(app, path), meta?.auth]).toEqual([path, true, true]);
      }
    });

    it('loads each page on demand (one chunk per page), not at boot', () => {
      for (const route of routes) {
        if (!('redirect' in route)) expect(typeof route.component, route.path).toBe('function');
      }
    });

    it('imports types only: Vite hoists the eager glob of main.ts above the shell boot hooks', () => {
      expect(valueImports(readFileSync(join(HUB, 'apps', app, 'frontend', 'routes.ts'), 'utf8'))).toEqual([]);
    });

    it('has a page for every path its apps.py names: its menu, the Home’s steps and the bell’s counters', () => {
      const paths = routes.map((route) => route.path);
      for (const path of new Set([...menuPaths(app), ...namedPaths(app)])) expect(paths, path).toContain(path);
    });
  });
}
