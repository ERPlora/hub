// Routes → pages of the chat app, and nothing else: menu, permissions and active apps come from the server
// (`base.session.me`). The bell and the device's notice lead to `/chat/window`, which opens the topbar's chat window
// (lib/bar-window.ts) over the screen in view. Its piece that runs on every screen is a background route, and its button
// in the topbar a topbar route: the shell keeps both out of the router and mounts them while a person is signed in. The
// customer's page, `/chat` and `/chat/<key>`, is not the Hub's: base's public door serves it with a light bundle of its
// own (`frontend/chat-page.ts`).
// Types only: `main.ts` globs this file eagerly and Vite hoists that glob above the shell's boot hooks. Each page is its
// own chunk (`import()`).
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
  // The topbar's chat window over the screen in view, on the conversation a device's notice names: a redirect, which
  // happens before any guard, so the screen is never left and keeps what it had (the till, its check).
  {
    path: '/chat/window',
    redirect: (to, from) => ({
      path: from.path,
      query: { ...from.query, chat: typeof to.query.conversation === 'string' ? to.query.conversation : '' },
      hash: from.hash,
    }),
    meta: { auth: true },
  },
  {
    path: '/chat/entry',
    component: () => import('./components/ChatEntry.vue'),
    meta: { auth: true, background: true },
  },
  {
    path: '/chat/bar',
    component: () => import('./components/ChatBarButton.vue'),
    meta: { auth: true, topbar: true },
  },
];

export default routes;
