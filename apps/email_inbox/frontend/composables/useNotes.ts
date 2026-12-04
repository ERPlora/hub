// The internal notes of a conversation: adding one (the box empties once the Hub keeps it, and keeps the text with the
// reason of a refusal) and deleting one, asked first naming it.
import { useConfirm } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { ref, watch } from 'vue';

import type { NoteOut } from '../operations/notes';
import { useT } from '../../../../base/frontend/lib/translate';

export function useNotes(id: () => string) {
  const t = useT();
  const { confirm } = useConfirm();
  const addNote = useCommand('email_inbox.note.add');
  const deleteNote = useCommand('email_inbox.note.delete');
  const text = ref('');
  const error = ref('');
  const deleteError = ref('');
  watch(id, () => {
    text.value = '';
    error.value = '';
    deleteError.value = '';
  });

  async function add(written: string): Promise<void> {
    error.value = '';
    try {
      await addNote.run({ id: id(), text: written });
      text.value = '';
    } catch (refused) {
      error.value = (refused as ApiError).message;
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
