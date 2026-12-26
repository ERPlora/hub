// The version of the check a charge sheet charges (SALE-F01, F22): the one of the first total it painted, never a newer
// one that came in silence while it was open (an order from the table's QR, a line changed at another till). The server
// refuses that press (`sale.order_changed`); from then on it is the version of the total the sheet paints, so the next
// press charges what is in view. Never older than the check the till opened it with: the till sends the round to the
// kitchen and reads the check again right before opening, and the live total it shares may still be on the version
// before. What the sheet itself writes on the check (a voucher spent or undone, a line split) moves it to the next
// version, unless somebody else wrote one in between.
import { computed, shallowRef, watch } from 'vue';

/** `painted`: the version of the total the sheet paints (none while it loads, or for a sale with no check). */
export function useChargedVersion(painted: () => number | null | undefined, changed: () => boolean, opened: number) {
  const version = shallowRef<number | undefined>();
  watch(
    [painted, changed],
    ([now, said]) => {
      if (now != null && (version.value === undefined || said)) version.value = Math.max(now, version.value ?? opened);
    },
    { immediate: true },
  );
  function wrote(next: number): void {
    if (next === (version.value ?? opened) + 1) version.value = next;
  }
  return { version: computed(() => version.value ?? opened), wrote };
}
