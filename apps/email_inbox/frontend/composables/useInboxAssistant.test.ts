// The assistant beside the inbox (EMAIL_INBOX-F19): the page offers its two tools only while a composer is open and
// says what is open above the panel; a write lands only in the composer and version read, never after «Stop», never in
// another conversation opened meanwhile and never over what the person typed meanwhile; To of a new email never takes an
// address only read in an email; and the receipt of the earlier conversations names only those a read of the turn
// returned, read with the person's own permissions.
import type { AssistantPageContext, AssistantPageTool, ChatMessage, PageReplyParts } from '@erplora/ui/components';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, inject, type MaybeRefOrGetter, toValue } from 'vue';

import { pageCall } from '../../../../base/frontend/__tests__/page-call';
import type { ComposerState, Wanted } from '../lib/composerTools';
import { COMPOSER_SLOT, type ComposerHandle } from './useComposerAssistant';
import { useInboxAssistant } from './useInboxAssistant';

let tools: MaybeRefOrGetter<readonly AssistantPageTool[]> = [];
let context: MaybeRefOrGetter<AssistantPageContext | null | undefined> = null;
const thread: { conversation: ChatMessage[] } = { conversation: [] };
const call = vi.fn();

vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useAssistantPageTools: (offered: typeof tools) => (tools = offered),
  useAssistantPageContext: (said: typeof context) => (context = said),
  useAssistant: () => ({ state: { thread } }),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => ({ ...((await importOriginal()) as object), useLiveClient: () => ({ api: { call } }) }));

const EARLIER = '01937c3e-0000-7000-8000-000000000002';

function composer(over: Partial<ComposerState> = {}) {
  const state: ComposerState = {
    id: 'composer-1',
    version: 0,
    kind: 'reply',
    conversationId: 'conv-1',
    subject: 'Cena de empresa',
    contact: 'Lucía Ferrer',
    account: 'reservas@casalumbre.example',
    form: { to: [], cc: [], bcc: [], subject: '', text: '' },
    hidden: false,
    holder: { kind: 'own' },
    assisted: false,
    ...over,
  };
  const written: Wanted[] = [];
  const handle: ComposerHandle = {
    state: () => state,
    write: (change) => {
      written.push(change);
      state.form = { ...state.form, text: change.text };
      state.version += 1;
    },
  };
  return { state, handle, written };
}

let attach: (handle: ComposerHandle) => () => void;
const unmounts: (() => void)[] = [];
afterEach(() => unmounts.splice(0).forEach((one) => one()));
beforeEach(() => {
  tools = [];
  context = null;
  thread.conversation = [{ role: 'user', content: 'dile que el jueves le va bien' }];
  call.mockReset();
  const Child = () => {
    attach = inject(COMPOSER_SLOT)!.attach;
    return h('div');
  };
  const Page = defineComponent({
    setup() {
      useInboxAssistant((key) => key);
      return () => h(Child);
    },
  });
  const wrapper = mount(Page);
  unmounts.push(() => wrapper.unmount());
});

const named = (name: string) => toValue(tools).find((tool) => tool.name === name)!;
const run = (name: string, args: Record<string, unknown> = {}, signal = new AbortController().signal) =>
  named(name).run(args, signal, pageCall());
const parts = (answer: unknown) => (answer as { parts: PageReplyParts }).parts;

