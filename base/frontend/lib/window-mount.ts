// A window in the page only while it is in use: from the moment it opens until Ionic has closed it. Ionic gives the screen
// underneath back to a screen reader (`aria-hidden`) and lets it scroll again when it closes the window; a window taken
// out with a `v-if` on its own open state is gone before that and the screen stays hidden until a reload. Out of the
// page while closed, what the window reads live is not followed.
//   const { mounted: orphansMounted, dismissed: orphansDismissed } = useWindowMount(orphansOpen);
//   <OrphansSheet v-if="orphansMounted" v-model:open="orphansOpen" @did-dismiss="orphansDismissed" />
import { type MaybeRefOrGetter, nextTick, type Ref, readonly, shallowRef, toValue, watch } from 'vue';

export interface WindowMount {
  /** Whether the window is in the page: from its opening until Ionic has closed it. */
  mounted: Readonly<Ref<boolean>>;
  /** The window's `didDismiss`: Ionic has closed it, and it leaves unless it opened again meanwhile. */
  dismissed: () => void;
}

export function useWindowMount(open: MaybeRefOrGetter<boolean>): WindowMount {
  const mounted = shallowRef(toValue(open));
  watch(
    () => toValue(open),
    (now) => {
      if (now) mounted.value = true;
    },
  );
  // After a tick: when Ionic closes the window on its own (a tap outside, Escape), the window says it is closed in the
  // same `didDismiss`, and that may come after this one.
  const dismissed = (): void => {
    void nextTick(() => {
      if (!toValue(open)) mounted.value = false;
    });
  };
  return { mounted: readonly(mounted), dismissed };
}
