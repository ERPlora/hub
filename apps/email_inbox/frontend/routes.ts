// Routes → pages of the email inbox, on the paths of the menu in apps.py. Types only: `main.ts` globs this file eagerly
// and Vite hoists that glob above the shell's boot hooks. Each page is its own chunk.
import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/email_inbox/inbox',
    component: () => import('./pages/InboxPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/email_inbox/settings',
    component: () => import('./pages/SettingsPage.vue'),
    meta: { auth: true },
  },
];

export default routes;
