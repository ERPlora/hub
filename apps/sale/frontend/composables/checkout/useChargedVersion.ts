// The version of the check a charge sheet charges (SALE-F01, F22): the one of the first total it painted, never a newer
// one that came in silence while it was open (an order from the table's QR, a line changed at another till). The server
// refuses that press (`sale.order_changed`), and the refusal moves the sheet to the total it is about: the first one
// newer than the version refused, painted already or still to come. One that comes after it is refused in its turn, so
// each press charges an amount the sheet said. Never older than the check the till opened it with: the till sends the
// round to the kitchen and reads the check again right before opening, and the live total it shares may still be on
// the version before. What the sheet itself writes on the check (a voucher spent or undone, a line split) moves it to
// the next version, unless somebody else wrote one in between. The customer may be what changed: she is read once that
// total is painted and before its version is charged, so the sheet never charges a version with the customer before it.
import { computed, shallowRef, watch } from 'vue';

export interface ChargedVersionOptions {
  /** The version of the total the sheet paints (none while it loads, or for a sale with no check). */
  painted: () => number | null | undefined;
  /** The server's refusal of a check that changed, while the sheet says it; each refusal is another value. */
  changed: () => unknown;
  /** The version of the check the till opened the sheet with. */
  opened: number;
  /** Brings the check's customer to the sheet; `false` when she could not be read. */
  readCustomer: () => Promise<boolean>;
}

export function useChargedVersion({ painted, changed, opened, readCustomer }: ChargedVersionOptions) {
  const version = shallowRef<number | undefined>();
  let refused = false;
  async function moveTo(next: number): Promise<void> {
    refused = false;
    if (await readCustomer()) version.value = next;
    else refused = true;
  }
  watch(
    [painted, changed],
    ([now, said], before) => {
      if (said && said !== before?.[1]) refused = true;
      if (now == null) return;
      if (version.value === undefined) version.value = Math.max(now, opened);
      else if (refused && now > version.value) void moveTo(now);
    },
    { immediate: true },
  );
  function wrote(next: number): void {
    if (next === (version.value ?? opened) + 1) version.value = next;
  }
  return { version: computed(() => version.value ?? opened), wrote };
}
