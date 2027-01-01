// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseQrFileIn {
  /** png (to print) or svg (to scale). */
  format?: 'png' | 'svg';
}

export interface AttachmentIn {
  /** The conversation's id, as the conversations list gives it. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** The file's id, as the conversation's messages list it. */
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
  /** Only the open ones, or only the closed ones; empty: both. */
  status?: 'open' | 'closed' | null;
  /** True: only those with something unread; false: the others; empty: both. */
  unread?: boolean | null;
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface ConversationOut {
  /** The conversation's id. */
  id: string;
  /** The email the customer gave. */
  email: string | null;
  /** Who it is with: their customer card's name, else their email (to whoever does not see the customers' contact details, masked: its first letter and its domain). */
  display_name: string;
  /** The id of the customer card (Customers) it is joined to; none without one. */
  customer_id: string | null;
  /** That card's name. */
  customer_name: string;
  /** open: it goes on; closed: the team marked it done, and the customer writing again opens it. */
  status: 'open' | 'closed';
  /** Whether a message of the customer is still unread by the team. */
  unread: boolean;
  /** How many answers the team may still send until the customer writes again. */
  replies_left: number;
  /** Whether the customer gets each answer by email; no once they stopped them. */
  emails: boolean;
  /** Whether the team blocked the customer's email: they can no longer write. */
  blocked: boolean;
  /** When it started, an ISO 8601 date and time with its offset. */
  started_at: string;
  /** When its last message was written, an ISO 8601 date and time with its offset. */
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
  /** The conversation's id, as the conversations list gives it. */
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
  /** The file's id, for chat.attachment.get. */
  id: string;
  /** Its name. */
  name: string;
  /** Its type. */
  content_type: string;
  /** Its size in bytes. */
  size: number;
}

export interface MessageOut {
  /** The message's id. */
  id: string;
  /** Who wrote it: the customer or the business. */
  author: 'customer' | 'agent';
  /** The name of whoever answered for the business; empty for the customer. */
  author_name: string;
  /** What they wrote. */
  text: string;
  /** When it was written, an ISO 8601 date and time with its offset. */
  created_at: string;
  /** Its photos and files. */
  attachments: FileOut[];
}

export interface MessagesIn {
  /** The conversation's id, as the conversations list gives it. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** The id of the oldest message already shown, to read the ones before it; empty: the newest. */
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
  /** The conversation's id. */
  id: string;
  /** When the customer wrote their last message, still unread: an ISO 8601 date and time with its offset. */
  at: string;
  /** Who: their customer card's name, else their email (masked as in the list). */
  display_name: string;
  /** The start of what they wrote last. */
  last_message_preview: string;
}

export interface NoticesIn {
  /** Only the customers who wrote from this instant on, an ISO 8601 date and time with its offset; empty = the last 24 hours. */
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
  /** The conversation's id, as the conversations list gives it. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** What the business answers; it may be empty when files go. */
  text?: string;
  /** Photos or files: 5 at most, 20 MB in all. */
  attachments?: FileIn[];
  /** The caller's own key of this answer, a new UUID for each one and the same on a retry: it is kept once. */
  client_key: string;
}

export interface SetStatusIn {
  /** The conversation's id, as the conversations list gives it. */
  conversation_id?: string | null;
  /** The customer's name, or a part of it, or their email, when the id is not known. */
  conversation?: string | null;
  /** open to open it again, or closed when it is done. */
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
    /** Brings one photo or file of a chat conversation's messages, in base64 with its name and type, for the person to download or keep. Its id comes from chat.message.list; the conversation is named by its id or by the customer's name or email. */
    'chat.attachment.get': { input: AttachmentIn; output: AttachmentOut };
    /** Blocks a chat conversation's customer by their email: neither they nor whoever gives that email can write on the chat page until it is unblocked. The conversation is named by its id or by the customer's name or email. It and its messages stay, and the team still reads and answers it; chat.conversation.unblock undoes it. */
    'chat.conversation.block': { input: ConversationRefIn; output: ConversationOut };
    /** Counts the chat conversations with a message of the customer nobody of the team has read yet: the number on the bell. Which ones they are: chat.conversation.notices, or chat.conversation.list with unread. */
    'chat.conversation.count_unread': { input: Record<string, never>; output: UnreadCountOut };
    /** Reads one chat conversation: open or closed, unread or not, blocked or not, and how many answers the team may still send. It is named by its id or by the customer's name or email. Reading it does not mark it as read (chat.conversation.read does); its messages are in chat.message.list. */
    'chat.conversation.get': { input: ConversationRefIn; output: ConversationOut };
    /** Lists the chat conversations with the website's visitors, newest message first, by pages: who each is with, open or closed, unread or not, blocked or not. Search by the customer's name or email and filter by status and by unread. One conversation by its customer is chat.conversation.get, and its messages chat.message.list. */
    'chat.conversation.list': { input: ConversationListIn; output: ConversationPage };
    /** The chat conversations whose customer wrote something still unread, newest first, with when and how their last message starts. Those of the last 24 hours, unless since says another start. The device's notices and the ring of every open Hub read it: each (conversation, message instant) is told once, so a customer writing again is told again, and an answer of the team is not. */
    'chat.conversation.notices': { input: NoticesIn; output: NoticesOut };
    /** Marks a chat conversation as read for the whole team: the bell stops counting it and the waiting email to the team is called off. It is named by its id or by the customer's name or email. The customer is told nothing; their next message makes it unread again. */
    'chat.conversation.read': { input: ConversationRefIn; output: ConversationOut };
    /** Closes a chat conversation when it is done, or opens it again, named by its id or by the customer's name or email. The customer is told nothing, and their next message opens it by itself; an answer of the team leaves it as it is. */
    'chat.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    /** Unblocks the email of a chat conversation's customer, named by the conversation's id or by their name or email, so that they can write on the chat page again. It undoes chat.conversation.block; an email that is not blocked stays as it is. */
    'chat.conversation.unblock': { input: ConversationRefIn; output: ConversationOut };
    /** Reads the messages of one chat conversation, oldest first: each with its author, when it was written, its text and its files. The conversation is named by its id or by the customer's name or email, and the earlier messages come by pages with before. Reading them does not mark the conversation as read; a file's content is chat.attachment.get. */
    'chat.message.list': { input: MessagesIn; output: MessagesOut };
    /** Sends the team's answer in a chat conversation: the customer reads it on the chat page, signed with the sender's name, and gets it by email. The conversation is named by its id or by the customer's name or email; no email goes to a customer who stopped them. Text, files (5 at most, 20 MB in all) or both; up to 3 answers in a row until the customer writes again. A new client_key per answer, the same one on a retry: it is kept once. */
    'chat.message.send': { input: SendIn; output: MessageOut };
    /** The chat page's QR code as an image file, PNG (to print) or SVG (to scale), for the person to download or keep. Scanning it opens the page where visitors write to the team; the page's address itself is in chat.settings.get. */
    'chat.page.qr': { input: BaseQrFileIn; output: PageQrOut };
    'chat.public.attachment': { input: PublicAttachmentIn; output: AttachmentOut };
    'chat.public.confirm': { input: PublicConfirmIn; output: PublicConfirmOut };
    'chat.public.messages': { input: PublicMessagesIn; output: PublicMessagesOut };
    /** Nothing to send. */
    'chat.public.page': { input: Record<string, never>; output: PublicPageOut };
    'chat.public.send': { input: PublicSendIn; output: PublicSentOut };
    'chat.public.set_emails': { input: PublicEmailsIn; output: PublicEmailsOut };
    /** Reads the chat settings: whether the chat page is open to customers, its address for the link and the QR code, and whether the website shows the chat button. They change with chat.settings.update. */
    'chat.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Opens or closes the chat page to the visitors of the business's website, and shows or hides the chat button on the website; a field left empty keeps its value. Closed, the team still answers the conversations already there. It answers the settings as chat.settings.get reads them. */
    'chat.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
