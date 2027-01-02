// «Drafts» (EMAIL_INBOX-F26): the person's own drafts in one table, the latest first: To with the subject and the start
// of the text under it, the account and when it was saved (on the business clock); searched; a tap (or «Open») opens it; its
// loading, empty and error states. «Scheduled» (F29, F30), the same table on their scheduled emails, the one that leaves
// first at the top: when it leaves, or «Not sent»; downloaded with each state in words; «Send now» (on one not sent,
// «Retry»), «Change the time» and, in the three dots, «Cancel the send».
import { DataTable, EmptyState, SendLaterDialog } from '@erplora/ui/components';
import { columnHeaders, downloadList, listQueryOf, offeredRowActions, provideListTools } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { errorFrame, flush, mountInbox, prop, words } from '../__tests__/mount-inbox';
import type { DraftRowOut } from '../../../../frontend/generated/operation-types/email_inbox';
import DraftsTable from './DraftsTable.vue';

const row = (over: Partial<DraftRowOut> = {}): DraftRowOut => ({
  id: 'd1',
  conversation_id: null,
  account_id: 'a1',
  account_address: 'citas@salon.example',
  to: [{ address: 'pedidos@frutas.example', name: 'Frutas Dávila' }],
  recipients: 'Frutas Dávila',
  subject: 'Pedido de cítricos',
  preview: 'Dos cajas de naranjas',
  saved_at: '2026-12-03T11:20:00Z',
  status: 'draft',
  send_at: null,
  error: '',
  version: 1,
  mine: true,
  ...over,
});

const ROWS = [
  row(),
  row({ id: 'd2', conversation_id: 'c1', to: [{ address: 'lucia@cliente.example', name: '' }], recipients: 'lucia@cliente.example', subject: 'Re: Cena', saved_at: '2026-12-02T20:05:00Z' }),
];

/** The first row's subject, whole, and the start of its text, with a title that gives it whole, under To in its cell. */
function expectUnderTo(m: { wrapper: Awaited<ReturnType<typeof mountInbox>>['wrapper'] }, said: { subject: string; preview: string }): void {
  const cell = m.wrapper.find('tbody [data-column="recipients"]');
  expect(words(cell.get('[data-testid="email-inbox-draft-subject"]').element)).toBe(said.subject);
  const preview = cell.get('[data-testid="email-inbox-draft-preview"]');
  expect([words(preview.element), preview.attributes('title')]).toEqual([said.preview, said.preview]);
}

async function mountTable() {
  const m = await mountInbox(DraftsTable, { props: { zone: 'Europe/Madrid' } });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('DraftsTable', () => {
  it('follows the person’s drafts, 50 at a time, and downloads what it shows', async () => {
    const m = await mountTable();
    expect(m.params('email_inbox.draft.list')).toEqual([{ limit: 50, offset: 0 }]);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'email_inbox.draft.list', params: {} });
  });

  it('shows To with the subject and the start of the text under it, the account and when it was saved', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', { rows: ROWS, total: 2, limit: 50, offset: 0 });
    expect(columnHeaders(m.wrapper)).toEqual(expect.arrayContaining(['To', 'Account', 'Saved']));
    expect(columnHeaders(m.wrapper), 'the subject shares the room of To, as the inbox puts it under the contact').not.toContain('Subject');
    const cells = m.wrapper.findAll('[data-testid="email-inbox-draft-to"]').map((cell) => words(cell.element));
    expect(cells).toEqual(['Frutas Dávila', 'lucia@cliente.example']);
    expectUnderTo(m, { subject: 'Pedido de cítricos', preview: 'Dos cajas de naranjas' });
    const columns = prop<{ key: string; label: string; exportOnly?: boolean }[]>(m.table(), 'columns');
    expect(columns.find((column) => column.key === 'subject'), 'downloaded in a column of its own').toMatchObject({ label: 'Subject', exportOnly: true });
    const saved = prop<{ key: string; format?: (v: unknown) => string }[]>(m.table(), 'columns').find((c) => c.key === 'saved_at');
    expect([saved?.format?.('2026-12-03T11:20:00Z'), saved?.format?.('2026-12-02T20:05:00Z')]).toEqual(['12:20 PM', 'Yesterday']);
  });

  it('names each row’s «Open» with whom the draft is for', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', { rows: ROWS, total: 2, limit: 50, offset: 0 });
    const named = ['d1', 'd2'].map((id) => m.wrapper.get(`[data-testid="email-inbox-drafts-row-${id}-open"]`).attributes('title'));
    expect(named).toEqual(['Open: Frutas Dávila', 'Open: lucia@cliente.example']);
  });

  it('searches with what is typed', async () => {
    const m = await mountTable();
    m.table().vm.$emit('pageChange', 2);
    await flush();
    m.table().vm.$emit('update:search', 'citricos');
    await flush();
    await m.reopen();
    expect(m.params('email_inbox.draft.list').at(-1)).toEqual({ search: 'citricos', limit: 50, offset: 0 });
  });

  it('opens the draft tapped', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', { rows: ROWS, total: 2, limit: 50, offset: 0 });
    m.table().vm.$emit('row-click', ROWS[1]);
    m.table().vm.$emit('action', { actionId: 'open', row: ROWS[0] });
    expect(m.wrapper.emitted('open')).toEqual([[ROWS[1]], [ROWS[0]]]);
  });

  it('says it has none, and why it could not load', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', { rows: [], total: 0, limit: 50, offset: 0 });
    expect(prop(m.wrapper.findComponent(EmptyState as unknown as Component), 'heading')).toBe('You have no drafts.');
    m.net.lastStream().push(errorFrame(m.subId('email_inbox.draft.list'), 'boom'));
    await flush();
    expect(prop(m.table(), 'error')).toBe('The drafts could not be loaded');
  });
});

