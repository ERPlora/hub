// What is written in a composer is kept as a draft in the Hub (EMAIL_INBOX-F24, F25, F27): saved 2 seconds after the
// person stops, from the version it starts from; adopted from another device while nothing is unsaved; somebody else's
// read and taken; a save refused because it changed elsewhere is said, never written over; sent from the version the
// person sees; and a new email read back by its id.
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { flush } from '../__tests__/mount-inbox';
import { draftOut, LUCIA } from '../__tests__/draft-out';
import { type Answer, onDraftClock, replyDraft as reply, setupDraft as setup, wait } from '../__tests__/draft-host';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';

const SENT = { id: 'd1', conversation_id: 'c1', account_id: 'a1', send_at: '2026-12-03T12:00:10Z', seconds_left: 10, version: 2 };

const draft = draftOut;

onDraftClock();

describe('useDraft: a reply', () => {
  it('is ready once its conversation’s draft is known, so nothing is typed over one kept elsewhere', async () => {
    const s = await setup({ conversationId: 'c1' });
    expect(s.it.ready.value).toBe(false);
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] });
    expect(s.it.ready.value).toBe(true);
  });

  it('follows its conversation’s draft and starts to whom a reply goes', async () => {
    const s = await reply();
    expect(s.params('email_inbox.draft.for_conversation')).toEqual([{ conversation_id: 'c1' }]);
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], bcc: [], subject: '', text: '' });
    expect(s.it.written.value).toBe(false);
  });

  it('puts whom a reply goes to once it is known, also when the person started typing before', async () => {
    const s = await setup({ conversationId: 'c1' });
    s.it.form.value.text = 'Hola';
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] });
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], bcc: [], subject: '', text: 'Hola' });
  });

  it('keeps the addresses it may not show: whoever does not see the customers’ addresses saves without them', async () => {
    const s = await setup({ conversationId: 'c1' });
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: null });
    expect([s.it.form.value.to, s.it.hidden.value]).toEqual([[], true]);
    s.it.form.value.text = 'Hola';
    await wait(2100);
    expect(s.calls('save')[0].body).toMatchObject({ to: null, cc: null, bcc: null, text: 'Hola' });
  });

  it('saves 2 seconds after the person stops, from version 0, and says how it went', async () => {
    const s = await reply();
    s.it.form.value.text = 'El viernes tenemos sitio.';
    await wait(1500);
    expect(s.calls('save')).toHaveLength(0);
    await wait(600);
    const [call] = s.calls('save');
    expect(call.body).toMatchObject({ conversation_id: 'c1', to: [LUCIA], cc: [], text: 'El viernes tenemos sitio.', kept_files: [], attachments: [], version: 0 });
    expect((call.body as { send_key: string }).send_key).toMatch(/^[0-9a-f-]{36}$/);
    expect(s.it.state.value).toBe('saved');
    expect(s.it.savedAt.value).toBe('2026-12-03T11:41:00Z');
  });

  it('saves the next change from the version the last save gave', async () => {
    const s = await reply({ '/api/email_inbox/drafts/save': [200, draft({ version: 4, send_key: 'k9' })] });
    s.it.form.value.text = 'Uno';
    await wait(2100);
    s.it.form.value.text = 'Uno y dos';
    await wait(2100);
    expect(s.calls('save').map((call) => (call.body as { version: number; send_key: string }).version)).toEqual([0, 4]);
    expect((s.calls('save')[1].body as { send_key: string }).send_key).toBe('k9');
  });

  it('keeps nothing while nothing is written, and throws away a draft emptied', async () => {
    const s = await reply({}, draft());
    expect(s.it.form.value.text).toBe('Hola');
    s.it.form.value.text = '';
    await wait(2100);
    expect(s.calls('save')).toHaveLength(0);
    expect(s.calls('discard').map((call) => call.body)).toEqual([{ id: 'd1' }]);
  });

  it('takes what another device saved while nothing is unsaved here, never while the person types', async () => {
    const s = await reply({}, draft());
    await s.result('email_inbox.draft.for_conversation', { draft: draft({ text: 'Desde el móvil', version: 2 }), reply_to: [LUCIA] });
    expect(s.it.form.value.text).toBe('Desde el móvil');
    s.it.form.value.text = 'Lo mío';
    await s.result('email_inbox.draft.for_conversation', { draft: draft({ text: 'Otra vez el móvil', version: 3 }), reply_to: [LUCIA] });
    expect(s.it.form.value.text).toBe('Lo mío');
  });

  it('says a save refused because it changed elsewhere and loads the latest on demand', async () => {
    const refused = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab.' } };
    const s = await reply({ '/api/email_inbox/drafts/save': [409, refused] }, draft());
    s.it.form.value.text = 'Lo mío';
    await wait(2100);
    expect([s.it.state.value, s.it.conflict.value, s.it.holding.value]).toEqual(['failed', 'This draft was changed in another tab.', true]);
    await s.result('email_inbox.draft.for_conversation', { draft: draft({ text: 'Lo de la otra pestaña', version: 2 }), reply_to: [LUCIA] });
    expect(s.it.form.value.text).toBe('Lo mío');
    await s.it.loadLatest();
    expect([s.it.form.value.text, s.it.conflict.value, s.it.holding.value]).toEqual(['Lo de la otra pestaña', '', false]);
  });

  it('shows somebody else’s draft, who is typing for 2 minutes, and takes it', async () => {
    const theirs = draft({ mine: false, author_name: 'Marta', text: 'Lo de Marta', saved_at: '2026-12-03T11:59:00Z' });
    const s = await reply({ '/api/email_inbox/drafts/take': [200, draft({ text: 'Lo de Marta', version: 2 })] }, theirs);
    expect([s.it.other.value?.author_name, s.it.form.value.text, s.it.typing.value]).toEqual(['Marta', 'Lo de Marta', true]);
    await wait(61_000);
    expect(s.it.typing.value).toBe(false);
    await s.it.take();
    expect(s.calls('take').map((call) => call.body)).toEqual([{ id: 'd1' }]);
    expect([s.it.other.value, s.it.form.value.text]).toEqual([null, 'Lo de Marta']);
  });

  it('sends what is unsaved first, from the version the person sees, and starts again', async () => {
    const s = await reply({
      '/api/email_inbox/drafts/save': [200, draft({ text: 'Hola, Lucía', version: 2 })],
      '/api/email_inbox/drafts/send': [200, SENT],
    }, draft());
    s.it.form.value.text = 'Hola, Lucía';
    const sent = await s.it.send();
    expect(s.calls('save')).toHaveLength(1);
    expect(s.calls('send').map((call) => call.body)).toEqual([{ id: 'd1', version: 2 }]);
    expect(sent).toEqual(SENT);
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], bcc: [], subject: '', text: '' });
  });

  it('keeps what is written with the reason when sending is refused', async () => {
    const refused = { error: { code: 'email_inbox.password_rejected', message: 'The account no longer accepts its password.' } };
    const s = await reply({ '/api/email_inbox/drafts/send': [409, refused] }, draft());
    expect(await s.it.send()).toBeNull();
    expect([s.it.form.value.text, s.it.error.value]).toEqual(['Hola', 'The account no longer accepts its password.']);
  });

  it('marks the address a send refused until the next try', async () => {
    const said = '"owner@@example" is not a valid email address.';
    const refused = { error: { code: 'invalid_payload', message: said, fields: { 'bcc.0': said } } };
    const bad = draft({ bcc: [{ address: 'owner@@example', name: '' }] });
    const answers: Record<string, Answer> = { '/api/email_inbox/drafts/send': [422, refused] };
    const s = await reply(answers, bad);
    await s.it.send();
    expect([s.it.error.value, s.it.refused.value]).toEqual([said, { to: [], cc: [], bcc: ['owner@@example'] }]);
    answers['/api/email_inbox/drafts/send'] = [200, SENT];
    await s.it.send();
    expect(s.it.refused.value).toEqual({ to: [], cc: [], bcc: [] });
  });

  it('schedules what is unsaved first, from the version the person sees, and starts again', async () => {
    const later = draft({ text: 'Hola, Lucía', version: 3, status: 'scheduled', send_at: '2026-12-04T07:00:00Z' });
    const s = await reply({
      '/api/email_inbox/drafts/save': [200, draft({ text: 'Hola, Lucía', version: 2 })],
      '/api/email_inbox/drafts/schedule': [200, later],
    }, draft());
    s.it.form.value.text = 'Hola, Lucía';
    const scheduled = await s.it.schedule('2026-12-04T07:00:00.000Z');
    expect(s.calls('save')).toHaveLength(1);
    expect(s.calls('schedule').map((call) => call.body)).toEqual([{ id: 'd1', version: 2, send_at: '2026-12-04T07:00:00.000Z' }]);
    expect(scheduled).toEqual(later);
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], bcc: [], subject: '', text: '' });
  });

  it('keeps what is written with the reason when scheduling is refused', async () => {
    const refused = { error: { code: 'email_inbox.password_rejected', message: 'The account no longer accepts its password.' } };
    const s = await reply({ '/api/email_inbox/drafts/schedule': [409, refused] }, draft());
    expect(await s.it.schedule('2026-12-04T07:00:00.000Z')).toBeNull();
    expect([s.it.form.value.text, s.it.error.value]).toEqual(['Hola', 'The account no longer accepts its password.']);
  });

  it('throws it away and starts again', async () => {
    const s = await reply({}, draft());
    await s.it.discard();
    expect(s.calls('discard').map((call) => call.body)).toEqual([{ id: 'd1' }]);
    expect(s.it.form.value.text).toBe('');
  });

  it('sends a picked file once and keeps it after by its id', async () => {
    const s = await reply({ '/api/email_inbox/drafts/save': [200, draft({ attachments: [{ id: 'f1', name: 'menu.txt', content_type: 'text/plain', size: 4, forwarded: false }] })] });
    s.it.addFiles([new File(['menu'], 'menu.txt', { type: 'text/plain' })]);
    await wait(2100);
    expect((s.calls('save')[0].body as { attachments: unknown[] }).attachments).toEqual([{ name: 'menu.txt', content_type: 'text/plain', data: 'bWVudQ==' }]);
    expect(s.it.files.value.map((file) => [file.name, file.size])).toEqual([['menu.txt', 4]]);
    s.it.form.value.text = 'Con el menú';
    await wait(2100);
    expect(s.calls('save')[1].body).toMatchObject({ kept_files: ['f1'], attachments: [] });
  });
});

