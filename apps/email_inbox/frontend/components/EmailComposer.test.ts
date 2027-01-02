// The composer of a reply and of a new email (EMAIL_INBOX-F12, F13, F17, F24, F25): the library's InboxComposer with the
// email's fields, its draft saved by itself and said, somebody else's draft read with «Take the draft», a draft changed
// elsewhere said with «Load the latest», discarding asked first, the internal note, «Send», whose answer the page
// takes for «Undo», and «Send later» beside it (EMAIL_INBOX-F28); a refusal keeps what is written with its reason.
import { InboxComposer, InboxDraftLine, SendLaterButton } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { account, click, flush, message, mountInbox, prop, words } from '../__tests__/mount-inbox';
import { mountReply } from '../__tests__/mount-reply';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { COMPOSER_SLOT, type ComposerHandle } from '../composables/useComposerAssistant';
import EmailComposer from './EmailComposer.vue';
import EmailFields from './EmailFields.vue';
import SendingLine from './SendingLine.vue';
import { draftOut, LUCIA } from '../__tests__/draft-out';

const confirm = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@erplora/ui/components', async (original) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(original, confirm),
);

const SENT = { id: 'd1', conversation_id: 'c1', account_id: 'a1', send_at: '2026-12-03T12:00:10Z' };

const draft = draftOut;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
  confirm.mockClear();
});

afterEach(() => vi.useRealTimers());

