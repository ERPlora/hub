// What is written in the WhatsApp inbox and not sent (WHATSAPP_INBOX-F32, F36), each conversation with its own: it is
// the page's, so it outlives the panel, which comes and goes with the open conversation. The Hub keeps no drafts of it.
import { computed, reactive } from 'vue';

import { attemptAt } from '../../../../base/frontend/lib/attempt';

function blankReply() {
  return {
    text: '',
    sendError: '',
    /** The key of the message being written: a failed send may still have reached the Hub, so a retry goes with the
     *  same one, even retouched, and is never sent twice. */
    key: crypto.randomUUID() as string,
  };
}

/** The note's attempt waits with it: added again after an answer lost on its way, it is not added twice. */
const blankNote = () => ({ note: '', noteError: '', noteAttempt: attemptAt('note') });

const blank = (mode: string) => ({ mode, ...blankReply(), sending: false, ...blankNote(), noting: false });

export type Writing = ReturnType<typeof blank>;

/** The reply starts again: a new message, with a key of its own. */
export function emptyReply(writing: Writing): void {
  Object.assign(writing, blankReply());
}

export function emptyNote(writing: Writing): void {
  Object.assign(writing, blankNote());
}

export function useUnsentWriting() {
  const kept = reactive(new Map<string, Writing>());

  /** What is written in the conversation `id`; one opened for the first time starts blank, in `mode`. */
  function of(id: string, mode = 'reply'): Writing {
    if (!kept.has(id)) kept.set(id, blank(mode));
    return kept.get(id)!;
  }

  /** Something would be lost by leaving the inbox. */
  const held = computed(() => [...kept.values()].some((each) => each.text.trim() !== '' || each.note.trim() !== ''));

  /** Empties every conversation, but what is on its way: its answer empties it, or says why it was refused. */
  function discard(): void {
    for (const each of kept.values()) {
      if (!each.sending) emptyReply(each);
      if (!each.noting) emptyNote(each);
    }
  }

  return { of, held, discard, forget: (id: string) => void kept.delete(id) };
}

export type UnsentWriting = ReturnType<typeof useUnsentWriting>;
