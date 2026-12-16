// Blocking a visitor from their conversation (CHAT-F22): blocking asks first, saying what it does, and blocks only on a
// yes; unblocking does it at once; while one goes it is pending, and a refusal is said in the server's words until the
// next try.
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountTeam, settle } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow } from '../__tests__/team';
import { useBlocking } from './useBlocking';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

const BLOCK = '/api/chat/conversations/block';
const UNBLOCK = '/api/chat/conversations/unblock';
const REFUSED = { error: { code: 'internal_error', message: 'The chat is not reachable.' } };

async function setup(locale: 'en' | 'es' = 'en') {
  mocks.confirm.mockReset();
  let blocking!: ReturnType<typeof useBlocking>;
  const Host = defineComponent({
    setup() {
      blocking = useBlocking(CONVERSATION);
      return () => h('div');
    },
  });
  const s = await mountTeam(Host, { locale });
  s.answerBy({ [BLOCK]: [200, conversationRow({ blocked: true })], [UNBLOCK]: [200, conversationRow()] });
  return { ...s, blocking };
}

const posted = (s: Awaited<ReturnType<typeof setup>>, path: string) => s.sent().filter((call) => call.path === path);

describe('useBlocking', () => {
  it('asks first what blocking does, and blocks on a yes', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(true);
    await s.blocking.block();
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Block this visitor?',
      message: 'Neither this conversation nor anybody who gives its email will be able to write in the chat. You can unblock it from this same conversation.',
      tone: 'danger',
      confirmLabel: 'Block',
    });
    expect(posted(s, BLOCK).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION }]);
  });

  it('blocks nothing when the person says no', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(false);
    await s.blocking.block();
    expect(posted(s, BLOCK)).toEqual([]);
  });

  it('unblocks at once, without asking', async () => {
    const s = await setup();
    await s.blocking.unblock();
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(posted(s, UNBLOCK).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION }]);
  });

  it('is pending while it goes', async () => {
    const s = await setup();
    let answer: (value: Response) => void = () => undefined;
    s.answerBy({ [UNBLOCK]: () => new Promise<Response>((resolve) => (answer = resolve)) });
    const going = s.blocking.unblock();
    await settle();
    expect(s.blocking.pending.value).toBe(true);
    answer(new Response(JSON.stringify(conversationRow()), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await going;
    expect(s.blocking.pending.value).toBe(false);
  });

  it('says a refusal in the server’s words, until the next try', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(true);
    s.answerBy({ [BLOCK]: [503, REFUSED] });
    await s.blocking.block();
    expect(s.blocking.error.value?.message).toBe('The chat is not reachable.');
    s.answerBy({ [UNBLOCK]: [200, conversationRow()] });
    await s.blocking.unblock();
    expect(s.blocking.error.value).toBeNull();
  });

  it('asks in Spanish', async () => {
    const s = await setup('es');
    mocks.confirm.mockResolvedValue(false);
    await s.blocking.block();
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: '¿Bloquear a este visitante?',
      message: 'Ni esta conversación ni nadie que dé su correo podrá escribir en el chat. Puedes desbloquearlo desde esta misma conversación.',
      tone: 'danger',
      confirmLabel: 'Bloquear',
    });
  });
});
