// Types of base/schemas/support_chat.py and base/schemas/support_report.py for the SDK (`useLive`, `useCommand`,
// `client.api.call`), written by hand: keep them in step with them and with `frontend/generated/operations.json`.

/** `base.SupportReportIn` («Report a problem» of the user menu, BASE-F108). */
export interface SupportReportInput {
  subject: string;
  description: string;
  /** The hub's screen the person was on. */
  page?: string | null;
}

/** `base.SupportFileIn`: a file of a message, in base64. */
export interface SupportFileInput {
  name: string;
  content_type: string;
  data: string;
}

/** `base.SupportSendIn`: words, files (five, 20 MB in all) or both. */
export interface SupportSendInput {
  text: string;
  attachments: SupportFileInput[];
  /** The hub's screen the person was on. */
  page?: string | null;
}

/** `base.SupportMessageOut`: a message of the conversation; `agent` is ERPlora's support. */
export interface SupportMessage {
  id: string;
  author: 'customer' | 'agent';
  author_name: string;
  text: string;
  created_at: string;
  attachments: { id: string; name: string; content_type: string; size: number }[];
}

/** `base.SupportUnreadOut`: what support answered and the person has not read; another answer, another id. */
export interface SupportUnread {
  count: number;
  last_message_id: string | null;
  last_message_at: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    // The support chat (BASE-F135). A file of it is at GET /api/support/attachments?id=….
    'base.support.messages': {
      input: { before?: string | null };
      output: { messages: SupportMessage[]; has_more: boolean };
    };
    'base.support.send': { input: SupportSendInput; output: SupportMessage };
    'base.support.read': { input: Record<string, never>; output: SupportUnread };
    'base.support.unread': { input: Record<string, never>; output: SupportUnread };
    // «Report a problem» of the user menu (BASE-F108): erplora.com answers the address support writes back to.
    'base.support.report': { input: SupportReportInput; output: { reply_to: string } };
    // The pass to erplora.com (BASE-F11): its address, signed at the click, opens for a minute, once.
    'base.saas_pass.create': { input: { next: 'plan' | 'business' }; output: { url: string } };
  }
}