describe('useDraft: going on with another draft', () => {
  const refused = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab.' } };
  const cases: [string, Record<string, Answer>, DraftOut, (s: Awaited<ReturnType<typeof reply>>) => Promise<unknown>][] = [
    ['sending it', { '/api/email_inbox/drafts/send': [200, SENT] }, draft(), (s) => s.it.send()],
    ['scheduling it', { '/api/email_inbox/drafts/schedule': [200, draft({ status: 'scheduled', version: 2 })] }, draft(), (s) => s.it.schedule('2026-12-04T07:00:00.000Z')],
    ['throwing it away', {}, draft(), (s) => s.it.discard()],
    ['taking somebody else’s', { '/api/email_inbox/drafts/take': [200, draft({ version: 2 })] }, draft({ mine: false, author_name: 'Marta' }), (s) => s.it.take()],
    ['loading the latest', { '/api/email_inbox/drafts/save': [409, refused] }, draft(), async (s) => {
      s.it.form.value.text = 'Lo mío';
      await wait(2100);
      await s.result('email_inbox.draft.for_conversation', { draft: draft({ text: 'De la otra pestaña', version: 2 }), reply_to: [LUCIA] });
      await s.it.loadLatest();
    }],
    ['its sending undone', {}, draft({ status: 'sending' }), (s) =>
      s.result('email_inbox.draft.for_conversation', { draft: draft({ text: 'Vuelve', version: 4 }), reply_to: [LUCIA] })],
  ];

  it.each(cases)('says it goes on with another draft after %s', async (_, answers, start, act) => {
    const s = await reply(answers, start);
    const before = s.it.generation.value;
    await act(s);
    await flush();
    expect(s.it.generation.value).toBeGreaterThan(before);
  });

  it('goes on with the same draft while the person writes and it is kept', async () => {
    const s = await reply({ '/api/email_inbox/drafts/save': [200, draft({ text: 'Hola, Lucía', version: 2 })] }, draft());
    const before = s.it.generation.value;
    s.it.form.value.text = 'Hola, Lucía';
    await wait(2100);
    expect([s.calls('save').length, s.it.generation.value]).toEqual([1, before]);
  });
});

