// Types of apps/chat/schemas for the SDK (`useLive`, `useCommand`, `client.api.call`). Written by hand, as
// `frontend/sdk-types.ts` is: keep it in step with the schemas and `frontend/generated/operations.json`. The public page's
// operations have no route of the team's API: its client posts them through base's public door, with the conversation's
// key in the body. The messages and their files are the same for the page and for the team.
import type { SupportChatMessage } from '@erplora/ui/components';

export interface NoIn {
  [key: string]: never;
}

export interface SettingsOut {
  open: boolean;
  page_url: string;
  website_button: boolean;
}

export interface SettingsIn {
  open?: boolean | null;
  website_button?: boolean | null;
}

export interface PublicPageOut {
  business_name: string;
  logo_url: string;
  privacy_policy_url: string;
  open: boolean;
  website_button: boolean;
  /** The business's published website; empty without one. */
  website_url: string;
}

export type MessageOut = SupportChatMessage;

export interface MessagesIn {
  conversation_id: string;
  before?: string;
  limit?: number;
}

export interface MessagesOut {
  messages: MessageOut[];
  has_more: boolean;
}

export interface PublicMessagesOut extends MessagesOut {
  /** Whether the customer gets each answer of the team by email; null with a provisional key, which cannot change it. */
  emails: boolean | null;
  /** Whether the business blocked this conversation: it can no longer write. */
  blocked: boolean;
}

/** The key of the email's link the page was opened with, which confirms that email. */
export interface PublicConfirmIn {
  key: string;
}

/** Nothing: the conversation opens as it did. */
export type PublicConfirmOut = Record<string, never>;

export interface PublicEmailsIn {
  key: string;
  /** True: send me each answer by email; false: stop these emails. */
  emails: boolean;
}

export interface PublicEmailsOut {
  emails: boolean;
}

export interface PublicMessagesIn {
  /** The conversation's key, as its first message gave it. */
  key: string;
  before?: string;
  limit?: number;
}

export interface PublicSendIn {
  /** The conversation's key; empty for the first message of a new one. */
  key?: string;
  /** With the first message. */
  email?: string;
  text: string;
  attachments: { name: string; content_type: string; data: string }[];
  /** The same on a retry of the same message: it is kept once. */
  client_key: string;
  /** The form's hidden field: a person leaves it empty. */
  website?: string;
}

export interface PublicSentOut {
  /** The key the page keeps for the next messages: the one it sent, or the provisional key of the conversation the
   *  message starts; '' when the email already had its conversation, whose link goes to that email. */
  key: string;
  /** None when the email already had its conversation: nothing of it is shown. */
  message: MessageOut | null;
}

export interface PublicAttachmentIn {
  key: string;
  attachment_id: string;
}

export interface AttachmentIn {
  conversation_id: string;
  attachment_id: string;
}

export interface AttachmentOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

export interface ConversationRef {
  conversation_id: string;
}

export type ConversationStatus = 'open' | 'closed';

export interface ConversationListIn {
  /** Part of the card's name, or of the email for whoever sees the customers' contact details. */
  search?: string;
  status?: ConversationStatus;
  unread?: boolean;
  limit?: number;
  offset?: number;
}

export interface ConversationOut {
  id: string;
  /** Null to whoever does not see the customers' contact details. */
  email: string | null;
  /** The card's name, else the email (masked to whoever does not see it). */
  display_name: string;
  customer_id: string | null;
  customer_name: string;
  status: ConversationStatus;
  unread: boolean;
  /** How many answers the team may still send until the customer writes again. */
  replies_left: number;
  /** Whether the customer gets each answer by email. */
  emails: boolean;
  /** Whether the team blocked the customer's email: they can no longer write. */
  blocked: boolean;
  started_at: string;
  last_message_at: string;
  last_message_preview: string;
}

export interface ConversationPage {
  rows: ConversationOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface UnreadCountOut {
  count: number;
}

export interface NoticesIn {
  since?: string;
  limit?: number;
}

export interface NoticeOut {
  id: string;
  /** When the customer wrote their last message, still unread. */
  at: string;
  display_name: string;
  last_message_preview: string;
}

export interface NoticesOut {
  rows: NoticeOut[];
}

export interface SetStatusIn extends ConversationRef {
  status: ConversationStatus;
}

export interface SendIn extends ConversationRef {
  text: string;
  attachments: { name: string; content_type: string; data: string }[];
  /** The same on a retry of the same answer: it is kept once. */
  client_key: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'chat.settings.get': { input: NoIn; output: SettingsOut };
    'chat.settings.update': { input: SettingsIn; output: SettingsOut };
    'chat.public.page': { input: NoIn; output: PublicPageOut };
    'chat.public.messages': { input: PublicMessagesIn; output: PublicMessagesOut };
    'chat.public.confirm': { input: PublicConfirmIn; output: PublicConfirmOut };
    'chat.public.set_emails': { input: PublicEmailsIn; output: PublicEmailsOut };
    'chat.public.send': { input: PublicSendIn; output: PublicSentOut };
    'chat.public.attachment': { input: PublicAttachmentIn; output: AttachmentOut };
    'chat.conversation.list': { input: ConversationListIn; output: ConversationPage };
    'chat.conversation.get': { input: ConversationRef; output: ConversationOut };
    'chat.conversation.count_unread': { input: NoIn; output: UnreadCountOut };
    'chat.conversation.notices': { input: NoticesIn; output: NoticesOut };
    'chat.conversation.read': { input: ConversationRef; output: ConversationOut };
    'chat.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    'chat.conversation.block': { input: ConversationRef; output: ConversationOut };
    'chat.conversation.unblock': { input: ConversationRef; output: ConversationOut };
    'chat.message.list': { input: MessagesIn; output: MessagesOut };
    'chat.message.send': { input: SendIn; output: MessageOut };
    'chat.attachment.get': { input: AttachmentIn; output: AttachmentOut };
  }
}
