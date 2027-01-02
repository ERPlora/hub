// Voiding an item already sent to the kitchen from the till (SALE-F20, BASE-F84). ⊗ opens «Void «<item>»» only for
// whoever their role lets void it, by themselves or with a manager's approval; whoever it says no to is told at once, as
// Sales tells «Void», because no manager's PIN would let it through. The page's sheet helpers open the sheet and run it.
import { shallowRef } from 'vue';

import { useAccess } from '../../../../../base/frontend/lib/use-access';
import { mayBegin } from '../../lib/approval';
import type { OrderLineOut } from '../../../../../frontend/generated/operation-types/sale';
import { useT } from '../useT';
import type { WriteResult } from './useTill';

interface VoidSheet {
  openSheet: (open: () => void) => void;
  fromSheet: (write: () => Promise<WriteResult>, close: () => void) => Promise<boolean>;
  voidLine: (line: OrderLineOut, reason: string) => Promise<WriteResult>;
}

export function useVoidLine({ openSheet, fromSheet, voidLine }: VoidSheet) {
  const t = useT();
  const access = useAccess('sale.void_sale');
  const voiding = shallowRef<OrderLineOut | null>(null);

  function begin(line: OrderLineOut): void {
    if (mayBegin(access.value, t('sale.pos.voidLineNotAllowed'))) openSheet(() => (voiding.value = line));
  }

  async function confirm(reason: string): Promise<void> {
    const line = voiding.value;
    if (line) await fromSheet(() => voidLine(line, reason), () => (voiding.value = null));
  }

  return { voiding, begin, confirm };
}