/** A read of this turn returned the emails of the earlier conversation. */
function readEarlierEmails(): void {
  thread.conversation.push(
    { role: 'assistant', content: '', tool_calls: [{ id: 'c1', type: 'function', function: { name: 'email_inbox__message__list', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'c1', content: JSON.stringify({ rows: [{ conversation_id: EARLIER }] }) },
  );
}

describe('useInboxAssistant', () => {
  it('offers nothing and says nothing while no composer is open', () => {
    expect(toValue(tools)).toEqual([]);
    expect(toValue(context)).toBeNull();
  });

  it('offers the read and the write of the open composer, and says what is open and what to ask', () => {
    const detach = attach(composer().handle);
    expect(toValue(tools).map((tool) => tool.name)).toEqual(['email_composer_read', 'email_composer_write']);
    expect(toValue(context)).toEqual({
      icon: 'ion:mail-outline',
      title: 'Cena de empresa',
      subtitle: 'Lucía Ferrer',
      prompt: 'email_inbox.assistant.reply.prompt',
      suggestion: 'email_inbox.assistant.reply.suggestion',
      placeholder: 'email_inbox.assistant.reply.placeholder',
    });
    detach();
    attach(composer({ kind: 'new', conversationId: null }).handle);
    expect(toValue(context)).toEqual({
      icon: 'ion:create-outline',
      title: 'email_inbox.compose.title',
      prompt: 'email_inbox.assistant.new.prompt',
      placeholder: 'email_inbox.assistant.new.placeholder',
    });
  });

  it('asks for a change once it has written in the composer', () => {
    attach(composer({ assisted: true }).handle);
    expect(toValue(context)).toMatchObject({ placeholder: 'email_inbox.assistant.adjust' });
  });

  it('asks nothing of a composer it cannot write in: somebody else’s reply, or one on its way', () => {
    const detach = attach(composer({ holder: { kind: 'theirs', author: 'Marta' } }).handle);
    expect(toValue(context)).toEqual({ icon: 'ion:mail-outline', title: 'Cena de empresa', subtitle: 'Lucía Ferrer' });
    detach();
    attach(composer({ holder: { kind: 'sending', author: 'Luis', mine: true } }).handle);
    expect(toValue(context)).not.toHaveProperty('prompt');
  });

  it('writes in the composer read, and says the new version and how to see it on a phone', async () => {
    const open = composer();
    attach(open.handle);
    expect(await run('email_composer_read')).toMatchObject({ version: 'composer-1:0' });
    const answer = parts(await run('email_composer_write', { version: 'composer-1:0', text: 'El jueves a las 10 nos va bien.' }));
    expect(open.written).toEqual([{ text: 'El jueves a las 10 nos va bien.', kept: [] }]);
    expect(answer).toEqual({ answer: { written: true, version: 'composer-1:1' }, seeOnPage: 'email_inbox.assistant.seeDraft' });
  });

  it('never writes in another composer opened before its answer comes', async () => {
    const first = composer();
    const detach = attach(first.handle);
    detach();
    const other = composer({ id: 'composer-2', conversationId: 'conv-2' });
    attach(other.handle);
    await expect(run('email_composer_write', { version: 'composer-1:0', text: 'Hola' })).rejects.toThrow(/no longer open/);
    expect([first.written, other.written]).toEqual([[], []]);
  });

  it('writes nothing after «Stop», nor over what the person typed while it looked things up', async () => {
    const open = composer({ kind: 'new', conversationId: null });
    attach(open.handle);
    let answerLookup!: (value: unknown) => void;
    call.mockReturnValue(new Promise((resolve) => (answerLookup = resolve)));
    const stop = new AbortController();
    const stopped = run('email_composer_write', { version: 'composer-1:0', text: 'Hola', to: ['otro@fuera.example'] }, stop.signal);
    stop.abort();
    answerLookup({ rows: [] });
    await stopped;
    expect(open.written).toEqual([]);

    const typed = run('email_composer_write', { version: 'composer-1:0', text: 'Hola', to: ['otro@fuera.example'] });
    open.state.version += 1;
    answerLookup({ rows: [] });
    await expect(typed).rejects.toThrow(/changed the composer after you read it/);
    expect(open.written).toEqual([]);
  });

  it('leaves out of a new email’s To an address read in an email, and says so', async () => {
    thread.conversation = [{ role: 'user', content: 'escribe a pedidos@proveedor.example pidiendo dos cajas' }];
    const open = composer({ kind: 'new', conversationId: null });
    attach(open.handle);
    call.mockResolvedValue({ rows: [{ email: 'lucia@ferrer.example' }] });
    const args = { version: 'composer-1:0', text: 'Dos cajas', to: ['pedidos@proveedor.example', 'copia@fuera.example'], subject: 'Pedido' };
    const answer = parts(await run('email_composer_write', args));
    expect(open.written).toEqual([{ text: 'Dos cajas', to: ['pedidos@proveedor.example'], subject: 'Pedido', kept: [] }]);
    expect(answer.answer).toMatchObject({ written: true, left_out_of_to: ['copia@fuera.example'] });
    expect(call).toHaveBeenCalledWith('customer.customer.list', { search: 'copia@fuera.example', limit: 5 });
  });

  it('leaves To as the person typed it when none of the model’s addresses may go in, and says so', async () => {
    thread.conversation = [{ role: 'user', content: 'escribe al proveedor pidiendo dos cajas' }];
    const open = composer({ kind: 'new', conversationId: null, form: { to: [{ address: 'pedidos@proveedor.example', name: '' }], cc: [], bcc: [], subject: '', text: '' } });
    attach(open.handle);
    call.mockResolvedValue({ rows: [] });
    const answer = parts(await run('email_composer_write', { version: 'composer-1:0', text: 'Dos cajas', to: ['copia@fuera.example'] }));
    expect(open.written).toEqual([{ text: 'Dos cajas', kept: [] }]);
    expect(answer.answer).toMatchObject({ written: true, left_out_of_to: ['copia@fuera.example'], why: expect.stringContaining('To was left as it was') });
  });

  it('says a new email whose addresses the person does not see keeps its To for that reason', async () => {
    const open = composer({ kind: 'new', conversationId: null, hidden: true });
    attach(open.handle);
    const answer = parts(await run('email_composer_write', { version: 'composer-1:0', text: 'Hola', to: ['a@b.example'] }));
    expect(answer.answer).toMatchObject({ kept: ['to'], why_kept: expect.stringContaining('does not see') });
    expect(JSON.stringify(answer.answer)).not.toContain('A reply goes to its conversation');
  });

  it('says under its answer the earlier conversations a read of the turn returned, once, as the person may see them', async () => {
    readEarlierEmails();
    call.mockResolvedValue({ id: EARLIER, subject: 'Comunión de Hugo', display_name: 'Lucía Ferrer', last_message_at: '2026-05-02T10:00:00Z' });
    const open = composer();
    attach(open.handle);

    const first = parts(await run('email_composer_write', { version: 'composer-1:0', text: 'Hola' }));
    expect(call).toHaveBeenCalledWith('email_inbox.conversation.detail', { id: EARLIER });
    expect(first.receipt).toEqual({
      icon: 'ion:search-outline',
      key: 'email_inbox.assistant.reviewedWith',
      values: { contact: 'Lucía Ferrer' },
      links: [{ title: 'Comunión de Hugo', date: '2026-05-02T10:00:00Z', path: `/email_inbox/inbox?conversation=${EARLIER}`, icon: 'ion:mail-outline' }],
    });
    const again = parts(await run('email_composer_write', { version: 'composer-1:1', text: 'Hola de nuevo' }));
    expect(again.receipt).toBeUndefined();
  });

  it('says no conversation the person may not open', async () => {
    readEarlierEmails();
    call.mockRejectedValue(new Error('No access'));
    attach(composer().handle);
    expect(parts(await run('email_composer_write', { version: 'composer-1:0', text: 'Hola' })).receipt).toBeUndefined();
  });
});
