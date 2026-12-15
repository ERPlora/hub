// The product sheet's price (WORKBOOK «Ficha del producto»): a product sold by a measure is priced for an amount of
// it, and the sheet says which, as the till and the table's menu do (hub#3632: «32,00 €» for a kilo of prawns).
import { afterEach, describe, expect, it } from 'vitest';

import { business, flush, mountInventory, product } from '../__tests__/mount-inventory';
import ProductDetailModal from './ProductDetailModal.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

async function priceOf(shown: Record<string, unknown>, locale: 'en' | 'es' = 'en'): Promise<string | undefined> {
  const m = await mountInventory(ProductDetailModal, { props: { open: true, product: product(shown) }, attach: true, locale, business: business() });
  // The stream opens and the business answers its money.
  await m.live();
  await flush();
  const price = document.querySelector('[data-testid="inventory-product-detail-price"] ion-note')?.textContent?.trim();
  m.wrapper.unmount();
  document.body.innerHTML = '';
  return price?.replace(/\s/g, ' ');
}

describe('ProductDetailModal: the price', () => {
  it('says what it is for when that is not one unit: a kilo, a hundred grams', async () => {
    expect(await priceOf({ price: 3200, unit: 'kg', pricing_unit: 'kg' })).toBe('€32.00 / kg');
    expect(await priceOf({ price: 650, unit: 'g', price_quantity: '100.000', pricing_unit: 'g' })).toBe('€6.50 / 100 g');
    expect(await priceOf({ price: 3200, unit: 'kg', pricing_unit: 'kg' }, 'es')).toBe('32,00 € / kg');
  });

  it('a product sold by the unit shows its price alone', async () => {
    expect(await priceOf({ price: 220 })).toBe('€2.20');
  });
});
