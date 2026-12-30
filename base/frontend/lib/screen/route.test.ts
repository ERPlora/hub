// Going to a screen of the app as its menu or a link does: through its router, whose guards and «unsaved changes»
// question run as always; never an address outside the app.
import { describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { goTo, isOpen } from './route';

const Screen = defineComponent({ render: () => null });

async function appRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Screen },
      { path: '/customer/customers', component: Screen },
      { path: '/customer/customers/:id', component: Screen },
      { path: '/kept', component: Screen, beforeEnter: () => false },
    ],
  });
  await router.push('/');
  return router;
}

describe('goTo', () => {
  it('goes to a screen of the app through its router, also to one record', async () => {
    const router = await appRouter();
    const push = vi.spyOn(router, 'push');
    await goTo(router, '/customer/customers/0190f0c2-7a1b');
    expect(push).toHaveBeenCalledWith('/customer/customers/0190f0c2-7a1b');
    expect(router.currentRoute.value.fullPath).toBe('/customer/customers/0190f0c2-7a1b');
  });

  it('refuses whatever is not a route inside the app, and goes nowhere', async () => {
    const router = await appRouter();
    const push = vi.spyOn(router, 'push');
    for (const route of ['https://example.com', 'http://example.com/x', '//example.com', '/\\example.com', 'javascript:alert(1)', 'customer/customers', '', 42]) {
      await expect(goTo(router, route)).rejects.toThrow('Give a route of this app, starting with one «/».');
    }
    expect(push).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/');
  });

  it('refuses a route no screen of the app has', async () => {
    await expect(goTo(await appRouter(), '/nowhere')).rejects.toThrow('No screen of the app is at «/nowhere».');
  });

  it('says so when the app stays on its screen, as when the person keeps their unsaved changes', async () => {
    const router = await appRouter();
    await expect(goTo(router, '/kept')).rejects.toThrow('The app stayed on this screen: the person kept it, or it may not be opened now.');
    expect(router.currentRoute.value.fullPath).toBe('/');
  });

  it('says whether the app went to another page: not to the one open, with or without a final slash or another query', async () => {
    const router = await appRouter();
    const went = [];
    for (const route of ['/customer/customers', '/customer/customers', '/customer/customers/', '/customer/customers?page=2', '/customer/customers/1']) {
      went.push(await goTo(router, route));
    }
    expect(went).toEqual([true, false, false, false, true]);
  });
});

describe('isOpen', () => {
  it('is the screen open with or without a final slash, and not another screen, record, query or an address outside', async () => {
    const router = await appRouter();
    await goTo(router, '/customer/customers?page=2');
    const asked = ['/customer/customers?page=2', '/customer/customers/?page=2', '/customer/customers', '/customer/customers?page=3', '/customer/customers/1', '//customer/customers?page=2', 42];
    expect(asked.map((route) => isOpen(router, route))).toEqual([true, true, false, false, false, false, false]);
  });
});
