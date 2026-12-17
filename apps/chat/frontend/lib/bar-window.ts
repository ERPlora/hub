// The topbar's chat window, kept in the address of the screen in view (`?chat=`, or `?chat=<id>` on a conversation), so
// it opens over any screen without leaving it (the till keeps its check), Back closes it and a reload keeps it. The bar's
// button, the bell and the device's notice all ask for it at `/chat/window` (routes.ts), which puts it there; the chat's
// piece beside the pane shows it, so it outlives the bar's «⋮».
import { computed, onScopeDispose } from 'vue';
import { type Router, useRoute, useRouter } from 'vue-router';

import { closeAddressWindow } from '../../../../base/frontend/lib/address-window';

export const BAR_WINDOW_PATH = '/chat/window';
export const BAR_WINDOW_PARAM = 'chat';

export function openBarWindow(router: Router): void {
  void router.push(BAR_WINDOW_PATH);
}

/**
 * Another opening over the window already open (the card of a new message, a device's notice) takes the window's step of
 * the history instead of adding one: closing it then goes back to the screen, and Back does not open it again. The
 * redirect of `/chat/window` keeps the push it was asked with, so a guard turns it into a replace, once per opening.
 */
function keepOneStep(router: Router): () => void {
  const settled = new WeakSet<object>();
  return router.beforeEach((to, from) => {
    const asked = to.redirectedFrom;
    if (asked?.path !== BAR_WINDOW_PATH || from.query[BAR_WINDOW_PARAM] === undefined || settled.has(asked)) return true;
    settled.add(asked);
    return { path: to.path, query: to.query, hash: to.hash, replace: true };
  });
}

export function useBarWindow() {
  const route = useRoute();
  const router = useRouter();
  onScopeDispose(keepOneStep(router));
  const open = computed(() => route.query[BAR_WINDOW_PARAM] !== undefined);
  const picked = computed(() => {
    const id = route.query[BAR_WINDOW_PARAM];
    return typeof id === 'string' ? id : '';
  });

  // Another conversation, or the list, in the window already open takes its step of the history.
  function show(id: string): void {
    void router.replace({ query: { ...route.query, [BAR_WINDOW_PARAM]: id }, hash: route.hash });
  }

  function close(): void {
    if (open.value) void closeAddressWindow(router, [BAR_WINDOW_PARAM]);
  }

  return { open, picked, pick: show, back: () => show(''), close };
}
