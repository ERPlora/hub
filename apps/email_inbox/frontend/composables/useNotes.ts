// The internal notes of a conversation: adding one (the box empties once the Hub keeps it, and keeps the text with the
// reason of a refusal) and deleting one, asked first naming it. A note whose answer is lost on its way says that it could
// not be confirmed, and adding it again is the same attempt, which adds no other.
import { useConfirm } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { ref, watch } from 'vue';

import type { NoteOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useT } from '../../../../base/frontend/lib/translate';

export function useNotes(id: () => string) {
  const t = useT();
  const { confirm } = useConfirm();
  const addNote = useAttemptedWrite('email_inbox.note.add', 'note', () => t('email_inbox.thread.noteUnknown'));
  const deleteNote = useCommand('email_inbox.note.delete');
  const text = ref('');
  const error = ref('');
  const deleteError = ref('');
  watch(id, () => {
    addNote.start();
    text.value = '';
    error.value = '';
    deleteError.value = '';
  });

  async function add(written: string): Promise<void> {
    error.value = '';
    try {
      await addNote.run({ id: id(), text: written });
      text.value = '';
    } catch {
      error.value = addNote.error.value?.message ?? '';
    }
  }

  async function remove(note: NoteOut): Promise<void> {
    deleteError.value = '';
    const yes = await confirm({
      title: t('email_inbox.thread.deleteNoteTitle'),
      message: note.text,
      tone: 'danger',
      confirmLabel: t('email_inbox.thread.deleteNote'),
      cancelLabel: t('email_inbox.cancel'),
    });
    if (!yes) return;
    try {
      await deleteNote.run({ id: note.id });
    } catch (refused) {
      deleteError.value = (refused as ApiError).message;
    }
  }

  return { text, error, deleteError, adding: addNote.pending, add, remove };
}
