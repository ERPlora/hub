// Types of apps/whatsapp_inbox/schemas/erasing.py for the SDK; what they follow, in ./fields.d.ts.
import type { ConversationRefIn } from './fields';

export interface ErasedOut {
  id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.conversation.erase': { input: ConversationRefIn; output: ErasedOut };
  }
}
