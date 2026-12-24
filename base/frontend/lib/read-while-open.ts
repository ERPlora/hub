// Leaves read the conversation on screen each time it comes with something unread: as it opens and as a message arrives.
import { onScopeDispose, type Ref, watch } from 'vue';

interface ReadWhileOpen<T> {
  /** Whether it has something unread. */
  unread: (conversation: T) => boolean;
  /** Marks it read. A failure is said by nothing: the next message, or opening it again, marks it. */
  read: (conversation: T) => Promise<unknown>;
  /** Whether somebody can see it now (by default, always). */
  onScreen?: () => boolean;
}

/** Follows `conversation`, a live result replaced whole each time it changes; what it returns looks at it again. */
export function useReadWhileOpen<T>(conversation: Readonly<Ref<T | undefined>>, { unread, read, onScreen = () => true }: ReadWhileOpen<T>): () => void {
  let marking = false;
  let cameMeanwhile = false;
  let closed = false;

  async function mark(): Promise<void> {
    if (marking) {
      cameMeanwhile = true;
      return;
    }
    const current = conversation.value;
    if (closed || !current || !unread(current) || !onScreen()) return;
    marking = true;
    cameMeanwhile = false;
    await read(current).catch(() => undefined);
    marking = false;
    if (cameMeanwhile) void mark();
  }

  // The result and not its count: a message after an unseen mark may leave the count as it was.
  watch(conversation, () => void mark(), { immediate: true });
  onScopeDispose(() => (closed = true));
  return () => void mark();
}
