// Asking Printing's queue for a paper of Sales (PRINTING-F08, F09): queued, a toast names the printer; not queued, or the
// queue out of reach, the screen prints its own paper. Printing's refusal on a device that is not the main till
// (PRINTING-F26) goes up as it came: the screen says it and prints nothing.
import { toastSuccess } from '@erplora/ui/shell';

import { leftToTheMainTill } from '../composables/useReceiptsHere';
import type { PaperOut } from '../operations/sales';

/** `true` when a printer took the paper (a toast says `said(printer)`); `false` when the screen prints its own. */
export async function queuedForPrinting(send: () => Promise<PaperOut>, said: (printer: string) => string): Promise<boolean> {
  try {
    const sent = await send();
    if (!sent.queued) return false;
    toastSuccess(said(sent.printer ?? ''));
    return true;
  } catch (failure) {
    if (leftToTheMainTill(failure)) throw failure;
    return false;
  }
}
