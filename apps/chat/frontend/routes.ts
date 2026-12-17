// Routes → pages of the chat app, and nothing else: menu, permissions and active apps come from the server
// (`base.session.me`). The bell and the device's notice lead to `/chat/window`, which opens the topbar's chat window
// (lib/bar-window.ts) over the screen in view. Its piece that runs on every screen is a background route, and its button
// in the topbar a topbar route: the shell keeps both out of the router and mounts them while a person is signed in.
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
  // The chat page a customer opens without a session, whose HTML base's public door serves at the root of the business's
  // address: `/chat`, and `/chat/<key>` for an email's link, whose key takes only its exact form (`public_root_pages` of
  // apps.py), so no other path under `/chat/` is the page's. In these capitals alone, as base serves it.
  {
    path: '/chat',
    component: () => import('./pages/PublicChatPage.vue'),
    meta: { auth: false, chrome: false },
    sensitive: true,
  },
  {
    path: '/chat/:key([A-Za-z0-9_-]{43})',
    component: () => import('./pages/PublicChatPage.vue'),
    meta: { auth: false, chrome: false },
    sensitive: true,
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
