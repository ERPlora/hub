// Types of apps/email_inbox/schemas/notes.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ConversationRefIn, PageIn } from './fields';

export interface NoteListIn extends ConversationRefIn, PageIn {}

export interface NoteAddIn extends ConversationRefIn {
  text: string;
  /** The same on a retry, which answers with the note the first try added. */
  attempt_key?: string;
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
    'email_inbox.note.list': { input: NoteListIn; output: Page<NoteOut> };
    'email_inbox.note.add': { input: NoteAddIn; output: NoteOut };
    'email_inbox.note.delete': { input: { id: string }; output: { id: string } };
  }
}
