// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AgentListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the person's name, username or email. */
  search?: string | null;
}

export interface AgentOut {
  /** The person's id. */
  id: string;
  /** Their name. */
  name: string;
  /** Their role in the business. */
  role: string;
}

export interface AgentPage {
  /** The rows of this page. */
  rows: AgentOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

export interface AssignIn {
  /** The conversation's id. */
  id?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
  /** The id of the person to assign it to. */
  assignee_id?: string | null;
  /** True: assign it to nobody. */
  unassign?: boolean;
  /** The person's name, username or email, or «me» for the caller, when the id is not known. */
  assignee?: string | null;
  /** True («Assign to me»): refuse instead of taking it from somebody else. */
  only_if_unassigned?: boolean;
}

export interface AssignedCountOut {
  /** Conversations somebody else assigned to the caller that are waiting for an answer. */
  count: number;
}

export interface AssignedNoticeOut {
  /** The conversation's id. */
  id: string;
  /** When it was assigned to the caller. */
  at: string;
  /** Who: the customer card's name, else her WhatsApp name, else her number (masked to whoever does not see the customers' contact details). */
  display_name: string;
  /** What the customer wrote last (empty for a photo or a location without a caption). */
  last_message_preview: string;
}

export interface AssignedNoticesIn {
  /** Only what was assigned from this instant on; empty = the last 24 hours. */
  since?: string | null;
  /** How many, the newest first (1 to 100). */
  limit?: number;
}

export interface AssignedNoticesOut {
  /** What somebody else assigned to the caller, the newest first. */
  rows: AssignedNoticeOut[];
}

export interface AwaitingCountOut {
  /** Open conversations whose last message is the customer's, or that are marked as needing a person: customers waiting for an answer. */
  count: number;
}

export interface ByPhoneIn {
  /** The exact number, international format (+34600111222). */
  phone: string;
}

export interface ByPhoneOut {
  /** Whether the number was in international format. */
  phone_is_international: boolean;
  /** The number as compared (E.164), empty when it was not one. */
  phone: string | null;
  /** The id of its live conversation in this business; empty when there is none. */
  conversation_id: string | null;
}

export interface ChannelConnectIn {
  /** The one-time code Meta's window returned (it lasts 30 seconds); erplora.com asks Meta which WhatsApp Business account and number were chosen. */
  code: string;
}

export interface ChannelConnectOut {
  /** Whether erplora.com connected the number. */
  connected: boolean;
  /** The connected number, E.164. */
  phone_number: string;
  /** The name WhatsApp shows for it. */
  display_name: string;
  /** For a number of the WhatsApp Business app: whether its contacts and chats were asked of Meta. */
  history_requested: boolean;
}

export interface ChannelDisconnectOut {
  /** False when erplora.com had no number connected for this business. */
  disconnected: boolean;
}

export interface ChannelOut {
  /** The number's state: connected (it receives and sends), reconnect_needed (WhatsApp asks to connect it again: nothing is sent) or not_connected. */
  status: 'not_connected' | 'connected' | 'reconnect_needed';
  /** The business's number, E.164 (+34910000000); empty while not connected. */
  phone_number: string;
  /** The name WhatsApp shows for it. */
  display_name: string;
  /** The instant (with its UTC offset) erplora.com last reported it; empty if never. */
  synced_at: string | null;
  /** Where the number is connected and managed: erplora.com. */
  manage_url: string;
}

export interface ChannelPrepareOut {
  /** Whether Meta's window (WhatsApp Embedded Signup) can be opened from Settings now. */
  available: boolean;
  /** Why not: WhatsApp is not set up on erplora.com (not_configured), erplora.com has no page to bring Meta's answer back (window_unavailable), or this Hub's pages cut the windows they open (popups_blocked). */
  reason: 'not_configured' | 'window_unavailable' | 'popups_blocked' | null;
  /** The id of ERPlora's app at Meta (public). */
  app_id: string;
  /** The id of the Embedded Signup configuration (public). */
  config_id: string;
  /** The version of Meta's Graph API, e.g. v25.0. */
  graph_version: string;
  /** erplora.com's page Meta's window returns the one-time code to (https). */
  redirect_uri: string;
}

export interface ConversationDetailOut {
  /** The conversation's id. */
  id: string;
  /** Phone, in international format. */
  phone: string | null;
  /** The name of the customer's WhatsApp profile. */
  contact_name: string;
  /** What the inbox calls it: the card's name, the profile's or the number (to whoever does not see the customers' contact details, masked: its first three and last four digits). */
  display_name: string;
  /** The customer card it is joined to (an id of Customers); empty without one. */
  customer_id: string | null;
  /** That card's name; empty without one. */
  customer_name: string;
  /** The id of the person of the team it is assigned to; empty when nobody has it. */
  assigned_to_id: string | null;
  /** That person's name. */
  assigned_to_name: string;
  /** open (still to be dealt with), pending (waiting for the customer) or closed (done); a new message from the customer opens it again. */
  status: 'open' | 'pending' | 'closed';
  /** Messages from the customer nobody has read yet. */
  unread_count: number;
  /** The instant (with its UTC offset) of the last message, of either side. */
  last_message_at: string | null;
  /** The start of the last message. */
  last_message_preview: string;
  /** inbound (customer) or outbound (business). */
  last_message_direction: '' | 'inbound' | 'outbound';
  /** Meta's type of the last message (text, image, location…). */
  last_message_kind: string;
  /** The instant (with its UTC offset) of the customer's last message: free text can be sent for 24 hours from it. Empty when they never wrote. */
  last_inbound_at: string | null;
  /** «Needs attention»: an automatic answer could not answer the customer, so she waits for a person until somebody answers or its status changes. */
  flagged: boolean;
  /** The instant (with its UTC offset) the conversation started. */
  created_at: string;
  /** Whether free text may be sent now (24 hours from the customer's last message). */
  window_open: boolean;
  /** The instant (with its UTC offset) the 24-hour window closes; empty when the customer never wrote. */
  window_expires_at: string | null;
  /** Whether the business can send now (its number connected through erplora.com). */
  can_send: boolean;
  /** Why nothing can be sent now: not_connected (the business has no connected number) or unconfigured (this server cannot reach erplora.com); empty when it can. */
  send_blocked: 'not_connected' | 'unconfigured' | null;
  /** Until when the automatic reply keeps quiet in this conversation, because a person of the team has it; empty when it is not paused or the business has none on. */
  auto_reply_paused_until: string | null;
}

export interface ConversationListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the contact's or customer's name or, for whoever sees the customers' contact details, of the number written in any format (600 111, +34 600 111 222, 0034600111222). */
  search?: string | null;
  /** Only the conversations in this status: open (still to be dealt with), pending (waiting for the customer) or closed (done). */
  status?: 'open' | 'pending' | 'closed' | null;
  /** «me» (assigned to the caller), «none» (nobody) or a person's id. */
  assigned?: string | null;
  /** True: only those with unread messages. */
  unread?: boolean | null;
  /** True: only the customers waiting for an answer, as the bell counts them, whether their conversation was opened or not; false: the others. */
  awaiting_reply?: boolean | null;
  /** Only the conversations of this customer card. */
  customer_id?: string | null;
  /** Column to sort by; the latest activity by default. */
  sort?: 'last_message_at' | 'contact' | 'status' | 'unread_count' | 'assigned_to';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface ConversationOut {
  /** The conversation's id. */
  id: string;
  /** Phone, in international format. */
  phone: string | null;
  /** The name of the customer's WhatsApp profile. */
  contact_name: string;
  /** What the inbox calls it: the card's name, the profile's or the number (to whoever does not see the customers' contact details, masked: its first three and last four digits). */
  display_name: string;
  /** The customer card it is joined to (an id of Customers); empty without one. */
  customer_id: string | null;
  /** That card's name; empty without one. */
  customer_name: string;
  /** The id of the person of the team it is assigned to; empty when nobody has it. */
  assigned_to_id: string | null;
  /** That person's name. */
  assigned_to_name: string;
  /** open (still to be dealt with), pending (waiting for the customer) or closed (done); a new message from the customer opens it again. */
  status: 'open' | 'pending' | 'closed';
  /** Messages from the customer nobody has read yet. */
  unread_count: number;
  /** The instant (with its UTC offset) of the last message, of either side. */
  last_message_at: string | null;
  /** The start of the last message. */
  last_message_preview: string;
  /** inbound (customer) or outbound (business). */
  last_message_direction: '' | 'inbound' | 'outbound';
  /** Meta's type of the last message (text, image, location…). */
  last_message_kind: string;
  /** The instant (with its UTC offset) of the customer's last message: free text can be sent for 24 hours from it. Empty when they never wrote. */
  last_inbound_at: string | null;
  /** «Needs attention»: an automatic answer could not answer the customer, so she waits for a person until somebody answers or its status changes. */
  flagged: boolean;
  /** The instant (with its UTC offset) the conversation started. */
  created_at: string;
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
}

/** A conversation by its ``id`` or by its number or customer's name (``conversation``); the id wins. */
export interface ConversationRefIn {
  /** The conversation's id. */
  id?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
}

export interface ErasedOut {
  /** The erased conversation. */
  id: string;
}

export interface FlaggedOut {
  /** The conversation's id. */
  id: string;
  /** true: it is marked «Needs attention»; false: it was not, being closed or pending. */
  flagged: boolean;
}

export interface LinkCustomerIn {
  /** The conversation's id. */
  id?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
  /** The id of the customer card to join it to. */
  customer_id?: string | null;
  /** True: create a card with the WhatsApp name and number, and join it. */
  create?: boolean;
  /** True: take the card off the conversation. */
  unlink?: boolean;
  /** The card's name (or a part of it), phone or email, when its id is not known. */
  customer?: string | null;
}

/** A message with what an automation needs to answer it: its conversation's exact number, her name, the options last offered to her and what was said before. */
export interface MessageGetOut {
  /** The message's id. */
  id: string;
  /** Its conversation. */
  conversation_id: string;
  /** inbound (customer) or outbound (business). */
  direction: 'inbound' | 'outbound';
  /** customer, phone_app (the owner's WhatsApp Business app) or hub (sent from here). */
  origin: 'customer' | 'phone_app' | 'hub';
  /** live, or history brought by connecting the number. */
  source: 'live' | 'history';
  /** Meta's type: text, image, audio, video, document, sticker, location, template…; a button the customer tapped is button, also on a message with buttons, and interactive is an option she chose from a list. */
  kind: string;
  /** The text; empty for an attachment or a location without one. */
  body: string;
  /** The attachment, at erplora.com. */
  media_url: string;
  /** The attachment's type. */
  media_mime_type: string;
  /** The attachment's file name. */
  media_filename: string;
  /** The attachment's caption. */
  media_caption: string;
  /** The template used, for a template message. */
  template_name: string;
  /** Where it is: received (from the customer), queued (kept, about to leave), sending (handed over, not confirmed yet), sent, delivered, read, or failed (it did not reach the customer; error_message says why). */
  status: 'received' | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  /** Meta's error code when it was not delivered. */
  error_code: string;
  /** Meta's reason when it was not delivered. */
  error_message: string;
  /** WhatsApp's id of the message; none while it has not left. */
  wa_message_id: string | null;
  /** WhatsApp's id of the message it answers. */
  reply_to: string;
  /** The id of the option the customer tapped, for a button or list reply. */
  reply_id: string;
  /** Who of the team sent it from the Hub; empty for the customer's and the automatic ones. */
  sent_by_name: string;
  /** The instant it was said (with its UTC offset). */
  sent_at: string;
  /** The instant (with its UTC offset) its status last changed. */
  status_at: string | null;
  /** Its conversation's number, exactly in international format (+34600111222). */
  phone: string | null;
  /** What to call the customer: her card's name, her WhatsApp profile's or, with neither, her number (masked to whoever does not see the customers' contact details). */
  display_name: string;
  /** Whether anything can be sent now (the number connected and the month's messages not spent). */
  can_send: boolean;
  /** What the business last wrote her from the Hub in the 24 hours before this message, where the options she may be answering by their number («the 2nd») were offered; empty when it wrote her nothing. */
  options: string;
  /** This message as one more turn of the conversation: its date and time, who wrote it and what it says. */
  message: string;
  /** What was said in the conversation in the 24 hours before this message, by the customer and by the business (from the Hub or from the phone): its last written messages, oldest first, each with its date and time and who wrote it; empty when this message starts the conversation. */
  history: string;
}

export interface MessageListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** The conversation's id. */
  id?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
}

