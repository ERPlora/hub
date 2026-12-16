// Routes → pages of the chat app, and nothing else: menu, permissions and active apps come from the server
// (`base.session.me`). Its piece that runs on every screen is a background route, which the shell keeps out of the
// router and mounts while a person is signed in. Types only: `main.ts` globs this file eagerly and Vite hoists that glob
// above the shell's boot hooks. Each page is its own chunk (`import()`).
import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/chat/conversations',
    component: () => import('./pages/ConversationsPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/chat/settings',
    component: () => import('./pages/SettingsPage.vue'),
    meta: { auth: true },
  },
  // The chat page a customer opens without a session; base's public door serves its HTML on this path.
  {
    path: '/p/:slug/chat',
    component: () => import('./pages/PublicChatPage.vue'),
    meta: { auth: false, chrome: false },
  },
  {
    path: '/chat/entry',
    component: () => import('./components/ChatEntry.vue'),
    meta: { auth: true, background: true },
  },
];

export default routes;
