// The conversations of the chosen account and view (EMAIL_INBOX-F09, F11): each row says the contact (bold with a dot
// while it has unread emails) and under it the subject with the start of the text, the account (only in «All»), who it
// is assigned to, its status and when the last email came, with its attachments and its unread emails; a tap (or
// «Open») opens it; «Write an email» for whoever may answer; the order; every state.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, downloadList, listQueryOf, openRow, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { conversation, EMPLOYEE, ionValue, mountInbox, READER, words, prop } from '../__tests__/mount-inbox';
import ConversationTable from './ConversationTable.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */

const ROWS = [
  conversation(),
  conversation({
    id: 'c2',
    display_name: 'Ana Beltrán',
    unread_count: 0,
    assigned_to_id: 'p1',
    assigned_to_name: 'Marta',
    status: 'pending',
    has_attachments: true,
    account_address: 'info@salon.example',
  }),
];

/** What the inbox asks its list for, without the page. */
const QUERY = { view: 'important', search: 'cita', order: 'newest', status: 'open' };

async function mountTable(props: Record<string, unknown> = {}, session?: typeof EMPLOYEE) {
  const m = await mountInbox(ConversationTable, {
    session,
    props: { rows: ROWS, total: 2, loading: false, page: 0, pageSize: 50, showAccount: true, filtered: false, search: '', order: 'newest', query: QUERY, zone: 'Europe/Madrid', filters: {}, filterFields: [], ...props },
  });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const row = (index: number) => m.wrapper.findAll('[data-testid="email-inbox-contact"]')[index];
  return { ...m, table, row };
}

