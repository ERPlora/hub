// The charge of the charge sheet (SALE-F01, F06, F14). Its contract with the server:
//   - The attempt key is born with the sheet (this composable lives as long as one opening of it) and
//     travels on every retry of that attempt: the server records at most one sale per key and answers
//     a repeat with the sale it already has (`already`). It changes only after a definitive refusal,
//     when the server said nothing was charged under it.
//   - The door: `sale.sale.complete`; a discount over the business's cap that nobody approved comes back
//     as `sale.discount_over_limit`, and the charge goes again through `sale.sale.complete_over_limit`
//     with the same payload and key: directly for whoever may approve it (`sale.discount_over_limit`),
//     with a manager's approval on this very device for anybody else (BASE-F84).
//   - A lost answer (no network, a 5xx, a page that is not the API's) or the same attempt already being
//     recorded (`sale.checkout_in_progress`) is never read as «not charged»: the sale is looked up by
//     its key, up to twice. Charged → it finishes as a charge; not there → the server is not answering
//     and the next press reuses the key; no answer either → unknown, to be checked in Sales, and asked by
//     its key again each time the network comes back: the device's link, or the live connection.
import { useOnline } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { ApiError, useLiveClient } from '@erplora/ui/sdk';
import { onScopeDispose, readonly, shallowRef, watch } from 'vue';

import { throughManager } from '../../lib/approval';
import type { CompleteIn } from '../../operations/checkout';
import type { SaleOut } from '../../operations/sales';

/** The wait between the two lookups of a lost answer (a restarting server needs a moment). */
export const RECOVERY_DELAY_MS = 1500;
const LOOKUPS = 2;

export type CheckoutFailure =
  | { kind: 'refused'; code: string; message: string; fields?: Record<string, string> }
  | { kind: 'not_charged' }
  | { kind: 'unknown' };

type Lookup = { outcome: 'charged'; sale: SaleOut } | { outcome: 'not_charged' } | { outcome: 'unknown' };

export interface UseCheckoutOptions {
  /** The sale is recorded (also when the lookup found it). */
  onCharged: (sale: SaleOut) => void;
}

const newKey = (): string => `sale-${globalThis.crypto.randomUUID()}`;

/** The answer never arrived or could not be read: whether it charged is unknown. */
function answerLost(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status >= 500 || error.code === 'unexpected_response' || error.code === 'sale.checkout_in_progress';
}

export function useCheckout(options: UseCheckoutOptions) {
  const client = useLiveClient();
  const session = useSession();
  const key = shallowRef(newKey());
  const busy = shallowRef(false);
  const failure = shallowRef<CheckoutFailure | null>(null);

  function send(input: CompleteIn): Promise<SaleOut> {
    return throughManager(
      () => client.api.call('sale.sale.complete', input),
      () => client.api.call('sale.sale.complete_over_limit', input),
      { code: 'sale.discount_over_limit', may: session.can('sale.discount_over_limit') },
    );
  }

  const pause = (ms: number) => new Promise<void>((resolve) => client.schedule(resolve, ms));

  async function lookUp(attemptKey: string): Promise<Lookup> {
    for (let attempt = 1; attempt <= LOOKUPS; attempt++) {
      try {
        const found = await client.api.call('sale.sale.by_idempotency_key', { idempotency_key: attemptKey });
        return found.found && found.sale ? { outcome: 'charged', sale: found.sale } : { outcome: 'not_charged' };
      } catch {
        if (attempt < LOOKUPS) await pause(RECOVERY_DELAY_MS);
      }
    }
    return { outcome: 'unknown' };
  }

  /** Charges `input` with this attempt's key; a press while one is in flight does nothing. */
  async function charge(input: Omit<CompleteIn, 'idempotency_key'>): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    failure.value = null;
    const attemptKey = key.value;
    try {
      options.onCharged(await send({ ...input, idempotency_key: attemptKey }));
    } catch (error) {
      if (!answerLost(error)) {
        const refused = error as ApiError;
        failure.value = {
          kind: 'refused',
          code: refused.code,
          message: refused.message,
          ...(refused.fields ? { fields: { ...refused.fields } } : {}),
        };
        key.value = newKey();
        return;
      }
      await settle(attemptKey);
    } finally {
      busy.value = false;
    }
  }

  /** A lost answer settled by its key: charged finishes as a charge, otherwise what is known is said. */
  async function settle(attemptKey: string): Promise<void> {
    const found = await lookUp(attemptKey);
    if (found.outcome !== 'charged') {
      failure.value = { kind: found.outcome };
      return;
    }
    failure.value = null;
    options.onCharged(found.sale);
  }

  async function recheck(): Promise<void> {
    if (busy.value || failure.value?.kind !== 'unknown') return;
    busy.value = true;
    try {
      await settle(key.value);
    } finally {
      busy.value = false;
    }
  }
  // The network that went with the answer is back: the device's link (the live connection may have outlived a short
  // cut), or the live connection itself (a link that never seemed down).
  watch(useOnline(), (online) => {
    if (online) void recheck();
  });
  const stopFollowing = client.stream.onStatus((status) => {
    if (status === 'live') void recheck();
  });
  onScopeDispose(stopFollowing);

  /** Forgets the last refusal once its cause is gone (the cash session it asked for is open now). */
  function clearFailure(): void {
    failure.value = null;
  }

  return { key: readonly(key), busy: readonly(busy), failure: readonly(failure), charge, clearFailure };
}
