// Types of apps/whatsapp_inbox/schemas/messages.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ConversationRefIn, PageIn } from './fields';

export type MessageStatus = 'received' | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface MessageListIn extends ConversationRefIn, PageIn {}

export interface MessageOut {
  id: string;
  conversation_id: string;
  direction: 'inbound' | 'outbound';
  origin: 'customer' | 'phone_app' | 'hub';
  source: 'live' | 'history';
  kind: string;
  body: string;
  media_url: string;
  media_mime_type: string;
  media_filename: string;
  media_caption: string;
  template_name: string;
  status: MessageStatus;
  error_code: string;
  error_message: string;
  /** Meta's id; `null` while the message has not left. */
  wa_message_id: string | null;
  reply_to: string;
  /** The id of the option the customer tapped (a quick reply, a button or list row). */
  reply_id: string;
  sent_by_name: string;
  sent_at: string;
  status_at: string | null;
}

export interface MessageRefIn {
  id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.message.list': { input: MessageListIn; output: Page<MessageOut> };
    'whatsapp_inbox.message.retry': { input: MessageRefIn; output: MessageOut };
  }
}
