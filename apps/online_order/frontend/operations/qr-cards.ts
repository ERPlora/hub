// Types of the PDF of the tables' QR cards, from apps/online_order/schemas/qr_cards.py, written by hand as `../operations.ts`.
import type { ServerFile } from '../../../../base/frontend/lib/server-file';

export interface QrCardsIn {
  /** Only these tables; without them, every table. */
  table_ids?: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_order.qr_code.pdf': { input: QrCardsIn; output: ServerFile };
  }
}