const LATER = row({ id: 's1', conversation_id: 'c1', account_address: 'hola@casalumbre.example', to: [{ address: 'gestoria@olmo.example', name: 'Gestoría Olmo' }], recipients: 'Gestoría Olmo', subject: 'Re: IVA del cuarto trimestre', preview: 'Te mando las facturas', status: 'scheduled', send_at: '2026-12-16T07:00:00Z', version: 3 });
const FAILED = row({ ...LATER, id: 's3', recipients: 'Marcos Vidal', status: 'failed', send_at: '2026-12-15T07:00:00Z', error: 'La cuenta pide revisar la contraseña' });
const LATER_ROWS = [LATER, FAILED];
const PAGE = { rows: LATER_ROWS, total: 2, limit: 50, offset: 0 };

async function mountScheduled() {
  const m = await mountInbox(DraftsTable, {
    locale: 'es',
    props: { zone: 'Europe/Madrid', folder: 'scheduled' },
    provide: provideListTools({ exportList: vi.fn(async () => undefined) }),
    api: () => Response.json({ left: true, message_id: 's1', conversation_id: 'c1', reason: '' }),
  });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const paths = () => m.sent().filter((call) => call.path.startsWith('/api/email_inbox/drafts/')).map((call) => [call.path, call.body]);
  return { ...m, table, paths };
}

