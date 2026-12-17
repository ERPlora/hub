// A window or a pane the address opens over a screen with parameters of its own (the Chat's conversation over its list and
// its window over any screen, the inbox's conversation or new email beside its list): its own close button goes back when
// the entry behind is that screen without them, as when opening it added the step, also after a reload; otherwise it puts
// that screen in its place.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { browserAt } from '../__tests__/browser-history';
import { closeAddressWindow } from './address-window';

const settle = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => vi.restoreAllMocks());

describe('closeAddressWindow', () => {
  it('goes back to the screen behind it, without the window’s parameters, whatever their order', async () => {
    const { router, back } = await browserAt('/sale/pos?view=open&page=2', '/sale/pos?page=2&chat=c1&view=open');
    const replace = vi.spyOn(router, 'replace');
    await closeAddressWindow(router, ['chat']);
    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it('takes away every parameter it names', async () => {
    const { router, back } = await browserAt('/email_inbox/inbox?view=sent', '/email_inbox/inbox?view=sent&compose=new&conversation=c1');
    await closeAddressWindow(router, ['conversation', 'compose']);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('opened from a link or another screen, puts the screen without it in its place, its hash kept', async () => {
    const { router, back } = await browserAt('/home', '/sale/pos?view=open&chat=c1#till');
    await closeAddressWindow(router, ['chat']);
    expect(back).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/sale/pos?view=open#till');
  });

  it('behind it the same screen in another state is not that screen: it is put in its place', async () => {
    const { router, back } = await browserAt('/sale/pos?view=closed', '/sale/pos?view=open&chat=');
    await closeAddressWindow(router, ['chat']);
    expect(back).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/sale/pos?view=open');
  });

  it('in a history that does not say what is behind, goes back only when the page added the step', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { template: '<div />' } }] });
    await router.push('/email_inbox/inbox?conversation=c1');
    const back = vi.spyOn(router, 'back').mockImplementation(() => undefined);
    await closeAddressWindow(router, ['conversation'], true);
    expect(back).toHaveBeenCalledTimes(1);
    await closeAddressWindow(router, ['conversation']);
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.fullPath).toBe('/email_inbox/inbox');
  });
});