export interface MessageOut {
  /** The message's id. */
  id: string;
  /** Its conversation. */
  conversation_id: string;
  /** inbound (customer) or outbound (business). */
  direction: 'inbound' | 'outbound';
  /** customer, phone_app (the owner's WhatsApp Business app) or hub (sent from here). */
  origin: 'customer' | 'phone_app' | 'hub';
  /** live, or history brought by connecting the number. */
  source: 'live' | 'history';
  /** Meta's type: text, image, audio, video, document, sticker, location, template…; a button the customer tapped is button, also on a message with buttons, and interactive is an option she chose from a list. */
  kind: string;
  /** The text; empty for an attachment or a location without one. */
  body: string;
  /** The attachment, at erplora.com. */
  media_url: string;
  /** The attachment's type. */
  media_mime_type: string;
  /** The attachment's file name. */
  media_filename: string;
  /** The attachment's caption. */
  media_caption: string;
  /** The template used, for a template message. */
  template_name: string;
  /** Where it is: received (from the customer), queued (kept, about to leave), sending (handed over, not confirmed yet), sent, delivered, read, or failed (it did not reach the customer; error_message says why). */
  status: 'received' | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  /** Meta's error code when it was not delivered. */
  error_code: string;
  /** Meta's reason when it was not delivered. */
  error_message: string;
  /** WhatsApp's id of the message; none while it has not left. */
  wa_message_id: string | null;
  /** WhatsApp's id of the message it answers. */
  reply_to: string;
  /** The id of the option the customer tapped, for a button or list reply. */
  reply_id: string;
  /** Who of the team sent it from the Hub; empty for the customer's and the automatic ones. */
  sent_by_name: string;
  /** The instant it was said (with its UTC offset). */
  sent_at: string;
  /** The instant (with its UTC offset) its status last changed. */
  status_at: string | null;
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
  /** The message's id. */
  id: string;
}

