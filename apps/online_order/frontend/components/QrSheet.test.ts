// QrSheet: the paper QR codes are printed on (ONLINE_ORDER-F02, F12): one card per QR to cut out and leave where it is
// scanned, in the order given, with «Scan to order», the QR, what it opens (a table's number, «Pickup») and, if it has
// one, a detail below (the table's zone). A card whose QR could not be drawn is not on the paper: it never prints a
// blank square.
import { describe, expect, it } from 'vitest';

import { mountOnlineOrder } from '../__tests__/mount-online-order';
import type { QrCard } from '../composables/useQrPrint';
import QrSheet from './QrSheet.vue';

const FOUR: QrCard = { key: 't4', url: 'https://a/p/a/order/four', title: 'Table 4', detail: 'Terrace', alt: 'QR of 4' };
const TEN: QrCard = { key: 't10', url: 'https://a/p/a/order/ten', title: 'Table 10', detail: null, alt: 'QR of 10' };
const PICKUP: QrCard = { key: 'pickup', url: 'https://a/p/a/order', title: 'Pickup', alt: 'QR of pickup' };

async function sheet(cards: QrCard[], images: Record<string, string>, locale: 'en' | 'es' = 'en') {
  const m = await mountOnlineOrder(QrSheet, { props: { cards, images }, locale });
  const found = () => m.wrapper.findAll('[data-testid="online-order-qr-sheet-card"]');
  const card = (i: number) => ({
    words: found()[i].findAll('p').map((p) => p.text()),
    image: found()[i].find('img').attributes(),
  });
  return { ...m, found, card };
}

const drawn = (...cards: QrCard[]) => Object.fromEntries(cards.map((card) => [card.url, `data:image/png;base64,${card.key}`]));

describe('QrSheet', () => {
  it('one card per QR, in order, with «Scan to order», its QR, what it opens and its detail', async () => {
    const s = await sheet([FOUR, TEN, PICKUP], drawn(FOUR, TEN, PICKUP));
    expect(s.find('online-order-qr-sheet').exists()).toBe(true);
    expect(s.found()).toHaveLength(3);
    expect(s.card(0).words).toEqual(['Scan to order', 'Table 4', 'Terrace']);
    expect(s.card(0).image).toMatchObject({ src: 'data:image/png;base64,t4', alt: 'QR of 4' });
    // Without a detail it says only what it opens.
    expect(s.card(1).words).toEqual(['Scan to order', 'Table 10']);
    expect(s.card(2).words).toEqual(['Scan to order', 'Pickup']);
  });

  it('leaves out a card whose QR could not be drawn', async () => {
    const s = await sheet([FOUR, TEN], drawn(FOUR));
    expect(s.found().map((c) => c.find('img').attributes('src'))).toEqual(['data:image/png;base64,t4']);
  });

  it('is written in the language of the hub', async () => {
    const s = await sheet([FOUR], drawn(FOUR), 'es');
    expect(s.card(0).words[0]).toBe('Escanea para pedir');
  });
});