describe('ConversationTable', () => {
  it('hands its table the query of the inbox for «Download» and «Analyze» (BASE-F138, REPORTS-F09)', async () => {
    const { wrapper } = await mountTable();
    expect(listQueryOf(wrapper)).toEqual({ operation: 'email_inbox.conversation.list', params: QUERY });
  });

  it('marks the contact of a conversation with unread emails', async () => {
    const { row } = await mountTable();
    expect(row(0).classes()).toContain('ei-contact--unread');
    expect(row(0).text()).toContain('Carmen Ruiz');
    expect(row(1).classes()).not.toContain('ei-contact--unread');
  });

  it('on a phone keeps the contact with its subject and when the last email came; the rest waits under the row', async () => {
    layOutPhone();
    const { wrapper } = await mountTable();
    expect(columnHeaders(wrapper)).toEqual(['Contact', 'Last email']);
    expect(Object.keys(await openRow(wrapper, 'c2'))).toEqual(['Account', 'Assigned to', 'Status']);
  });

  it('says the subject with the start of the text under the contact, who it is assigned to and its status', async () => {
    const { wrapper, row } = await mountTable();
    expect(columnHeaders(wrapper)).not.toContain('Subject');
    const summary = row(0).find('[data-testid="email-inbox-summary"]');
    expect(summary.text().replace(/\s+/g, ' ')).toBe('Cambiar mi cita del viernes — ¿Podría pasar la cita del viernes?');
    expect(summary.classes()).toContain('ei-summary--unread');
    expect(row(1).find('[data-testid="email-inbox-summary"]').classes()).not.toContain('ei-summary--unread');
    const assignees = wrapper.findAll('[data-testid="email-inbox-assignee"]').map((s) => words(s.element));
    expect(assignees).toEqual(['Unassigned', 'M Marta']);
    const statuses = wrapper.findAll('[data-testid="email-inbox-status"]').map((s) => s.text().trim());
    expect(statuses).toEqual(['Open', 'Pending']);
  });

  it('names the account only in «All»', async () => {
    const all = await mountTable();
    expect(prop<{ key: string }[]>(all.table(), 'columns').map((c: { key: string }) => c.key)).toContain('account_address');
    const one = await mountTable({ showAccount: false });
    expect(prop<{ key: string }[]>(one.table(), 'columns').map((c: { key: string }) => c.key)).not.toContain('account_address');
  });

  it('says when the last email came, with its attachments and its unread emails', async () => {
    const { wrapper } = await mountTable();
    const when = wrapper.findAll('[data-testid="email-inbox-when"]');
    expect(when[0].find('[data-testid="email-inbox-unread"]').text()).toBe('1');
    expect(when[0].find('[data-testid="email-inbox-attachments"]').exists()).toBe(false);
    expect(when[1].find('[data-testid="email-inbox-attachments"]').attributes('aria-label')).toBe('With attachments');
    expect(when[1].find('[data-testid="email-inbox-unread"]').exists()).toBe(false);
  });

  it('marks the row of the conversation open beside the list', async () => {
    const { wrapper } = await mountTable({ current: 'c2' });
    const marked = wrapper.findAll('.data-table__row--current');
    expect(marked).toHaveLength(1);
    expect(marked[0].text()).toContain('Ana Beltrán');
    const none = await mountTable();
    expect(none.wrapper.findAll('.data-table__row--current')).toHaveLength(0);
  });

  it('opens a conversation by its row or by «Open»', async () => {
    const { table, wrapper } = await mountTable();
    table().vm.$emit('rowClick', ROWS[1]);
    table().vm.$emit('action', { actionId: 'open', row: ROWS[0] });
    expect(wrapper.emitted('open')).toEqual([[ROWS[1]], [ROWS[0]]]);
    expect(prop<object[]>(table(), 'actions')[0]).toMatchObject({ id: 'open', label: 'Open', icon: 'ion:open-outline', pinned: true });
  });

  it('offers «Write an email» only to whoever may answer', async () => {
    const admin = await mountTable();
    expect(prop(admin.table(), 'primaryAction')).toEqual({ label: 'Write an email', icon: 'ion:create-outline' });
    admin.table().vm.$emit('primaryAction');
    expect(admin.wrapper.emitted('compose')).toHaveLength(1);
    const reader = await mountTable({}, READER);
    expect(prop(reader.table(), 'primaryAction')).toBeUndefined();
  });

  it('changes the order between the newest and the oldest first', async () => {
    const { find, wrapper } = await mountTable();
    const order = find('email-inbox-order');
    expect(order.attributes('aria-label')).toBe('Order');
    expect(order.findAll('ion-select-option').map((o) => o.text())).toEqual(['Newest first', 'Oldest first']);
    await ionValue(order.element, 'oldest');
    expect(wrapper.emitted('update:order')).toEqual([['oldest']]);
  });

  it('pages on the server and hands on what the list asks', async () => {
    const { table, wrapper } = await mountTable({ total: 120, page: 1 });
    expect(table().props()).toMatchObject({ serverSide: true, total: 120, page: 1, pageSize: 50, searchable: true, fill: true });
    // 50 a page, as the WORKBOOK says, and the few columns it has: no chooser of either.
    expect(table().props()).toMatchObject({ pageSizeChooser: false, columnPicker: false });
    table().vm.$emit('pageChange', 2);
    table().vm.$emit('loadMore');
    table().vm.$emit('retry');
    table().vm.$emit('update:search', 'boda');
    expect(wrapper.emitted('pageChange')).toEqual([[2]]);
    expect(wrapper.emitted('loadMore')).toHaveLength(1);
    expect(wrapper.emitted('retry')).toHaveLength(1);
    expect(wrapper.emitted('update:search')).toEqual([['boda']]);
  });

  it('paints the filters it is given and hands up the ones applied', async () => {
    const fields = [{ key: 'unread', type: 'boolean', label: 'Unread' }];
    const { table, wrapper } = await mountTable({ filters: { unread: 'true' }, filterFields: fields });
    expect(table().props()).toMatchObject({ filters: { unread: 'true' }, filterFields: fields });
    table().vm.$emit('filtersChange', { status: 'open' });
    expect(wrapper.emitted('filtersChange')).toEqual([[{ status: 'open' }]]);
  });

  it('marks the conversations with a reply being written, the person’s own or somebody else’s', async () => {
    const rows = [
      conversation({ draft_author_id: '01a16000-0000-7000-8000-0000000000a1', draft_author_name: 'Lucía' }),
      conversation({ id: 'c2', draft_author_id: 'p1', draft_author_name: 'Marta' }),
      conversation({ id: 'c3' }),
    ];
    const { wrapper } = await mountTable({ rows, total: 3 });
    const marks = wrapper.findAll('[data-testid="email-inbox-summary"]').map((cell) => cell.find('[data-testid="email-inbox-draft-mark"]'));
    expect(marks.map((mark) => (mark.exists() ? mark.text() : ''))).toEqual(['Draft', 'Draft by Marta', '']);
  });

  it('marks the conversations with an email scheduled, or not sent, when no reply is being written', async () => {
    const rows = [
      conversation({ scheduled_state: 'scheduled' }),
      conversation({ id: 'c2', scheduled_state: 'failed' }),
      conversation({ id: 'c3', scheduled_state: 'failed', draft_author_id: 'p1', draft_author_name: 'Marta' }),
    ];
    const { wrapper } = await mountTable({ rows, total: 3 });
    const marks = wrapper.findAll('[data-testid="email-inbox-summary"]').map((cell) => cell.find('[data-testid="email-inbox-draft-mark"]'));
    expect(marks.map((mark) => (mark.exists() ? mark.text() : ''))).toEqual(['Scheduled', 'Not sent', 'Draft by Marta']);
  });

  it('says there are no conversations, or no results when the list is narrowed', async () => {
    const empty = await mountTable({ rows: [], total: 0 });
    const heading = (m: Awaited<ReturnType<typeof mountTable>>) => prop(m.wrapper.findComponent(EmptyState as unknown as Component), 'heading');
    expect(heading(empty)).toBe('No conversations.');
    const none = await mountTable({ rows: [], total: 0, filtered: true });
    expect(heading(none)).toBe('No results');
  });

  it('says why the list could not be loaded, with «Retry»', async () => {
    const { table } = await mountTable({ rows: [], total: 0, error: 'Server down' });
    expect(prop(table(), 'error')).toBe('Server down');
    expect(prop(table(), 'labels')).toMatchObject({ retry: 'Retry' });
  });
});

