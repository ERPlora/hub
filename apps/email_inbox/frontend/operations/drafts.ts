// Types of apps/email_inbox/schemas/drafts.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';
import type { AttachmentIn, MessageOut } from './messages';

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
  bcc?: Recipient[] | null;
  /** A reply's email it answers; left out at its first save, the other side's last. Another one later, with `to` null,
   *  goes to whom that one asks. */
  answers_id?: string;
  /** A reply to all (true): with `cc` null, everyone else the answered email went to, without the account; a plain
   *  reply again (false), with `cc` empty. Left out, it stays as it is. */
  reply_all?: boolean;
  /** First save of a new email: the email it forwards, with all its files (then kept or not by `kept_files`). */
  forward_of_id?: string;
  subject: string;
  text: string;
  /** Its own files and the forwarded email's that stay. */
  kept_files: string[];
  attachments: AttachmentIn[];
  /** The version this save starts from: 0 for a new draft. */
  version: number;
}

/** draft; sending: on its way, still to be taken back; scheduled: leaving at `send_at`; failed: scheduled, not sent. */
export type DraftStatus = 'draft' | 'sending' | 'scheduled' | 'failed';

export interface DraftFileOut {
  id: string;
  name: string;
  content_type: string;
  size: number;
  /** A file of the forwarded email: brought from its mailbox when it leaves. */
  forwarded: boolean;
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
  bcc: Recipient[] | null;
  subject: string;
  text: string;
  attachments: DraftFileOut[];
  /** Whether it forwards an email: it never leaves without it. */
  forward: boolean;
  /** Whether a reply answers all: what its composer shows. */
  reply_all: boolean;
  /** The email it forwards; `null` when it is no forward, and for a forward whose email left the inbox or is out of
   *  reach of whoever asks. */
  forward_of: MessageOut | null;
  author_id: string | null;
  author_name: string;
  /** Whoever asks writes it: only they change it, send it or throw it away. */
  mine: boolean;
  /** A scheduled one, or one not sent, whose author is gone or no longer reaches its account: anybody who reaches it
   *  may take it. */
  orphan: boolean;
  status: DraftStatus;
  send_at: string | null;
  saved_at: string;
  version: number;
  /** Why it came back from its way without leaving, or why a scheduled one was not sent. */
  error: string;
}

export interface DraftRowOut {
  id: string;
  conversation_id: string | null;
  account_id: string;
  account_address: string;
  to: Recipient[] | null;
  /** Who it goes to as the inbox names them: names, else addresses (masked to whoever may not see them). */
  recipients: string;
  subject: string;
  preview: string;
  saved_at: string;
  status: DraftStatus;
  /** When a scheduled one leaves. */
  send_at: string | null;
  /** Why a scheduled one was not sent. */
  error: string;
  version: number;
  /** Whoever asks scheduled it; else it is one not sent without its author, to take. */
  mine: boolean;
}

export interface DraftListIn extends PageIn {
  search?: string;
  /** The person's scheduled emails, the soonest first, instead of their drafts. */
  scheduled?: boolean;
}

export interface ForConversationOut {
  draft: DraftOut | null;
  /** Its emails scheduled for later, whoever scheduled them, the soonest first; also those not sent. */
  scheduled: DraftOut[];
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
  /** Why it did not leave: one on its way is a draft again, a scheduled one stays as it was. Empty when that send is no
   *  longer the one on its way. */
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
    'email_inbox.draft.schedule': { input: { id: string; version: number; send_at: string }; output: DraftOut };
  }
}
