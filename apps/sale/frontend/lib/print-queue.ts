// Asking Printing's queue for a paper of Sales (PRINTING-F07, F08, F09): queued, a toast names the printer, and warns
// when no device is printing that printer's queue now; not queued, or the queue out of reach, the screen prints its own
// paper. Printing's refusal on a device that is not the main till (PRINTING-F26) goes up as it came: the screen says it
// and prints nothing.
import { toastSuccess, toastWarning } from '@erplora/ui/shell';

import { leftToTheMainTill } from '../composables/useReceiptsHere';
import type { Translate } from '../composables/useT';
import type { PaperOut } from '../operations/sales';

/** Says where a queued paper went: its printer, or that it waits there with no device printing that queue now. */
export function sayQueued(sent: Pick<PaperOut, 'printer' | 'waits_for_device'>, t: Translate): void {
  const printer = sent.printer ?? '';
  if (sent.waits_for_device) toastWarning(t('sale.document.waitsForDevice', { printer }));
  else toastSuccess(t('sale.document.queued', { printer }));
}

/** `true` when a printer took the paper (a toast says where); `false` when the screen prints its own. */
export async function queuedForPrinting(send: () => Promise<PaperOut>, t: Translate): Promise<boolean> {
  try {
    const sent = await send();
    if (!sent.queued) return false;
    sayQueued(sent, t);
    return true;
  } catch (failure) {
    if (leftToTheMainTill(failure)) throw failure;
    return false;
  }
}
