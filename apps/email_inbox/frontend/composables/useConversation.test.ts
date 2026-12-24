// What a conversation's window follows and does (EMAIL_INBOX-F07, F09, F12, F18): the conversation, live; its emails 50
// at a time (newest first, as the server gives them), «View earlier» follows 50 more; its notes; opening it leaves it
// read, and so does an email arriving while it is open; each change it asks for says its refusal, and «No access»
// when the account is not the person's.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { conversation, errorFrame, flush, mountInbox } from '../__tests__/mount-inbox';
import { useConversation } from './useConversation';

let captured: ReturnType<typeof useConversation> | undefined;

const Host = defineComponent({
  setup() {
    captured = useConversation(() => 'c1');
    return () => h('div');
  },
});

async function setup(answer: [number, unknown] = [200, conversation()]) {
  const m = await mountInbox(Host, { api: () => Response.json(answer[1], { status: answer[0] }) });
  await m.live();
  return { ...m, it: captured! };
}

describe('useConversation', () => {
  it('follows the conversation, its first 50 emails and its notes', async () => {
    const s = await setup();
    expect(s.params('email_inbox.conversation.detail')).toEqual([{ id: 'c1' }]);
    expect(s.params('email_inbox.message.list')).toEqual([{ id: 'c1', limit: 50, offset: 0 }]);
    expect(s.params('email_inbox.note.list')).toEqual([{ id: 'c1', limit: 100 }]);
  });

  it('follows 50 earlier emails more while there are more', async () => {
    const s = await setup();
    await s.result('email_inbox.message.list', { rows: [], total: 80, limit: 50, offset: 0 });
    expect(s.it.hasMore.value).toBe(true);
    s.it.earlier();
    await s.reopen();
    expect(s.params('email_inbox.message.list').map((p) => p.offset)).toEqual([0, 50]);
  });

  it('leaves it read when it opens with unread emails', async () => {
    const s = await setup();
    await s.result('email_inbox.conversation.detail', conversation({ unread_count: 2 }));
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/conversations/read', { id: 'c1' }]]);
  });

  it('an email that comes while the mark is on its way is left read too', async () => {
    const s = await setup();
    let answer: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await s.result('email_inbox.conversation.detail', conversation({ unread_count: 1 }));
    await s.result('email_inbox.conversation.detail', conversation({ unread_count: 2 }), {}, 2);
    expect(s.sent()).toHaveLength(1);
    answer(Response.json(conversation()));
    await flush();
    expect(s.sent().map((call) => call.path)).toEqual(['/api/email_inbox/conversations/read', '/api/email_inbox/conversations/read']);
  });

  it('says «No access» when the account is not the person’s', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId('email_inbox.conversation.detail'), 'email_inbox.no_access'));
    await flush();
    expect(s.it.noAccess.value).toBe(true);
  });

  it('runs a change and keeps its refusal to say it', async () => {
    const s = await setup([409, { error: { code: 'email_inbox.conflict', message: 'Ana already has it.' } }]);
    await s.it.act('email_inbox.conversation.move', { view: 'other', always: false });
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/email_inbox/conversations/move', body: { id: 'c1', view: 'other', always: false } });
    expect(s.it.actionError.value?.message).toBe('Ana already has it.');
  });
});