describe('EmailComposer: a reply', () => {
  it('waits for its conversation’s draft before it can be written in', async () => {
    const m = await mountInbox(EmailComposer, {
      props: { target: { conversationId: 'c1' }, address: 'citas@salon.example', zone: 'Europe/Madrid', testid: 'reply' },
    });
    await m.live();
    expect(m.wrapper.findComponent(InboxComposer).exists()).toBe(false);
    await m.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] });
    expect(m.wrapper.findComponent(InboxComposer).exists()).toBe(true);
  });

  it('is folded on an empty conversation, with Reply and the internal note as its ways', async () => {
    const m = await mountReply();
    expect(prop(m.composer(), 'open')).toBe(false);
    expect(m.find('reply-invite').text()).toBe('Write a reply…');
    expect(prop<{ value: string; note?: boolean }[]>(m.composer(), 'modes').map((mode) => [mode.value, mode.note ?? false])).toEqual([
      ['reply', false],
      ['replyAll', false],
      ['forward', false],
      ['note', true],
    ]);
  });

  it('folded in Spanish, invites with one short word, which fits beside its three icons on a phone', async () => {
    const props = { target: { conversationId: 'c1' }, zone: 'Europe/Madrid', testid: 'reply' };
    const m = await mountInbox(EmailComposer, { locale: 'es', props });
    await m.live();
    await m.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] });
    expect(m.find('reply-invite').text()).toBe('Responder…');
  });

  it('opens on the person’s own draft, with its fields and when it was saved', async () => {
    const m = await mountReply(draft());
    expect([prop(m.composer(), 'open'), prop(m.composer(), 'modelValue'), prop(m.composer(), 'draftState')]).toEqual([true, 'Hola', 'saved']);
    expect(prop(m.composer(), 'savedTime')).toBe('12:41 PM');
    const fields = m.wrapper.findComponent(EmailFields);
    expect([prop(fields, 'from'), prop(fields, 'to')]).toEqual(['Lucía · citas@salon.example', [LUCIA]]);
  });

  it('quotes the email it answers behind «…»', async () => {
    const m = await mountReply(draft());
    await click(m.find('reply-quote-toggle').element);
    expect(words(m.find('reply-quote').element)).toContain('¿Podría pasar la cita del viernes a las 17:00?');
  });

  it('reads somebody else’s draft, locked, says who is typing, and takes it', async () => {
    const theirs = draft({ mine: false, author_name: 'Marta', saved_at: '2026-12-03T11:59:30Z', text: 'Lo de Marta' });
    const m = await mountReply(theirs, { '/api/email_inbox/drafts/take': [200, draft({ text: 'Lo de Marta', version: 2 })] });
    const line = m.wrapper.findComponent(InboxDraftLine);
    expect([prop(line, 'author'), prop(line, 'typing'), prop(line, 'canTake')]).toEqual(['Marta', true, true]);
    expect([prop(m.composer(), 'disabled'), prop(m.composer(), 'open'), prop(m.composer(), 'modelValue')]).toEqual([true, true, 'Lo de Marta']);
    line.vm.$emit('take');
    await flush();
    expect(m.sent().map((call) => call.path)).toContain('/api/email_inbox/drafts/take');
    expect(m.wrapper.findComponent(InboxDraftLine).exists()).toBe(false);
    expect(prop(m.composer(), 'disabled')).toBe(false);
  });

  it('says a draft changed elsewhere and loads the latest', async () => {
    const changed = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab or on another device.' } };
    const m = await mountReply(draft(), { '/api/email_inbox/drafts/save': [409, changed] });
    m.composer().vm.$emit('update:modelValue', 'Lo mío');
    await vi.advanceTimersByTimeAsync(2100);
    await flush();
    expect(words(m.find('reply-conflict').element)).toContain('This draft was changed in another tab or on another device.');
    expect(m.wrapper.emitted('holding')?.at(-1)).toEqual([true]);
    await click(m.find('reply-load-latest').element);
    expect(prop(m.composer(), 'modelValue')).toBe('Hola');
    expect(m.find('reply-conflict').exists()).toBe(false);
  });

  it('shows its reply on its way in the composer’s place, locked, and takes it back from there', async () => {
    const back = draft({ text: 'Sale ya', version: 4 });
    const m = await mountReply(draft({ status: 'sending', text: 'Sale ya' }), { '/api/email_inbox/drafts/cancel': [200, back] });
    const line = m.wrapper.findComponent(SendingLine);
    expect([prop(line, 'mine'), prop(m.composer(), 'disabled'), prop(m.composer(), 'modelValue'), prop(m.composer(), 'open')]).toEqual([
      true,
      true,
      'Sale ya',
      true,
    ]);
    line.vm.$emit('undo');
    await flush();
    expect(m.sent().map((call) => [call.path, call.body])).toContainEqual(['/api/email_inbox/drafts/cancel', { id: 'd1' }]);
  });

  it('folds back once its reply on its way has left, and stays open with the words if it comes back', async () => {
    const m = await mountReply(draft({ status: 'sending', text: 'Sale ya' }));
    await m.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] }, {}, 2);
    expect([prop(m.composer(), 'open'), prop(m.composer(), 'disabled')]).toEqual([false, false]);
    const back = await mountReply(draft({ status: 'sending', text: 'Sale ya' }));
    await back.result('email_inbox.draft.for_conversation', { draft: draft({ text: 'Sale ya', version: 4 }), reply_to: [LUCIA] }, {}, 2);
    expect([prop(back.composer(), 'open'), prop(back.composer(), 'modelValue')]).toEqual([true, 'Sale ya']);
  });

  it('tells who sends somebody else’s reply on its way, with no «Take the draft»', async () => {
    const m = await mountReply(draft({ status: 'sending', mine: false, author_name: 'Marta' }));
    const line = m.wrapper.findComponent(SendingLine);
    expect([prop(line, 'mine'), prop(line, 'author')]).toEqual([false, 'Marta']);
    expect(m.wrapper.findComponent(InboxDraftLine).exists()).toBe(false);
    expect(prop(m.composer(), 'disabled')).toBe(true);
  });

  it('says in «From» whoever wrote the reply it shows, not who reads it', async () => {
    for (const status of ['draft', 'sending'] as const) {
      const m = await mountReply(draft({ status, mine: false, author_name: 'Marta' }));
      expect(prop(m.wrapper.findComponent(EmailFields), 'from')).toBe('Marta · citas@salon.example');
      m.wrapper.unmount();
    }
  });

  it('says why its reply came back from its way without leaving', async () => {
    const m = await mountReply(draft({ error: 'The account no longer accepts its password.' }));
    expect(prop(m.composer(), 'error')).toBe('The account no longer accepts its password.');
  });

  it('asks before throwing the draft away', async () => {
    const m = await mountReply(draft());
    confirm.mockResolvedValueOnce(false);
    m.composer().vm.$emit('discard');
    await flush();
    expect(m.sent().map((call) => call.path)).not.toContain('/api/email_inbox/drafts/discard');
    m.composer().vm.$emit('discard');
    await flush();
    expect(confirm).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Discard the draft?', confirmLabel: 'Discard', tone: 'danger' }));
    expect(m.sent().map((call) => call.path)).toContain('/api/email_inbox/drafts/discard');
  });

  it('sends, tells the page for «Undo» and folds; a refusal keeps it with its reason', async () => {
    const m = await mountReply(draft(), { '/api/email_inbox/drafts/send': [200, SENT] });
    m.composer().vm.$emit('send');
    await flush();
    expect(m.wrapper.emitted('sent')).toEqual([[SENT]]);
    expect(prop(m.composer(), 'open')).toBe(false);
    const refused = { error: { code: 'email_inbox.password_rejected', message: 'The account no longer accepts its password.' } };
    const no = await mountReply(draft(), { '/api/email_inbox/drafts/send': [409, refused] });
    no.composer().vm.$emit('send');
    await flush();
    expect(prop(no.composer(), 'error')).toBe('The account no longer accepts its password.');
    expect(prop(no.composer(), 'modelValue')).toBe('Hola');
  });

  it('marks in its line the address a send refused', async () => {
    const said = '"owner@@example" is not a valid email address.';
    const refused = { error: { code: 'invalid_payload', message: said, fields: { 'bcc.0': said } } };
    const m = await mountReply(draft({ bcc: [{ address: 'owner@@example', name: '' }] }), { '/api/email_inbox/drafts/send': [422, refused] });
    m.composer().vm.$emit('send');
    await flush();
    expect(m.wrapper.findComponent(EmailFields).props('refused')).toEqual({ to: [], cc: [], bcc: ['owner@@example'] });
  });

  it('schedules with «Send later» on the business clock, tells the page and folds; a refusal keeps it', async () => {
    const later = draft({ status: 'scheduled', send_at: '2026-12-04T07:00:00Z', version: 2 });
    const m = await mountReply(draft(), { '/api/email_inbox/drafts/schedule': [200, later] });
    const clock = m.wrapper.findComponent(SendLaterButton);
    expect([prop(clock, 'timeZone'), prop(clock, 'disabled')]).toEqual(['Europe/Madrid', false]);
    clock.vm.$emit('schedule', '2026-12-04T07:00:00.000Z');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/email_inbox/drafts/schedule')?.body).toEqual({ id: 'd1', version: 1, send_at: '2026-12-04T07:00:00.000Z' });
    expect(m.wrapper.emitted('scheduled')).toEqual([[later]]);
    expect(prop(m.composer(), 'open')).toBe(false);
    const refused = { error: { code: 'email_inbox.password_rejected', message: 'The account no longer accepts its password.' } };
    const no = await mountReply(draft(), { '/api/email_inbox/drafts/schedule': [409, refused] });
    no.wrapper.findComponent(SendLaterButton).vm.$emit('schedule', '2026-12-04T07:00:00.000Z');
    await flush();
    expect([prop(no.composer(), 'error'), prop(no.composer(), 'modelValue')]).toEqual(['The account no longer accepts its password.', 'Hola']);
  });

  it('keeps «Send later» off with nothing to send, or with somebody else’s draft', async () => {
    const empty = await mountReply();
    empty.composer().vm.$emit('update:open', true);
    await flush();
    expect(prop(empty.wrapper.findComponent(SendLaterButton), 'disabled')).toBe(true);
    const theirs = await mountReply(draft({ mine: false, author_name: 'Marta' }));
    expect(prop(theirs.wrapper.findComponent(SendLaterButton), 'disabled')).toBe(true);
  });

  it('says whom a reply must go to when «To» was emptied, and keeps what is written', async () => {
    const refused = { error: { code: 'invalid_payload', message: 'Enter who it goes to.', fields: { to: 'Enter who it goes to.' } } };
    const m = await mountReply(draft(), { '/api/email_inbox/drafts/send': [422, refused] });
    m.wrapper.findComponent(EmailFields).vm.$emit('update:to', []);
    await flush();
    m.composer().vm.$emit('send');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/email_inbox/drafts/save')?.body).toMatchObject({ to: [] });
    expect([prop(m.composer(), 'error'), prop(m.composer(), 'modelValue')]).toEqual(['Enter who it goes to.', 'Hola']);
  });

  it('sends only with something written or a file', async () => {
    const m = await mountReply();
    expect(prop(m.composer(), 'canSend')).toBe(false);
    m.composer().vm.$emit('update:modelValue', 'Hola');
    await flush();
    expect(prop(m.composer(), 'canSend')).toBe(true);
  });

  it('leaves internal notes to the page', async () => {
    const m = await mountReply();
    m.composer().vm.$emit('add-note', 'Llamar a Lucía');
    expect(m.wrapper.emitted('add-note')).toEqual([['Llamar a Lucía']]);
  });
});

