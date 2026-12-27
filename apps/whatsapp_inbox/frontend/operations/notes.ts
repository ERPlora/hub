// Types of apps/whatsapp_inbox/schemas/notes.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ErasedOut } from './erasing';
import type { ConversationRefIn, PageIn } from './fields';

export interface NoteListIn extends ConversationRefIn, PageIn {}

export interface NoteAddIn extends ConversationRefIn {
  text: string;
  attempt_key?: string;
}

export interface NoteRefIn {
  id: string;
}

export interface NoteOut {
  id: string;
  conversation_id: string;
  text: string;
  author_id: string | null;
  author_name: string;
  created_at: string;
  can_delete: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.note.list': { input: NoteListIn; output: Page<NoteOut> };
    'whatsapp_inbox.note.add': { input: NoteAddIn; output: NoteOut };
    'whatsapp_inbox.note.delete': { input: NoteRefIn; output: ErasedOut };
  }
}