export interface NoteAddIn {
  /** The conversation's id. */
  id?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The note; the customer never sees it. */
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
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
}

export interface NoteOut {
  /** The note's id. */
  id: string;
  /** Its conversation. */
  conversation_id: string;
  /** The note. */
  text: string;
  /** The id of the person who wrote it; empty when no person did. */
  author_id: string | null;
  /** Their name when they wrote it. */
  author_name: string;
  /** The instant (with its UTC offset) it was written. */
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
  /** The instant (with its UTC offset) the customer wrote the last message, still unanswered. */
  at: string;
  /** Who: the customer card's name, else her WhatsApp name, else her number (masked to whoever does not see the customers' contact details). */
  display_name: string;
  /** What she wrote last (empty for a photo or a location without a caption). */
  last_message_preview: string;
}

export interface NoticesIn {
  /** Only the customers who wrote from this instant on, ISO 8601 with its UTC offset; empty = the last 24 hours. */
  since?: string | null;
  /** How many, the newest first (1 to 100). */
  limit?: number;
}

export interface NoticesOut {
  /** The customers left waiting for an answer, the newest first. */
  rows: NoticeOut[];
}

export interface NotifyIn {
  /** The customer's number, exactly in international format (+34600111222): only the conversation of that number in this business is written to, never a new one. */
  phone: string;
  /** An approved template, for when more than 24 hours have passed since the customer's last message (WhatsApp lets nothing else through then). */
  template?: TemplateSendIn | null;
  /** The message, sent as it is within 24 hours of the customer's last message. */
  text?: string;
  /** A key of the caller's own for this message (the same on a retry): sending again with it never sends twice. Empty: a new message. */
  client_message_id?: string | null;
}

