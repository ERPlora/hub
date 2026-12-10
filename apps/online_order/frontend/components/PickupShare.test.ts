// PickupShare (ONLINE_ORDER-F12, F13): the order-ahead address, the business's one to order ahead, to share as it is:
// copied beside it, its QR drawn on the device and, under it, printed on a card to cut out («Scan to order», the QR and
// «Pickup») or downloaded as `pickup-qr.png`, named in the person's language. Copying, waiting and failures are the platform's `QrShare`.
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

  it('downloads the QR as a PNG under its name', async () => {
    const saved = browserDownloads();
    const s = await share();
    await s.part('download').trigger('click');
    await flush();
    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([['pickup-qr.png', 'image/png']]);
    const inSpanish = await share('es');
    await inSpanish.part('download').trigger('click');
    await flush();
    expect(saved[1]?.name).toBe('qr-encargos.png');
    const bytes = new Uint8Array(await saved[0].blob.arrayBuffer());
    expect([...bytes.slice(1, 4)].map((byte) => String.fromCharCode(byte)).join('')).toBe('PNG');
  });

  it('speaks Spanish', async () => {
    const s = await share('es');
    expect(s.part('title').text()).toBe('Dirección para encargar');
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Imprimir QR'));
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Descargar QR'));
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copiar enlace'));
  });
});
