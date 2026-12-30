// Types of apps/whatsapp_inbox/schemas/conversations.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ConversationRefIn, PageIn } from './fields';

export type SortDir = 'asc' | 'desc';
export type ConversationStatus = 'open' | 'pending' | 'closed';
export type SendBlocked = 'not_connected' | 'unconfigured';

export interface ConversationListIn extends PageIn {
  search?: string;
  status?: ConversationStatus;
  /** `me`, `none` or a person's id. */
  assigned?: string;
  unread?: boolean;
  awaiting_reply?: boolean;
  customer_id?: string;
  sort?: 'last_message_at' | 'contact' | 'status' | 'unread_count' | 'assigned_to';
  dir?: SortDir;
}

export interface ConversationOut {
  id: string;
  phone: string | null;
  contact_name: string;
  display_name: string;
  customer_id: string | null;
  customer_name: string;
  assigned_to_id: string | null;
  assigned_to_name: string;
  status: ConversationStatus;
  unread_count: number;
  last_message_at: string | null;
  last_message_preview: string;
  last_message_direction: '' | 'inbound' | 'outbound';
  /** Meta's type of the last message: the inbox names it when there is no text. */
  last_message_kind: string;
  last_inbound_at: string | null;
  /** «Needs attention»: an automatic answer could not answer her (WHATSAPP_INBOX-F20). */
  flagged: boolean;
  created_at: string;
}

export interface ConversationDetailOut extends ConversationOut {
  window_open: boolean;
  window_expires_at: string | null;
  can_send: boolean;
  send_blocked: SendBlocked | null;
  /** Until when the automatic answer keeps quiet here, because a person of the team has it (WHATSAPP_INBOX-F41). */
  auto_reply_paused_until: string | null;
}

export interface ByPhoneIn {
  phone: string;
}

export interface ByPhoneOut {
  phone_is_international: boolean;
  phone: string | null;
  conversation_id: string | null;
}

export type SummaryIn = Record<string, never>;

export interface SummaryOut {
  open: number;
  unread_conversations: number;
  awaiting_reply: number;
}

// WHATSAPP_INBOX-F09: who waits for an answer, read by the Home's bell and the device's notices (base).
export type AwaitingCountIn = Record<string, never>;

export interface AwaitingCountOut {
  count: number;
}

export interface NoticesIn {
  /** Only the customers who wrote from this instant on (ISO); empty = the last 24 hours. */
  since?: string | null;
  /** 1 to 100; 20 by default. */
  limit?: number;
}

export interface NoticeOut {
  /** The conversation's id. */
  id: string;
  /** When the customer wrote her last message, still unanswered. */
  at: string;
  display_name: string;
  last_message_preview: string;
}

export interface NoticesOut {
  rows: NoticeOut[];
}

export interface AssignIn extends ConversationRefIn {
  assignee_id?: string;
  /** A name, username or email, or `me`. */
  assignee?: string;
  unassign?: boolean;
  only_if_unassigned?: boolean;
}

export interface SetStatusIn extends ConversationRefIn {
  status: ConversationStatus;
}

export interface LinkCustomerIn extends ConversationRefIn {
  customer_id?: string;
  customer?: string;
  create?: boolean;
  unlink?: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.conversation.list': { input: ConversationListIn; output: Page<ConversationOut> };
    'whatsapp_inbox.conversation.detail': { input: ConversationRefIn; output: ConversationDetailOut };
    'whatsapp_inbox.conversation.by_phone': { input: ByPhoneIn; output: ByPhoneOut };
    'whatsapp_inbox.conversation.summary': { input: SummaryIn; output: SummaryOut };
    'whatsapp_inbox.conversation.count_awaiting_reply': { input: AwaitingCountIn; output: AwaitingCountOut };
    'whatsapp_inbox.conversation.notices': { input: NoticesIn; output: NoticesOut };
    'whatsapp_inbox.conversation.mark_read': { input: ConversationRefIn; output: ConversationOut };
    'whatsapp_inbox.conversation.assign': { input: AssignIn; output: ConversationOut };
    'whatsapp_inbox.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    'whatsapp_inbox.conversation.resume_auto_reply': { input: ConversationRefIn; output: ConversationOut };
    'whatsapp_inbox.conversation.link_customer': { input: LinkCustomerIn; output: ConversationOut };
  }
}