export interface ProposalAnswerIn {
  /** The change's id, from `whatsapp_inbox.proposal.list`. */
  id: string;
  /** true: yes, it is made now; false: no, nothing changes. */
  approve: boolean;
}

export interface ProposalAnsweredOut {
  /** The change's id. */
  id: string;
  /** done, failed (accepted, but it could not be done) or refused. */
  status: 'done' | 'failed' | 'refused';
}

export interface ProposalListIn {
  /** The conversation's id. */
  conversation_id: string;
}

export interface ProposalOut {
  /** The change's id. */
  id: string;
  /** The conversation it was asked for in. */
  conversation_id: string;
  /** What it does, in the reader's language («Cancel an appointment»). */
  action: string;
  /** What it is about, in the reader's language: whose booking, its day and its hour; empty for whoever may not read it. */
  about: string;
  /** Whether the reader may say yes: it takes the right to do it themselves. */
  may_approve: boolean;
  /** Until when it waits. */
  expires_at: string;
  /** When it was asked for. */
  created_at: string;
}

export interface ProposalsOut {
  /** The changes that wait, the oldest first. */
  rows: ProposalOut[];
}

export interface SendIn {
  /** The conversation's id. */
  id?: string | null;
  /** A number to write to (a template to somebody who has not written yet). */
  to?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
  /** An approved template; the only way to write after the 24-hour window. */
  template?: TemplateSendIn | null;
  /** The message, within 24 hours of the customer's last message. */
  text?: string | null;
  /** A key of the caller's own for THIS message (a new UUID per message, the same on a retry): sending again with it never sends twice. */
  client_message_id: string;
}

export interface SetStatusIn {
  /** The conversation's id. */
  id?: string | null;
  /** The conversation's number (any format: +34 600 111 222, 600111222) or the name of the customer or of their WhatsApp profile, when the id is not known. */
  conversation?: string | null;
  /** open (still to be dealt with), pending (waiting for the customer) or closed (done). */
  status: 'open' | 'pending' | 'closed';
}

export interface SettingsOut {
  /** Whether each text a person writes in the inbox starts with their name in bold. */
  sign_messages: boolean;
  /** Whether the agent answers what the customers write. */
  auto_reply: boolean;
}

export interface SettingsUpdateIn {
  /** Whether each text a person writes in the inbox starts with their name in bold; nothing sent changes nothing. */
  sign_messages?: boolean | null;
  /** Whether the agent answers what the customers write; off, only people answer. Nothing sent changes nothing. */
  auto_reply?: boolean | null;
}

export interface SummaryOut {
  /** Open conversations. */
  open: number;
  /** Conversations with unread messages. */
  unread_conversations: number;
  /** Open conversations whose last message is the customer's, or that are marked as needing a person. */
  awaiting_reply: number;
}

export interface TemplateButtonIn {
  /** QUICK_REPLY (an answer the customer taps), URL (opens a link) or PHONE_NUMBER (calls). */
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
  /** What the button says, up to 25 characters. */
  text: string;
  /** For URL: the https:// address it opens (no variables). */
  url?: string;
  /** For PHONE_NUMBER: the number it calls, E.164 (+34910000000). */
  phone_number?: string;
}

