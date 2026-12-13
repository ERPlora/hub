// Routes → pages of the pricing app, and nothing else: menu, permissions and active apps come from the
// server (`base.session.me`). The two menu entries of apps.py, the price lists and the discounts, each on its path,
// and a list's detail with its prices. Types only: `main.ts` globs this file eagerly and
// Vite hoists that glob above the shell's boot hooks. Each page is its own chunk (`import()`).
import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/pricing/lists',
    component: () => import('./pages/ListsPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/pricing/discounts',
    component: () => import('./pages/DiscountsPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/pricing/lists/:id',
    component: () => import('./pages/ListDetailPage.vue'),
    // Ionic keeps one view per URL and hands it its params once: no reactive route to go stale.
    props: true,
    meta: { auth: true },
  },
];

export default routes;
