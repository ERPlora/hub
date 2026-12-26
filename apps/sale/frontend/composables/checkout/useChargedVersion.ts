// The version of the check a charge sheet charges (SALE-F01, F22): the one of the first total it painted, never a newer
// one that came in silence while it was open (an order from the table's QR, a line changed at another till). The server
// refuses that press (`sale.order_changed`), and the refusal moves the sheet to the total it is about: the first one
// newer than the version refused, painted already or still to come. One that comes after it is refused in its turn, so
// each press charges an amount the sheet said. Never older than the check the till opened it with: the till sends the
// round to the kitchen and reads the check again right before opening, and the live total it shares may still be on
// the version before. What the sheet itself writes on the check (a voucher spent or undone, a line split) moves it to
// the next version, unless somebody else wrote one in between.
import { computed, shallowRef, watch } from 'vue';

/**
 * `painted`: the version of the total the sheet paints (none while it loads, or for a sale with no check).
 * `changed`: the server's refusal of a check that changed, while the sheet says it; each refusal is another value.
 */
export function useChargedVersion(painted: () => number | null | undefined, changed: () => unknown, opened: number) {
  const version = shallowRef<number | undefined>();
  let refused = false;
  watch(
    [painted, changed],
    ([now, said], before) => {
      if (said && said !== before?.[1]) refused = true;
      if (now == null) return;
      if (version.value === undefined) version.value = Math.max(now, opened);
      else if (refused && now > version.value) {
        version.value = now;
        refused = false;
      }
    },
    { immediate: true },
  );
  function wrote(next: number): void {
    if (next === (version.value ?? opened) + 1) version.value = next;
  }
  return { version: computed(() => version.value ?? opened), wrote };
}