describe('EmailComposer: a new email', () => {
  async function mountNew(answers: Record<string, [number, unknown]> = {}) {
    const m = await mountInbox(EmailComposer, {
      props: { target: { accountId: () => 'a1', draftId: null }, accounts: [account()], account: 'a1', zone: 'Europe/Madrid', testid: 'compose' },
      api: ({ url }) => {
        const [status, body] = answers[new URL(url, 'http://a.localhost').pathname] ?? [200, draft({ conversation_id: null })];
        return Response.json(body, { status });
      },
    });
    return { ...m, composer: () => m.wrapper.findComponent(InboxComposer) };
  }

  it('is open, with one way, its accounts and its subject, and goes only with someone in To', async () => {
    const m = await mountNew();
    expect([prop(m.composer(), 'open'), prop<unknown[]>(m.composer(), 'modes').length, prop(m.composer(), 'canSend')]).toEqual([true, 1, false]);
    expect(prop(m.composer(), 'placeholder')).toBe('Write your email');
    const fields = m.wrapper.findComponent(EmailFields);
    expect([prop(fields, 'from'), prop<unknown[]>(fields, 'accounts').length]).toEqual([undefined, 1]);
    fields.vm.$emit('update:to', [LUCIA]);
    await flush();
    expect(prop(m.composer(), 'canSend')).toBe(true);
  });

  it('goes, read back, to the addresses the person may not see', async () => {
    const m = await mountInbox(EmailComposer, {
      props: { target: { accountId: () => 'a1', draftId: 'd1' }, accounts: [account()], account: 'a1', zone: 'Europe/Madrid', testid: 'compose' },
      api: () => Response.json(draft({ conversation_id: null, to: null, cc: null, subject: 'Pedido' })),
    });
    await flush();
    expect(prop(m.wrapper.findComponent(InboxComposer), 'canSend')).toBe(true);
  });

  it('tells the page once it is kept', async () => {
    const m = await mountNew();
    m.wrapper.findComponent(EmailFields).vm.$emit('update:subject', 'Pedido');
    await vi.advanceTimersByTimeAsync(2100);
    await flush();
    expect(m.wrapper.emitted('saved')?.[0][0]).toMatchObject({ id: 'd1' });
  });
});

