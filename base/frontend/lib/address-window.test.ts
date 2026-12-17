// A window or a pane the address opens over a screen with parameters of its own (the Chat's conversation over its list and
// its window over any screen, the inbox's conversation or new email beside its list): its own close button goes back when
// the entry behind is that screen without them, as when opening it added the step, also after a reload; otherwise it puts
// that screen in its place. `useAddressWindow` is a screen's record kept so under its own parameter, as WhatsApp's
// conversation over its list: opening it is a step of the history, and another one over it takes that step.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { browserAt } from '../__tests__/browser-history';
import { closeAddressWindow, useAddressWindow } from './address-window';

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

describe('useAddressWindow', () => {
  const LIST = '/whatsapp_inbox/inbox';
  function opened(router: Router) {
    let got!: ReturnType<typeof useAddressWindow>;
    mount(defineComponent({ setup: () => ((got = useAddressWindow('conversation')), () => h('div')) }), { global: { plugins: [router] } });
    return got;
  }
  const query = (router: Router) => ({ ...router.currentRoute.value.query });
  const settled = async () => {
    for (let i = 0; i < 3; i += 1) await nextTick();
    await settle();
  };

  it('reads the record of the address under its parameter, and none without one', async () => {
    const { router } = await browserAt(`${LIST}?conversation=c1`);
    expect(opened(router).openId.value).toBe('c1');
    await router.push(`${LIST}?status=open`);
    expect(opened(router).openId.value).toBe('');
  });

  it('a screen kept under another one reads nothing from that one’s address', async () => {
    const { router } = await browserAt(`${LIST}?conversation=c1`);
    const conversation = opened(router);
    await router.push('/chat/conversations?conversation=w1');
    expect(conversation.openId.value).toBe('');
  });

  it('opening one adds a step to the history and keeps the list’s own state; another over it takes that step', async () => {
    const { router } = await browserAt(`${LIST}?status=open`);
    const push = vi.spyOn(router, 'push');
    const conversation = opened(router);
    conversation.open('c1');
    await settled();
    expect([push.mock.calls.length, query(router)]).toEqual([1, { status: 'open', conversation: 'c1' }]);
    conversation.open('c2');
    await settled();
    expect([push.mock.calls.length, query(router)]).toEqual([1, { status: 'open', conversation: 'c2' }]);
  });

  it('closing it goes back to the list behind it; opened from a link, puts the list in its place', async () => {
    const behind = await browserAt(`${LIST}?status=open`, `${LIST}?status=open&conversation=c1`);
    opened(behind.router).close();
    await settled();
    expect(behind.back).toHaveBeenCalledTimes(1);
    const linked = await browserAt('/home', `${LIST}?status=open&conversation=c1`);
    opened(linked.router).close();
    await settled();
    expect([linked.back.mock.calls.length, query(linked.router)]).toEqual([0, { status: 'open' }]);
  });

  it('closing with none open does nothing', async () => {
    const { router, back } = await browserAt(LIST);
    const replace = vi.spyOn(router, 'replace');
    opened(router).close();
    await settled();
    expect([back.mock.calls.length, replace.mock.calls.length]).toEqual([0, 0]);
  });
});
