// Types of apps/email_inbox/schemas/messages.py, sending.py and attachments.py for the SDK; what they follow, in
// ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ConversationRefIn, PageIn } from './fields';

export type MessageStatus = 'received' | 'queued' | 'sending' | 'sent' | 'failed';

export interface MessageListIn extends ConversationRefIn, PageIn {}

export interface MessageAddressOut {
  address: string;
  name: string;
}

export interface MessageFileOut {
  id: string;
  name: string;
  content_type: string;
  size: number;
  content_id: string;
}

export interface MessageOut {
  id: string;
  conversation_id: string;
  direction: 'inbound' | 'outbound';
  /** hub: sent from the Hub; mailbox: read from the mailbox; chat: written by the business's chat. */
  origin: 'mailbox' | 'hub' | 'chat';
  status: MessageStatus;
  from_name: string;
  from_address: string | null;
  to: MessageAddressOut[] | null;
  cc: MessageAddressOut[] | null;
  reply_to: MessageAddressOut[] | null;
  subject: string;
  sent_at: string;
  text: string;
  quoted: string;
  /** Sanitized by the server: nothing active and no image from outside. */
  html: string;
  attachments: MessageFileOut[];
  incomplete: boolean;
  sent_by_name: string;
  error_code: string;
  error_message: string;
  /** The email of this conversation it answers (its In-Reply-To), if the conversation has it. */
  answers_id: string | null;
}

export interface AttachmentIn {
  name: string;
  content_type?: string;
  /** The file, in base64. */
  data: string;
}

export interface SendIn {
  conversation_id?: string;
  account_id?: string;
  to?: string[];
  cc?: string[];
  subject?: string;
  text?: string;
  attachments?: AttachmentIn[];
  /** A key of the caller's own for this email, the same on a retry: never sent twice. */
  send_key: string;
}

export interface SentOut {
  id: string;
  conversation_id: string;
  account_id: string;
  status: MessageStatus;
  error_code: string;
  error_message: string;
}

export interface AttachmentFetchIn {
  conversation_id: string;
  attachment_id: string;
}

export interface AttachmentOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'email_inbox.message.list': { input: MessageListIn; output: Page<MessageOut> };
    'email_inbox.message.send': { input: SendIn; output: SentOut };
    'email_inbox.message.retry': { input: { id: string }; output: SentOut };
    'email_inbox.attachment.fetch': { input: AttachmentFetchIn; output: AttachmentOut };
  }
}
