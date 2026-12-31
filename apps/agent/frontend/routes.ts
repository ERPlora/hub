import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/agent',
    component: () => import('./pages/AgentPage.vue'),
    meta: { auth: true },
  },
];

export default routes;