export interface TemplateButtonOut {
  /** QUICK_REPLY, URL, PHONE_NUMBER, or another of Meta's (made in WhatsApp Manager). */
  type: string;
  /** What the button says. */
  text: string;
  /** The address a URL button opens. */
  url: string;
  /** The number a PHONE_NUMBER button calls. */
  phone_number: string;
}

export interface TemplateCreateIn {
  /** UTILITY (about something the customer asked or booked) or MARKETING (offers). */
  category?: 'UTILITY' | 'MARKETING';
  /** Its header: empty or TEXT (the text of header, if any), or IMAGE, VIDEO or DOCUMENT with the file of header_sample. */
  header_format?: '' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  /** An optional title in bold, up to 60 characters, without variables. */
  header?: string;
  /** For an IMAGE, VIDEO or DOCUMENT header: the id whatsapp_inbox.template_sample.upload answered for its file (Meta reviews the template with it; the same one again keeps it). */
  header_sample?: string | null;
  /** The text, up to 1024 characters, with {{1}}, {{2}}… where the variables go. */
  body: string;
  /** An example of each variable, in order: Meta reviews the template with them. */
  body_examples?: string[];
  /** An optional small line at the end, up to 60 characters, without variables. */
  footer?: string;
  /** Up to 10 buttons: quick replies together, at most 2 links and 1 call. */
  buttons?: TemplateButtonIn[];
  /** A key of the caller's own for THIS save (a new UUID per save, the same on a retry): saving again with it never registers the template twice. */
  submit_key: string;
  /** Its name at Meta: lowercase letters, numbers and underscores (recordatorio_cita); it never changes. */
  name: string;
  /** Its language code at Meta (es, es_ES, en_US, ca…); it never changes. */
  language: string;
}

export interface TemplateDraftOut {
  /** The category of the edit. */
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  /** The header type of the edit. */
  header_format: '' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION';
  /** The header of the edit. */
  header: string;
  /** The header's file of the edit. */
  header_sample: TemplateSampleOut | null;
  /** The text of the edit. */
  body: string;
  /** Its examples. */
  body_examples: string[];
  /** Its footer. */
  footer: string;
  /** Its buttons. */
  buttons: TemplateButtonOut[];
}

