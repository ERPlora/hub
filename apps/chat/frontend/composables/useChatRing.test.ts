// The ring of every open Hub of the team when a customer writes (CHAT-F14): the newest unread message of the chat,
// followed live, rings the common chime once each time a later one arrives. The first answer only learns where things
// stand: opening the Hub never rings for what was already there, nor coming back online for what came meanwhile. A
// conversation read (an older one on top now) rings nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { BYE, flush, HELLO, mountTeam } from '../__tests__/mount-chat';
import { useChatRing } from './useChatRing';

const play = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/shell', async (original) => ({
  ...(await original<object>()),
  Chime: class {
    play = play;
  },
}));

const NOTICES = 'chat.conversation.notices';
const notice = (at: string, id = 'c1') => ({ rows: [{ id, at, display_name: 'Carmen Ruiz', last_message_preview: 'Hola' }] });
const NONE = { rows: [] };

async function setup() {
  const Host = defineComponent({
    setup() {
      useChatRing();
      return () => h('div');
    },
  });
  const s = await mountTeam(Host);
  await s.live();
  let rev = 0;
  const say = (data: unknown) => s.result(NOTICES, data, {}, (rev += 1));
  return { ...s, say };
}

beforeEach(() => play.mockReset());

describe('useChatRing', () => {
  it('follows the newest unread message of a customer', async () => {
    const s = await setup();
    expect(s.params(NOTICES)).toEqual([{ limit: 1 }]);
  });

  it('the first answer only learns; each later message rings once', async () => {
    const s = await setup();
    await s.say(notice('2030-03-12T09:00:00Z'));
    expect(play).not.toHaveBeenCalled();
    await s.say(notice('2030-03-12T09:05:00Z', 'c2'));
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith({ tone: 'chime', volume: 70 });
    await s.say(notice('2030-03-12T09:05:00Z', 'c2'));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('nothing unread at first, then a message: it rings', async () => {
    const s = await setup();
    await s.say(NONE);
    await s.say(notice('2030-03-12T09:00:00Z'));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('what came while the Hub was offline does not ring when it is back; the next message does', async () => {
    const s = await setup();
    await s.say(notice('2030-03-12T09:00:00Z'));
    s.net.lastStream().push(BYE);
    await flush();
    await s.clock.advance(60_000);
    const again = s.net.lastStream();
    again.push(HELLO);
    await flush();
    await s.resultOn(again, NOTICES, notice('2030-03-12T09:20:00Z'), 5);
    expect(play).not.toHaveBeenCalled();
    await s.resultOn(again, NOTICES, notice('2030-03-12T09:30:00Z'), 6);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('a conversation read leaves an older one on top, or none: nothing rings, and a newer one later does', async () => {
    const s = await setup();
    await s.say(notice('2030-03-12T09:05:00Z', 'c2'));
    await s.say(notice('2030-03-12T09:00:00Z'));
    await s.say(NONE);
    expect(play).not.toHaveBeenCalled();
    await s.say(notice('2030-03-12T09:04:00Z'));
    expect(play).not.toHaveBeenCalled();
    await s.say(notice('2030-03-12T09:10:00Z'));
    expect(play).toHaveBeenCalledTimes(1);
  });
});
