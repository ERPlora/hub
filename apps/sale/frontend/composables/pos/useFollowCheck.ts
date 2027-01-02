import { toastError, toastInfo } from '@erplora/ui/shell';
import { computed, getCurrentScope, watch } from 'vue';

import type { OrderOut } from '../../../../../frontend/generated/operation-types/sale';
import { useT } from '../useT';
import type { CheckWrites } from './useCheckWrites';
import type { TillOptions } from './useTill';

export function useFollowCheck(writes: CheckWrites, options: Pick<TillOptions, 'onJoined'>) {
  const { order, check, pendingLabel, inFlight, afterWrites, accept, release } = writes;
  const t = useT();
  const scope = getCurrentScope();

  function resume(orderId: string): void {
    order.value = null;
    pendingLabel.value = '';
    check.remember(orderId);
  }

  function follow(next: OrderOut): void {
    if (next.id !== check.id.value) return;
    if (next.status !== 'open') {
      // A write of this screen in flight answers first (a void or a charge of its own closes the check itself, and
      // then this is somebody else's check); whatever it left is decided once it has.
      if (inFlight.value > 0) {
        afterWrites(() => follow(next));
        return;
      }
      // Joined with another check (Tables' «Merge», here or on another device): nothing was closed, its lines
      // are in the one that stays, and the till shows that one.
      const joined = next.merged_into_id;
      if (joined) {
        resume(joined);
        options.onJoined?.(joined);
        toastInfo(t('sale.pos.checkJoined'));
        return;
      }
      release();
      toastError(t('sale.pos.checkGone'));
      return;
    }
    accept(next);
  }

  function gone(): void {
    if (!check.id.value) return;
    release();
    toastError(t('sale.pos.checkGone'));
  }

  /** A till mounted afresh, or another check opened, knows which check it shows before its lines come, and until they
   *  do it must not pass for an empty screen. */
  const reading = computed(() => !!check.id.value && order.value?.id !== check.id.value);

  /** The check on screen once it is read (`null` with none). */
  function read(): Promise<OrderOut | null> {
    const known = () => !reading.value;
    if (known()) return Promise.resolve(order.value);
    return new Promise((resolve) => {
      const wait = () =>
        watch(known, (done) => {
          if (!done) return;
          stop?.();
          resolve(order.value);
        });
      // In the till's own scope: the wait ends with the till if it is left before the check comes.
      const stop = scope ? scope.run(wait) : wait();
    });
  }

  return { resume, follow, gone, read, reading };
}
