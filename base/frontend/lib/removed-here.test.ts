import { describe, expect, it, vi } from 'vitest';
import { createApp, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { useRemovedHere, useRemovedPage } from './removed-here';

/** A sheet that follows `record` live and may be asked to remove it. */
function sheet() {
  const record = ref('t1');
  const asking = ref(false);
  const here = useRemovedHere(() => record.value, () => asking.value);
  return { record, asking, here };
}

async function page() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }] });
  await router.push('/pricing/lists');
  await router.push('/pricing/lists/l1');
  const replace = vi.spyOn(router, 'replace');
  const asking = ref(false);
  const app = createApp({});
  app.use(router);
  const here = app.runWithContext(() => useRemovedPage('/pricing/lists', () => 'l1', () => asking.value));
  return { router, replace, asking, here };
}

describe('useRemovedHere', () => {
  it('is not removing anything until the screen asks to remove its record', () => {
    expect(sheet().here.removingHere.value).toBe(false);
  });

  it('is removing while the screen says so, and stops if the removal is given up', () => {
    const { here, asking } = sheet();
    asking.value = true;
    expect(here.removingHere.value).toBe(true);
    asking.value = false;
    expect(here.removingHere.value).toBe(false);
  });

  it('is removing while a removal the screen runs is on its way, and once it went through, while it follows that record', async () => {
    const { here } = sheet();
    let answer!: () => void;
    const running = here.removing(() => new Promise<void>((resolve) => (answer = resolve)));
    expect(here.removingHere.value).toBe(true);
    answer();
    await running;
    expect(here.removingHere.value).toBe(true);
  });

  it('a refused removal gives its refusal back and stops removing', async () => {
    const { here } = sheet();
    const refusal = new Error('This task does not exist.');
    await expect(here.removing(() => Promise.reject(refusal))).rejects.toBe(refusal);
    expect(here.removingHere.value).toBe(false);
  });

  it('a sheet that goes on to another record after removing one is not removing that one: its absence is news', async () => {
    const { here, record } = sheet();
    await here.removing(() => Promise.resolve());
    record.value = 't0';
    expect(here.removingHere.value).toBe(false);
  });
});

describe('useRemovedPage', () => {
  it('goes back to the list in place of the record, and stays removing on the way', async () => {
    const { here, asking, replace, router } = await page();
    asking.value = true;
    await here.backToList();
    asking.value = false;
    expect(replace).toHaveBeenCalledWith('/pricing/lists');
    expect(router.currentRoute.value.path).toBe('/pricing/lists');
    expect(here.removingHere.value).toBe(true);
  });

  it('runs a removal the page sends as the sheet does', async () => {
    const { here } = await page();
    await here.removing(() => Promise.resolve());
    expect(here.removingHere.value).toBe(true);
  });
});
