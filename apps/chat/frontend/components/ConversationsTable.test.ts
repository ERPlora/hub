// ConversationsTable (CHAT-F02, CHAT-F21): the conversations' table, the live `chat.conversation.list`, the newest
// message first, 50 a page — the customer in bold while something is unread, the start of the last message, its time,
// open or closed (and «Blocked» for a blocked visitor) and unread —; a row, or its «Open», asks to open its conversation. On the conversations' screen it is
// searched, filtered, downloaded and kept in the address (ConversationsPage.test.ts); in the topbar's window, over any
// screen, it is the plain list, which leaves the address of the screen under it alone.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { type BusinessMountOptions, errorFrame, flush, mountTeam } from '../__tests__/mount-chat';
import { conversationRow } from '../__tests__/team';
import ConversationsTable from './ConversationsTable.vue';

const LIST = 'chat.conversation.list';
const CARMEN = conversationRow({ unread: true });
const LUIS = conversationRow({ id: '01a16000-0000-7000-8000-0000000000c2', display_name: 'luis@correo.example', unread: false });
const PAGE = { rows: [CARMEN, LUIS], total: 2, limit: 50, offset: 0 };

type Column = { key: string; label: string; filter?: unknown };

async function inWindow(options: BusinessMountOptions = {}) {
  const s = await mountTeam(ConversationsTable, { props: { inWindow: true }, path: '/sale/pos?tab=open', ...options });
  await s.live();
  await s.result('base.business.get', { timezone: 'Europe/Madrid' });
  const table = () => s.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...s, table, prop };
}

describe('ConversationsTable in the topbar’s window', () => {
  it('is the plain list, the newest message first, 50 a page: no search, no filters, no download', async () => {
    const s = await inWindow();
    expect(s.params(LIST)).toEqual([{ limit: 50, offset: 0 }]);
    await s.result(LIST, PAGE);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: false, rowClickable: true, fill: true, total: 2 });
    expect(s.prop('routeQuery')).toBe(false);
    expect(s.prop('listQuery')).toBeUndefined();
    expect(s.prop<Column[]>('columns').map((column) => column.label)).toEqual(['Customer', 'Last message', 'Time', 'Status', 'Unread']);
    expect(s.prop<Column[]>('columns').filter((column) => column.filter)).toEqual([]);
    expect(s.prop('testid')).toBe('chat-bar-conversations');
  });

  it('marks the customer of a conversation with something unread', async () => {
    const s = await inWindow();
    await s.result(LIST, PAGE);
    expect(s.wrapper.findAll('[data-testid=chat-bar-conversations-unread-name]').map((name) => name.text())).toEqual(['Carmen Ruiz']);
  });

  it('says «Blocked» beside the status of a blocked visitor (CHAT-F22)', async () => {
    const s = await inWindow();
    await s.result(LIST, { ...PAGE, rows: [conversationRow({ blocked: true }), LUIS] });
    expect(s.wrapper.findAll('[data-testid=chat-bar-conversations-blocked]').map((pill) => pill.text())).toEqual(['Blocked']);
  });

  it('a row, or its «Open», asks to open its conversation, and the screen’s address stays as it was', async () => {
    const s = await inWindow();
    await s.result(LIST, PAGE);
    s.table().vm.$emit('rowClick', CARMEN);
    s.table().vm.$emit('action', { actionId: 'open', row: LUIS });
    await flush();
    expect(s.wrapper.emitted('open')).toEqual([[CARMEN.id], [LUIS.id]]);
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos?tab=open');
  });

  it('says when there is none, and a failure with «Try again»', async () => {
    const s = await inWindow();
    await s.result(LIST, { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No conversations yet.');
    s.net.lastStream().push(errorFrame(s.subId(LIST), 'internal_error'));
    await flush();
    expect(s.prop('error')).toBe('The conversations could not be loaded');
  });

  it('without access, the notice instead of the list, and it says it is shut out', async () => {
    const s = await inWindow();
    s.net.lastStream().push(errorFrame(s.subId(LIST), 'permission_denied'));
    await flush();
    expect(s.find('chat-bar-conversations-forbidden').text()).toBe('You do not have permission');
    expect(s.table().exists()).toBe(false);
    expect(s.wrapper.emitted('blocked')).toEqual([[true]]);
  });

  it('speaks Spanish', async () => {
    const s = await inWindow({ locale: 'es' });
    await s.result(LIST, PAGE);
    expect(s.prop<Column[]>('columns').map((column) => column.label)).toEqual(['Cliente', 'Último mensaje', 'Hora', 'Estado', 'Sin leer']);
    await s.result(LIST, { ...PAGE, rows: [conversationRow({ blocked: true })] }, {}, 2);
    expect(s.find('chat-bar-conversations-blocked').text()).toBe('Bloqueado');
  });
});
