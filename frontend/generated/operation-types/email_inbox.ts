// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AssignIn {
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
  /** The id of the person to assign it to, who has access to the account. */
  assignee_id?: string | null;
  /** True: assign it to nobody. */
  unassign?: boolean;
  /** The person's name, username or email, or «me» for the caller, when the id is not known. */
  assignee?: string | null;
  /** True («Assign to me»): refuse instead of taking it from somebody else. */
  only_if_unassigned?: boolean;
}

export interface AssignedCountOut {
  /** Conversations in «Important» somebody else assigned to the caller that are waiting for an answer. */
  count: number;
}

export interface AttachmentFetchIn {
  /** The conversation the email is in. */
  conversation_id: string;
  /** The file's id, as the email's attachments list it. */
  attachment_id: string;
}

export interface AttachmentIn {
  /** The file's name, as the other side sees it (presupuesto.pdf). */
  name: string;
  /** Its type (application/pdf). */
  content_type?: string;
  /** The file, in base64. */
  data: string;
}

export interface AttachmentOut {
  /** The file's name. */
  filename: string;
  /** Its type. */
  content_type: string;
  /** Its content, in base64. */
  content_base64: string;
}

export interface AwaitingCountOut {
  /** Open conversations in «Important» of the accounts the caller sees whose last email is the other side's: customers waiting for an answer. */
  count: number;
}

export interface ConversationListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only this account's; empty: every account one has access to. */
  account_id?: string | null;
  /** important (people's emails) or other (newsletters, notices). */
  view?: 'important' | 'other';
  /** Part of the contact's or customer card's name, of the subject or of an email's text, or (for whoever sees the customers' contact details) of the address. */
  search?: string | null;
  /** Only open, pending or closed conversations. */
  status?: 'open' | 'pending' | 'closed' | null;
  /** «me» (assigned to the caller), «none» or a person's id. */
  assigned?: string | null;
  /** True: only those with unread emails; false: the others. */
  unread?: boolean | null;
  /** Only the conversations of this customer card. */
  customer_id?: string | null;
  /** True: only the open ones whose last email is the other side's (somebody wrote and nobody answered yet, opened or not); false: the others. */
  awaiting_reply?: boolean | null;
  /** Only those whose last email from the other side came on this day (YYYY-MM-DD, on the business's clock) or later. */
  received_since?: string | null;
  /** newest (latest activity first) or oldest. */
  order?: 'newest' | 'oldest';
}

export interface ConversationOut {
  /** The conversation's id. */
  id: string;
  /** Its email account. */
  account_id: string;
  /** That account's address. */
  account_address: string;
  /** The other side's address (the one replies go to). */
  contact_address: string | null;
  /** The other side's name, as their email brings it. */
  contact_name: string;
  /** What the inbox calls it: the customer card's name, the contact's name or the address (to whoever does not see the customers' contact details, masked: its first letter and its domain). */
  display_name: string;
  /** The thread's subject. */
  subject: string;
  /** The customer card it is joined to. */
  customer_id: string | null;
  /** That card's name. */
  customer_name: string;
  /** The person it is assigned to. */
  assigned_to_id: string | null;
  /** That person's name. */
  assigned_to_name: string;
  /** open, pending (waiting for the other side) or closed. */
  status: 'open' | 'pending' | 'closed';
  /** important or other. */
  view: 'important' | 'other';
  /** Emails from the other side nobody has read yet. */
  unread_count: number;
  /** Whether an email of it carries files. */
  has_attachments: boolean;
  /** When the last email was sent. */
  last_message_at: string | null;
  /** The last email's subject. */
  last_message_subject: string;
  /** The start of the last email's text. */
  last_message_preview: string;
  /** inbound (the other side) or outbound (the business). */
  last_message_direction: string;
  /** When the other side's last email came. */
  last_inbound_at: string | null;
  /** Open, and its last email is the other side's. */
  awaiting_reply: boolean;
  /** When the thread came into the inbox. */
  created_at: string;
  /** Who is writing a reply in it, in the inbox's list. */
  draft_author_id: string | null;
  /** Their name. */
  draft_author_name: string;
  /** Whether an email is scheduled in it: scheduled, failed when one could not leave, or empty. */
  scheduled_state: '' | 'scheduled' | 'failed';
}

export interface ConversationPage {
  /** The rows of this page. */
  rows: ConversationOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
  /** Each account one has access to, in the inbox's order, with its unread conversations per view, whatever the search and the filters. */
  unread: UnreadFiguresOut[];
}

/** A conversation by its ``id`` or as a person names it (``conversation``); the id wins. */
export interface ConversationRefIn {
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
}

export interface DraftFileOut {
  /** The file kept with the draft, or the forwarded email's file that goes with it. */
  id: string;
  /** Its name. */
  name: string;
  /** Its type. */
  content_type: string;
  /** Its size, in bytes. */
  size: number;
  /** A file of the forwarded email: brought from its mailbox when it leaves, not kept here. */
  forwarded: boolean;
}

