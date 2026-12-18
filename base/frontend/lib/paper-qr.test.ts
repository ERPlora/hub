// `paperQr(url)`: the QR a printed paper carries (a ticket's), drawn in the browser so the paper needs nothing from the
// network; one that cannot be drawn is an empty image, said in the console, and the paper prints the address instead.
import QRCode from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PAPER_QR_OPTIONS, paperQr } from './paper-qr';

const URL = 'https://bar-pepe.erplora.com/p/bar-pepe/invoice/20261014-0007-K7Q2M9XD3FPA';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('paperQr', () => {
  it('draws the address as a PNG, with the fiscal QR’s correction and no margin of its own, sharp at 35 mm', async () => {
    expect(PAPER_QR_OPTIONS).toEqual({ errorCorrectionLevel: 'M', margin: 0, width: 320 });
    const image = await paperQr(URL);
    expect(image).toBe(await QRCode.toDataURL(URL, { ...PAPER_QR_OPTIONS }));
    expect(image).toMatch(/^data:image\/png;base64,/);
  });

  it('hands the library a copy of its options, which it fills with its defaults: its own stay as they are', async () => {
    const drawing = vi.spyOn(QRCode, 'toDataURL');
    await paperQr(URL);
    await paperQr(URL);
    expect(drawing.mock.calls[0][1]).not.toBe(PAPER_QR_OPTIONS);
    expect(PAPER_QR_OPTIONS).toEqual({ errorCorrectionLevel: 'M', margin: 0, width: 320 });
  });

  it('a QR that cannot be drawn is no image, and the console says why', async () => {
    const failure = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(QRCode, 'toDataURL').mockRejectedValue(new Error('no canvas'));
    expect(await paperQr(URL)).toBe('');
    expect(failure).toHaveBeenCalledOnce();
  });
});
