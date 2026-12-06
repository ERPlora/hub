import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RouteComponent, RouteRecordRaw } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';

import routes from './routes';

vi.mock('./pages/ExpensesPage.vue', () => ({ default: { name: 'ExpensesPage' } }));
vi.mock('./pages/ExpenseDetailPage.vue', () => ({ default: { name: 'ExpenseDetailPage' } }));

const HERE = dirname(fileURLToPath(import.meta.url));

function route(path: string): RouteRecordRaw {
  const found = routes.find((candidate) => candidate.path === path);
  if (!found) throw new Error(`No route ${path}`);
  return found;
}

async function load(path: string): Promise<RouteComponent> {
  const loader = route(path).component as () => Promise<{ default: RouteComponent }>;
  return (await loader()).default;
}

describe('expense routes', () => {
  it('maps the single app entry and the expense detail behind a session', () => {
    expect(routes.map((item) => [item.path, item.meta?.auth])).toEqual([
      ['/expense', true],
      ['/expense/expenses/:id', true],
    ]);
  });

  it('loads each page on demand and passes the expense id as a prop', async () => {
    expect(await load('/expense')).toEqual({ name: 'ExpensesPage' });
    expect(await load('/expense/expenses/:id')).toEqual({ name: 'ExpenseDetailPage' });
    expect(route('/expense/expenses/:id').props).toBe(true);
  });

  it('imports types only so the shell boot stays first', () => {
    const source = readFileSync(join(HERE, 'routes.ts'), 'utf8');
    expect([...source.matchAll(/^import\s+(?!type\b).*$/gm)]).toEqual([]);
  });
});
