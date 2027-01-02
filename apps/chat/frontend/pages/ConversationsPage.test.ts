// Chat → Conversations (CHAT-F02, F03; the WORKBOOK's «Conversaciones»): the live `chat.conversation.list` in a
// server-side DataTable, the newest message first, 50 a page — the customer with the start of their last message and
// the mark of what is unread, when it came on the business's clock, open or closed —, the search and the filters by
// status and unread going to the server; a row opens its conversation in a window over the list, kept in the address,
// which is also where the team's email opens it; every state of the screen.
import { EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, listQueryOf, openRow } from '@erplora/ui/testing/data-table';
import { untitledIconButtons } from '@erplora/ui/testing';
import { describe, expect, it, vi } from 'vitest';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import {
  type BusinessMountOptions,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  OWNER,
  TEAM,
} from '../__tests__/mount-chat';
import { conversationRow, mountConversations } from '../__tests__/team';
import ConversationWindow from '../components/ConversationWindow.vue';
import type { ConversationOut } from '../../../../frontend/generated/operation-types/chat';
import ConversationsPage from './ConversationsPage.vue';
import source from './ConversationsPage.vue?raw';

const LIST = 'chat.conversation.list';
const CARMEN = conversationRow({ unread: true });
const LUIS = conversationRow({
  id: '01a16000-0000-7000-8000-0000000000c2',
  email: 'luis@correo.example',
  display_name: 'luis@correo.example',
  customer_id: null,
  customer_name: '',
  status: 'closed',
  last_message_at: '2030-03-11T18:00:00Z',
  last_message_preview: 'Gracias',
});
const PAGE = { rows: [CARMEN, LUIS], total: 2, limit: 50, offset: 0 };
const EMPTY = { rows: [], total: 0, limit: 50, offset: 0 };

type Column = { key: string; label: string; format?: (value: unknown, row: ConversationOut) => string };

async function setup(options: BusinessMountOptions = {}) {
  const s = await mountConversations(ConversationsPage, options);
  const { prop } = s;
  const cell = (key: string, row: ConversationOut) => {
    const column = prop<Column[]>('columns').find((found) => found.key === key)!;
    const value = (row as unknown as Record<string, unknown>)[key];
    return column.format ? column.format(value, row) : String(value);
  };
  const query = () => ({ ...s.router.currentRoute.value.query });
  return { ...s, cell, query };
}

