import { provideUserMenu, type ShellUserMenu, useUserMenu } from '@erplora/ui/shell';
import { ApiError, type SubListener } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { hubUserMenu } from './user-menu';

function withHome(home: unknown): Document {
  const doc = document.implementation.createHTMLDocument('hub');
  const block = doc.createElement('script');
  block.id = 'hub-home';
  block.type = 'application/json';
  block.textContent = JSON.stringify(home);
  doc.body.append(block);
  return doc;
}

/** The tab's live stream: what each listener of `base.session.idle` hears, and how many asked for it. */
function fakeStream() {
  const listeners: SubListener[] = [];
  const stop = Object.assign(vi.fn(), { id: 'idle' });
  const subscribe = vi.fn((op: string, _params: unknown, listener: SubListener) => {
    if (op === 'base.session.idle') listeners.push(listener);
    return stop;
  });
  const answer = (switchUser: boolean) => {
    for (const listener of listeners) listener({ type: 'result', data: { idle_minutes: null, switch_user: switchUser }, rev: 1 });
  };
  const fail = () => {
    for (const listener of listeners) listener({ type: 'error', error: new ApiError(0, 'network_error', 'Network error') });
  };
  return { stream: { subscribe }, answer, fail, stop };
}

const ids = (menu: ShellUserMenu) => (menu.items ?? []).map((item) => item.id);
const signOut = vi.fn();
const TILL = { name: 'Bar A', plan_url: '', account_url: '', access: { credential: 'account', switch_user: false, idle_minutes: null } };

describe('hubUserMenu', () => {
  it('offers «Switch user» as soon as the open till offers it, and takes it away when it no longer does', () => {
    const { menu, follow } = hubUserMenu(withHome(TILL), signOut);
    const live = fakeStream();
    follow(live.stream);
    expect(ids(menu)).toEqual(['profile']);
    live.answer(true);
    expect(ids(menu)).toEqual(['profile', 'switch-user']);
    live.answer(false);
    expect(ids(menu)).toEqual(['profile']);
    expect(menu.logout).toBe(signOut);
  });

  it('puts «Switch user» right after «Profile», before the entries of erplora.com', () => {
    const home = { ...TILL, account_url: 'https://erplora.com/account' };
    const { menu, follow } = hubUserMenu(withHome(home), signOut);
    const live = fakeStream();
    follow(live.stream);
    live.answer(true);
    expect(ids(menu)).toEqual(['profile', 'switch-user', 'account', 'support', 'report']);
  });

  it('keeps the menu the till had when the read fails', () => {
    const { menu, follow } = hubUserMenu(withHome({ ...TILL, access: { ...TILL.access, switch_user: true } }), signOut);
    const live = fakeStream();
    follow(live.stream);
    live.fail();
    expect(ids(menu)).toEqual(['profile', 'switch-user']);
  });

  it('a page without a session in the hub asks the stream nothing', () => {
    const { follow } = hubUserMenu(withHome({ name: 'Bar A', plan_url: '', account_url: '' }), signOut);
    const live = fakeStream();
    follow(live.stream)();
    expect(live.stream.subscribe).not.toHaveBeenCalled();
  });

  it('stops following when told', () => {
    const { follow } = hubUserMenu(withHome(TILL), signOut);
    const live = fakeStream();
    follow(live.stream)();
    expect(live.stop).toHaveBeenCalledOnce();
  });

  // What the shell's user menu reads is what it was provided: the list it paints changes with the till, unreloaded.
  it("the shell's menu paints «Switch user» once the till offers it", async () => {
    const { menu, follow } = hubUserMenu(withHome(TILL), signOut);
    const Painted = defineComponent(() => {
      const provided = useUserMenu();
      return () => h('ul', (provided.items ?? []).map((item) => h('li', { 'data-testid': item.id })));
    });
    const wrapper = mount(Painted, { global: { plugins: [{ install: (app) => void provideUserMenu(menu, app) }] } });
    const live = fakeStream();
    follow(live.stream);
    live.answer(true);
    await nextTick();
    expect(wrapper.find('[data-testid="switch-user"]').exists()).toBe(true);
  });
});
