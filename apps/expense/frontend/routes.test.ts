// The expense app's `routes.ts`: each tab of its menu → its page, and the review of one expense, all behind a session.
import { describe, expect, it, vi } from 'vitest';

import { menuPaths, namedPaths, routeChecks } from '../../../base/frontend/__tests__/app-routes';
import routes from './routes';

// The pages, stubbed: `routeChecks` checks which one each route loads (app-routes.ts says why).
vi.mock('./pages/DashboardPage.vue', () => ({ default: { name: 'DashboardPage' } }));
vi.mock('./pages/ExpensesPage.vue', () => ({ default: { name: 'ExpensesPage' } }));
vi.mock('./pages/SuppliersPage.vue', () => ({ default: { name: 'SuppliersPage' } }));
vi.mock('./pages/BankPage.vue', () => ({ default: { name: 'BankPage' } }));
vi.mock('./pages/SettingsPage.vue', () => ({ default: { name: 'SettingsPage' } }));
vi.mock('./pages/ExpenseDetailPage.vue', () => ({ default: { name: 'ExpenseDetailPage' } }));

const TABS = ['/expense/dashboard', '/expense/expenses', '/expense/suppliers', '/expense/bank', '/expense/settings'];

describe('expense routes.ts', () => {
  it('maps the five tabs and the review of an expense, all behind a session', () => {
    expect(routes.map((route) => [route.path, route.meta?.auth])).toEqual([
      ...TABS.map((path) => [path, true]),
      ['/expense/expenses/:id', true],
    ]);
  });

  routeChecks(import.meta.url, routes, ['DashboardPage', 'ExpensesPage', 'SuppliersPage', 'BankPage', 'SettingsPage', 'ExpenseDetailPage']);

  it('has a page for every entry of its menu, in its order, and every path apps.py names is one of them', () => {
    expect(menuPaths('expense')).toEqual(TABS);
    expect(namedPaths('expense')).toEqual(TABS);
  });

  it('passes the expense id to its review as a prop', () => {
    expect(routes.find((route) => route.path === '/expense/expenses/:id')?.props).toBe(true);
  });
});
