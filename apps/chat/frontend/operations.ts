// Types of apps/chat/schemas for the SDK (`useLive`, `useCommand`, `client.api.call`). Written by hand, as
// `frontend/sdk-types.ts` is: keep it in step with the schemas and `frontend/generated/operations.json`. The public page's
// operations have no route of the team's API: its client posts them through base's public door, with the device's
// cookie the Hub left.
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

export interface PublicConversationOut {
  id: string;
  started_at: string;
  last_message_at: string;
  last_message_preview: string;
}

export interface PublicConversationsOut {
  /** This device's, the newest message first. */
  conversations: PublicConversationOut[];
}

export type PublicMessageOut = SupportChatMessage;

export interface PublicMessagesIn {
  conversation_id: string;
  before?: string;
  limit?: number;
}

export interface PublicMessagesOut {
  messages: PublicMessageOut[];
  has_more: boolean;
}

export interface PublicSendIn {
  /** Empty for the first message of a new conversation. */
  conversation_id?: string;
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
  conversation_id: string;
  message: PublicMessageOut;
}

export interface PublicOpenIn {
  /** The key an email's link carries. */
  key: string;
}

export interface PublicOpenOut {
  conversation_id: string;
}

export interface PublicAttachmentIn {
  conversation_id: string;
  attachment_id: string;
}

export interface PublicAttachmentOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

export interface PublicReadIn {
  conversation_id: string;
  /** When the newest answer of the business the page showed was written. */
  until: string;
}

export interface PublicReadOut {
  seen_until: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'chat.settings.get': { input: NoIn; output: SettingsOut };
    'chat.settings.update': { input: SettingsIn; output: SettingsOut };
    'chat.public.page': { input: NoIn; output: PublicPageOut };
    'chat.public.conversations': { input: NoIn; output: PublicConversationsOut };
    'chat.public.messages': { input: PublicMessagesIn; output: PublicMessagesOut };
    'chat.public.send': { input: PublicSendIn; output: PublicSentOut };
    'chat.public.open': { input: PublicOpenIn; output: PublicOpenOut };
    'chat.public.attachment': { input: PublicAttachmentIn; output: PublicAttachmentOut };
    'chat.public.read': { input: PublicReadIn; output: PublicReadOut };
  }
}
