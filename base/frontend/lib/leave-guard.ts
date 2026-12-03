// `useLeaveGuard(dirty, question)`: leaving a page with unsaved changes asks `question` first, by the back arrow or any
// other way out of its route (`onBeforeRouteLeave`); with nothing unsaved it leaves at once. `mayLeave` is the same
// question, for a way out that is not a route change. A window asks through `useUnsavedChanges` instead.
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

  async function mayLeave(): Promise<boolean> {
    if (!toValue(dirty)) return true;
    return confirm({ ...question(), tone: 'warning' });
  }

  // Only inside a route (a page under the router's outlet, which Ionic's provides too).
  if (inject(matchedRouteKey, null)?.value) onBeforeRouteLeave(() => mayLeave());

  return { mayLeave };
}
