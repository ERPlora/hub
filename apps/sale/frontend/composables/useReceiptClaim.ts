// The second QR of a ticket's paper: the address of this hub's public page where the customer asks for the full
// invoice, with the code under it (SALE-F29, INVOICE-F04). The receipt printer gets the same address from the server.
import { type MaybeRefOrGetter, shallowRef, toValue, watch } from 'vue';

import { paperQr } from '../../../../base/frontend/lib/paper-qr';

export interface ReceiptClaim {
  code: string;
  url: string;
  /** The QR as a PNG `data:` URL; empty when it could not be drawn, and the paper prints the address instead. */
  image: string;
}

/** The part of `window.location` the address is built from. */
export interface ClaimPlace {
  origin: string;
  hostname: string;
}

/** The business is the host's first label, as the server reads it (`<slug>.<domain>`). */
export function receiptClaimUrl(place: ClaimPlace, code: string): string {
  const slug = place.hostname.split('.')[0];
  return new URL(`/p/${encodeURIComponent(slug)}/invoice/${encodeURIComponent(code)}`, place.origin).href;
}

/** The claim of `code`, drawn at once: what a paper printed out of sight carries, with no screen to wait on. */
export async function receiptClaim(code: string, place: ClaimPlace = window.location): Promise<ReceiptClaim> {
  const url = receiptClaimUrl(place, code);
  return { code, url, image: await paperQr(url) };
}

export function useReceiptClaim(code: MaybeRefOrGetter<string | null | undefined>, place: ClaimPlace = window.location) {
  const claim = shallowRef<ReceiptClaim | null>(null);
  watch(
    () => toValue(code),
    async (wanted) => {
      claim.value = null;
      if (!wanted) return;
      const drawn = await receiptClaim(wanted, place);
      // Another code asked for while this one was drawn: that one's drawing answers.
      if (toValue(code) === wanted) claim.value = drawn;
    },
    { immediate: true },
  );
  return { claim };
}
