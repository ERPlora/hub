// Routes → pages of the combo app, and nothing else: menu, permissions and active apps come from the
// server (`base.session.me`). One menu entry, as the old module: Menus, whose rows open the builder of
// one menu. Types only: `main.ts` globs this file eagerly and Vite hoists that glob above the shell's
// boot hooks. Each page is its own chunk (`import()`).
import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/combo/menus',
    component: () => import('./pages/MenusPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/combo/menus/:id',
    component: () => import('./pages/MenuBuilderPage.vue'),
    // Ionic keeps one view per URL and hands it its params once: no reactive route to go stale.
    props: true,
    meta: { auth: true },
  },
  // The menus' page a customer opens without a session (COMBO-F17); base's public door serves its HTML on this path.
  {
    path: '/p/:slug/menu',
    component: () => import('./pages/PublicMenuPage.vue'),
    meta: { auth: false, chrome: false },
  },
];

export default routes;
