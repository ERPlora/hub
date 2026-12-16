// The browser's own history, for the tests of a window the address keeps: what Back does depends on the entry behind.
import { type MockInstance, vi } from 'vitest';
import { createRouter, createWebHistory, type Router } from 'vue-router';

/** The browser's own history with these entries, the last one on view; Back is held, so a test reads whether it was
 *  asked for. */
export async function browserAt(...addresses: string[]): Promise<{ router: Router; back: MockInstance }> {
  window.history.replaceState(null, '', '/');
  const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:any(.*)*', component: { template: '<div />' } }] });
  for (const address of addresses) await router.push(address);
  await router.isReady();
  return { router, back: vi.spyOn(router, 'back').mockImplementation(() => undefined) };
}
