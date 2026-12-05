import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RouteComponent, RouteRecordRaw } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';

import routes from './routes';

vi.mock('./pages/ReportsPage.vue', () => ({ default: { name: 'ReportsPage' } }));
vi.mock('./pages/NotebookPage.vue', () => ({ default: { name: 'NotebookPage' } }));

const HERE = dirname(fileURLToPath(import.meta.url));

async function load(route: RouteRecordRaw): Promise<RouteComponent> {
  const loader = route.component as () => Promise<{ default: RouteComponent }>;
  return (await loader()).default;
}

describe('reports routes', () => {
  it('maps the reports list and notebook behind a session', () => {
    expect(routes.map((route) => [route.path, route.meta?.auth])).toEqual([
      ['/reports/reports', true],
      ['/reports/reports/:id', true],
    ]);
  });

  it('passes the report id from the address to the notebook', () => {
    expect(routes[1].props).toBe(true);
  });

  it('loads each page on demand', async () => {
    expect(await load(routes[0])).toEqual({ name: 'ReportsPage' });
    expect(await load(routes[1])).toEqual({ name: 'NotebookPage' });
  });

  it('imports types only because the shell reads every route eagerly', () => {
    const source = readFileSync(join(HERE, 'routes.ts'), 'utf8');
    expect([...source.matchAll(/^import\s+(?!type\b).*$/gm)]).toEqual([]);
  });

  it('matches the navigation path declared by the app', () => {
    const source = readFileSync(join(HERE, '..', 'apps.py'), 'utf8');
    expect(source).toContain('path="/reports/reports"');
  });
});
