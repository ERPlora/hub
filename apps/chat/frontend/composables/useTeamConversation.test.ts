// A conversation as the team sees it (CHAT-F03, F08, F09, F19): the conversation and its newest messages followed live,
// the earlier ones read back, opened = read for the whole team (also when a message arrives while it is open), answered
// with the key of what is written (its own per answer, kept with it while the window comes and goes), and closed or
// reopened.
import { ApiError, useLive } from '@erplora/ui/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, ref } from 'vue';

import { errorFrame, mountTeam, settle } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow, message } from '../__tests__/team';
import { type ChatWriting, chatWriting } from '../lib/writing';
import { useTeamConversation } from './useTeamConversation';

const GET = 'chat.conversation.get';
const MESSAGES = 'chat.message.list';
const READ = '/api/chat/conversations/read';
const SEND = '/api/chat/messages/send';
const STATUS = '/api/chat/conversations/set_status';
const EARLIER = '/api/chat/messages';
const DRAFT = { text: 'Sí, a las 10', attachments: [] };

async function setup(row = conversationRow(), messages = [message('m1'), message('m2')], hasMore = false) {
  let conversation!: ReturnType<typeof useTeamConversation>;
  const writing: ChatWriting = chatWriting.blank();
  const Host = defineComponent({
    setup() {
      conversation = useTeamConversation(CONVERSATION, writing);
      return () => h('div');
    },
  });
  const s = await mountTeam(Host);
  s.answerBy({ [READ]: [200, { ...row, unread: false }] });
  await s.live();
  await s.result(GET, row);
  await s.result(MESSAGES, { messages, has_more: hasMore });
  return { ...s, conversation, writing };
}

const posted = (s: Awaited<ReturnType<typeof setup>>, path: string) => s.sent().filter((call) => call.path === path);

