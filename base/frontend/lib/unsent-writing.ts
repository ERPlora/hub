// What a screen of conversations (the WhatsApp inbox, the Chat) keeps written and not sent, one per conversation: it is
// the screen's, so it outlives the panel or the window that comes and goes with the open conversation, and the Hub keeps
// no drafts of it. Each app says what one holds, when something in it would be lost and how it is emptied.
import { useUnsavedScreen } from '@erplora/ui/shell';
import { onIonViewDidLeave } from '@ionic/vue';
import { computed, type ComputedRef, reactive } from 'vue';

export interface WritingShape<W extends object> {
  /** What a conversation opened for the first time holds. */
  blank: () => W;
  /** Whether something written in it would be lost. */
  written: (writing: W) => boolean;
  /** Empties it, but never what is on its way: its answer empties it, or says why it was refused. */
  discard: (writing: W) => void;
}

export interface UnsentWriting<W extends object> {
  /** What is written in the conversation `id`; one opened for the first time starts blank, with `start` over it. */
  of: (id: string, start?: Partial<W>) => W;
  /** Something would be lost by leaving. */
  held: ComputedRef<boolean>;
  discard: () => void;
  /** A conversation that is no more: there is nobody to send it to. */
  forget: (id: string) => void;
}

export function useUnsentWriting<W extends object>(shape: WritingShape<W>): UnsentWriting<W> {
  const kept = reactive(new Map<string, W>()) as Map<string, W>;

  function of(id: string, start: Partial<W> = {}): W {
    if (!kept.has(id)) kept.set(id, { ...shape.blank(), ...start });
    return kept.get(id) as W;
  }

  function discard(): void {
    for (const each of kept.values()) shape.discard(each);
  }

  return {
    of,
    held: computed(() => [...kept.values()].some(shape.written)),
    discard,
    forget: (id) => void kept.delete(id),
  };
}

/** The screen's own: leaving it with something written asks «Discard changes?» first. Ionic keeps the screen mounted
 *  under the one opened over it, so what leaving asked about is discarded once it is out of sight. */
export function useUnsentScreen<W extends object>(shape: WritingShape<W>): UnsentWriting<W> {
  const unsent = useUnsentWriting(shape);
  useUnsavedScreen(unsent.held);
  onIonViewDidLeave(unsent.discard);
  return unsent;
}
