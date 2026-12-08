// The WhatsApp conversations' list hands its table the query it reads with (BASE-F138, REPORTS-F09): the table's
// «Download» and the pieces of its toolbar read every conversation with the search, the filters and the order it has
// set, never the page on screen.
import { DataTable } from '@erplora/ui/components';
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import InboxPage from './InboxPage.vue';

describe('InboxPage: the query of the list', () => {
  it('is the conversations with the search, the filters and the order the list has set, never its page', async () => {
    const m = await mountInbox(InboxPage);
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'whatsapp_inbox.conversation.list', params: { sort: 'last_message_at', dir: 'desc' } });
    table.vm.$emit('filtersChange', { status: 'pending', unread: 'true' });
    table.vm.$emit('update:search', ' ana ');
    await flush();
    expect(listQueryOf(m.wrapper)).toEqual({
      operation: 'whatsapp_inbox.conversation.list',
      params: { status: 'pending', unread: true, search: 'ana', sort: 'last_message_at', dir: 'desc' },
    });
  });
});

describe('InboxPage: what «Download» writes', () => {
  it('the contact as the list names them', async () => {
    const m = await mountInbox(InboxPage);
    await m.live();
    const columns = m.wrapper.findComponent(DataTable as unknown as Component).props('columns' as never) as { key: string; exportKey?: string }[];
    expect(columns.find((column) => column.key === 'contact')?.exportKey).toBe('display_name');
  });
});
