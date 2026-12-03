// `useLeaveGuard(dirty, question)`: leaving a page with unsaved changes asks `question` first, by the bar's Back (the
// page passes `mayLeave` as its `before-back`) or any other way out of its route (`onBeforeRouteLeave`); with nothing
// unsaved it leaves at once. Once Back asked and the person chose to leave, the navigation it starts goes without asking
// twice. A window asks through `useUnsavedChanges` instead.
import { useConfirm } from '@erplora/ui/components';
import { inject, type MaybeRefOrGetter, toValue } from 'vue';
import { matchedRouteKey, onBeforeRouteLeave } from 'vue-router';

export interface LeaveQuestion {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
}

export function useLeaveGuard(dirty: MaybeRefOrGetter<boolean>, question: () => LeaveQuestion) {
  const { confirm } = useConfirm();
  /** Back asked and the person chose to leave. */
  let leaving = false;

  async function ask(): Promise<boolean> {
    if (!toValue(dirty)) return true;
    return confirm({ ...question(), tone: 'warning' });
  }

  async function mayLeave(): Promise<boolean> {
    leaving = await ask();
    return leaving;
  }

  function onLeave(): boolean | Promise<boolean> {
    const asked = leaving;
    leaving = false;
    return asked || ask();
  }

  // Only inside a route (a page under the router's outlet, which Ionic's provides too).
  if (inject(matchedRouteKey, null)?.value) onBeforeRouteLeave(onLeave);

  return { mayLeave };
}
