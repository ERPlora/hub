import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/reports/reports',
    component: () => import('./pages/ReportsPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/reports/reports/:id',
    component: () => import('./pages/NotebookPage.vue'),
    props: true,
    meta: { auth: true },
  },
];

export default routes;