describe('useDraft: loading the latest and leaving', () => {
  it('starts a new draft with a key of its own when the one kept is gone', async () => {
    const changed = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab.' } };
    const s = await reply({ '/api/email_inbox/drafts/save': [409, changed] }, draft({ send_key: 'k-gone' }));
    s.it.form.value.text = 'Lo mío';
    await wait(2100);
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] }, {}, 2);
    await s.it.loadLatest();
    s.it.form.value.text = 'Otra vez';
    await wait(2100);
    const last = s.calls('save').at(-1)!.body as { send_key: string; version: number };
    expect([last.send_key === 'k-gone', last.version]).toEqual([false, 0]);
  });

  it('forgets a new email’s draft the Hub says is gone', async () => {
    const gone = { error: { code: 'email_inbox.draft_gone', message: 'This draft is no longer here.' } };
    let answer: [number, unknown] = [200, draft({ conversation_id: null, subject: 'Pedido' })];
    const s = await setup({ accountId: () => 'a1', draftId: 'd1' }, { '/api/email_inbox/drafts/detail': () => Response.json(answer[1], { status: answer[0] }) });
    await flush();
    answer = [404, gone];
    await s.it.loadLatest();
    expect([s.it.form.value.subject, s.it.mine.value]).toEqual(['', null]);
  });

  it('loads the latest of a new email started here, by the id its first save gave', async () => {
    const changed = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab.' } };
    const saves: [number, unknown][] = [[200, draft({ conversation_id: null, subject: 'Pedido', text: 'Base' })], [409, changed]];
    const s = await setup({ accountId: () => 'a1', draftId: null }, {
      '/api/email_inbox/drafts/save': () => Response.json(saves[0][1], { status: saves.shift()![0] }),
      '/api/email_inbox/drafts/detail': [200, draft({ conversation_id: null, subject: 'Pedido', text: 'Desde la segunda', version: 2 })],
    });
    s.it.form.value = { ...s.it.form.value, subject: 'Pedido', text: 'Base' };
    await wait(2100);
    s.it.form.value.text = 'Desde la primera';
    await wait(2100);
    expect(s.it.conflict.value).toBe('This draft was changed in another tab.');
    await s.it.loadLatest();
    expect(s.sent().filter((call) => call.path === '/api/email_inbox/drafts/detail').map((call) => call.query)).toEqual([{ id: 'd1' }]);
    expect([s.it.form.value.subject, s.it.form.value.text, s.it.mine.value?.version, s.it.conflict.value]).toEqual(['Pedido', 'Desde la segunda', 2, '']);
  });

  it('asks before the browser leaves while something is not kept yet', async () => {
    const s = await reply({}, draft());
    const leaving = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leaving()).toBe(false);
    s.it.form.value.text = 'Sin guardar';
    await flush();
    expect(leaving()).toBe(true);
    await wait(2100);
    expect(leaving()).toBe(false);
  });

  it('sends a new email from the account chosen last, kept first', async () => {
    const account = ref('a1');
    const s = await setup({ accountId: () => account.value, draftId: 'd1' }, {
      '/api/email_inbox/drafts/detail': [200, draft({ conversation_id: null, subject: 'Pedido' })],
      '/api/email_inbox/drafts/save': [200, draft({ conversation_id: null, subject: 'Pedido', account_id: 'a2', version: 2 })],
      '/api/email_inbox/drafts/send': [200, SENT],
    });
    await flush();
    account.value = 'a2';
    await s.it.send();
    expect(s.calls('save').map((call) => (call.body as { account_id: string }).account_id)).toEqual(['a2']);
    expect(s.calls('send')).toHaveLength(1);
  });
});

