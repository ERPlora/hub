// QrSheet: the paper QR codes are printed on: one card per QR to cut out and leave where it is scanned, in the order
// given, with the line that says what scanning does, the QR, what it opens (a table's number, «Pickup», the business)
// and, if it has one, a detail below (the table's zone); above them all, the business's logo when it is given. A card
// whose QR could not be drawn is not on the paper: it never prints a blank square.
import { describe, expect, it } from 'vitest';

import { mountBase } from '../__tests__/mount-base';
import type { QrCard } from '../lib/qr-print';
import QrSheet from './QrSheet.vue';

const FOUR: QrCard = { key: 't4', url: 'https://a/p/a/order/four', title: 'Table 4', detail: 'Terrace', alt: 'QR of 4' };
const TEN: QrCard = { key: 't10', url: 'https://a/p/a/order/ten', title: 'Table 10', detail: null, alt: 'QR of 10' };
const PICKUP: QrCard = { key: 'pickup', url: 'https://a/p/a/order', title: 'Pickup', alt: 'QR of pickup' };
const LOGO = 'data:image/png;base64,LOGO';

async function sheet(cards: QrCard[], images: Record<string, string>, extra: { logo?: string } = {}) {
  const m = await mountBase(QrSheet, { props: { cards, images, scan: 'Scan to order', testid: 'shop-qr-sheet', ...extra } });
  const found = () => m.wrapper.findAll('[data-testid="shop-qr-sheet-card"]');
  const card = (i: number) => ({
    words: found()[i].findAll('p').map((p) => p.text()),
    images: found()[i].findAll('img').map((img) => img.attributes()),
  });
  return { ...m, found, card };
}

const drawn = (...cards: QrCard[]) => Object.fromEntries(cards.map((card) => [card.url, `data:image/png;base64,${card.key}`]));

describe('QrSheet', () => {
  it('one card per QR, in order, with the scan line, its QR, what it opens and its detail', async () => {
    const s = await sheet([FOUR, TEN, PICKUP], drawn(FOUR, TEN, PICKUP));
    expect(s.wrapper.find('[data-testid="shop-qr-sheet"]').exists()).toBe(true);
    expect(s.found()).toHaveLength(3);
    expect(s.card(0).words).toEqual(['Scan to order', 'Table 4', 'Terrace']);
    expect(s.card(0).images).toEqual([expect.objectContaining({ src: 'data:image/png;base64,t4', alt: 'QR of 4' })]);
    // Without a detail it says only what it opens.
    expect(s.card(1).words).toEqual(['Scan to order', 'Table 10']);
    expect(s.card(2).words).toEqual(['Scan to order', 'Pickup']);
  });

  it('leaves out a card whose QR could not be drawn', async () => {
    const s = await sheet([FOUR, TEN], drawn(FOUR));
    expect(s.found().map((c) => c.find('img').attributes('src'))).toEqual(['data:image/png;base64,t4']);
  });

  it('prints the business logo on top of every card when it is given', async () => {
    const s = await sheet([PICKUP, FOUR], drawn(PICKUP, FOUR), { logo: LOGO });
    expect(s.card(0).images.map((img) => img.src)).toEqual([LOGO, 'data:image/png;base64,pickup']);
    expect(s.card(1).images.map((img) => img.src)).toEqual([LOGO, 'data:image/png;base64,t4']);
    // The logo stands beside the business's name: a reader of the card hears that name once.
    expect(s.card(0).images[0].alt).toBe('');
  });
});
