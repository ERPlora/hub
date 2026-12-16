// ChatEntry: the chat's piece that runs on every screen of a signed-in person (a background route of routes.ts). With
// Chat on in the business and the permission to answer it, the Hub rings when a customer writes (CHAT-F14), and it holds
// the topbar's chat window (CHAT-F14, CHAT-F21), closed until the address of the screen in view opens it; without
// either, it follows nothing and holds no window. It paints nothing else of its own.
import { describe, expect, it } from 'vitest';

import { flush, mountTeam, TEAM } from '../__tests__/mount-chat';
import ChatBarWindow from './ChatBarWindow.vue';
import ChatEntry from './ChatEntry.vue';

const NOTICES = 'chat.conversation.notices';

async function setup(session = TEAM) {
  const s = await mountTeam(ChatEntry, { session });
  await s.clock.advance(150);
  await flush();
  return s;
}

describe('ChatEntry', () => {
  it('with Chat on and the permission to answer it, follows the customers’ newest message to ring', async () => {
    const s = await setup();
    expect(s.params(NOTICES)).toEqual([{ limit: 1 }]);
  });

  it('without the permission, or with Chat off, follows nothing', async () => {
    expect((await setup({ ...TEAM, permissions: [] })).params(NOTICES)).toEqual([]);
    expect((await setup({ ...TEAM, apps: [{ label: 'chat', state: 'off' }] })).params(NOTICES)).toEqual([]);
    expect((await setup({ ...TEAM, apps: [] })).params(NOTICES)).toEqual([]);
  });

  it('holds the topbar’s chat window while Chat is on and the person may answer it', async () => {
    expect((await setup()).wrapper.findComponent(ChatBarWindow).exists()).toBe(true);
    expect((await setup({ ...TEAM, permissions: [] })).wrapper.findComponent(ChatBarWindow).exists()).toBe(false);
    expect((await setup({ ...TEAM, apps: [] })).wrapper.findComponent(ChatBarWindow).exists()).toBe(false);
  });

  it('paints nothing', async () => {
    const s = await setup();
    expect(s.wrapper.text()).toBe('');
    expect(s.find('chat-entry').attributes('hidden')).toBeDefined();
  });
});
