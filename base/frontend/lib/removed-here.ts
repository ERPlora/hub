// A record removed from its own page: the live notice that it no longer exists may reach the page before the answer to
// the removal, or while the page is on its way back to its list. Either way it is the removal this page asked for, not
// news, so the page reads `removingHere` before saying that its record is gone.
import { computed, type ComputedRef, ref } from 'vue';
import { useRouter } from 'vue-router';

export interface RemovedHere {
  /** From the moment the page asks to remove its record until it has left for its list. */
  removingHere: ComputedRef<boolean>;
  /** Runs a removal the page itself sends. A command's `pending` drops before its caller resumes, which would leave a
   *  moment between the answer and the way back; this holds until the page leaves, or gives the refusal back. */
  removing: <T>(run: () => Promise<T>) => Promise<T>;
  /** Back to the list in place of the record, which no longer exists. */
  backToList: () => Promise<void>;
}

/** `asking`: while a dialog of the page, which runs the removal itself, is open to remove the record. */
export function useRemovedHere(list: string, asking: () => boolean = () => false): RemovedHere {
  const router = useRouter();
  const running = ref(false);
  const leaving = ref(false);

  async function removing<T>(run: () => Promise<T>): Promise<T> {
    running.value = true;
    try {
      return await run();
    } catch (refusal) {
      running.value = false;
      throw refusal;
    }
  }

  return {
    removingHere: computed(() => leaving.value || running.value || asking()),
    removing,
    backToList: async () => {
      leaving.value = true;
      await router.replace(list);
    },
  };
}
