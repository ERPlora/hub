// Routes → pages of Redsys, and nothing else: menu, permissions and active apps come from the server
// (`base.session.me`). Types only: `main.ts` globs this file eagerly and Vite hoists that glob above the shell's boot
// hooks. Each page is its own chunk.
import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { path: '/redsys/payments', component: () => import('./pages/PaymentsPage.vue'), meta: { auth: true } },
  { path: '/redsys/settings', component: () => import('./pages/SettingsPage.vue'), meta: { auth: true } },
];

export default routes;
