import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/expense/dashboard',
    component: () => import('./pages/DashboardPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/expense/expenses',
    component: () => import('./pages/ExpensesPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/expense/suppliers',
    component: () => import('./pages/SuppliersPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/expense/balance',
    component: () => import('./pages/BalancePage.vue'),
    meta: { auth: true },
  },
  {
    path: '/expense/expenses/:id',
    component: () => import('./pages/ExpenseDetailPage.vue'),
    props: true,
    meta: { auth: true },
  },
];

export default routes;
