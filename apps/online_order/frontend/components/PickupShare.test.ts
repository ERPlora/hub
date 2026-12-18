// PickupShare (ONLINE_ORDER-F12, F13): the order-ahead address, the business's one to order ahead, to copy beside it,
// and «QR code of the order-ahead address», its icon alone, which opens the window every QR of the Hub opens with the
// card of that address (`online_order.pickup.cards`), its link to copy and its image as PNG or SVG.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';
import { flush, mountOnlineOrder } from '../__tests__/mount-online-order';
import PickupShare from './PickupShare.vue';

const URL = 'http://tenant-a.localhost/p/tenant-a/order';

async function share(locale: 'en' | 'es' = 'en') {
  const m = await mountOnlineOrder(PickupShare, { props: { url: URL }, locale });
  const part = (name: string) => m.find(`online-order-pickup-${name}`);
  const qrWindow = () => m.wrapper.findComponent(QrCardsWindow);
  return { ...m, part, qrWindow };
}

describe('PickupShare', () => {
  it('shows the address to copy and the button of its QR, its icon alone', async () => {
    const s = await share();
    expect(s.part('title').text()).toBe('Order-ahead address');
    expect(s.part('url').text()).toBe(URL);
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copy link'));
    expect(iconOnly(s.part('qr'))).toEqual(iconOnlyNamed('QR code of the order-ahead address'));
    expect(s.qrWindow().props('open')).toBe(false);
  });

  it('says «Link copied» once the address is copied', async () => {
    const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
    const s = await share();
    await s.part('copy').trigger('click');
    await flush();
    expect([clipboard.writeText.mock.calls, vi.mocked(toastSuccess).mock.calls.at(-1)]).toEqual([[[URL]], ['Link copied']]);
  });

  it('opens the window of its QR card, with the address to copy and its image', async () => {
    const s = await share();
    await s.part('qr').trigger('click');
    await flush();
    expect(s.qrWindow().props()).toMatchObject({
      open: true,
      source: 'online_order.pickup.cards',
      params: undefined,
      title: 'QR code of the order-ahead address',
      testid: 'online-order-pickup-qr',
    });
    expect(s.wrapper.findComponent(QrShareActions).props()).toEqual({
      url: URL,
      qr: { png: '/api/online_order/pickup/qr?format=png', svg: '/api/online_order/pickup/qr?format=svg' },
      testid: 'online-order-pickup-qr',
    });
  });

  it('speaks Spanish', async () => {
    const s = await share('es');
    expect(s.part('title').text()).toBe('Dirección para encargar');
    expect(iconOnly(s.part('qr'))).toEqual(iconOnlyNamed('Código QR de la dirección para encargar'));
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copiar enlace'));
  });
});
