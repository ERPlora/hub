// The team's side of the chat in the tests: a conversation as the server lists it and a message of its thread.
import type { ConversationOut, MessageOut } from '../operations';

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