export interface DraftListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text its addresses, subject or text hold. */
  search?: string;
  /** The person's scheduled emails, the soonest first, instead of their drafts. */
  scheduled?: boolean;
}

export interface DraftOut {
  /** The draft. */
  id: string;
  /** Its key: the one each save gives. */
  send_key: string;
  /** The account it is written from. */
  account_id: string;
  /** That account's address. */
  account_address: string;
  /** The conversation of a reply; empty for a new email. */
  conversation_id: string | null;
  /** The email a reply answers. */
  answers_id: string | null;
  /** Who it goes to. */
  to: RecipientOut[] | null;
  /** Copied. */
  cc: RecipientOut[] | null;
  /** Copied unseen. */
  bcc: RecipientOut[] | null;
  /** Its subject. */
  subject: string;
  /** What it says. */
  text: string;
  /** The files it carries: its own, then those of the email it forwards that go. */
  attachments: DraftFileOut[];
  /** Whether it forwards an email: it never leaves without it. */
  forward: boolean;
  /** Whether a reply answers all: what its composer says it is. */
  reply_all: boolean;
  /** The email it forwards, as the thread shows it; none when it is no forward, and also for a forward whose email left the inbox or is out of reach of whoever asks. */
  forward_of: MessageOut | null;
  /** Who writes it. */
  author_id: string | null;
  /** Their name. */
  author_name: string;
  /** Whether whoever asks writes it: only they change it, send it or throw it away. */
  mine: boolean;
  /** A scheduled one, or one not sent, whose author is gone or no longer reaches its account: whoever reaches it may take it. */
  orphan: boolean;
  /** draft; sending: on its way, still to be taken back; scheduled: leaving at send_at; failed: scheduled, and it could not leave. */
  status: 'draft' | 'sending' | 'scheduled' | 'failed' | 'handed';
  /** When one on its way or scheduled leaves. */
  send_at: string | null;
  /** When it was last saved. */
  saved_at: string;
  /** Its version, the one the next save starts from. */
  version: number;
  /** Why it came back from its way without leaving, or why a scheduled one was not sent. */
  error: string;
}

