// Sales orders' `routes.ts`: a new order and the orders, behind a session and loaded on demand, on the paths of its
// menu entries in apps.py; nothing else (main.ts reads the default export; menu, permissions and active apps come from
// the server). Changing or repeating an order opens the new order's screen with the order in its query.
import { describe, expect, it, vi } from 'vitest';

import { appMenu } from '../../../base/frontend/__tests__/app-menu';
import { routeChecks } from '../../../base/frontend/__tests__/app-routes';
import routes from './routes';

vi.mock('./pages/NewOrderPage.vue', () => ({ default: { name: 'NewOrderPage' } }));
vi.mock('./pages/OrderListPage.vue', () => ({ default: { name: 'OrderListPage' } }));

describe('sales_order routes.ts', () => {
  it('maps the new order and the orders behind a session', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth])).toEqual([
      ['/sales_order/new', true],
      ['/sales_order/orders', true],
    ]);
  });

  routeChecks(import.meta.url, routes, ['NewOrderPage', 'OrderListPage']);

  it('every menu entry of apps.py has its page, opened by whoever may see it', () => {
    expect(appMenu('sales_order').map((entry) => [entry.path, entry.permission])).toEqual([
      ['/sales_order/new', 'sales_order.manage'],
      ['/sales_order/orders', 'sales_order.view'],
    ]);
    for (const entry of appMenu('sales_order')) expect(routes.some((r) => r.path === entry.path), entry.path).toBe(true);
  });
});
