// The common QR piece's asking: a screen names the read that gives its cards and that read's params, and the page, the
// PDF and the receipt printer take them as they are. The PDF downloads from the window or from a screen's own bar.
import { useLiveClient } from '@erplora/ui/sdk';

import type { QrCardsAsked } from '../operations/qr-cards';
import '../operations/qr-cards';
import { type FileDownload, useFileDownload } from './server-file';

/** The page of the cards, framed and printed by the window. */
export const QR_CARDS_PAGE = '/api/qr_cards/page';

export function qrCardsAsked(source: string, params: Record<string, unknown> = {}): QrCardsAsked {
  return { source, params: JSON.stringify(params) };
}

export function qrCardsPage(asked: QrCardsAsked): string {
  return `${QR_CARDS_PAGE}?${new URLSearchParams({ ...asked }).toString()}`;
}

export interface QrCardsPdf {
  download(asked: QrCardsAsked): Promise<void>;
  preparing: FileDownload['preparing'];
}

/** Saves the PDF of the cards `asked` names; a failure says why. */
export function useQrCardsPdf(): QrCardsPdf {
  const client = useLiveClient();
  const file = useFileDownload('base.qrCards.downloadFailed');
  return {
    download: (asked) => file.download(() => client.api.call('base.qr_card.pdf', asked)),
    preparing: file.preparing,
  };
}
