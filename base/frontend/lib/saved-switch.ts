// A control of Settings (a switch, a group of options) saved as soon as it is touched. Ionic keeps what the person
// touched even when the save fails, so `repaint` changes then: the control keyed on it is painted again on the saved value.
import { type MaybeRefOrGetter, type Ref, ref, toValue } from 'vue';

export interface BackIfRefused {
  /** Waits for a save that answers whether it went well, and paints the control again when it did not. */
  backIfRefused: (saving: Promise<boolean>) => Promise<void>;
  repaint: Ref<number>;
}

/** For a screen that already tells the person why a save was refused, or with a control per row. */
export function useBackIfRefused(): BackIfRefused {
  const repaint = ref(0);

  async function backIfRefused(saving: Promise<boolean>): Promise<void> {
    if (!(await saving)) repaint.value += 1;
  }

  return { backIfRefused, repaint };
}

export interface SavedSwitch<T> {
  change: (wanted: T) => Promise<void>;
  /** The last change could not be saved. */
  failed: Ref<boolean>;
  repaint: Ref<number>;
}

export function useSavedSwitch<T = boolean>(saved: MaybeRefOrGetter<T>, save: (wanted: T) => Promise<unknown>): SavedSwitch<T> {
  const failed = ref(false);
  const { backIfRefused, repaint } = useBackIfRefused();

  async function attempt(wanted: T): Promise<boolean> {
    failed.value = false;
    try {
      await save(wanted);
      return true;
    } catch {
      failed.value = true;
      return false;
    }
  }

  async function change(wanted: T): Promise<void> {
    if (wanted !== toValue(saved)) await backIfRefused(attempt(wanted));
  }

  return { change, failed, repaint };
}
