// Types of the tables' QR cards (the PDF, and one table's card on the receipt printer), from
// apps/online_order/schemas/qr_cards.py, written by hand as `../operations.ts`.
import type { ServerFile } from '../../../../base/frontend/lib/server-file';
import type { TableRefIn } from '../../../table/frontend/operations/tables';

export interface QrCardsIn {
  /** Only these tables; without them, every table. */
  table_ids?: string[];
}

/** A table's card queued for the receipt printer: the printer that prints it, or that none prints it now. */
export interface QrPrintOut {
  job_id: string;
  printer: string | null;
  waits_for_device: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_order.qr_code.pdf': { input: QrCardsIn; output: ServerFile };
    'online_order.qr_code.print': { input: TableRefIn; output: QrPrintOut };
  }
}