describe('EmailComposer: what the assistant writes', () => {
  /** A reply mounted under a page that takes its composer, as the inbox's page does. */
  async function mountReached(start: DraftOut | null = null, scheduled: DraftOut[] = []) {
    let reached: ComposerHandle | null = null;
    const slot = { attach: (handle: ComposerHandle) => ((reached = handle), () => (reached = null)) };
    const m = await mountInbox(EmailComposer, {
      props: { target: { conversationId: 'c1' }, address: 'citas@salon.example', contact: 'Carmen Ruiz', subject: 'Cambiar mi cita', zone: 'Europe/Madrid', testid: 'reply' },
      api: () => Response.json(draft()),
      provide: { [COMPOSER_SLOT as symbol]: slot },
    });
    await m.live();
    await m.result('email_inbox.draft.for_conversation', { draft: start, scheduled, reply_to: [LUCIA] });
    return { ...m, composer: () => m.wrapper.findComponent(InboxComposer), reached: () => reached! };
  }

  it('reaches the page with its conversation as the inbox names it, once its draft is known', async () => {
    const m = await mountReached();
    expect(m.reached().state()).toMatchObject({ kind: 'reply', conversationId: 'c1', subject: 'Cambiar mi cita', contact: 'Carmen Ruiz', account: 'citas@salon.example' });
    expect(m.reached().state()).toMatchObject({ toAll: false, forwards: null });
    const all = await mountReached(draft({ reply_all: true }));
    expect(all.reached().state().toAll).toBe(true);
  });

  it('tells the page a forward is open, with who wrote the email it forwards and its subject', async () => {
    let reached: ComposerHandle | null = null;
    const slot = { attach: (handle: ComposerHandle) => ((reached = handle), () => (reached = null)) };
    await mountInbox(EmailComposer, {
      props: { target: { accountId: () => 'a1', draftId: null }, forwardOf: message(), accounts: [account()], account: 'a1', zone: 'Europe/Madrid', testid: 'forward' },
      api: () => Response.json(draft({ conversation_id: null, forward: true, forward_of: message() })),
      provide: { [COMPOSER_SLOT as symbol]: slot },
    });
    await flush();
    expect(reached!.state()).toMatchObject({ kind: 'new', forwards: { from: 'Carmen Ruiz', subject: 'Cambiar mi cita del viernes' } });
  });

  it('writes in a reply to all from its note without touching its copies', async () => {
    const m = await mountReached(draft({ reply_all: true, cc: [LUCIA], text: '' }));
    m.composer().vm.$emit('update:mode', 'note');
    await flush();
    m.reached().write({ text: 'Os esperamos a los dos.', kept: [] });
    await flush();
    expect([prop(m.composer(), 'mode'), prop(m.wrapper.findComponent(EmailFields), 'cc')]).toEqual(['replyAll', [LUCIA]]);
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))).toEqual([]);
  });

  it('unfolds with the assistant’s text marked, its new part highlighted, and «Undo» brings back what was there', async () => {
    const m = await mountReached();
    m.composer().vm.$emit('update:modelValue', 'Hola Carmen,');
    await flush();
    m.reached().write({ text: 'Hola Carmen,\nel viernes a las 10 te va bien.', kept: [] });
    await flush();
    expect([prop(m.composer(), 'open'), prop(m.composer(), 'modelValue'), prop(m.composer(), 'assistantDraft')]).toEqual([
      true,
      'Hola Carmen,\nel viernes a las 10 te va bien.',
      true,
    ]);
    expect(prop(m.composer(), 'changed')).toEqual({ start: 13, end: 44 });
    m.composer().vm.$emit('undo-assistant');
    await flush();
    expect([prop(m.composer(), 'modelValue'), prop(m.composer(), 'assistantDraft'), prop(m.composer(), 'changed')]).toEqual(['Hola Carmen,', false, null]);
  });

  it('writes another reply apart from one scheduled in its conversation, which it never touches', async () => {
    const later = draft({ id: 'd7', status: 'scheduled', text: 'Recordatorio de la cita', send_at: '2026-12-04T07:00:00Z' });
    const m = await mountReached(null, [later]);
    expect(m.reached().state().holder).toEqual({ kind: 'own' });
    m.reached().write({ text: 'Te confirmo el viernes.', kept: [] });
    await flush();
    expect(prop(m.composer(), 'modelValue')).toBe('Te confirmo el viernes.');
    expect(later.text).toBe('Recordatorio de la cita');
  });

  it('forgets the assistant’s versions once its reply is sent: the next «Undo» never brings one back', async () => {
    const m = await mountReached();
    for (const text of ['Primera', 'Segunda']) {
      m.reached().write({ text, kept: [] });
      await flush();
    }
    m.composer().vm.$emit('send');
    await flush();
    expect([m.wrapper.emitted('sent')?.length, prop(m.composer(), 'assistantDraft')]).toEqual([1, false]);
    m.reached().write({ text: 'Tercera', kept: [] });
    await flush();
    m.composer().vm.$emit('undo-assistant');
    await flush();
    expect([prop(m.composer(), 'modelValue'), prop(m.composer(), 'assistantDraft')]).toEqual(['', false]);
  });
});


