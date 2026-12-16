// «Drafts» (EMAIL_INBOX-F26): the person's own drafts in one table, the latest first: To, the subject with the start of
// the text, the account and when it was saved (on the business clock); searched; a tap (or «Open») opens it; its
// loading, empty and error states.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, listQueryOf } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { errorFrame, flush, mountInbox, prop, words } from '../__tests__/mount-inbox';
import type { DraftRowOut } from '../operations/drafts';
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
  ...over,
});

const ROWS = [row(), row({ id: 'd2', conversation_id: 'c1', to: [{ address: 'lucia@cliente.example', name: '' }], subject: 'Re: Cena', saved_at: '2026-12-02T20:05:00Z' })];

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

  it('shows To, the subject with its start, the account and when it was saved', async () => {
    const m = await mountTable();
    await m.result('email_inbox.draft.list', { rows: ROWS, total: 2, limit: 50, offset: 0 });
    expect(columnHeaders(m.wrapper)).toEqual(expect.arrayContaining(['To', 'Subject', 'Account', 'Saved']));
    const cells = m.wrapper.findAll('[data-testid="email-inbox-draft-to"]').map((cell) => words(cell.element));
    expect(cells).toEqual(['Frutas Dávila', 'lucia@cliente.example']);
    expect(words(m.wrapper.findAll('[data-testid="email-inbox-draft-subject"]')[0].element)).toBe('Pedido de cítricos — Dos cajas de naranjas');
    const saved = prop<{ key: string; format?: (v: unknown) => string }[]>(m.table(), 'columns').find((c) => c.key === 'saved_at');
    expect([saved?.format?.('2026-12-03T11:20:00Z'), saved?.format?.('2026-12-02T20:05:00Z')]).toEqual(['12:20 PM', 'Yesterday']);
  });

  it('searches with what is typed', async () => {
    const m = await mountTable();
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
