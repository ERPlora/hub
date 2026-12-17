// The browser's own history, for the tests of what the address keeps open over a screen: what Back does depends on the
// entry behind.
import { type MockInstance, vi } from 'vitest';
import { createRouter, createWebHistory, type Router, type RouteRecordRaw } from 'vue-router';

/** The browser's own history with these entries, the last one on view, on a router with `routes` and a blank page for
 *  any other address; Back is held, so a test reads whether it was asked for (`back.mockRestore()` lets it go). */
export async function browserOn(routes: RouteRecordRaw[], ...addresses: string[]): Promise<{ router: Router; back: MockInstance }> {
  window.history.replaceState(null, '', '/');
  const router = createRouter({
    history: createWebHistory(),
    routes: [...routes, { path: '/:any(.*)*', component: { template: '<div />' } }],
  });
  for (const address of addresses) await router.push(address);
  await router.isReady();
  return { router, back: vi.spyOn(router, 'back').mockImplementation(() => undefined) };
}

/** The same, with a blank page for every address. */
export const browserAt = (...addresses: string[]) => browserOn([], ...addresses);