/** One page of the person's drafts, or of their scheduled emails. */
export interface DraftPage {
  /** The rows of this page. */
  rows: DraftRowOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

export interface DraftRefIn {
  /** The draft's id. */
  id: string;
}

export interface DraftRowOut {
  /** The draft. */
  id: string;
  /** The conversation of a reply; empty for a new email. */
  conversation_id: string | null;
  /** The account it is written from. */
  account_id: string;
  /** That account's address. */
  account_address: string;
  /** Who it goes to. */
  to: RecipientOut[] | null;
  /** Its subject (a reply's: its conversation's, with «Re:»). */
  subject: string;
  /** Who it goes to as the inbox names them: their names, else their addresses, masked to whoever does not see the customers' contact details. */
  recipients: string;
  /** The start of its text. */
  preview: string;
  /** When it was last saved. */
  saved_at: string;
  /** draft, sending, scheduled or failed (not sent). */
  status: 'draft' | 'sending' | 'scheduled' | 'failed' | 'handed';
  /** When a scheduled one leaves. */
  send_at: string | null;
  /** Why a scheduled one was not sent. */
  error: string;
  /** Its version: sending it now or changing its time names this one. */
  version: number;
  /** Whether whoever asks scheduled it; else it is one not sent without its author. */
  mine: boolean;
}

export interface DraftSaveIn {
  /** The draft's own key, new for each email written and the same at each save: its email leaves with it, so it never leaves twice. */
  send_key: string;
  /** The conversation a reply is written in. Leave it out for a new email of account_id. */
  conversation_id?: string | null;
  /** The account a new email is written from. */
  account_id?: string | null;
  /** Who it goes to; none keeps those it has (whoever does not see the customers' addresses). */
  to?: RecipientIn[] | null;
  /** Copied, if anyone; none keeps those it has. */
  cc?: RecipientIn[] | null;
  /** Copied unseen by the others, if anyone; none keeps those it has. */
  bcc?: RecipientIn[] | null;
  /** A reply's email of its conversation it answers; left out at the first save, the other side's last. Answering another one later, with to left out, goes to whom that one asks. */
  answers_id?: string | null;
  /** A reply to all (true): with cc left out (none), it copies everyone else the email it answers went to, without the account itself; a plain reply again (false), with cc empty. Left out, it stays as it is. */
  reply_all?: boolean | null;
  /** The first save of a new email: the email it forwards, quoted below its text, and with all its files; kept_files keeps those that stay at each save after. */
  forward_of_id?: string | null;
  /** The subject of a new email; a reply keeps its conversation's. */
  subject?: string;
  /** What it says. */
  text?: string;
  /** The ids of the files it already carries that stay; the others are taken off. */
  kept_files?: string[];
  /** Files added now; 25 MB at most with those that stay. */
  attachments?: AttachmentIn[];
  /** The version this save starts from (0 for a new draft): one changed since is not written over. */
  version: number;
}

export interface DraftScheduleIn {
  /** The draft's id. */
  id: string;
  /** The version the person sees: one changed since is not sent. */
  version: number;
  /** When it leaves: an instant to come, in ISO 8601 with its time zone. */
  send_at: string;
}

export interface DraftSendIn {
  /** The draft's id. */
  id: string;
  /** The version the person sees: one changed since is not sent. */
  version: number;
}

export interface DraftSentOut {
  /** The draft on its way; its email takes this id when it leaves. */
  id: string;
  /** The conversation of a reply; empty for a new email. */
  conversation_id: string | null;
  /** The account it leaves from. */
  account_id: string;
  /** When it leaves unless it is taken back before. */
  send_at: string;
  /** How long until then, on the Hub's clock. */
  seconds_left: number;
  /** The version it leaves with: asking it to leave names this one. */
  version: number;
}

export interface EmailAccountAccessIn {
  /** The account's id. */
  account_id: string;
  /** The ids of every person of the team who sees it; whoever connected it always does. */
  people: string[];
}

export interface EmailAccountAccessOut {
  /** The account's id. */
  id: string;
  /** Who sees it now. */
  people: EmailAccountPersonOut[];
}

export interface EmailAccountConnectIn {
  /** The mailbox's email address. */
  address: string;
  /** The mailbox's password (with Gmail, an app password); never shown again. */
  password: string;
  /** The incoming (IMAP) server; none: found as Thunderbird does. */
  imap_host?: string | null;
  /** The incoming server's port. */
  imap_port?: number | null;
  /** The incoming server's security. */
  imap_security?: 'ssl' | 'starttls' | null;
  /** The incoming server's user; none: the address. */
  imap_username?: string | null;
  /** The outgoing (SMTP) server. */
  smtp_host?: string | null;
  /** The outgoing server's port. */
  smtp_port?: number | null;
  /** The outgoing server's security. */
  smtp_security?: 'ssl' | 'starttls' | null;
  /** The outgoing server's user; none: the address. */
  smtp_username?: string | null;
}

export interface EmailAccountConnectOut {
  /** The account's id. */
  id: string;
  /** Its email address. */
  address: string;
  /** importing: its last 30 days are being read. */
  status: 'connected' | 'importing' | 'password_rejected' | 'unreachable';
}

export interface EmailAccountCountOut {
  /** How many accounts wait for their password to be corrected. */
  count: number;
}

export interface EmailAccountDiscoverIn {
  /** The email address whose servers to find. */
  address: string;
}

export interface EmailAccountDiscoverOut {
  /** Whether its servers were found; if not, they are written by hand. */
  found: boolean;
  /** Email at Google (Gmail or Google Workspace): it needs an app password. */
  is_gmail: boolean;
  /** Email at Microsoft: it is connected by signing in with Microsoft, never with a password. */
  microsoft: boolean;
  /** The incoming (IMAP) server found. */
  imap_host: string | null;
  /** Its port. */
  imap_port: number | null;
  /** Its security. */
  imap_security: 'ssl' | 'starttls' | null;
  /** Its user. */
  imap_username: string | null;
  /** The outgoing (SMTP) server found. */
  smtp_host: string | null;
  /** Its port. */
  smtp_port: number | null;
  /** Its security. */
  smtp_security: 'ssl' | 'starttls' | null;
  /** Its user. */
  smtp_username: string | null;
}

export interface EmailAccountListIn {
  /** Settings' list: every account, with who sees it and its servers (only for who configures). */
  settings?: boolean;
}

export interface EmailAccountListOut {
  /** The accounts, as they were connected. */
  rows: EmailAccountOut[];
  /** Whether the business has any account connected, also one the person has no access to: with no account of theirs, it tells «none connected yet» from «no access to any». */
  any_connected: boolean;
}

export interface EmailAccountOut {
  /** The account's id. */
  id: string;
  /** Its email address. */
  address: string;
  /** connected; importing (reading its last 30 days); password_rejected (its server no longer takes the password: nothing arrives or leaves until it is corrected); unreachable (its server does not answer). */
  status: 'connected' | 'importing' | 'password_rejected' | 'unreachable';
  /** What its server said at the last failure, as it said it. */
  status_message: string;
  /** imap: read and sent through its own servers with its password; graph: a Microsoft mailbox, reached by signing in with Microsoft (password_rejected then means its permission must be given again). */
  transport: 'imap' | 'graph';
  /** Its conversations with unread emails, in «Important». */
  unread: number;
  /** When it was connected. */
  connected_at: string;
  /** Its last good reading. */
  synced_at: string | null;
  /** Since when its server has not answered. */
  unreachable_since: string | null;
  /** Settings: who sees it. */
  people: EmailAccountPersonOut[] | null;
  /** Settings: who connected it. */
  connected_by: EmailAccountPersonOut | null;
  /** Settings: the Microsoft account it was signed in with. */
  signed_in_as: string | null;
  /** Settings: its incoming (IMAP) server. */
  imap_host: string | null;
  /** Settings: the incoming server's port. */
  imap_port: number | null;
  /** Settings: the incoming server's security. */
  imap_security: 'ssl' | 'starttls' | null;
  /** Settings: the incoming server's user. */
  imap_username: string | null;
  /** Settings: its outgoing (SMTP) server. */
  smtp_host: string | null;
  /** Settings: the outgoing server's port. */
  smtp_port: number | null;
  /** Settings: the outgoing server's security. */
  smtp_security: 'ssl' | 'starttls' | null;
  /** Settings: the outgoing server's user. */
  smtp_username: string | null;
}

export interface EmailAccountPersonOut {
  /** The person's id in this business. */
  id: string;
  /** Their name, as the team sees it. */
  name: string;
}

export interface EmailAccountRefIn {
  /** The account's id. */
  account_id: string;
}

export interface EmailAccountRefOut {
  /** The account's id. */
  id: string;
}

export interface EmailAccountUpdateIn {
  /** The account to correct. */
  account_id: string;
  /** Its password, the new one or the same: the servers are tried with it. */
  password: string;
  /** The incoming (IMAP) server. */
  imap_host: string;
  /** The incoming server's port. */
  imap_port: number;
  /** The incoming server's security. */
  imap_security: 'ssl' | 'starttls';
  /** The incoming server's user. */
  imap_username: string;
  /** The outgoing (SMTP) server. */
  smtp_host: string;
  /** The outgoing server's port. */
  smtp_port: number;
  /** The outgoing server's security. */
  smtp_security: 'ssl' | 'starttls';
  /** The outgoing server's user. */
  smtp_username: string;
}

export interface EmailAgentListIn {
  /** The account whose people to list; none: the whole team, to choose who sees an account (only for who configures). */
  account_id?: string | null;
  /** Part of the person's name. */
  search?: string | null;
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface EmailAgentOut {
  /** The person's id in this business. */
  id: string;
  /** Their name, as the team sees it. */
  name: string;
  /** Their role in the business. */
  role: 'hub_owner' | 'hub_admin' | 'hub_manager' | 'hub_employee' | 'hub_accountant';
}

export interface EmailAgentPage {
  /** The people of this page, by name. */
  rows: EmailAgentOut[];
  /** How many people match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

export interface FailedCountOut {
  /** The caller's own scheduled emails that could not leave at their time. */
  count: number;
}

export interface FailedNoticeOut {
  /** The scheduled email's id. */
  id: string;
  /** When it was to leave. */
  at: string;
  /** Whom it was for: the conversation's contact, or a new email's first recipient, masked to whoever does not see the customers' contact details. */
  display_name: string;
  /** Why it was not sent, in the language it was scheduled in. */
  reason: string;
  /** What a tap opens in the inbox: its conversation (conversation=<id>), or a new email's page (compose=<id>). */
  opens: string;
}

export interface FailedNoticesOut {
  /** What the device tells, the newest first. */
  rows: FailedNoticeOut[];
}

export interface ForConversationIn {
  /** The conversation's id. */
  conversation_id: string;
}

export interface ForConversationOut {
  /** The reply being written in it, by whoever writes it; none if none. */
  draft: DraftOut | null;
  /** Its emails scheduled for later, whoever scheduled them, the soonest first; also those not sent. */
  scheduled: DraftOut[];
  /** Who a reply goes to unless it says otherwise. */
  reply_to: RecipientOut[] | null;
}

export interface LeftOut {
  /** Whether it is in the sending queue now (or already was). */
  left: boolean;
  /** Its email, once it left. */
  message_id: string | null;
  /** Its conversation, once it left. */
  conversation_id: string | null;
  /** Why it did not leave: one on its way is a draft again, a scheduled one stays as it was. Empty when that send (its version) is no longer the current one. */
  reason: string;
}

export interface LinkCustomerIn {
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
  /** The id of the customer card to join it to. */
  customer_id?: string | null;
  /** True: create a card with the sender's name and address, and join it. */
  create?: boolean;
  /** True: take the card off the conversation. */
  unlink?: boolean;
  /** The card's name (or a part of it), phone or email, when its id is not known. */
  customer?: string | null;
}

export interface MessageAddressOut {
  /** The address. */
  address: string;
  /** The name beside it, if the email brings one. */
  name: string;
}

export interface MessageFileOut {
  /** The file's id in the Hub, to open it. */
  id: string;
  /** The file's name. */
  name: string;
  /** Its type (application/pdf, image/png…). */
  content_type: string;
  /** Its size, in bytes. */
  size: number;
  /** How the email's formatting shows it inside (cid:), if it does. */
  content_id: string;
}

export interface MessageListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
}

export interface MessageOut {
  /** The email's id. */
  id: string;
  /** Its conversation. */
  conversation_id: string;
  /** inbound (the other side) or outbound (the business). */
  direction: 'inbound' | 'outbound';
  /** hub: sent from the Hub; mailbox: read from the mailbox (the other side's, or sent from another mail program). */
  origin: 'mailbox' | 'hub';
  /** received; or, for what the Hub sends: queued and sending (on its way), sent or failed. */
  status: 'received' | 'queued' | 'sending' | 'sent' | 'failed';
  /** Who sent it, as the thread says it: the name its sender gives, else their address (masked to whoever does not see the customers' contact details). */
  from_name: string;
  /** The sender's address. */
  from_address: string | null;
  /** Whom it was sent to. */
  to: MessageAddressOut[] | null;
  /** Who had a copy. */
  cc: MessageAddressOut[] | null;
  /** Who had a copy unseen by the others: only in what the Hub sent. */
  bcc: MessageAddressOut[] | null;
  /** Where its sender asks for the reply, if not to themself. */
  reply_to: MessageAddressOut[] | null;
  /** Its subject. */
  subject: string;
  /** When it was sent. */
  sent_at: string;
  /** Its text, without what it quotes. */
  text: string;
  /** What it quotes of the earlier emails, folded on screen. */
  quoted: string;
  /** Its formatting, sanitized: nothing active and no image from outside. */
  html: string;
  /** Its files; each one stays in the mailbox until opened. */
  attachments: MessageFileOut[];
  /** It could not be read whole: what could be read. */
  incomplete: boolean;
  /** Who sent it from the Hub; empty for anything else. */
  sent_by_name: string;
  /** Why it was not sent: the server's code. */
  error_code: string;
  /** Why it was not sent: the server's answer. */
  error_message: string;
  /** The email of this conversation it answers (by its In-Reply-To); empty if it has none or the conversation does not have it. */
  answers_id: string | null;
}

export interface MessagePage {
  /** The rows of this page. */
  rows: MessageOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

export interface MessageRefIn {
  /** The email's id. */
  id: string;
}

export interface MicrosoftConnectIn {
  /** The state the sign-in left, as Microsoft gave it back. */
  state: string;
  /** Microsoft's authorization code, when the sign-in went through. */
  code?: string | null;
  /** Microsoft's refusal, when the sign-in did not go through. */
  error?: string | null;
  /** Microsoft's words for its refusal. */
  error_description?: string | null;
}

export interface MicrosoftConnectOut {
  /** The account's id. */
  id: string;
  /** Its email address. */
  address: string;
  /** importing: its last 30 days are being read. */
  status: 'connected' | 'importing' | 'password_rejected' | 'unreachable';
  /** Whether it was an account already connected, signed in again. */
  reconnected: boolean;
}

export interface MicrosoftSignInIn {
  /** The mailbox to connect; none to sign in again to account_id. */
  address?: string | null;
  /** The Microsoft account to sign in again; none to connect address. */
  account_id?: string | null;
}

export interface MicrosoftSignInOut {
  /** Microsoft's page, where the person signs in and gives permission. */
  url: string;
  /** Microsoft's page where an administrator approves ERPlora for their organization, to send them when Microsoft asks for it. */
  admin_consent_url: string;
}

export interface MoveBackIn {
  /** The email moved to a conversation of its own. */
  id: string;
  /** The conversation it came from, of its same account. */
  conversation_id: string;
}

export interface MoveIn {
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
  /** important or other. */
  view: 'important' | 'other';
  /** True: the sender's next emails to this account go to that view too. */
  always?: boolean;
}

export interface MovedOut {
  /** The email moved. */
  id: string;
  /** The conversation it is in now. */
  conversation_id: string;
  /** The one it left: what «Undo» puts it back in. It leaves the inbox when it is left without emails. */
  from_conversation_id: string;
}

export interface NoteAddIn {
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The note; the other side never sees it. */
  text: string;
}

export interface NoteDeletedOut {
  /** The deleted note. */
  id: string;
}

export interface NoteListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
}

export interface NoteOut {
  /** The note's id. */
  id: string;
  /** Its conversation. */
  conversation_id: string;
  /** The note. */
  text: string;
  /** Who wrote it. */
  author_id: string | null;
  /** Their name when they wrote it. */
  author_name: string;
  /** When. */
  created_at: string;
  /** Whether the caller may delete it. */
  can_delete: boolean;
}

export interface NotePage {
  /** The rows of this page. */
  rows: NoteOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

export interface NoteRefIn {
  /** The note's id. */
  id: string;
}

export interface NoticeOut {
  /** The conversation's id. */
  id: string;
  /** When it happened: the customer's email still unanswered, or the assignment. */
  at: string;
  /** Who wrote: the customer card's name, else their name, else their address (masked to whoever does not see the customers' contact details). */
  display_name: string;
  /** The subject of the conversation's last email. */
  subject: string;
}

export interface NoticesIn {
  /** Only from this instant on (the customer's email, or the assignment); empty = the last 24 hours. */
  since?: string | null;
  /** How many, the newest first (1 to 100). */
  limit?: number;
}

export interface NoticesOut {
  /** What the device tells, the newest first. */
  rows: NoticeOut[];
}

export interface RecipientIn {
  /** An address as typed: it is checked when the email is sent. */
  address: string;
  /** Its name, when it was chosen from the customers. */
  name?: string;
}

export interface RecipientOut {
  /** The address. */
  address: string;
  /** Its name, or empty. */
  name: string;
}

export interface RefreshOut {
  /** How many of one's accounts are read now instead of at their time. */
  accounts: number;
}

export interface RetryIn {
  /** The email that did not leave, sent from the Hub. */
  id: string;
}

export interface SendIn {
  /** The conversation to reply in. Leave it out to write a new email from account_id. */
  conversation_id?: string | null;
  /** The account to write a new email from, which starts a conversation of its own. */
  account_id?: string | null;
  /** Who it goes to. A reply without it goes to the address the email it answers asks for (its Reply-To, else whoever sent it). */
  to?: string[];
  /** Copied, if anyone. */
  cc?: string[];
  /** The subject of a new email. A reply keeps the subject of the email it answers, with one «Re:». */
  subject?: string;
  /** What it says. In a reply, the email it answers goes quoted below, as a mail program leaves it. */
  text?: string;
  /** The files it carries, 25 MB at most. */
  attachments?: AttachmentIn[];
  /** A key of the caller's own for THIS email (a new UUID per email, the same on a retry): sending again with it never sends twice. */
  send_key: string;
}

export interface SentOut {
  /** The email. */
  id: string;
  /** Its conversation. */
  conversation_id: string;
  /** The account it leaves from. */
  account_id: string;
  /** queued and sending: on its way; sent: its server took it; failed: it refused it. */
  status: 'received' | 'queued' | 'sending' | 'sent' | 'failed';
  /** Why it did not leave, when it failed. */
  error_code: string;
  /** What the server said, when it refused it. */
  error_message: string;
}

export interface SetStatusIn {
  /** The conversation's id. */
  id?: string | null;
  /** The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact details) the address, when the id is not known; several threads of one contact name the latest. */
  conversation?: string | null;
  /** open, pending (waiting for the other side) or closed (done). */
  status: 'open' | 'pending' | 'closed';
}

export interface UnreadFiguresOut {
  /** An account one has access to. */
  account_id: string;
  /** Its conversations with unread emails in «Important». */
  important: number;
  /** Its conversations with unread emails in «Other». */
  other: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Connects a mailbox to the inbox with its password, once its servers take it: its last 30 days are read first. Servers left out are found as email_inbox.account.discover finds them, and whoever connects it sees it. An address already connected is refused, and so is a Microsoft mailbox, which is connected by signing in with Microsoft. */
    'email_inbox.account.connect': { input: EmailAccountConnectIn; output: EmailAccountConnectOut };
    /** Counts the email accounts whose mail server refused the password: the number on the bell, which leads to Settings. */
    'email_inbox.account.count_rejected': { input: Record<string, never>; output: EmailAccountCountOut };
    /** The Microsoft accounts whose permission stopped working: they wait to be signed in with Microsoft again. */
    'email_inbox.account.count_signed_out': { input: Record<string, never>; output: EmailAccountCountOut };
    /** Disconnects an email account: its conversations, notes and pending emails are deleted from the Hub for good. Its mail stays in its mailbox, untouched. */
    'email_inbox.account.disconnect': { input: EmailAccountRefIn; output: EmailAccountRefOut };
    /** Finds the incoming (IMAP) and outgoing (SMTP) servers of an email address before connecting it, as mail programs do; it keeps nothing. It also says whether the address is at Google (it needs an app password) or at Microsoft (it is connected by signing in with Microsoft, never with a password). Servers not found are written by hand. */
    'email_inbox.account.discover': { input: EmailAccountDiscoverIn; output: EmailAccountDiscoverOut };
    /** Lists the business's email accounts the caller has access to, each with its unread conversations and its state. The state says whether it is connected, reading its last 30 days, has its password refused by its server or gets no answer from it. With settings, every account of the business, with who sees it and its servers (only for who configures the inbox). */
    'email_inbox.account.list': { input: EmailAccountListIn; output: EmailAccountListOut };
    /** Finishes signing in with Microsoft with what Microsoft's page gave back: the mailbox is connected or signed in to again. The mailbox is opened first: a sign-in whose account cannot open it, one older than ten minutes or one started in another session is refused. A new mailbox has its last 30 days read first. */
    'email_inbox.account.microsoft_connect': { input: MicrosoftConnectIn; output: MicrosoftConnectOut };
    /** Starts signing in with Microsoft to connect a Microsoft mailbox, or to sign in again to one already connected. It answers Microsoft's page, where the mailbox's owner signs in and gives permission, and the page where an administrator approves ERPlora for their organization. email_inbox.account.microsoft_connect finishes it, within ten minutes and from the same session. */
    'email_inbox.account.microsoft_sign_in': { input: MicrosoftSignInIn; output: MicrosoftSignInOut };
    /** Reads now the email accounts of the caller whose next reading was still to come, instead of at their time. Opening the inbox calls it; an account being read already is left as it is. */
    'email_inbox.account.refresh': { input: Record<string, never>; output: RefreshOut };
    /** Chooses who of the team sees an email account: everyone listed sees it and its conversations. Whoever is left out stops seeing it at once; whoever connected it always sees it. */
    'email_inbox.account.set_access': { input: EmailAccountAccessIn; output: EmailAccountAccessOut };
    /** Corrects the password or the servers of a connected mailbox: they are tried first, and it is read again within the minute. A Microsoft mailbox is refused: it is signed in to again with Microsoft instead. */
    'email_inbox.account.update': { input: EmailAccountUpdateIn; output: EmailAccountConnectOut };
    /** Lists who of the team has access to an email account: the people a conversation of it can be assigned to. Without an account, the whole team, to choose who sees one (only for who configures the inbox). Searchable by name. */
    'email_inbox.agent.list': { input: EmailAgentListIn; output: EmailAgentPage };
    /** Opens a file of an email of a conversation: its name, its type and its content in base64. It is brought from the mailbox, read-only and without marking the email read, or from the Hub's own copy while an email sent from the Hub is not in the mailbox yet. */
    'email_inbox.attachment.fetch': { input: AttachmentFetchIn; output: AttachmentOut };
    /** Assigns an email conversation to a person of the team with access to its account, to the caller or to nobody. Without the permission to assign, one only takes a free conversation or lets one's own go; with only_if_unassigned it is refused instead of taken from somebody else. */
    'email_inbox.conversation.assign': { input: AssignIn; output: ConversationOut };
    /** Each conversation somebody else assigned to the caller since ``data.since``, by the instant it was assigned: the device tells each (conversation, instant) once, so assigned to them again is told again. */
    'email_inbox.conversation.assigned_notices': { input: NoticesIn; output: NoticesOut };
    'email_inbox.conversation.count_assigned': { input: Record<string, never>; output: AssignedCountOut };
    'email_inbox.conversation.count_awaiting_reply': { input: Record<string, never>; output: AwaitingCountOut };
    /** One email conversation, named by its id, its contact, its customer card or its subject: its account, its customer card, who has it, its status and its view. */
    'email_inbox.conversation.detail': { input: ConversationRefIn; output: ConversationOut };
    /** Joins an email conversation to a customer card, found by its id or by its name, phone or email, or takes it off. With create, it makes the card from the sender's name and address and joins it. */
    'email_inbox.conversation.link_customer': { input: LinkCustomerIn; output: ConversationOut };
    /** Lists the email conversations of the accounts one has access to, latest activity first, by account and view. Searchable by contact, subject or text, and filtered by status, assignment, unread, customer card, awaiting a reply or received since a day. Each page also brings the unread conversations of every account, per view. */
    'email_inbox.conversation.list': { input: ConversationListIn; output: ConversationPage };
    /** Clears the unread emails of an email conversation for the whole team, as read. The mailbox does not change. */
    'email_inbox.conversation.mark_read': { input: ConversationRefIn; output: ConversationOut };
    /** Moves an email conversation to important or other. With always, the sender's next emails to that account go to the same view. The mailbox does not change. */
    'email_inbox.conversation.move': { input: MoveIn; output: ConversationOut };
    /** Each conversation waiting for an answer whose customer's last email reached the Hub since ``data.since`` (read late, its own date may be older), that the caller hears: the device tells each (conversation, email instant) once, so writing again is told again. */
    'email_inbox.conversation.notices': { input: NoticesIn; output: NoticesOut };
    /** Marks an email conversation open, pending (until the other side answers) or closed (done). A new email from the other side opens it again. */
    'email_inbox.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    /** Takes back an email on its way or scheduled: it is a draft again, to change it or send it again. One that already left is refused. A scheduled reply stays scheduled while another reply of its conversation is being written or on its way. */
    'email_inbox.draft.cancel_send': { input: DraftRefIn; output: DraftOut };
    'email_inbox.draft.count_failed': { input: Record<string, never>; output: FailedCountOut };
    /** Throws away one of the caller's drafts for good. One on its way or scheduled is refused until it is taken back. */
    'email_inbox.draft.discard': { input: DraftRefIn; output: DraftRefIn };
    /** Each of the caller's scheduled emails that was to leave since ``data.since`` and could not: the device tells each (email, time it was to leave) once, so one scheduled again that fails again is told again. */
    'email_inbox.draft.failed_notices': { input: NoticesIn; output: FailedNoticesOut };
    /** Reads what is being written in an email conversation: the reply in progress, whoever writes it, and its scheduled emails. It also brings who a reply goes to unless it names other recipients. */
    'email_inbox.draft.for_conversation': { input: ForConversationIn; output: ForConversationOut };
    /** Reads a draft back, with its recipients, its text and its files, to go on writing it or to see a scheduled email. Only one the caller reaches: a reply of an account they have access to, a new email of their own or a scheduled one left without its author. */
    'email_inbox.draft.get': { input: DraftRefIn; output: DraftOut };
    /** Lists the caller's drafts, latest saved first, or with scheduled their scheduled emails, the soonest first. The scheduled ones also bring those not sent whose author is gone or no longer reaches its account. Searchable by subject and text, and by address for whoever sees the customers' contact details. */
    'email_inbox.draft.list': { input: DraftListIn; output: DraftPage };
    /** Saves a draft as it is written: a reply in a conversation or a new email, also a forward, with its files. The first save of a send_key creates it; each later one starts from the version it read, and one changed since is refused instead of written over. Only its author changes it, and only while it is a draft. */
    'email_inbox.draft.save': { input: DraftSaveIn; output: DraftOut };
    /** Schedules a draft, a scheduled email or one not sent to leave at a time to come, checked first as any email. It no longer counts as its conversation's reply in progress; a version changed since is refused. */
    'email_inbox.draft.schedule': { input: DraftScheduleIn; output: DraftOut };
    /** Sends one of the caller's drafts with ten seconds to take it back: it leaves when they are over. It is checked as any email first, and a version changed since is refused. Within those seconds email_inbox.draft.cancel_send takes it back, and email_inbox.draft.send_now sends it at once. */
    'email_inbox.draft.send': { input: DraftSendIn; output: DraftSentOut };
    /** Puts an email on its way, or a scheduled one, into the sending queue now, without waiting for its time. If it cannot leave, the answer says why: one on its way is a draft again, a scheduled one stays as it was. A send whose version is no longer the current one (taken back, sent again, scheduled or moved since) is left as it is. */
    'email_inbox.draft.send_now': { input: DraftSendIn; output: LeftOut };
    /** Takes a draft over for the caller: somebody else's reply being written, or a scheduled email left without its author. A scheduled email whose author is gone or no longer reaches its account keeps its state and its time. */
    'email_inbox.draft.take': { input: DraftRefIn; output: DraftOut };
    /** Lists the emails of an email conversation, named by its id, contact or subject, newest first. Each one brings who sent it, to whom and when, its text, its files and, for one sent from the Hub, whether it went out. */
    'email_inbox.message.list': { input: MessageListIn; output: MessagePage };
    /** Undoes moving an email to a new conversation: it goes back to the one it came from, of its same account. The conversation it leaves goes out of the inbox once it has no emails left. */
    'email_inbox.message.move_back': { input: MoveBackIn; output: MovedOut };
    /** Moves an email out of its conversation into a new one of the same account, for another matter in the same thread. The new conversation is open and unassigned, with the email's sender, subject and customer card. The only email of a conversation is refused, and the mailbox does not change. */
    'email_inbox.message.move_to_new': { input: MessageRefIn; output: MovedOut };
    /** Sends again an email sent from the Hub that did not leave: it goes back to the queue. One that left, or that did not start in the Hub, is refused. */
    'email_inbox.message.retry': { input: RetryIn; output: SentOut };
    /** Sends an email from one of the business's accounts: a reply in a conversation or a new email, with its files. A reply gives conversation_id; a new email gives account_id, its recipients and its subject, and starts a conversation of its own. It really goes out, once per send_key: the same key on a retry never sends twice. */
    'email_inbox.message.send': { input: SendIn; output: SentOut };
    /** Leaves an internal note on an email conversation for the team; the other side never sees it. */
    'email_inbox.note.add': { input: NoteAddIn; output: NoteOut };
    /** Deletes an internal note of an email conversation: the caller's own, or anybody's for whoever may assign. */
    'email_inbox.note.delete': { input: NoteRefIn; output: NoteDeletedOut };
    /** Lists the internal notes of an email conversation, newest first: what the team wrote about it. */
    'email_inbox.note.list': { input: NoteListIn; output: NotePage };
  }
}
