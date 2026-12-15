// «Print» of an issued invoice (INVOICE-F18, PRINTING-F08): the business's system printer first, through the printing
// queue (`invoice.invoice.print`), and a toast names it, or warns that the page waits there while no device prints that
// printer; when no printer takes it (Printing off, no system printer) or the queue is out of reach, the device prints
// the A4 the server sent, the page on the screen (`device`). A print the device refuses says why; a second press waits
// for the first.
import { useCommand } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { type Ref, shallowRef } from 'vue';

import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import { sayQueued } from '../../../../base/frontend/lib/print-queued';
import { useT } from './useT';

export interface InvoicePrintTarget {
  invoiceId: () => string;
  /** A document of a sale prints as a copy: its original was the till's paper. */
  duplicate: () => boolean;
  /** Prints the page on the device. */
  device: () => Promise<void>;
}

export interface InvoicePrint {
  print(): Promise<void>;
  /** A print on its way. */
  sending: Ref<boolean>;
}

export function useInvoicePrint(target: InvoicePrintTarget): InvoicePrint {
  const t = useT();
  const queue = useCommand('invoice.invoice.print');
  const sending = shallowRef(false);

  /** `true` when a system printer took the invoice. */
  async function queued(): Promise<boolean> {
    try {
      const sent = await queue.run({ invoice_id: target.invoiceId(), duplicate: target.duplicate() });
      sayQueued(sent, t);
      return true;
    } catch {
      return false;
    }
  }

  async function print(): Promise<void> {
    if (sending.value) return;
    sending.value = true;
    try {
      if (!(await queued())) await target.device();
    } catch (failure) {
      toastError(withReason(t('invoice.detail.printFailed'), printRefusal(failure, t)));
    } finally {
      sending.value = false;
    }
  }

  return { print, sending };
}