describe('ConversationsPage: the list', () => {
  it('follows the conversations, the newest message first, 50 a page', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([{ limit: 50, offset: 0 }]);
    await s.result(LIST, PAGE);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Chat');
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, rowClickable: true, total: 2, pageSize: 50 });
    expect(s.prop<Column[]>('columns').map((column) => column.label)).toEqual(['Customer', 'Last message', 'Time', 'Status', 'Unread']);
    expect(listQueryOf(s.wrapper)).toEqual({ operation: LIST, params: {} });
  });

  it('names each by the card or the email, with the start of its last message, open or closed and what is unread', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    expect(s.cell('display_name', CARMEN)).toBe('Carmen Ruiz');
    expect(s.cell('last_message_preview', LUIS)).toBe('Gracias');
    expect(s.cell('status', LUIS)).toBe('Closed');
    expect(s.cell('unread', CARMEN)).toBe('Unread');
    expect(s.cell('unread', LUIS)).toBe('—');
    expect(s.wrapper.findAll('[data-testid=chat-conversations-unread-name]').map((name) => name.text())).toEqual(['Carmen Ruiz']);
  });

  it('downloads «Unread» as its cell says it, and a read one empty, where its cell says «—»', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    const unread = s.prop<{ key: string; exportOptions?: unknown }[]>('columns').find((column) => column.key === 'unread');
    expect(unread?.exportOptions).toEqual([
      { value: 'true', label: 'Unread' },
      { value: 'false', label: '' },
    ]);
  });

  it('says when the last message came on the business’s clock: the time today, «Yesterday», or the day and the month', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    vi.useFakeTimers({ now: new Date('2030-03-12T10:00:00Z'), toFake: ['Date'] });
    try {
      expect(s.cell('last_message_at', CARMEN).replace(/\s/g, ' ')).toBe('10:00 AM');
      expect(s.cell('last_message_at', LUIS)).toBe('Yesterday');
      expect(s.cell('last_message_at', conversationRow({ last_message_at: '2030-03-01T10:00:00Z' }))).toBe('Mar 1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('on a phone keeps the customer and the time; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.result(LIST, PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Customer', 'Time']);
    expect(Object.keys(await openRow(s.wrapper, LUIS.id))).toEqual(['Last message', 'Status', 'Unread']);
  });

  it('the search and the filters go to the server from the first page', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'carmen');
    await flush();
    expect(s.params(LIST)).toEqual([{ search: 'carmen', limit: 50, offset: 0 }]);
    s.table().vm.$emit('filtersChange', { status: 'closed', unread: 'true' });
    await flush();
    expect(s.params(LIST)).toEqual([{ search: 'carmen', status: 'closed', unread: true, limit: 50, offset: 0 }]);
    expect(listQueryOf(s.wrapper)).toEqual({ operation: LIST, params: { search: 'carmen', status: 'closed', unread: true } });
  });

  it('the search says what it looks in: the email only for whoever sees it', async () => {
    const s = await setup({ session: { ...TEAM, permissions: [...TEAM.permissions, 'base.view_customer_contact'] } });
    expect(s.prop('searchPlaceholder')).toBe('Search email or name…');
    expect((await setup()).prop('searchPlaceholder')).toBe('Search name…');
  });

  it('empty, no results and a failure with «Try again»', async () => {
    const s = await setup();
    await s.result(LIST, EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No conversations yet.');
    s.table().vm.$emit('update:search', 'nadie');
    await flush();
    await s.result(LIST, EMPTY, { search: 'nadie' }, 2);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No conversation matches.');
    s.net.lastStream().push(errorFrame(s.subId(LIST, { search: 'nadie' }), 'internal_error'));
    await flush();
    expect(s.prop('error')).toBe('The conversations could not be loaded');
  });

  it('an app that is off here, or a person without its permission, sees the notice instead of the list', async () => {
    const off = await setup();
    off.net.lastStream().push(errorFrame(off.subId(LIST), 'app_inactive'));
    await flush();
    expect(off.find('chat-conversations-inactive').text()).toBe('This app is not active in this business');
    expect(off.table().exists()).toBe(false);
    const denied = await setup();
    denied.net.lastStream().push(errorFrame(denied.subId(LIST), 'permission_denied'));
    await flush();
    expect(denied.find('chat-conversations-forbidden').text()).toBe('You do not have permission');
  });

  it('the list fills the page, from the topbar to the tabbar', async () => {
    expect(listFillProblems((await setup()).wrapper)).toEqual([]);
  });

  it('every button that is only an icon says what it does', () => {
    expect(untitledIconButtons(source)).toEqual([]);
  });
});

describe('ConversationsPage: the conversation in its window', () => {
  it('a row, or its «Open», opens it over the list and in the address; its close button takes it away', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    expect(s.prop<{ id: string; label: string }[]>('actions').map((action) => [action.id, action.label])).toEqual([['open', 'Open']]);
    s.table().vm.$emit('rowClick', CARMEN);
    await flush();
    expect(s.query()).toEqual({ conversation: CARMEN.id });
    expect(s.wrapper.findComponent(ConversationWindow).props('conversationId')).toBe(CARMEN.id);
    s.table().vm.$emit('action', { actionId: 'open', row: LUIS });
    await flush();
    expect(s.wrapper.findComponent(ConversationWindow).props('conversationId')).toBe(LUIS.id);
    s.wrapper.findComponent(ConversationWindow).vm.$emit('close');
    await flush();
    expect(s.query()).toEqual({});
    expect(s.wrapper.findComponent(ConversationWindow).props('conversationId')).toBe('');
  });

  it('the address of the team’s email opens that conversation (`?conversation=`)', async () => {
    const s = await setup({ path: `/chat/conversations?conversation=${LUIS.id}` });
    expect(s.wrapper.findComponent(ConversationWindow).props('conversationId')).toBe(LUIS.id);
  });

  it('without access to the list, no conversation opens', async () => {
    const s = await setup({ path: `/chat/conversations?conversation=${LUIS.id}` });
    s.net.lastStream().push(errorFrame(s.subId(LIST), 'permission_denied'));
    await flush();
    expect(s.wrapper.findComponent(ConversationWindow).exists()).toBe(false);
  });
});

describe('ConversationsPage: Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(LIST, PAGE);
    expect(s.prop<Column[]>('columns').map((column) => column.label)).toEqual(['Cliente', 'Último mensaje', 'Hora', 'Estado', 'Sin leer']);
    expect(s.cell('status', CARMEN)).toBe('Abierta');
    expect(s.cell('unread', CARMEN)).toBe('Sin leer');
    expect(s.prop('searchPlaceholder')).toBe('Buscar nombre…');
  });
});

describe('ConversationsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup(), [['conversations', 'Conversations']]);
  itPaintsTheTabsItsSessionOpens(
    () => setup({ session: OWNER }),
    [
      ['conversations', 'Conversations'],
      ['settings', 'Settings'],
    ],
  );
});