describe('DraftsTable: «Scheduled»', () => {
  it('follows the person’s scheduled emails and downloads them as they are searched, with each state in words', async () => {
    const m = await mountScheduled();
    expect(m.params('email_inbox.draft.list')).toEqual([{ scheduled: true, limit: 50, offset: 0 }]);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'email_inbox.draft.list', params: { scheduled: true } });
    expect(filtersSaid(await downloadList(m.wrapper, 'pdf'))).toEqual(['Vista: Programados']);
    const columns = prop<{ key: string; exportKey?: string; exportOnly?: boolean; exportOptions?: unknown }[]>(m.table(), 'columns');
    expect(columns[0].exportKey ?? columns[0].key).toBe('recipients');
    expect(columns.find((column) => column.key === 'status')).toMatchObject({
      exportOnly: true,
      exportOptions: [
        { value: 'scheduled', label: 'Programado' },
        { value: 'failed', label: 'No enviado' },
      ],
    });
  });

  it('shows To with the subject and the start of the text under it, the account and when it leaves, or that it was not sent', async () => {
    const m = await mountScheduled();
    await m.result('email_inbox.draft.list', PAGE);
    expect(columnHeaders(m.wrapper)).toEqual(expect.arrayContaining(['Para', 'Cuenta', 'Se envía']));
    expect(columnHeaders(m.wrapper)).not.toContain('Asunto');
    const said = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"]`).map((cell) => words(cell.element));
    expect(said('email-inbox-draft-to')).toEqual(['Gestoría Olmo', 'Marcos Vidal']);
    expectUnderTo(m, { subject: 'Re: IVA del cuarto trimestre', preview: 'Te mando las facturas' });
    expect(said('email-inbox-scheduled-row-sends')).toEqual(['16 dic 2026, 8:00', 'No enviado']);
  });

  it('offers «Send now», «Change the time» and «Cancel the send»; one not sent offers «Retry»', async () => {
    const m = await mountScheduled();
    await m.result('email_inbox.draft.list', PAGE);
    expect(offeredRowActions(m.wrapper, 's1')).toEqual(['send-now', 'reschedule', 'cancel']);
    expect(offeredRowActions(m.wrapper, 's3')).toEqual(['retry', 'reschedule', 'cancel']);
  });

  it('names each row’s buttons with whom the email is for', async () => {
    const m = await mountScheduled();
    await m.result('email_inbox.draft.list', PAGE);
    const named = (id: string, action: string) => m.wrapper.get(`[data-testid="email-inbox-scheduled-list-row-${id}-${action}"]`).attributes('title');
    expect([named('s1', 'send-now'), named('s3', 'retry')]).toEqual(['Enviar ahora: Gestoría Olmo', 'Reintentar: Marcos Vidal']);
  });

  it('offers only «Take the draft» on one not sent whose author is gone or lost the account, and takes it', async () => {
    const m = await mountScheduled();
    const orphan = row({ ...FAILED, id: 's4', mine: false });
    await m.result('email_inbox.draft.list', { rows: [orphan], total: 1, limit: 50, offset: 0 });
    expect(offeredRowActions(m.wrapper, 's4')).toEqual(['take']);
    m.table().vm.$emit('action', { actionId: 'take', row: orphan });
    await flush();
    expect(m.paths()).toEqual([['/api/email_inbox/drafts/take', { id: 's4' }]]);
  });

  it('sends now, retries, cancels and changes the time of the row asked, with its version', async () => {
    const m = await mountScheduled();
    await m.result('email_inbox.draft.list', PAGE);
    m.table().vm.$emit('action', { actionId: 'send-now', row: LATER });
    m.table().vm.$emit('action', { actionId: 'retry', row: FAILED });
    m.table().vm.$emit('action', { actionId: 'cancel', row: LATER });
    await flush();
    m.table().vm.$emit('action', { actionId: 'reschedule', row: FAILED });
    await flush();
    const dialog = m.wrapper.findComponent(SendLaterDialog as unknown as Component);
    expect(prop(dialog, 'open')).toBe(true);
    dialog.vm.$emit('schedule', '2026-12-16T08:00:00.000Z');
    await flush();
    expect(m.paths()).toEqual([
      ['/api/email_inbox/drafts/send-now', { id: 's1', version: 3 }],
      ['/api/email_inbox/drafts/send-now', { id: 's3', version: 3 }],
      ['/api/email_inbox/drafts/cancel', { id: 's1' }],
      ['/api/email_inbox/drafts/schedule', { id: 's3', version: 3, send_at: '2026-12-16T08:00:00.000Z' }],
    ]);
  });

  it('opens the email tapped', async () => {
    const m = await mountScheduled();
    await m.result('email_inbox.draft.list', PAGE);
    m.table().vm.$emit('row-click', FAILED);
    expect(m.wrapper.emitted('open')).toEqual([[FAILED]]);
  });

  it('says there is nothing scheduled, and why it could not load', async () => {
    const m = await mountScheduled();
    await m.result('email_inbox.draft.list', { rows: [], total: 0, limit: 50, offset: 0 });
    expect(prop(m.wrapper.findComponent(EmptyState as unknown as Component), 'heading')).toBe('No hay nada programado.');
    m.net.lastStream().push(errorFrame(m.subId('email_inbox.draft.list'), 'boom'));
    await flush();
    expect(prop(m.table(), 'error')).toBe('No se pudieron cargar los programados');
  });
});
