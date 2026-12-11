// Routes → pages of Sales orders, and nothing else: menu, permissions and active apps come from the server
// (`base.session.me`). A new order, which also changes a pending one (`?change=<id>`) or repeats one (`?repeat=<id>`),
// and the orders, on the paths of their menu entries in apps.py. Types only: `main.ts` globs this file eagerly and
// Vite hoists that glob above the shell's boot hooks. Each page is its own chunk.
import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { path: '/sales_order/new', component: () => import('./pages/NewOrderPage.vue'), meta: { auth: true } },
  { path: '/sales_order/orders', component: () => import('./pages/OrderListPage.vue'), meta: { auth: true } },
];

export default routes;
