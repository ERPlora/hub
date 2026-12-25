// The order the new order's screen takes from its address (SALES_ORDER-F10, F12). `?change=<id>`, a pending order being
// changed, stays there while it is on screen, so a reload or a link opens it again, and leaves with it once it is saved
// or invoiced. `?repeat=<id>` only brings its lines: the order they make is a new one, and the address forgets it.
import { toastError } from '@erplora/ui/shell';
import { watch } from 'vue';
import { type LocationQueryValue, useRoute, useRouter } from 'vue-router';

import type { OrderDraft } from './useOrderDraft';
import { CustomerGone, type TakeOrder } from './useTakeOrder';

const idIn = (said: LocationQueryValue | LocationQueryValue[]): string => (typeof said === 'string' ? said : '');

export function useOrderInAddress(draft: OrderDraft, take: TakeOrder, repeated: (number: string) => void): void {
  const route = useRoute();
  const router = useRouter();
  // Ionic keeps a screen mounted under the next one: only its own path moves it.
  const ownPath = route.path;
  const onView = () => route.path === ownPath;
  const changing = () => idIn(route.query.change);
  const forget = () => router.replace({ path: ownPath });

  async function open(change: string, repeat: string): Promise<void> {
    try {
      if (change) await take.change(change, () => onView() && changing() === change);
      else {
        repeated(await take.repeat(repeat));
        await forget();
      }
    } catch (failure) {
      toastError(failure instanceof Error ? failure.message : String(failure));
      // An order whose customer is gone is still in the list, where it can be cancelled.
      if (onView()) await (failure instanceof CustomerGone ? router.replace('/sales_order/orders') : forget());
    }
  }

  /** The address stopped naming the order on screen (the menu's own link): a new order starts, unless this one holds
   *  changes that are not saved, which nobody asked about. */
  function letGo(): void {
    const editing = draft.editing.value;
    if (!editing) return;
    if (draft.unsaved.value) void router.replace({ path: ownPath, query: { change: editing.id } });
    else draft.reset();
  }

  watch(
    () => (onView() ? [changing(), idIn(route.query.repeat)] : null),
    (asked) => {
      if (!asked) return;
      const [change, repeat] = asked;
      // Already on screen, maybe with changes not saved: reading it again would write over them.
      if (change && change === draft.editing.value?.id) return;
      if (change || repeat) void open(change, repeat);
      else letGo();
    },
    { immediate: true },
  );
  watch(draft.editing, (editing) => {
    if (!editing && onView() && changing()) void forget();
  });
}