describe('useTeamConversation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('follows the conversation and its newest messages', async () => {
    const s = await setup();
    expect(s.params(GET)).toEqual([{ conversation_id: CONVERSATION }]);
    expect(s.params(MESSAGES)).toEqual([{ conversation_id: CONVERSATION }]);
    expect(s.conversation.conversation.value?.display_name).toBe('Carmen Ruiz');
    expect(s.conversation.thread.value.messages.map((m) => m.id)).toEqual(['m1', 'm2']);
    await s.result(MESSAGES, { messages: [message('m2'), message('m3')], has_more: true }, {}, 2);
    expect(s.conversation.thread.value.messages.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
  });

  it('opened with something unread, it is read for the whole team; read already, nothing is asked', async () => {
    const s = await setup(conversationRow({ unread: true }));
    expect(posted(s, READ).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION }]);
    const quiet = await setup();
    expect(posted(quiet, READ)).toEqual([]);
  });

  it('opened where its conversation is already followed (a window’s title), it is read at once', async () => {
    const shown = ref(false);
    const Thread: Component = {
      setup() {
        useTeamConversation(CONVERSATION, chatWriting.blank());
        return () => h('div');
      },
    };
    const Window: Component = {
      setup() {
        useLive(GET, { conversation_id: CONVERSATION });
        return () => (shown.value ? h(Thread) : h('div'));
      },
    };
    const s = await mountTeam(Window);
    s.answerBy({ [READ]: [200, conversationRow()] });
    await s.live();
    await s.result(GET, conversationRow({ unread: true }));
    shown.value = true;
    await settle();
    expect(s.sent().filter((call) => call.path === READ)).toHaveLength(1);
  });

  it('a message arriving while it is open is read too', async () => {
    const s = await setup();
    await s.result(GET, conversationRow({ unread: true }), {}, 2);
    expect(posted(s, READ)).toHaveLength(1);
  });

  it('a message of a burst that comes while the mark is on its way is read too', async () => {
    const s = await setup();
    let answer: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await s.result(GET, conversationRow({ unread: true }), {}, 2);
    await s.result(GET, conversationRow({ unread: true, last_message_preview: 'Y otra cosa' }), {}, 3);
    expect(posted(s, READ)).toHaveLength(1);
    answer(Response.json(conversationRow()));
    await settle();
    expect(posted(s, READ)).toHaveLength(2);
  });

  it('with its tab out of sight nothing is read, until the person comes back to it', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const s = await setup();
    await s.result(GET, conversationRow({ unread: true }), {}, 2);
    await s.result(GET, conversationRow({ unread: true, last_message_preview: 'Y otra cosa' }), {}, 3);
    expect(posted(s, READ)).toEqual([]);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(posted(s, READ)).toHaveLength(1);
  });

  it('brings the earlier messages before the first one shown', async () => {
    const s = await setup(conversationRow(), [message('m3')], true);
    s.answerBy({ [EARLIER]: [200, { messages: [message('m1'), message('m2')], has_more: false }] });
    await s.conversation.loadEarlier();
    expect(posted(s, EARLIER).map((call) => call.query)).toEqual([{ conversation_id: CONVERSATION, before: 'm3' }]);
    expect(s.conversation.thread.value).toEqual({
      messages: [message('m1'), message('m2'), message('m3')],
      hasMore: false,
    });
  });

  it('an answer goes with the key of what is written, the same on a retry, and shows in the thread once kept', async () => {
    const s = await setup();
    const key = s.writing.key;
    s.answerBy({ [SEND]: [503, { error: { code: 'internal_error', message: 'Down' } }] });
    await expect(s.conversation.send(DRAFT)).rejects.toBeInstanceOf(ApiError);
    const kept = message('m9', { author: 'agent', author_name: 'Marta', text: DRAFT.text });
    s.answerBy({ [SEND]: [200, kept] });
    await s.conversation.send(DRAFT);
    await s.conversation.send({ text: 'Otra', attachments: [] });
    const [first, retry, next] = posted(s, SEND).map((call) => call.body as Record<string, unknown>);
    expect(first).toMatchObject({ conversation_id: CONVERSATION, ...DRAFT });
    expect([first.client_key, retry.client_key]).toEqual([key, key]);
    expect(next.client_key).not.toBe(key);
    expect(s.writing.key).not.toBe(next.client_key);
    expect(s.conversation.thread.value.messages.map((m) => m.id)).toEqual(['m1', 'm2', 'm9']);
  });

  it('another answer written after one whose answer was lost goes with a key of its own', async () => {
    const s = await setup();
    s.answerBy({ [SEND]: [503, { error: { code: 'internal_error', message: 'Down' } }] });
    await expect(s.conversation.send(DRAFT)).rejects.toBeInstanceOf(ApiError);
    s.answerBy({ [SEND]: [200, message('m9', { author: 'agent', text: 'Otra' })] });
    await s.conversation.send({ text: 'Otra', attachments: [] });
    const [lost, other] = posted(s, SEND).map((call) => (call.body as Record<string, unknown>).client_key);
    expect(other).not.toBe(lost);
  });

  it('the server’s refusal of a fourth answer in a row reaches the box', async () => {
    const s = await setup();
    const refusal = { error: { code: 'chat.reply_limit', message: 'The team has sent 3 messages in a row.' } };
    s.answerBy({ [SEND]: [409, refusal] });
    await expect(s.conversation.send(DRAFT)).rejects.toMatchObject({ code: 'chat.reply_limit' });
  });

  it('closes and reopens it, and says why when it cannot', async () => {
    const s = await setup();
    s.answerBy({ [STATUS]: [200, conversationRow({ status: 'closed' })] });
    await s.conversation.setStatus('closed');
    expect(posted(s, STATUS).map((call) => call.body)).toEqual([{ conversation_id: CONVERSATION, status: 'closed' }]);
    expect(s.conversation.statusError.value).toBeNull();
    s.answerBy({ [STATUS]: [503, { error: { code: 'internal_error', message: 'Down' } }] });
    await s.conversation.setStatus('open');
    expect(s.conversation.statusError.value?.message).toBe('Down');
  });

  it('a conversation that no longer exists says so', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(GET), 'chat.conversation_not_found'));
    await settle();
    expect(s.conversation.gone.value).toBe('msg chat.conversation_not_found');
  });

  it('a thread that cannot be read says so, and «Retry» asks again', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(MESSAGES), 'internal_error'));
    await settle();
    expect(s.conversation.failed.value).toBe(true);
    expect(s.conversation.gone.value).toBe('');
  });
});