describe('EmailComposer: reply to all, forward and Bcc', () => {
  const JORGE = { address: 'jorge@estudio.example', name: 'Jorge Vidal' };

  it('asks the Hub whom a reply to all goes to when the person picks it, and shows them', async () => {
    const m = await mountReply(null, { '/api/email_inbox/drafts/save': [200, draft({ cc: [JORGE], text: '' })] });
    m.composer().vm.$emit('update:mode', 'replyAll');
    await flush();
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))[0].body).toMatchObject({ reply_all: true, cc: null });
    expect(prop(m.wrapper.findComponent(EmailFields), 'cc')).toEqual([JORGE]);
  });

  it('shows a reply to all taken up as such, and «Reply» takes its copies off', async () => {
    const m = await mountReply(draft({ reply_all: true, cc: [JORGE] }), { '/api/email_inbox/drafts/save': [200, draft({ cc: [] })] });
    expect(prop(m.composer(), 'mode')).toBe('replyAll');
    m.composer().vm.$emit('update:mode', 'reply');
    await flush();
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))[0].body).toMatchObject({ reply_all: false, cc: [] });
  });

  it('asks the Hub again for a reply to all after the one before was sent', async () => {
    const sent = { ...SENT, seconds_left: 10, version: 3 };
    const m = await mountReply(draft({ reply_all: true, cc: [JORGE] }), {
      '/api/email_inbox/drafts/send': [200, sent],
      '/api/email_inbox/drafts/save': [200, draft({ reply_all: true, cc: [JORGE], text: '' })],
    });
    m.composer().vm.$emit('send');
    await flush();
    expect(prop(m.composer(), 'mode')).toBe('reply');
    m.composer().vm.$emit('update:mode', 'replyAll');
    await flush();
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save')).at(-1)?.body).toMatchObject({ reply_all: true, cc: null });
  });

  it('keeps the way it was when the Hub refuses the change', async () => {
    const changed = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab or on another device.' } };
    const m = await mountReply(draft(), { '/api/email_inbox/drafts/save': [409, changed] });
    m.composer().vm.$emit('update:mode', 'replyAll');
    await flush();
    expect([prop(m.composer(), 'mode'), prop(m.wrapper.findComponent(EmailFields), 'cc')]).toEqual(['reply', []]);
  });

  it('asks nothing while somebody else’s reply is shown: its line says why', async () => {
    const m = await mountReply(draft({ mine: false, author_name: 'Marta', text: 'Lo de Marta' }));
    await (m.wrapper.vm as unknown as { answer: (mode: string) => Promise<void> }).answer('replyAll');
    await flush();
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))).toEqual([]);
    expect(m.wrapper.findComponent(InboxDraftLine).exists()).toBe(true);
  });

  it('hands the email it answers to the page when the person picks Forward, and stays a reply', async () => {
    const m = await mountReply();
    m.composer().vm.$emit('update:mode', 'forward');
    await flush();
    expect(m.wrapper.emitted('forward')?.[0]?.[0]).toMatchObject({ id: 'm1' });
    expect(prop(m.composer(), 'mode')).toBe('reply');
  });

  it('answers another email of the thread when the page asks, opening the composer', async () => {
    const m = await mountReply();
    await (m.wrapper.vm as unknown as { answer: (mode: string, id: string) => Promise<void> }).answer('reply', 'm7');
    await flush();
    expect(prop(m.composer(), 'open')).toBe(true);
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))[0].body).toMatchObject({ answers_id: 'm7', to: null, cc: [] });
  });

  it('keeps Bcc with the other fields', async () => {
    const m = await mountReply(draft({ bcc: [JORGE] }));
    expect(prop(m.wrapper.findComponent(EmailFields), 'bcc')).toEqual([JORGE]);
  });

  async function mountForward(answers: Record<string, [number, unknown]> = {}) {
    const kept = draft({ conversation_id: null, to: [], subject: 'Fwd: Cambiar mi cita del viernes', text: '', forward: true, forward_of: message() });
    const m = await mountInbox(EmailComposer, {
      props: {
        target: { accountId: () => 'a1', draftId: null },
        forwardOf: message(),
        accounts: [account()],
        account: 'a1',
        zone: 'Europe/Madrid',
        testid: 'forward',
      },
      api: ({ url }) => {
        const [status, body] = answers[new URL(url, 'http://a.localhost').pathname] ?? [200, kept];
        return Response.json(body, { status });
      },
    });
    await flush();
    return { ...m, composer: () => m.wrapper.findComponent(InboxComposer) };
  }

  it('starts a forward at once, with «Fwd:», the email it forwards below and its notice', async () => {
    const m = await mountForward();
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))[0].body).toMatchObject({
      account_id: 'a1',
      forward_of_id: 'm1',
      subject: 'Fwd: Cambiar mi cita del viernes',
    });
    expect(prop<{ value: string }[]>(m.composer(), 'modes').map((mode) => mode.value)).toEqual(['reply', 'replyAll', 'forward']);
    expect(prop(m.composer(), 'mode')).toBe('forward');
    expect(words(m.find('forward-forward-notice').element)).toBe('It will be sent in a new conversation with whoever receives it.');
    await click(m.find('forward-quote-toggle').element);
    expect(words(m.find('forward-forwarded').element)).toContain('---------- Forwarded message ----------');
  });

  it('goes back to a reply when the person picks one, telling the page how', async () => {
    const m = await mountForward();
    m.composer().vm.$emit('update:mode', 'replyAll');
    await flush();
    expect(m.wrapper.emitted('reply')).toEqual([['replyAll']]);
  });

  it('goes back to the reply once the person throws the forward away', async () => {
    const m = await mountForward({ '/api/email_inbox/drafts/discard': [200, { id: 'd1' }] });
    m.composer().vm.$emit('discard');
    await flush();
    expect(m.wrapper.emitted('discarded')).toEqual([[]]);
  });

  it('says a forward whose email left the inbox cannot be sent', async () => {
    const gone = draft({ conversation_id: null, to: [LUCIA], subject: 'Fwd: Cita', forward: true, forward_of: null });
    const m = await mountInbox(EmailComposer, {
      props: { target: { accountId: () => 'a1', draftId: 'd1' }, accounts: [account()], account: 'a1', zone: 'Europe/Madrid', testid: 'compose' },
      api: () => Response.json(gone),
    });
    await flush();
    const composer = m.wrapper.findComponent(InboxComposer);
    expect(words(m.find('compose-forward-gone').element)).toBe(
      'The email you forward is no longer in the inbox: this forward cannot be sent.',
    );
    expect(prop(composer, 'canSend')).toBe(false);
  });
});