describe('useDraft: a new email', () => {
  it('saves for the account chosen and tells the page its id', async () => {
    const s = await setup({ accountId: () => 'a1', draftId: null }, { '/api/email_inbox/drafts/save': [200, draft({ conversation_id: null })] });
    s.it.form.value.subject = 'Pedido';
    await wait(2100);
    expect(s.calls('save')[0].body).toMatchObject({ account_id: 'a1', subject: 'Pedido', version: 0 });
    expect(s.saved).toHaveBeenCalledWith(expect.objectContaining({ id: 'd1' }));
  });

  it('is ready at once when new, and once read back when it goes on with one', async () => {
    const fresh = await setup({ accountId: () => 'a1', draftId: null });
    expect(fresh.it.ready.value).toBe(true);
    const kept = await setup({ accountId: () => 'a1', draftId: 'd1' }, { '/api/email_inbox/drafts/detail': [200, draft({ conversation_id: null })] });
    await flush();
    expect(kept.it.ready.value).toBe(true);
  });

  it('reads one back by its id', async () => {
    const s = await setup({ accountId: () => 'a1', draftId: 'd1' }, { '/api/email_inbox/drafts/detail': [200, draft({ conversation_id: null, subject: 'Pedido' })] });
    await flush();
    expect(s.sent().map((call) => [call.path, call.query])).toContainEqual(['/api/email_inbox/drafts/detail', { id: 'd1' }]);
    expect(s.it.form.value.subject).toBe('Pedido');
  });

  it('reads one back by its id when the accounts arrive after it opened, before the draft does', async () => {
    const account = ref('');
    let answer: (response: Response) => void = () => undefined;
    const s = await setup({ accountId: () => account.value, draftId: 'd1' }, {
      '/api/email_inbox/drafts/detail': () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    account.value = 'a1';
    await flush();
    answer(Response.json(draft({ conversation_id: null, subject: 'Pedido' })));
    await flush();
    expect(s.it.form.value.subject).toBe('Pedido');
    expect(s.it.state.value).toBe('saved');
    expect(s.it.dirty.value).toBe(false);
  });

  it('keeps nothing when the account it goes from by default arrives after it opened', async () => {
    const account = ref('');
    const s = await setup({ accountId: () => account.value, draftId: null });
    account.value = 'a1';
    await flush();
    expect(s.it.dirty.value).toBe(false);
    await wait(2100);
    expect(s.calls('save')).toHaveLength(0);
  });
});

describe('useDraft: what a save asks the Hub besides what is written', () => {
  const JORGE = { address: 'jorge@estudio.example', name: 'Jorge Vidal' };

  it('asks whom a reply to all goes to, saves at once and shows them', async () => {
    const s = await reply({ '/api/email_inbox/drafts/save': [200, draft({ cc: [JORGE], text: '' })] });
    await s.it.request({ reply_all: true, to: null, cc: null, answers_id: 'm4' });
    expect(s.calls('save')[0].body).toMatchObject({ reply_all: true, to: null, cc: null, answers_id: 'm4', version: 0 });
    expect(s.it.form.value.cc).toEqual([JORGE]);
    await wait(2100);
    expect(s.calls('save')).toHaveLength(1);
  });

  it('starts a forward at once with the email it forwards, and keeps the files of it that came', async () => {
    const photo = { id: 'f9', name: 'foto.png', content_type: 'image/png', size: 9, forwarded: true };
    const kept = draft({ conversation_id: null, to: [], subject: 'Fwd: La foto', text: '', attachments: [photo], forward: true });
    const s = await setup({ accountId: () => 'a1', draftId: null }, { '/api/email_inbox/drafts/save': [200, kept] });
    s.it.form.value.subject = 'Fwd: La foto';
    await s.it.request({ forward_of_id: 'm1' });
    expect(s.calls('save')[0].body).toMatchObject({ account_id: 'a1', forward_of_id: 'm1', subject: 'Fwd: La foto' });
    expect(s.it.files.value.map((one) => one.key)).toEqual(['f9']);
    s.it.form.value.text = 'Te la reenvío.';
    await wait(2100);
    expect(s.calls('save')[1].body).toMatchObject({ kept_files: ['f9'], text: 'Te la reenvío.' });
    expect(s.calls('save')[1].body).not.toHaveProperty('forward_of_id');
  });
});

describe('useDraft: a request of the person', () => {
  it('waits until the conversation’s draft is known, and goes on with the one kept there', async () => {
    const s = await setup({ conversationId: 'c1' }, { '/api/email_inbox/drafts/save': [200, draft({ version: 4 })] });
    const asked = s.it.request({ reply_all: true, cc: null });
    await wait(10);
    expect(s.calls('save')).toHaveLength(0);
    await s.result('email_inbox.draft.for_conversation', { draft: draft({ version: 3 }), reply_to: [LUCIA] });
    await asked;
    expect(s.calls('save')[0].body).toMatchObject({ version: 3, reply_all: true, cc: null });
  });

  it('asks whom a reply goes to of the Hub when it has nobody in To', async () => {
    const s = await setup({ conversationId: 'c1' });
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: null });
    await s.it.request({ reply_all: true, cc: null });
    expect(s.calls('save')[0].body).toMatchObject({ to: null, reply_all: true });
  });

  it('asks nothing while somebody else’s reply or one on its way is shown, and leaves nothing pending', async () => {
    const s = await reply({}, draft({ mine: false, author_name: 'Marta', text: 'Lo de Marta' }));
    expect(await s.it.request({ reply_all: true, cc: null })).toBe(false);
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] }, {}, 2);
    await wait(2100);
    expect(s.calls('save')).toHaveLength(0);
    expect(s.it.form.value.text).toBe('');
  });

  it('forgets a request the Hub refused: nothing of it is asked later', async () => {
    const changed = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab or on another device.' } };
    const s = await reply({ '/api/email_inbox/drafts/save': [409, changed] }, draft());
    await s.it.request({ reply_all: true, cc: null });
    s.it.form.value.text = 'Hola de nuevo';
    await wait(2100);
    const [, later] = s.calls('save');
    expect(later.body).not.toHaveProperty('reply_all');
  });
});
