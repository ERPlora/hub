// What is written in a composer is kept as a draft in the Hub (EMAIL_INBOX-F24, F25, F27): saved 2 seconds after the
// person stops, from the version it starts from; adopted from another device while nothing is unsaved; somebody else's
// read and taken; a save refused because it changed elsewhere is said, never written over; sent from the version the
// person sees; and a new email read back by its id.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import type { DraftOut } from '../operations/drafts';
import { type DraftTarget, useDraft } from './useDraft';
import { draftOut, LUCIA } from '../__tests__/draft-out';

const SENT = { id: 'd1', conversation_id: 'c1', account_id: 'a1', send_at: '2026-12-03T12:00:10Z' };

const draft = draftOut;

let captured: ReturnType<typeof useDraft> | undefined;

function hostOf(target: DraftTarget, onSaved?: (saved: DraftOut) => void) {
  return defineComponent({
    setup() {
      captured = useDraft(target, onSaved);
      return () => h('div');
    },
  });
}

type Answer = [number, unknown];

async function setup(target: DraftTarget = { conversationId: 'c1' }, answers: Record<string, Answer> = {}) {
  const saved = vi.fn();
  const m = await mountInbox(hostOf(target, saved), {
    api: ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      const [status, body] = answers[path] ?? [200, draft()];
      return Response.json(body, { status });
    },
  });
  if ('conversationId' in target) await m.live();
  const calls = (path: string) => m.sent().filter((call) => call.path === `/api/email_inbox/drafts/${path}`);
  return { ...m, it: captured!, calls, saved };
}

async function reply(answers: Record<string, Answer> = {}, start: DraftOut | null = null) {
  const s = await setup({ conversationId: 'c1' }, answers);
  await s.result('email_inbox.draft.for_conversation', { draft: start, reply_to: [LUCIA] });
  return s;
}

async function wait(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});

afterEach(() => vi.useRealTimers());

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
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], subject: '', text: '' });
    expect(s.it.written.value).toBe(false);
  });

  it('puts whom a reply goes to once it is known, also when the person started typing before', async () => {
    const s = await setup({ conversationId: 'c1' });
    s.it.form.value.text = 'Hola';
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] });
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], subject: '', text: 'Hola' });
  });

  it('keeps the addresses it may not show: whoever does not see the customers’ addresses saves without them', async () => {
    const s = await setup({ conversationId: 'c1' });
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: null });
    expect([s.it.form.value.to, s.it.hidden.value]).toEqual([[], true]);
    s.it.form.value.text = 'Hola';
    await wait(2100);
    expect(s.calls('save')[0].body).toMatchObject({ to: null, cc: null, text: 'Hola' });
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
    expect(s.it.form.value).toEqual({ to: [LUCIA], cc: [], subject: '', text: '' });
  });

  it('keeps what is written with the reason when sending is refused', async () => {
    const refused = { error: { code: 'email_inbox.password_rejected', message: 'The account no longer accepts its password.' } };
    const s = await reply({ '/api/email_inbox/drafts/send': [409, refused] }, draft());
    expect(await s.it.send()).toBeNull();
    expect([s.it.form.value.text, s.it.error.value]).toEqual(['Hola', 'The account no longer accepts its password.']);
  });

  it('throws it away and starts again', async () => {
    const s = await reply({}, draft());
    await s.it.discard();
    expect(s.calls('discard').map((call) => call.body)).toEqual([{ id: 'd1' }]);
    expect(s.it.form.value.text).toBe('');
  });

  it('sends a picked file once and keeps it after by its id', async () => {
    const s = await reply({ '/api/email_inbox/drafts/save': [200, draft({ attachments: [{ id: 'f1', name: 'menu.txt', content_type: 'text/plain', size: 4 }] })] });
    s.it.addFiles([new File(['menu'], 'menu.txt', { type: 'text/plain' })]);
    await wait(2100);
    expect((s.calls('save')[0].body as { attachments: unknown[] }).attachments).toEqual([{ name: 'menu.txt', content_type: 'text/plain', data: 'bWVudQ==' }]);
    expect(s.it.files.value.map((file) => [file.name, file.size])).toEqual([['menu.txt', 4]]);
    s.it.form.value.text = 'Con el menú';
    await wait(2100);
    expect(s.calls('save')[1].body).toMatchObject({ kept_files: ['f1'], attachments: [] });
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
});
