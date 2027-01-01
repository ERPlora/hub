// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseQrFileIn {
  /** png (to print) or svg (to scale). */
  format?: 'png' | 'svg';
}

export interface AttachmentIn {
  /** The conversation's id. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** The file, as the messages list it. */
  attachment_id: string;
}

export interface AttachmentOut {
  /** The file's name. */
  filename: string;
  /** Its type. */
  content_type: string;
  /** Its content, in base64. */
  content_base64: string;
}

export interface ConversationListIn {
  /** Part of the customer's card's name, or of their email for whoever sees the customers' contact details. */
  search?: string | null;
  /** Only the open ones, or only the closed ones. */
  status?: 'open' | 'closed' | null;
  /** True: only those with something unread; false: the others. */
  unread?: boolean | null;
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface ConversationOut {
  /** The conversation. */
  id: string;
  /** The email the customer gave. */
  email: string | null;
  /** Who it is with: their customer card's name, else their email (to whoever does not see the customers' contact details, masked: its first letter and its domain). */
  display_name: string;
  /** The customer card it is joined to. */
  customer_id: string | null;
  /** That card's name. */
  customer_name: string;
  /** open or closed. */
  status: 'open' | 'closed';
  /** Whether a message of the customer is still unread by the team. */
  unread: boolean;
  /** How many answers the team may still send until the customer writes again. */
  replies_left: number;
  /** Whether the customer gets each answer by email; no once they stopped them. */
  emails: boolean;
  /** Whether the team blocked the customer's email: they can no longer write. */
  blocked: boolean;
  /** When it started. */
  started_at: string;
  /** When its last message was written. */
  last_message_at: string;
  /** The start of its last message. */
  last_message_preview: string;
}

export interface ConversationPage {
  /** The conversations of this page, the newest message first. */
  rows: ConversationOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

/** A conversation as the team names it: by its id or, without it, by its customer (``conversation``). */
export interface ConversationRefIn {
  /** The conversation's id. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
}

export interface FileIn {
  /** The file's name. */
  name: string;
  /** Its type (image/jpeg). */
  content_type?: string;
  /** The file, in base64; from the assistant, the name of the one the person attached. */
  data: string;
}

export interface FileOut {
  /** The file. */
  id: string;
  /** Its name. */
  name: string;
  /** Its type. */
  content_type: string;
  /** Its size in bytes. */
  size: number;
}

export interface MessageOut {
  /** The message. */
  id: string;
  /** Who wrote it: the customer or the business. */
  author: 'customer' | 'agent';
  /** The name of whoever answered for the business; empty for the customer. */
  author_name: string;
  /** What they wrote. */
  text: string;
  /** When. */
  created_at: string;
  /** Its photos and files. */
  attachments: FileOut[];
}

export interface MessagesIn {
  /** The conversation's id. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** The oldest message already shown, for the earlier ones. */
  before?: string | null;
  /** How many messages, at most 100. */
  limit?: number;
}

export interface MessagesOut {
  /** Oldest first. */
  messages: MessageOut[];
  /** Whether there are earlier messages. */
  has_more: boolean;
}

export interface NoticeOut {
  /** The conversation. */
  id: string;
  /** When the customer wrote their last message, still unread. */
  at: string;
  /** Who: their customer card's name, else their email (masked as in the list). */
  display_name: string;
  /** The start of what they wrote last. */
  last_message_preview: string;
}

export interface NoticesIn {
  /** Only the customers who wrote from this instant on; empty = the last 24 hours. */
  since?: string | null;
  /** How many, the newest first (1 to 100). */
  limit?: number;
}

export interface NoticesOut {
  /** The conversations with something unread, the newest message first. */
  rows: NoticeOut[];
}

export interface PageQrOut {
  format: 'png' | 'svg';
  /** The address the QR opens. */
  url: string;
  content_type: string;
  filename: string;
  /** The image, in base64. */
  content_base64: string;
}

export interface PublicAttachmentIn {
  /** The conversation's key: the provisional key its first message gave, or its emails' key. */
  key: string;
  /** The file, as the messages list it. */
  attachment_id: string;
}

export interface PublicConfirmIn {
  /** The key of the email's link the page was opened with. */
  key: string;
}

/** Nothing: the conversation opens as it did. */
export type PublicConfirmOut = Record<string, unknown>;

export interface PublicEmailsIn {
  /** The conversation's key: the provisional key its first message gave, or its emails' key. */
  key: string;
  /** True: send me each answer by email; false: stop these emails. */
  emails: boolean;
}

export interface PublicEmailsOut {
  /** Whether the customer gets each answer of the team by email now. */
  emails: boolean;
}

export interface PublicMessagesIn {
  /** The conversation's key: the provisional key its first message gave, or its emails' key. */
  key: string;
  /** The oldest message already shown, for the earlier ones. */
  before?: string | null;
  /** How many messages, at most 100. */
  limit?: number;
}

export interface PublicMessagesOut {
  /** Oldest first. */
  messages: MessageOut[];
  /** Whether there are earlier messages. */
  has_more: boolean;
  /** Whether the customer gets each answer of the team by email; none with a provisional key, which cannot change it. */
  emails: boolean | null;
  /** Whether the business blocked this conversation: it can no longer write. */
  blocked: boolean;
}

export interface PublicPageOut {
  /** The business's name, as erplora.com registered it; empty in a demo. */
  business_name: string;
  /** Where the business's own address serves its logo; empty = none. */
  logo_url: string;
  /** The privacy policy the first message links to. */
  privacy_policy_url: string;
  /** Whether customers can write. */
  open: boolean;
  /** Whether the website shows the chat's button: open and switched on. */
  website_button: boolean;
  /** The business's published website; empty without one. */
  website_url: string;
}

export interface PublicSendIn {
  /** The conversation's key; empty for the first message of a new one. */
  key?: string;
  /** The customer's email, with the first message of a conversation. */
  email?: string;
  /** What the customer writes. */
  text?: string;
  /** Photos or files: 5 at most, 20 MB in all. */
  attachments?: FileIn[];
  /** The page's own key of this message, the same on a retry: it is kept once. */
  client_key: string;
}

export interface PublicSentOut {
  /** The key the page keeps for the next messages: the one it sent, or the provisional key of the conversation the message starts; empty when the email already had its conversation, whose link goes to that email. */
  key: string;
  /** The message as the chat shows it; none when the email already had its conversation. */
  message: MessageOut | null;
}

export interface SendIn {
  /** The conversation's id. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** What the business answers. */
  text?: string;
  /** Photos or files: 5 at most, 20 MB in all. */
  attachments?: FileIn[];
  /** The caller's own key of this answer, a new UUID for each one and the same on a retry: it is kept once. */
  client_key: string;
}

export interface SetStatusIn {
  /** The conversation's id. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** open, or closed when it is done. */
  status: 'open' | 'closed';
}

export interface SettingsIn {
  /** Open the chat page to customers or close it; none keeps it. */
  open?: boolean | null;
  /** Show the chat's button on the website; none keeps it. */
  website_button?: boolean | null;
}

export interface SettingsOut {
  /** Whether customers can write on the chat page. */
  open: boolean;
  /** The chat page's address, for its link and its QR code. */
  page_url: string;
  /** Whether the published website shows the chat's button. */
  website_button: boolean;
}

export interface UnreadCountOut {
  /** The conversations with a message of the customer nobody of the team has read. */
  count: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'chat.attachment.get': { input: AttachmentIn; output: AttachmentOut };
    /** A conversation as the team names it: by its id or, without it, by its customer (``conversation``). */
    'chat.conversation.block': { input: ConversationRefIn; output: ConversationOut };
    /** Nothing to send. */
    'chat.conversation.count_unread': { input: Record<string, never>; output: UnreadCountOut };
    /** A conversation as the team names it: by its id or, without it, by its customer (``conversation``). */
    'chat.conversation.get': { input: ConversationRefIn; output: ConversationOut };
    'chat.conversation.list': { input: ConversationListIn; output: ConversationPage };
    /** Each unread conversation whose customer wrote since ``data.since``, by their last message: the device tells each (conversation, message instant) once, so a customer writing again is told again, and an answer of the team is not. */
    'chat.conversation.notices': { input: NoticesIn; output: NoticesOut };
    /** A conversation as the team names it: by its id or, without it, by its customer (``conversation``). */
    'chat.conversation.read': { input: ConversationRefIn; output: ConversationOut };
    'chat.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    /** A conversation as the team names it: by its id or, without it, by its customer (``conversation``). */
    'chat.conversation.unblock': { input: ConversationRefIn; output: ConversationOut };
    'chat.message.list': { input: MessagesIn; output: MessagesOut };
    'chat.message.send': { input: SendIn; output: MessageOut };
    'chat.page.qr': { input: BaseQrFileIn; output: PageQrOut };
    'chat.public.attachment': { input: PublicAttachmentIn; output: AttachmentOut };
    'chat.public.confirm': { input: PublicConfirmIn; output: PublicConfirmOut };
    'chat.public.messages': { input: PublicMessagesIn; output: PublicMessagesOut };
    /** Nothing to send. */
    'chat.public.page': { input: Record<string, never>; output: PublicPageOut };
    'chat.public.send': { input: PublicSendIn; output: PublicSentOut };
    'chat.public.set_emails': { input: PublicEmailsIn; output: PublicEmailsOut };
    /** Nothing to send. */
    'chat.settings.get': { input: Record<string, never>; output: SettingsOut };
    'chat.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
