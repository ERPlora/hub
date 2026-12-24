// A control of Settings (a switch, a group of options) saved as soon as it is touched. Ionic keeps what the person
// touched even when the save fails, so `repaint` changes then: the control keyed on it is painted again on the saved value.
import { type MaybeRefOrGetter, type Ref, ref, toValue } from 'vue';

export interface SavedSwitch<T> {
  change: (wanted: T) => Promise<void>;
  /** The last change could not be saved. */
  failed: Ref<boolean>;
  repaint: Ref<number>;
}

export function useSavedSwitch<T = boolean>(saved: MaybeRefOrGetter<T>, save: (wanted: T) => Promise<unknown>): SavedSwitch<T> {
  const failed = ref(false);
  const repaint = ref(0);

  async function change(wanted: T): Promise<void> {
    if (wanted === toValue(saved)) return;
    failed.value = false;
    try {
      await save(wanted);
    } catch {
      failed.value = true;
      repaint.value += 1;
    }
  }

  return { change, failed, repaint };
}
