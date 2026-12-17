// The conversation or the new email open beside the list (EMAIL_INBOX-F09, F13): each has its own address
// (`?conversation=<id>`, `?compose=new` or a draft's id) over the list's; opening one is a step of the history, another over it takes
// its step, and closing it with its own button goes back, or puts the list's address in its place when the list is not
// behind it (a link, a reload with other filters).
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory, createRouter, createWebHistory, type Router } from 'vue-router';

import { paneOf, useInboxPane } from './useInboxPane';

const blank = { template: '<div />' };

async function routerAt(address: string): Promise<Router> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/email_inbox/inbox', component: blank },
      { path: '/customer/customers/:id', component: blank },
    ],
  });
  await router.push(address);
  await router.isReady();
  return router;
}

/** The browser's own history with these entries, the last one on view, as after a reload there; Back is held. */
async function browserAt(...addresses: string[]): Promise<{ router: Router; back: MockInstance }> {
  window.history.replaceState(null, '', '/');
  const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:any(.*)*', component: blank }] });
  for (const address of addresses) await router.push(address);
  await router.isReady();
  return { router, back: vi.spyOn(router, 'back').mockImplementation(() => undefined) };
}

function inbox(router: Router) {
  let pane!: ReturnType<typeof useInboxPane>;
  const Host = defineComponent({
    setup() {
      pane = useInboxPane();
      return () => h('div');
    },
  });
  mount(Host, { global: { plugins: [router] } });
  return pane;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const query = (router: Router) => ({ ...router.currentRoute.value.query });

afterEach(() => vi.restoreAllMocks());

describe('paneOf', () => {
  it('reads the conversation or the new email of the address, the new email first', () => {
    expect(paneOf({})).toBeNull();
    expect(paneOf({ conversation: 'c1', view: 'other' })).toEqual({ kind: 'conversation', id: 'c1' });
    expect(paneOf({ conversation: '' })).toBeNull();
    expect(paneOf({ compose: 'new' })).toEqual({ kind: 'compose', id: null });
    expect(paneOf({ compose: 'new', conversation: 'c1' })).toEqual({ kind: 'compose', id: null });
    expect(paneOf({ compose: '019b2c3d-0000-7000-8000-0000000000d1' })).toEqual({ kind: 'compose', id: '019b2c3d-0000-7000-8000-0000000000d1' });
    expect(paneOf({ compose: 'old' })).toBeNull();
  });
});

describe('useInboxPane', () => {
  it('follows the address: a link opens what it names', async () => {
    const pane = inbox(await routerAt('/email_inbox/inbox?assigned=me&conversation=c7'));
    expect(pane.pane.value).toEqual({ kind: 'conversation', id: 'c7' });
  });

  it('keeps what is open while another screen is on view over the inbox, as Ionic keeps the inbox under it', async () => {
    const router = await routerAt('/email_inbox/inbox?conversation=c7');
    const pane = inbox(router);
    await router.push('/customer/customers/k1');
    await settle();
    expect(pane.pane.value).toEqual({ kind: 'conversation', id: 'c7' });
    router.back();
    await settle();
    expect(pane.pane.value).toEqual({ kind: 'conversation', id: 'c7' });
  });

  it('opening a conversation adds a step to the history, over the list’s own state', async () => {
    const router = await routerAt('/email_inbox/inbox?view=other&assigned=me');
    const push = vi.spyOn(router, 'push');
    const pane = inbox(router);
    await pane.openConversation('c1');
    expect(push).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ view: 'other', assigned: 'me', conversation: 'c1' });
  });

  it('another conversation, or the new email, over an open one takes its step', async () => {
    const router = await routerAt('/email_inbox/inbox?view=other');
    const pane = inbox(router);
    await pane.openConversation('c1');
    const push = vi.spyOn(router, 'push');
    const replace = vi.spyOn(router, 'replace');
    await pane.openConversation('c2');
    expect(query(router)).toEqual({ view: 'other', conversation: 'c2' });
    await pane.compose();
    expect(query(router)).toEqual({ view: 'other', compose: 'new' });
    await pane.compose('019b2c3d-0000-7000-8000-0000000000d1');
    expect(query(router)).toEqual({ view: 'other', compose: '019b2c3d-0000-7000-8000-0000000000d1' });
    await pane.openConversation('c9');
    expect(query(router)).toEqual({ view: 'other', conversation: 'c9' });
    expect([push.mock.calls.length, replace.mock.calls.length]).toEqual([0, 4]);
  });

  it('opens what it is asked from another screen of the Hub in the inbox, not over that screen', async () => {
    const router = await routerAt('/email_inbox/inbox');
    const pane = inbox(router);
    await router.push('/customer/customers?search=ana');
    await pane.openConversation('c1');
    expect([router.currentRoute.value.path, query(router)]).toEqual(['/email_inbox/inbox', { conversation: 'c1' }]);
  });

  it('closed with its own button, it goes back in the history instead of adding a step', async () => {
    const router = await routerAt('/email_inbox/inbox?view=other');
    const pane = inbox(router);
    await pane.compose();
    const back = vi.spyOn(router, 'back');
    await pane.close();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(query(router)).toEqual({ view: 'other' });
  });

  it('opened from a link with no list behind it, closing puts the list’s address in its place', async () => {
    const router = await routerAt('/email_inbox/inbox?assigned=me&conversation=c7');
    const back = vi.spyOn(router, 'back');
    const pane = inbox(router);
    await pane.close();
    expect(back).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ assigned: 'me' });
  });

  it('reloaded with the conversation open over its list, closing goes back to the list instead of repeating it', async () => {
    const { router, back } = await browserAt('/email_inbox/inbox?view=other', '/email_inbox/inbox?view=other&conversation=c7');
    const replace = vi.spyOn(router, 'replace');
    const pane = inbox(router);
    await pane.close();
    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it('with the list behind filtered otherwise, closing keeps the filters chosen since', async () => {
    const { router, back } = await browserAt('/email_inbox/inbox?view=other', '/email_inbox/inbox?view=important&conversation=c7');
    const pane = inbox(router);
    await pane.close();
    expect(back).not.toHaveBeenCalled();
    expect(query(router)).toEqual({ view: 'important' });
  });
});
