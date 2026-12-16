// The conversation open over the list lives in the address (`?conversation=<id>`), so the bell, the device's notice and
// the team's email open it. Opening it is a step of the history that Back undoes; closing it with its own button goes
// back to the list, or puts the list in its place when the entry behind is not that list.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { createRouter, createWebHistory, type Router } from 'vue-router';

import { useOpenConversation } from './useOpenConversation';

const blank = { template: '<div />' };

/** The browser's own history with these entries, the last one on view; Back is held, so a test reads whether it was
 *  asked for. */
async function browserAt(...addresses: string[]): Promise<{ router: Router; back: MockInstance }> {
  window.history.replaceState(null, '', '/');
  const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:any(.*)*', component: blank }] });
  for (const address of addresses) await router.push(address);
  await router.isReady();
  return { router, back: vi.spyOn(router, 'back').mockImplementation(() => undefined) };
}

function opened(router: Router) {
  let got!: ReturnType<typeof useOpenConversation>;
  mount(defineComponent({ setup: () => ((got = useOpenConversation()), () => h('div')) }), { global: { plugins: [router] } });
  return got;
}

const query = (router: Router) => ({ ...router.currentRoute.value.query });
const settle = async () => {
  for (let i = 0; i < 3; i += 1) await nextTick();
  await new Promise((resolve) => setTimeout(resolve));
};

afterEach(() => vi.restoreAllMocks());

describe('useOpenConversation', () => {
  it('reads the conversation of the address, and none without one', async () => {
    const { router } = await browserAt('/chat/conversations?conversation=c1');
    expect(opened(router).openId.value).toBe('c1');
    await router.push('/chat/conversations?search=ana');
    expect(opened(router).openId.value).toBe('');
  });

  it('a screen kept under another one (Ionic keeps it mounted) reads no conversation from that one’s address', async () => {
    const { router } = await browserAt('/chat/conversations?conversation=c1');
    const conversation = opened(router);
    await router.push('/whatsapp_inbox/inbox?conversation=w1');
    expect(conversation.openId.value).toBe('');
  });

  it('opening one adds a step to the history and keeps the list’s own state', async () => {
    const { router } = await browserAt('/chat/conversations?search=ana');
    const push = vi.spyOn(router, 'push');
    opened(router).open('c1');
    await settle();
    expect(push).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ search: 'ana', conversation: 'c1' });
  });

  it('another one over the open one takes its place in the history', async () => {
    const { router } = await browserAt('/chat/conversations', '/chat/conversations?conversation=c1');
    const push = vi.spyOn(router, 'push');
    opened(router).open('c2');
    await settle();
    expect(push).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ conversation: 'c2' });
  });

  it('closing it goes back to the list behind it, also after a reload', async () => {
    const { router, back } = await browserAt('/chat/conversations?search=ana', '/chat/conversations?search=ana&conversation=c1');
    const replace = vi.spyOn(router, 'replace');
    opened(router).close();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it('opened from a link on another screen, closing puts the list in its place', async () => {
    const { router, back } = await browserAt('/home', '/chat/conversations?search=ana&conversation=c1');
    opened(router).close();
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ search: 'ana' });
  });

  it('closing with none open does nothing', async () => {
    const { router, back } = await browserAt('/chat/conversations');
    const replace = vi.spyOn(router, 'replace');
    opened(router).close();
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