export interface TemplateListIn {
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the template's name. */
  search?: string | null;
  /** Only templates in this state at Meta (APPROVED to send). */
  status?: 'DRAFT' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED' | 'DISABLED' | 'DELETED' | null;
  /** Only UTILITY, MARKETING or AUTHENTICATION templates. */
  category?: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION' | null;
  /** Only templates in this language. */
  language?: string | null;
  /** true: only the ones the Hub sends as they are, with nothing to choose (approved, not being deleted, a photo, video or document header only with its own file). */
  sendable?: boolean | null;
  /** true: the ones the inbox can send (approved, not being deleted), a photo, video or document header asking for its file when it has none of its own: also what an automation's «Send a message» step offers, with the file chosen in the step. */
  fillable?: boolean | null;
  /** Column to sort by. */
  sort?: 'name' | 'language' | 'category' | 'status';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface TemplateOut {
  /** The template's id in the Hub. */
  id: string;
  /** Its name at Meta. */
  name: string;
  /** Its language. */
  language: string;
  /** UTILITY, MARKETING or AUTHENTICATION. */
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  /** What Meta says of it: APPROVED (can be sent), PENDING (in review), REJECTED, PAUSED or DISABLED (by Meta), DELETED, or DRAFT (Meta never had it). */
  status: 'DRAFT' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED' | 'DISABLED' | 'DELETED';
  /** Its header: none, TEXT, IMAGE, VIDEO or DOCUMENT (a file), or LOCATION (made in WhatsApp Manager). */
  header_format: '' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION';
  /** Its header text. */
  header: string;
  /** The file of its IMAGE, VIDEO or DOCUMENT header when it was chosen here (none for one made in WhatsApp Manager). */
  header_sample: TemplateSampleOut | null;
  /** Its text, with {{1}}… where the variables go. */
  body: string;
  /** An example of each variable. */
  body_examples: string[];
  /** Its footer. */
  footer: string;
  /** Its buttons. */
  buttons: TemplateButtonOut[];
  /** How many variables it takes. */
  variables: number;
  /** Meta's reason when it rejected it. */
  rejected_reason: string;
  /** Meta's id; empty while Meta never had it. */
  meta_id: string;
  /** The instant (with its UTC offset) erplora.com last reported it. */
  synced_at: string | null;
  /** An edit waiting to reach Meta; the template above is what Meta has. */
  draft: TemplateDraftOut | null;
  /** Its hand-over to Meta: queued, sending (to retry) or failed (fix it). */
  submit_state: '' | 'queued' | 'sending' | 'failed';
  /** Why the last hand-over or deletion did not end well. */
  submit_error_code: string;
  /** The reason, in words. */
  submit_error: string;
  /** Whether it can be changed here (else only in WhatsApp Manager). */
  editable: boolean;
  /** Whether it goes as it is, with nothing to choose (a photo, video or document header only with its own file); one that asks for its file is still sent by the inbox and by an automation (fillable). */
  sendable: boolean;
  /** Whether the Hub fills it when sending, whatever Meta says of it (else it is only sent and changed from WhatsApp Manager: a file or place header, named variables, a code…). */
  supported: boolean;
  /** Deleted here, still being deleted at Meta. */
  deleting: boolean;
}

export interface TemplatePage {
  /** The rows of this page. */
  rows: TemplateOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped. */
  offset: number;
}

export interface TemplateRefIn {
  /** The template's id in the Hub. */
  id: string;
}

export interface TemplateSampleOut {
  /** The file's id: give it as header_sample when creating or changing the template. */
  id: string;
  /** IMAGE, VIDEO or DOCUMENT, as its bytes say. */
  header_format: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  /** image/jpeg, image/png, video/mp4 or application/pdf. */
  content_type: string;
  /** Its size in bytes. */
  size: number;
  /** The name it was chosen with. */
  name: string;
  /** Where the Hub shows it to the hub's people (/p/media/…, opened only with a session of this hub); empty when it cannot. */
  url: string;
}

export interface TemplateSampleRefIn {
  /** The file's id, as whatsapp_inbox.template_sample.upload answered it. */
  id: string;
}

export interface TemplateSampleUploadIn {
  /** The header it is for: IMAGE (a JPEG or PNG photo, 5 MB at most), VIDEO (an MP4, 16 MB) or DOCUMENT (a PDF, 25 MB). */
  header_format: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  /** The file's name, as Meta shows it in its review (carta.pdf). */
  name: string;
  /** The file, in base64. */
  content_base64: string;
}

export interface TemplateSendIn {
  /** The template's name, as Meta has it (recordatorio_cita). */
  name: string;
  /** Its language (es, en); needed when it exists in several. */
  language?: string | null;
  /** The values of {{1}}, {{2}}… in order. */
  variables?: string[];
  /** For a template whose header is a photo, a video or a document: the id whatsapp_inbox.template_sample.upload answered for the file to send; without it, the template's own file. */
  header_sample?: string | null;
}

export interface TemplateUpdateIn {
  /** UTILITY (about something the customer asked or booked) or MARKETING (offers). */
  category?: 'UTILITY' | 'MARKETING';
  /** Its header: empty or TEXT (the text of header, if any), or IMAGE, VIDEO or DOCUMENT with the file of header_sample. */
  header_format?: '' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  /** An optional title in bold, up to 60 characters, without variables. */
  header?: string;
  /** For an IMAGE, VIDEO or DOCUMENT header: the id whatsapp_inbox.template_sample.upload answered for its file (Meta reviews the template with it; the same one again keeps it). */
  header_sample?: string | null;
  /** The text, up to 1024 characters, with {{1}}, {{2}}… where the variables go. */
  body: string;
  /** An example of each variable, in order: Meta reviews the template with them. */
  body_examples?: string[];
  /** An optional small line at the end, up to 60 characters, without variables. */
  footer?: string;
  /** Up to 10 buttons: quick replies together, at most 2 links and 1 call. */
  buttons?: TemplateButtonIn[];
  /** A key of the caller's own for THIS save (a new UUID per save, the same on a retry): saving again with it never registers the template twice. */
  submit_key: string;
  /** The template's id in the Hub; its name and language do not change. */
  id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Lists the people of the business a WhatsApp conversation can be assigned to, by part of their name. */
    'whatsapp_inbox.agent.list': { input: AgentListIn; output: AgentPage };
    /** Connects the business's WhatsApp number with the one-time code that Meta's connection window returned. Only that window, opened from Settings, gives the code, and it lasts 30 seconds. */
    'whatsapp_inbox.channel.connect': { input: ChannelConnectIn; output: ChannelConnectOut };
    /** Disconnects the business's WhatsApp number: the inbox neither receives nor sends until one is connected again. The month's figures and the conversations stay. */
    'whatsapp_inbox.channel.disconnect': { input: Record<string, never>; output: ChannelDisconnectOut };
    /** The business's WhatsApp number: whether it is connected, not connected or has to be reconnected, the number and the name WhatsApp shows for it. */
    'whatsapp_inbox.channel.get': { input: Record<string, never>; output: ChannelOut };
    /** What the connection window of Meta opens with, and the reason when the number cannot be connected yet. */
    'whatsapp_inbox.channel.prepare': { input: Record<string, never>; output: ChannelPrepareOut };
    /** Assigns a WhatsApp conversation to a person of the team, to the caller (assignee me) or to nobody. Only managers assign somebody else or take it from somebody; with only_if_unassigned it is never taken from anybody. */
    'whatsapp_inbox.conversation.assign': { input: AssignIn; output: ConversationOut };
    /** Each conversation somebody else assigned to the caller since ``data.since``, by the instant it was assigned: the device tells each (conversation, instant) once, so assigned to them again is told again. */
    'whatsapp_inbox.conversation.assigned_notices': { input: AssignedNoticesIn; output: AssignedNoticesOut };
    /** The live WhatsApp conversation of an exact international number (+34600111222), or none. A number not in international format matches nobody. By a name or a number written any way, use whatsapp_inbox.conversation.detail. */
    'whatsapp_inbox.conversation.by_phone': { input: ByPhoneIn; output: ByPhoneOut };
    'whatsapp_inbox.conversation.count_assigned': { input: Record<string, never>; output: AssignedCountOut };
    /** How many WhatsApp customers are waiting for an answer from the business: the open conversations that nobody has answered. Those are the ones whose last message is the customer's, or that are marked as needing a person. */
    'whatsapp_inbox.conversation.count_awaiting_reply': { input: Record<string, never>; output: AwaitingCountOut };
    /** One WhatsApp conversation, by its id, its number or the customer's name: its customer card, who has it and its status. It also says whether a free text can be sent now (within 24 hours of the customer's last message) or only an approved template, and whether the business's number can send at all. What was written is in whatsapp_inbox.message.list. */
    'whatsapp_inbox.conversation.detail': { input: ConversationRefIn; output: ConversationDetailOut };
    /** Erases all the WhatsApp data of a number at the person's request (GDPR), here and at erplora.com. The number, the name and every text, attachment and note of the conversation go. It cannot be undone; if they write again, a new conversation starts. */
    'whatsapp_inbox.conversation.erase': { input: ConversationRefIn; output: ErasedOut };
    /** Marks an open WhatsApp conversation as needing a person, when an automatic answer could not answer the customer. The mark goes when somebody of the business answers or changes its status. A pending or closed conversation is left as it is. */
    'whatsapp_inbox.conversation.flag': { input: ConversationRefIn; output: FlaggedOut };
    /** Joins a WhatsApp conversation to a customer card, creates the card from its WhatsApp name and number, or takes the card off. An existing card goes by its id or by its name, phone or email. */
    'whatsapp_inbox.conversation.link_customer': { input: LinkCustomerIn; output: ConversationOut };
    /** Lists the business's WhatsApp conversations, latest activity first, by the customer's name or the number written any way. It filters by status, by who has it (me, none or a person), by unread and by the customers waiting for an answer. */
    'whatsapp_inbox.conversation.list': { input: ConversationListIn; output: ConversationPage };
    /** Marks a WhatsApp conversation as read: its unread counter goes back to zero. */
    'whatsapp_inbox.conversation.mark_read': { input: ConversationRefIn; output: ConversationOut };
    /** The WhatsApp customers who wrote since a moment and are still waiting for an answer, the newest first. Only those of the conversations nobody has and of the caller's own. It is what a device's notices are made of; without since, the last 24 hours. */
    'whatsapp_inbox.conversation.notices': { input: NoticesIn; output: NoticesOut };
    /** Lets the automatic reply answer again in a WhatsApp conversation where it is paused because a person of the team wrote in it or has it. It answers from the customer's next message on. */
    'whatsapp_inbox.conversation.resume_auto_reply': { input: ConversationRefIn; output: ConversationOut };
    /** Marks a WhatsApp conversation open, pending (waiting for the customer) or closed (done). A new message from the customer opens it again. Any change takes off the mark of needing a person, and closing it ends the pause of the automatic reply. */
    'whatsapp_inbox.conversation.set_status': { input: SetStatusIn; output: ConversationOut };
    /** How the WhatsApp inbox stands, in figures: the open ones, those with unread messages and those waiting for an answer from the business. */
    'whatsapp_inbox.conversation.summary': { input: Record<string, never>; output: SummaryOut };
    /** One WhatsApp message by its id, with what is needed to answer it: what it says, who said it and when, and whether anything can be sent now. It also gives the conversation's exact number, what to call the customer, the options the business last offered, which this message may be answering, and what both said in the 24 hours before. The times in those texts are the business's wall clock. */
    'whatsapp_inbox.message.get': { input: MessageRefIn; output: MessageGetOut };
    /** The messages of a WhatsApp conversation, newest first: who said what and when, the attachments, and whether each one sent was delivered and read. The conversation goes by its id, its number or the customer's name. */
    'whatsapp_inbox.message.list': { input: MessageListIn; output: MessagePage };
    /** Tells a customer something by WhatsApp, such as a booking confirmed, only if that exact international number already has a live conversation. It never starts a new one. Within 24 hours of the customer's last message the text goes as it is; later, the approved template given. To answer or to write first to somebody, use whatsapp_inbox.message.send. */
    'whatsapp_inbox.message.notify': { input: NotifyIn; output: MessageOut };
    /** Sends again a WhatsApp message that has not left (queued or sending), with the same key: the customer never gets it twice. One that failed is not sent again: a new one is written. */
    'whatsapp_inbox.message.retry': { input: MessageRefIn; output: MessageOut };
    /** Sends a WhatsApp message to a customer, in a conversation or to a number: free text only within 24 hours of their last message, otherwise a template. The template is an approved one, with its variables; marketing ones go only to customers who consented. client_message_id is new for each message and the same on a retry, so it goes out once. It really goes out. The answer says queued: whether it was delivered and read is in whatsapp_inbox.message.list. */
    'whatsapp_inbox.message.send': { input: SendIn; output: MessageOut };
    /** Leaves an internal note on a WhatsApp conversation for the team; the customer never sees it. */
    'whatsapp_inbox.note.add': { input: NoteAddIn; output: NoteOut };
    /** Deletes an internal note of a WhatsApp conversation: one's own, or anybody's for a manager. */
    'whatsapp_inbox.note.delete': { input: NoteRefIn; output: NoteDeletedOut };
    /** The internal notes the team wrote on a WhatsApp conversation, newest first. */
    'whatsapp_inbox.note.list': { input: NoteListIn; output: NotePage };
    /** Says yes or no to a cancellation a customer asked for by WhatsApp that waits for the team. A yes makes it at once, as the agent, and the customer is then told; it takes the right to make that change oneself. A no changes nothing and leaves the conversation to the team. One already answered, or whose time ran out, is refused. */
    'whatsapp_inbox.proposal.answer': { input: ProposalAnswerIn; output: ProposalAnsweredOut };
    /** Lists the cancellations the customer of a WhatsApp conversation asked for that are waiting for the team's yes, the oldest first. Each says what it does, whose booking it is and for when, until when it waits and whether the caller may say yes with whatsapp_inbox.proposal.answer. */
    'whatsapp_inbox.proposal.list': { input: ProposalListIn; output: ProposalsOut };
    /** The WhatsApp inbox's settings: whether each message a person writes goes signed with their name, and whether the agent answers the customers by itself. The signature is the first line of the message. */
    'whatsapp_inbox.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Turns on or off the signature of the WhatsApp messages people write: the name of whoever writes, on the first line. Automatic answers and templates are never signed. */
    'whatsapp_inbox.settings.update': { input: SettingsUpdateIn; output: SettingsOut };
    /** Creates a WhatsApp message template and sends it to Meta for review: it can be sent once Meta approves it. It has a name, a language, a category (utility or marketing), a header, a text with {{1}}… and an example of each, a footer and buttons. submit_key is new for each save and the same on a retry: it is registered once. */
    'whatsapp_inbox.template.create': { input: TemplateCreateIn; output: TemplateOut };
    /** Deletes a WhatsApp template here and at Meta, in that language only. It cannot be undone: a new template takes days to be approved again. */
    'whatsapp_inbox.template.delete': { input: TemplateRefIn; output: TemplateOut };
    /** One WhatsApp template by its id, with its text, header, footer, buttons, variables and what Meta said of it. */
    'whatsapp_inbox.template.detail': { input: TemplateRefIn; output: TemplateOut };
    /** Lists the business's WhatsApp message templates with their state at Meta, their text and how many variables they take, by part of their name. Only the APPROVED ones can be sent. */
    'whatsapp_inbox.template.list': { input: TemplateListIn; output: TemplatePage };
    /** Sends again to Meta a template that did not reach it, or a deletion it has not confirmed. It is never registered twice. */
    'whatsapp_inbox.template.retry': { input: TemplateRefIn; output: TemplateOut };
    /** Changes a WhatsApp template, except its name and language, and sends it to Meta for review again. Until Meta takes the change, the approved one is still the one sent. It cannot be changed while Meta reviews it, and its category only changes when Meta rejected it. */
    'whatsapp_inbox.template.update': { input: TemplateUpdateIn; output: TemplateOut };
    /** The file of a template's header, by the id its upload answered: its name, its type and its size. */
    'whatsapp_inbox.template_sample.detail': { input: TemplateSampleRefIn; output: TemplateSampleOut };
    /** Keeps the file of a WhatsApp template's header and answers its id, to give as header_sample when creating or changing the template. It takes a JPEG or PNG photo up to 5 MB, an MP4 video up to 16 MB or a PDF up to 25 MB. Meta reviews the template with it. */
    'whatsapp_inbox.template_sample.upload': { input: TemplateSampleUploadIn; output: TemplateSampleOut };
  }
}
