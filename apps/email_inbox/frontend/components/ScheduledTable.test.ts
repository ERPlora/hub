// «Scheduled» (EMAIL_INBOX-F29, F30): the person's scheduled emails in one table, the one that leaves first at the top:
// To, the subject with the start of the text, the account and when it leaves (on the business clock), or «Not sent»;
// searched and downloaded, the download saying each one's state in words; its row actions «Send now» (on one not sent,
// «Retry»), «Change the time» and, in the three dots, «Cancel the send»; a tap opens it; loading, empty and error.
import { DataTable, EmptyState, SendLaterDialog } from '@erplora/ui/components';
import { columnHeaders, listQueryOf, offeredRowActions } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { errorFrame, flush, mountInbox, prop, words } from '../__tests__/mount-inbox';
import type { DraftRowOut } from '../operations/drafts';
import ScheduledTable from './ScheduledTable.vue';

const row = (over: Partial<DraftRowOut> = {}): DraftRowOut => ({
  id: 's1',
  conversation_id: 'c1',
  account_id: 'a1',
  account_address: 'hola@casalumbre.example',
  to: [{ address: 'gestoria@olmo.example', name: 'Gestoría Olmo' }],
  recipients: 'Gestoría Olmo',
  subject: 'Re: IVA del cuarto trimestre',
  preview: 'Te mando las facturas',
  saved_at: '2026-12-15T11:20:00Z',
  status: 'scheduled',
  send_at: '2026-12-16T07:00:00Z',
  error: '',
  version: 3,
  ...over,
});
const FAILED = row({ id: 's3', recipients: 'Marcos Vidal', status: 'failed', send_at: '2026-12-15T07:00:00Z', error: 'La cuenta pide revisar la contraseña' });
const ROWS = [row(), FAILED];
const PAGE = { rows: ROWS, total: 2, limit: 50, offset: 0 };

async function mountTable() {
  const m = await mountInbox(ScheduledTable, {
    locale: 'es',
    props: { zone: 'Europe/Madrid' },
    api: () => Response.json({ left: true, message_id: 's1', conversation_id: 'c1', reason: '' }),
  });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const paths = () => m.sent().filter((call) => call.path.startsWith('/api/email_inbox/drafts/')).map((call) => [call.path, call.body]);
  return { ...m, table, paths };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('ScheduledTable', () => {
  it('follows the person’s scheduled emails and downloads them as they are searched, with each state in words', async () => {
    const m = await mountTable();
    expect(m.params('email_inbox.draft.list')).toEqual([{ scheduled: true, limit: 50, offset: 0 }]);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'email_inbox.draft.list', params: { scheduled: true } });
    const columns = prop<{ key: string; exportKey?: string; exportOnly?: boolean; exportOptions?: unknown }[]>(m.table(), 'columns');
    expect(columns.find((column) => column.key === 'to')?.exportKey).toBe('recipients');
    expect(columns.find((column) => column.key === 'status')).toMatchObject({
      exportOnly: true,
      exportOptions: [
        { value: 'scheduled', label: 'Programado' },
        { value: 'failed', label: 'No enviado' },
      ],
    });
  });

  it('shows To, the subject with its start, the account and when it leaves, or that it was not sent', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', PAGE);
    expect(columnHeaders(m.wrapper)).toEqual(expect.arrayContaining(['Para', 'Asunto', 'Cuenta', 'Se envía']));
    const said = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"]`).map((cell) => words(cell.element));
    expect(said('email-inbox-scheduled-row-to')).toEqual(['Gestoría Olmo', 'Marcos Vidal']);
    expect(said('email-inbox-scheduled-row-subject')[0]).toBe('Re: IVA del cuarto trimestre — Te mando las facturas');
    expect(said('email-inbox-scheduled-row-sends')).toEqual(['16 dic 2026, 8:00', 'No enviado']);
  });

  it('offers «Send now», «Change the time» and «Cancel the send»; one not sent offers «Retry»', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', PAGE);
    expect(offeredRowActions(m.wrapper, 's1')).toEqual(['send-now', 'reschedule', 'cancel']);
    expect(offeredRowActions(m.wrapper, 's3')).toEqual(['retry', 'reschedule', 'cancel']);
  });

  it('sends now, retries, cancels and changes the time of the row asked, with its version', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', PAGE);
    m.table().vm.$emit('action', { actionId: 'send-now', row: ROWS[0] });
    m.table().vm.$emit('action', { actionId: 'retry', row: FAILED });
    m.table().vm.$emit('action', { actionId: 'cancel', row: ROWS[0] });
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
    const m = await mountTable();
    await m.result('email_inbox.draft.list', PAGE);
    m.table().vm.$emit('row-click', ROWS[1]);
    expect(m.wrapper.emitted('open')).toEqual([[ROWS[1]]]);
  });

  it('says there is nothing scheduled, and why it could not load', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', { rows: [], total: 0, limit: 50, offset: 0 });
    expect(prop(m.wrapper.findComponent(EmptyState as unknown as Component), 'heading')).toBe('No hay nada programado.');
    m.net.lastStream().push(errorFrame(m.subId('email_inbox.draft.list'), 'boom'));
    await flush();
    expect(prop(m.table(), 'error')).toBe('No se pudieron cargar los programados');
  });
});
