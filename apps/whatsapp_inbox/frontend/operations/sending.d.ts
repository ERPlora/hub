// Types of apps/whatsapp_inbox/schemas/sending.py for the SDK; what they follow, in ./fields.d.ts.
import type { MessageOut } from './messages';

export interface TemplateSendIn {
  name: string;
  language?: string;
  variables?: string[];
  /** A photo, video or document header's file (`template_sample.upload`); without it, the template's own. */
  header_sample?: string | null;
}

export interface SendIn {
  id?: string;
  to?: string;
  conversation?: string;
  template?: TemplateSendIn;
  text?: string;
  /** A key of the caller's own per message, the same on a retry: never sent twice. */
  client_message_id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.message.send': { input: SendIn; output: MessageOut };
  }
}
