// Types of apps/email_inbox/schemas/drafts.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';
import type { AttachmentIn } from './messages';

export interface Recipient {
  address: string;
  name: string;
}

export interface DraftSaveIn {
  send_key: string;
  conversation_id?: string;
  account_id?: string;
  /** `null` keeps those the draft has: whoever does not see the customers' addresses never gets them. */
  to: Recipient[] | null;
  cc: Recipient[] | null;
  subject: string;
  text: string;
  kept_files: string[];
  attachments: AttachmentIn[];
  /** The version this save starts from: 0 for a new draft. */
  version: number;
}

export interface DraftFileOut {
  id: string;
  name: string;
  content_type: string;
  size: number;
}

export interface DraftOut {
  id: string;
  send_key: string;
  account_id: string;
  account_address: string;
  conversation_id: string | null;
  answers_id: string | null;
  /** `null` to whoever does not see the customers' addresses. */
  to: Recipient[] | null;
  cc: Recipient[] | null;
  subject: string;
  text: string;
  attachments: DraftFileOut[];
  author_id: string | null;
  author_name: string;
  /** Whoever asks writes it: only they change it, send it or throw it away. */
  mine: boolean;
  status: 'draft' | 'sending';
  send_at: string | null;
  saved_at: string;
  version: number;
  /** Why it came back from its way without leaving, until it changes. */
  error: string;
}

export interface DraftRowOut {
  id: string;
  conversation_id: string | null;
  account_id: string;
  account_address: string;
  to: Recipient[] | null;
  subject: string;
  preview: string;
  saved_at: string;
}

export interface DraftListIn extends PageIn {
  search?: string;
}

export interface ForConversationOut {
  draft: DraftOut | null;
  /** Who a reply goes to unless it says otherwise; `null` to whoever does not see the customers' addresses. */
  reply_to: Recipient[] | null;
}

export interface DraftSentOut {
  id: string;
  conversation_id: string | null;
  account_id: string;
  /** When it leaves unless it is taken back before. */
  send_at: string;
  /** How long until then, on the Hub's clock. */
  seconds_left: number;
  /** The version it leaves with: asking it to leave names this one. */
  version: number;
}

export interface LeftOut {
  /** It is in the sending queue now (or already was). */
  left: boolean;
  message_id: string | null;
  conversation_id: string | null;
  /** Why it did not leave: it is a draft again. Empty when that send is no longer the one on its way. */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'email_inbox.draft.list': { input: DraftListIn; output: Page<DraftRowOut> };
    'email_inbox.draft.get': { input: { id: string }; output: DraftOut };
    'email_inbox.draft.for_conversation': { input: { conversation_id: string }; output: ForConversationOut };
    'email_inbox.draft.save': { input: DraftSaveIn; output: DraftOut };
    'email_inbox.draft.discard': { input: { id: string }; output: { id: string } };
    'email_inbox.draft.take': { input: { id: string }; output: DraftOut };
    'email_inbox.draft.send': { input: { id: string; version: number }; output: DraftSentOut };
    'email_inbox.draft.cancel_send': { input: { id: string }; output: DraftOut };
    'email_inbox.draft.send_now': { input: { id: string; version: number }; output: LeftOut };
  }
}
