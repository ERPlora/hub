// An email moved to a new conversation (EMAIL_INBOX-F33): the page opens the new conversation and says so, with «Undo»,
// which puts the email back where it was and opens that conversation again; a refusal is said.
import { toast, toastError } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import { useMovedNotice } from './useMovedNotice';

const MOVED = { id: 'm2', conversation_id: 'c9', from_conversation_id: 'c1' };

async function setup(answer: [number, unknown] = [200, { ...MOVED, conversation_id: 'c1', from_conversation_id: 'c9' }]) {
  const open = vi.fn();
  let moved: ReturnType<typeof useMovedNotice> | undefined;
  const Host = defineComponent({
    setup() {
      moved = useMovedNotice(open);
      return () => h('div');
    },
  });
  const m = await mountInbox(Host, { locale: 'es', api: () => Response.json(answer[1], { status: answer[0] }) });
  vi.mocked(toast).mockClear();
  moved!(MOVED);
  return { ...m, open, action: () => vi.mocked(toast).mock.calls.at(-1)![0].action! };
}

describe('useMovedNotice', () => {
  it('opens the new conversation and says it moved, with «Undo»', async () => {
    const s = await setup();
    expect(s.open.mock.calls).toEqual([['c9']]);
    expect(vi.mocked(toast).mock.calls[0][0]).toMatchObject({ message: 'Movido a una conversación nueva', tone: 'success', duration: 10_000 });
    expect(s.action().label).toBe('Deshacer');
  });

  it('puts the email back with «Undo» and opens where it was', async () => {
    const s = await setup();
    s.action().run();
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/email_inbox/messages/move-back', { id: 'm2', conversation_id: 'c1' }],
    ]);
    expect(s.open.mock.calls.at(-1)).toEqual(['c1']);
  });

  it('says why «Undo» did not put it back', async () => {
    const s = await setup([404, { error: { code: 'email_inbox.no_access', message: 'No tienes acceso a esta cuenta de correo.' } }]);
    s.action().run();
    await flush();
    expect(vi.mocked(toastError).mock.calls.at(-1)).toEqual(['No tienes acceso a esta cuenta de correo.']);
  });
});
