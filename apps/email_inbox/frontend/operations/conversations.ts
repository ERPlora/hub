// Types of apps/email_inbox/schemas/conversations.py for the SDK; what they follow, in ./fields.ts.
import type { ConversationRefIn, PageIn } from './fields';

export type ConversationStatus = 'open' | 'pending' | 'closed';
export type ViewName = 'important' | 'other';
export type ListOrder = 'newest' | 'oldest';

export interface ConversationListIn extends PageIn {
  /** Only this account's; none: every account one has access to. */
  account_id?: string;
  view?: ViewName;
  search?: string;
  status?: ConversationStatus;
  /** `me`, `none` or a person's id. */
  assigned?: string;
  unread?: boolean;
  customer_id?: string;
  awaiting_reply?: boolean;
  /** `YYYY-MM-DD`, on the business's clock. */
  received_since?: string;
  order?: ListOrder;
}

export interface ConversationOut {
  id: string;
  account_id: string;
  account_address: string;
  /** Empty for whoever does not see the customers' contact details. */
  contact_address: string | null;
  contact_name: string;
  display_name: string;
  subject: string;
  customer_id: string | null;
  customer_name: string;
  assigned_to_id: string | null;
  assigned_to_name: string;
  status: ConversationStatus;
  view: ViewName;
  channel: 'email' | 'chat';
  unread_count: number;
  has_attachments: boolean;
  last_message_at: string | null;
  last_message_subject: string;
  last_message_preview: string;
  last_message_direction: string;
  last_inbound_at: string | null;
  awaiting_reply: boolean;
  created_at: string;
  /** Who is writing a reply in it (the list marks it). */
  draft_author_id?: string | null;
  draft_author_name?: string;
  /** Whether an email is scheduled in it: `failed` when one could not leave. */
  scheduled_state?: '' | 'scheduled' | 'failed';
}

export interface UnreadFiguresOut {
  account_id: string;
  important: number;
  other: number;
}

export interface ConversationPage {
  rows: ConversationOut[];
  total: number;
  limit: number;
  offset: number;
  /** Each account one has access to, with its unread conversations per view, whatever the search and the filters. */
  unread: UnreadFiguresOut[];
}

export interface AssignIn extends ConversationRefIn {
  assignee_id?: string;
  unassign?: boolean;
  assignee?: string;
  only_if_unassigned?: boolean;
}

export interface SetStatusIn extends ConversationRefIn {
  status: ConversationStatus;
}

export interface MoveIn extends ConversationRefIn {
  view: ViewName;
  /** The sender's next emails to this account go to that view too. */
  always?: boolean;
}

export interface LinkCustomerIn extends ConversationRefIn {
  customer_id?: string;
  create?: boolean;
  unlink?: boolean;
  customer?: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'email_inbox.conversation.list': { input: ConversationListIn; output: ConversationPage };
    'email_inbox.conversation.detail': { input: ConversationRefIn; output: ConversationOut };
    'email_inbox.conversation.mark_read': { input: ConversationRefIn; output: ConversationOut };
    'email_inbox.conversation.assign': { input: AssignIn; output: ConversationOut };
    'email_inbox.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    'email_inbox.conversation.move': { input: MoveIn; output: ConversationOut };
    'email_inbox.conversation.link_customer': { input: LinkCustomerIn; output: ConversationOut };
  }
}
