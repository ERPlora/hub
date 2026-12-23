// A record removed from the screen that follows it: the live notice that it no longer exists may reach the screen before
// the answer to the removal, or while the screen leaves it. Either way it is the removal this screen asked for, not news,
// so the screen reads `removingHere` before saying that its record is gone. The mark belongs to the removed record: a
// sheet that goes on to another one hears that one's absence as news again.
import { computed, type ComputedRef, ref } from 'vue';
import { useRouter } from 'vue-router';

export interface RemovedHere {
  /** While a dialog of the screen removes the record, or once the screen removed it, while it still follows it. */
  removingHere: ComputedRef<boolean>;
  /** Runs a removal the screen itself sends; a refusal is given back and ends the mark. */
  removing: <T>(run: () => Promise<T>) => Promise<T>;
}

export interface RemovedPage extends RemovedHere {
  /** Back to the list in place of the record, which no longer exists. */
  backToList: () => Promise<void>;
}

function removalMark(record: () => string, asking: () => boolean) {
  const removed = ref<string | null>(null);
  const removingHere = computed(() => asking() || (removed.value !== null && removed.value === record()));

  async function removing<T>(run: () => Promise<T>): Promise<T> {
    removed.value = record();
    try {
      return await run();
    } catch (refusal) {
      removed.value = null;
      throw refusal;
    }
  }

  return { removed, removingHere, removing };
}

/** `record`: the id of the record the screen follows live. `asking`: while a dialog of the screen, which runs the
 *  removal itself, is open to remove it. */
export function useRemovedHere(record: () => string, asking: () => boolean = () => false): RemovedHere {
  const { removingHere, removing } = removalMark(record, asking);
  return { removingHere, removing };
}

/** A page at its record's own address, which goes back to its list once the record is removed there. */
export function useRemovedPage(list: string, record: () => string, asking: () => boolean = () => false): RemovedPage {
  const router = useRouter();
  const { removed, removingHere, removing } = removalMark(record, asking);
  return {
    removingHere,
    removing,
    backToList: async () => {
      removed.value = record();
      await router.replace(list);
    },
  };
}
