// Whether this device prints the bill and the receipt (PRINTING-F26): Printing may leave them to the main till, the
// device set up with a receipt printer of its own. Asked of Printing by name, only while it is on and the person may
// print; until it answers, or without it, nothing stops the screen's own paper.
import { ApiError, useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, type ComputedRef, type EffectScope, effectScope, onScopeDispose, shallowRef, watch } from 'vue';

import { useAppOn } from '../../../../base/frontend/lib/use-app-on';

/** Printing's refusal of the bill and the receipt on this device: the screen says it and prints nothing. */
export const MAIN_DEVICE_ONLY = 'printing.main_device_only';

export function leftToTheMainTill(failure: unknown): failure is ApiError {
  return failure instanceof ApiError && failure.code === MAIN_DEVICE_ONLY;
}

export function useReceiptsHere(): ComputedRef<boolean> {
  const printing = useAppOn('printing', 'printing.print');
  const client = useLiveClient();
  const allowed = shallowRef(true);
  let scope: EffectScope | undefined;

  watch(
    printing,
    (on) => {
      scope?.stop();
      scope = undefined;
      allowed.value = true;
      if (!on) return;
      scope = effectScope();
      scope.run(() => {
        const { data } = useLive('printing.device.can_print_receipts', {}, { client });
        watch(data, (answer) => (allowed.value = answer?.allowed ?? true), { immediate: true });
      });
    },
    { immediate: true },
  );
  onScopeDispose(() => scope?.stop());

  return computed(() => allowed.value);
}
