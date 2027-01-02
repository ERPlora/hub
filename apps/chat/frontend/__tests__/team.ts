// The team's side of the chat in the tests: a conversation as the server lists it, a message of its thread and a list of
// conversations mounted for the team.
import { DataTable } from '@erplora/ui/components';
import type { Component } from 'vue';

import type { ConversationOut, MessageOut } from '../../../../frontend/generated/operation-types/chat';
import { type BusinessMountOptions, mountTeam } from './mount-chat';

export const CONVERSATION = '01a16000-0000-7000-8000-0000000000c1';

/** Where the team blocks and unblocks the visitor of a conversation. */
export const BLOCK = '/api/chat/conversations/block';
export const UNBLOCK = '/api/chat/conversations/unblock';

export function conversationRow(over: Partial<ConversationOut> = {}): ConversationOut {
  return {
    id: CONVERSATION,
    email: 'carmen@correo.example',
    display_name: 'Carmen Ruiz',
    customer_id: '01a16000-0000-7000-8000-0000000000d1',
    customer_name: 'Carmen Ruiz',
    status: 'open',
    unread: false,
    replies_left: 3,
    emails: true,
    blocked: false,
    started_at: '2030-03-12T08:00:00Z',
    last_message_at: '2030-03-12T09:00:00Z',
    last_message_preview: '¿Tenéis hueco el sábado?',
    ...over,
  };
}

export function message(id: string, over: Partial<MessageOut> = {}): MessageOut {
  return {
    id,
    author: 'customer',
    author_name: '',
    text: `Message ${id}`,
    created_at: '2030-03-12T09:00:00Z',
    attachments: [],
    ...over,
  };
}

/** `component`, a list of conversations, mounted for the team on the business's clock, with its table and its props. */
export async function mountConversations(component: Component, options: BusinessMountOptions = {}) {
  const s = await mountTeam(component, options);
  await s.live();
  await s.result('base.business.get', { timezone: 'Europe/Madrid' });
  const table = () => s.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...s, table, prop };
}
