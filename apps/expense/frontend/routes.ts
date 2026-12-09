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
    path: '/expense/bank',
    component: () => import('./pages/BankPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/expense/settings',
    component: () => import('./pages/SettingsPage.vue'),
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
