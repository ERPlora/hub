// `paperQr(url)`: the QR a printed paper carries (a ticket's), as a PNG `data:` URL drawn in the browser, so a paper
// printed out of sight needs nothing from the network; `''` when it cannot be drawn, and the paper prints the address
// instead. A QR to share is no paper's: the server draws it, in the page of the QR window or as its image file.
import QRCode from 'qrcode';

/** `M` correction, as the fiscal QR, and drawn big enough to print sharp at the paper's 35 mm. */
export const PAPER_QR_OPTIONS: Readonly<QRCode.ToDataURLOptions> = { errorCorrectionLevel: 'M', margin: 0, width: 320 };

export async function paperQr(url: string): Promise<string> {
  try {
    // `qrcode` fills its defaults into the options it is handed: each call takes a copy.
    return await QRCode.toDataURL(url, { ...PAPER_QR_OPTIONS });
  } catch (error) {
    console.error('the QR of a paper could not be drawn', error);
    return '';
  }
}
