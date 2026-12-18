// Types of base/schemas/qr_cards.py for the SDK (`useCommand`, `client.api.call`), written by hand: keep them in step
// with it and with `frontend/generated/operations.json`.
import type { ServerFile } from '../lib/server-file';

/** `base.QrCardsIn`: the read that gives the cards, by its name, and its params as a JSON object. */
export interface QrCardsAsked {
  source: string;
  params: string;
}

/** `base.QrCardsPrintOut`: the cards Printing queued for its receipt printer, one job each. */
export interface QrCardsPrinted {
  jobs: string[];
  printer: string | null;
  waits_for_device: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.qr_card.pdf': { input: QrCardsAsked; output: ServerFile };
    'base.qr_card.print': { input: QrCardsAsked; output: QrCardsPrinted };
  }
}
