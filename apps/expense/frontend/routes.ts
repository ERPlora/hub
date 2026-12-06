import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/expense',
    component: () => import('./pages/ExpensesPage.vue'),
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
