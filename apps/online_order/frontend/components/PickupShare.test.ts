// PickupShare (ONLINE_ORDER-F12, F13): the order-ahead address, the business's one to order ahead, to share as it is:
// copied beside it, its QR drawn on the device and, under it, printed on a card to cut out or downloaded as a PNG.
// While the QR is being drawn neither waits for nothing; one that cannot be drawn is said and nothing is printed.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import QRCode from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, outOfTheAppAfterEach } from '../../../../base/frontend/__tests__/app-download';
import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { flush, mountOnlineOrder } from '../__tests__/mount-online-order';
import PickupShare from './PickupShare.vue';

const mocks = vi.hoisted(() => ({ print: vi.fn() }));
vi.mock('../../../../base/frontend/lib/print', () => ({ printPaper: mocks.print }));

const URL = 'http://tenant-a.localhost/p/tenant-a/order';

outOfTheAppAfterEach();
afterEach(() => mocks.print.mockReset());

async function share(locale: 'en' | 'es' = 'en') {
  const m = await mountOnlineOrder(PickupShare, { props: { url: URL }, locale });
  const part = (name: string) => m.find(`online-order-pickup-${name}`);
  await vi.waitFor(() => expect(part('qr').exists()).toBe(true));
  return { ...m, part };
}

const disabled = (el: { element: Element }) => (el.element as HTMLElement & { disabled: boolean }).disabled;

describe('PickupShare', () => {
  it('shows the address to copy, its QR and the buttons to print or download it, each only its icon', async () => {
    const s = await share();
    expect(s.part('title').text()).toBe('Order-ahead address');
    expect(s.part('url').text()).toBe(URL);
    expect(s.part('qr').attributes()).toMatchObject({ alt: 'QR code of the order-ahead address' });
    expect(s.part('qr').attributes('src')).toBe(await QRCode.toDataURL(URL, { errorCorrectionLevel: 'M', margin: 2, width: 600 }));
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copy link'));
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Print QR'));
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Download QR'));
  });

  it('copies the address and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const s = await share();
    await s.part('copy').trigger('click');
    await flush();
    expect(writeText).toHaveBeenCalledWith(URL);
    expect(toastSuccess).toHaveBeenCalledWith('Link copied');
  });

  it('prints one card with «Scan to order», the QR and «Pickup»', async () => {
    const s = await share();
    await s.part('print').trigger('click');
    await flush();
    const [paper, options] = mocks.print.mock.calls[0] as [HTMLElement, { title: string }];
    const cards = [...paper.querySelectorAll('[data-testid="online-order-qr-sheet-card"]')];
    expect(cards.map((card) => [...card.querySelectorAll('p')].map((p) => p.textContent?.trim()))).toEqual([
      ['Scan to order', 'Pickup'],
    ]);
    expect(options).toEqual({ title: 'Order-ahead address' });
  });

  it('a QR that cannot be printed is said with its reason', async () => {
    mocks.print.mockRejectedValue(new Error('blocked'));
    const s = await share();
    await s.part('print').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('The QR could not be printed.');
  });

  it('downloads the QR as a PNG under its name', async () => {
    const saved = browserDownloads();
    const s = await share();
    await s.part('download').trigger('click');
    await flush();
    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([['pickup-qr.png', 'image/png']]);
    const bytes = new Uint8Array(await saved[0].blob.arrayBuffer());
    expect([...bytes.slice(1, 4)].map((byte) => String.fromCharCode(byte)).join('')).toBe('PNG');
  });

  it('a QR that cannot be drawn is said, and nothing can be printed or downloaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(QRCode, 'toDataURL').mockRejectedValue(new Error('too long') as never);
    const m = await mountOnlineOrder(PickupShare, { props: { url: URL } });
    await vi.waitFor(() => expect(m.find('online-order-pickup-qr-error').exists()).toBe(true));
    expect(m.find('online-order-pickup-qr-error').text()).toContain('The QR could not be drawn.');
    expect(m.find('online-order-pickup-qr').exists()).toBe(false);
    expect([disabled(m.find('online-order-pickup-print')), disabled(m.find('online-order-pickup-download'))]).toEqual([true, true]);
  });

  it('speaks Spanish', async () => {
    const s = await share('es');
    expect(s.part('title').text()).toBe('Dirección para encargar');
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Imprimir QR'));
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Descargar QR'));
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copiar enlace'));
  });
});
