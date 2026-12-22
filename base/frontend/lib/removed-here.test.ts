import { describe, expect, it, vi } from 'vitest';
import { createApp, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { useRemovedHere } from './removed-here';

async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }] });
  await router.push('/pricing/lists');
  await router.push('/pricing/lists/l1');
  const replace = vi.spyOn(router, 'replace');
  const removing = ref(false);
  const app = createApp({});
  app.use(router);
  const here = app.runWithContext(() => useRemovedHere('/pricing/lists', () => removing.value));
  return { router, replace, removing, here };
}

describe('useRemovedHere', () => {
  it('is not removing anything until the page asks to remove its record', async () => {
    const { here } = await setup();
    expect(here.removingHere.value).toBe(false);
  });

  it('is removing while the page says so, and stops if the removal is given up', async () => {
    const { here, removing } = await setup();
    removing.value = true;
    expect(here.removingHere.value).toBe(true);
    removing.value = false;
    expect(here.removingHere.value).toBe(false);
  });

  it('is removing while a removal the page runs is on its way, and once it went through, until the page has left', async () => {
    const { here } = await setup();
    let answer!: () => void;
    const running = here.removing(() => new Promise<void>((resolve) => (answer = resolve)));
    expect(here.removingHere.value).toBe(true);
    answer();
    await running;
    expect(here.removingHere.value).toBe(true);
  });

  it('a refused removal gives its refusal back and stops removing', async () => {
    const { here } = await setup();
    const refusal = new Error('This price list does not exist.');
    await expect(here.removing(() => Promise.reject(refusal))).rejects.toBe(refusal);
    expect(here.removingHere.value).toBe(false);
  });

  it('goes back to the list in place of the record, and stays removing on the way', async () => {
    const { here, removing, replace, router } = await setup();
    removing.value = true;
    await here.backToList();
    removing.value = false;
    expect(replace).toHaveBeenCalledWith('/pricing/lists');
    expect(router.currentRoute.value.path).toBe('/pricing/lists');
    expect(here.removingHere.value).toBe(true);
  });
});
