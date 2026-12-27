// The discount of a check under its lines, as another app shows them read-only: its name and what it takes off.
import { IonList } from '@ionic/vue';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountSale, words } from '../__tests__/mount-sale';
import CheckDiscountItem from './CheckDiscountItem.vue';

const MONEY = { currency: 'EUR', decimals: 2 };

async function setup(amount: number, locale: 'en' | 'es' = 'en') {
  const props = { amount, label: 'Discount', money: MONEY, 'data-testid': 'paid-discount' };
  const host = defineComponent(() => () => h(IonList, () => h(CheckDiscountItem, props)));
  return mountSale(host, { locale, attachTo: document.body.appendChild(document.createElement('div')) });
}

describe('CheckDiscountItem', () => {
  it('says what the discount takes off, the way the language writes it', async () => {
    expect(words((await setup(155)).inDoc('paid-discount')!)).toBe('Discount −€1.55');
    document.body.innerHTML = '';
    expect(words((await setup(155, 'es')).inDoc('paid-discount')!)).toBe('Discount −1,55 €');
  });

  it('is not there without a discount', async () => {
    expect((await setup(0)).inDoc('paid-discount')).toBeNull();
  });
});
