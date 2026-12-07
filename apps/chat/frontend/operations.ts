// Types of apps/chat/schemas.py for the SDK (`useLive`, `useCommand`, `client.api.call`). Written by hand, as
// `frontend/sdk-types.ts` is: keep it in step with schemas.py and `frontend/generated/operations.json`. The public page's
// operations have no route of the team's API: its client posts them through base's public door.
import type { SupportChatMessage } from '@erplora/ui/components';

export interface NoIn {
  [key: string]: never;
}

export interface SettingsOut {
  /** The inbox account the chat uses; none: the chat is closed. */
  account_id: string | null;
  /** That account's address; empty without one. */
  account_address: string;
  open: boolean;
  page_url: string;
  website_button: boolean;
}

export interface SettingsIn {
  /** The address of the connected inbox account; none keeps it. */
  account?: string | null;
  website_button?: boolean | null;
}

export interface ClosedCountOut {
  count: number;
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

export type PublicMessageOut = SupportChatMessage;

export interface PublicMessagesIn {
  key: string;
  before?: string;
  limit?: number;
}

export interface PublicMessagesOut {
  messages: PublicMessageOut[];
  has_more: boolean;
}

export interface PublicSendIn {
  /** Empty for the first message. */
  key: string;
  /** With the first message. */
  name?: string;
  email?: string;
  text: string;
  attachments: { name: string; content_type: string; data: string }[];
  /** The same on a retry of the same message: it is kept once. */
  client_key: string;
  /** The form's hidden field: a person leaves it empty. */
  website?: string;
}

export interface PublicSentOut {
  key: string;
  message: PublicMessageOut;
}

export interface PublicAttachmentIn {
  key: string;
  attachment_id: string;
}

export interface PublicAttachmentOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'chat.settings.get': { input: NoIn; output: SettingsOut };
    'chat.settings.update': { input: SettingsIn; output: SettingsOut };
    'chat.page.closed_count': { input: NoIn; output: ClosedCountOut };
    'chat.public.page': { input: NoIn; output: PublicPageOut };
    'chat.public.messages': { input: PublicMessagesIn; output: PublicMessagesOut };
    'chat.public.send': { input: PublicSendIn; output: PublicSentOut };
    'chat.public.attachment': { input: PublicAttachmentIn; output: PublicAttachmentOut };
  }
}