describe('ConversationTable: what «Download» writes', () => {
  it('the subject in its own column, which the table never paints, since it goes under the contact', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountInbox(ConversationTable, {
      props: { rows: ROWS, total: 2, loading: false, page: 0, pageSize: 50, showAccount: true, filtered: false, search: '', order: 'newest', query: QUERY, zone: 'Europe/Madrid', filters: {}, filterFields: [] },
      provide: provideListTools({ exportList }),
    });
    const request = await downloadList(m.wrapper, 'xlsx');
    expect(request.columns.map((column) => [column.key, column.label])).toEqual([
      ['display_name', 'Contact'],
      ['subject', 'Subject'],
      ['account_address', 'Account'],
      ['assigned_to_name', 'Assigned to'],
      ['status', 'Status'],
      ['last_message_at', 'Last email'],
      ['unread_count', 'Unread'],
    ]);
    expect(columnHeaders(m.wrapper)).not.toContain('Subject');
    expect(m.wrapper.find('.data-table__expand').exists(), 'no row opens only to repeat its subject').toBe(false);
  });

  it('the unread emails «Last email» paints beside the time, in a column of their own the table never paints (hub#4939)', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountInbox(ConversationTable, {
      props: { rows: ROWS, total: 2, loading: false, page: 0, pageSize: 50, showAccount: false, filtered: false, search: '', order: 'newest', query: QUERY, zone: 'Europe/Madrid', filters: {}, filterFields: [] },
      provide: provideListTools({ exportList }),
    });
    const request = await downloadList(m.wrapper, 'csv');
    expect(request.columns.slice(-2).map((column) => [column.key, column.label])).toEqual([
      ['last_message_at', 'Last email'],
      ['unread_count', 'Unread'],
    ]);
    expect(columnHeaders(m.wrapper)).not.toContain('Unread');
  });

  it('each status in words', async () => {
    const { table } = await mountTable();
    const columns = table().props('columns' as never) as { key: string; exportKey?: string; exportOptions?: unknown }[];
    expect(columns.find((column) => column.key === 'status')?.exportOptions).toEqual([
      { value: 'open', label: 'Open' },
      { value: 'pending', label: 'Pending' },
      { value: 'closed', label: 'Closed' },
    ]);
  });
});
