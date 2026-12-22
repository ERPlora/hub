// A window in the page only while it is in use: from the moment it opens until Ionic has closed it. Ionic gives the screen
// underneath back to a screen reader (`aria-hidden`) and lets it scroll again when it closes the window; a window taken
// out with a `v-if` on its own open state is gone before that and the screen stays hidden until a reload. Out of the
// page while closed, what the window reads live is not followed.
//   const { open: orphansOpen, mounted: orphansMounted, dismissed: orphansDismissed } = useWindowMount();
//   <OrphansSheet v-if="orphansMounted" v-model:open="orphansOpen" @did-dismiss="orphansDismissed" />
import { type Ref, readonly, shallowRef, watch } from 'vue';

export interface WindowMount {
  /** Whether the window is open: the one given, or a new one, closed. */
  open: Ref<boolean>;
  /** Whether the window is in the page: from its opening until Ionic has closed it. */
  mounted: Readonly<Ref<boolean>>;
  /** The window's `didDismiss`: Ionic has closed it, and it leaves unless it opened again meanwhile. */
  dismissed: () => void;
}

export function useWindowMount(open: Ref<boolean> = shallowRef(false)): WindowMount {
  const mounted = shallowRef(open.value);
  watch(open, (now) => {
    if (now) mounted.value = true;
  });
  // On the next task: Ionic says `didDismiss` before it puts the window back where it was (it moves it to `ion-app` while
  // it is up), and a window taken out in between is put back by Ionic and stays in the page. Closed by Ionic on its own
  // (a tap outside, Escape), the window says it is closed in that same `didDismiss`, maybe after this one.
  const dismissed = (): void => {
    setTimeout(() => {
      if (!open.value) mounted.value = false;
    }, 0);
  };
  return { open, mounted: readonly(mounted), dismissed };
}
