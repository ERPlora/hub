// The lines of a check as another app shows them read-only (the customer's «Your check», an online payment's detail):
// each with its quantity, its name, what it comes with and its amount, an option on a line of its own under its dish.
import { IonList } from '@ionic/vue';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountSale, words } from '../__tests__/mount-sale';
import CheckLineItems, { type CheckLine } from './CheckLineItems.vue';

const MONEY = { currency: 'EUR', decimals: 2 };
const LINES: CheckLine[] = [
  { id: 'l1', name: 'Croquettes', quantity: '2.000', unit: 'ud', modifiers: ['Aioli'], components: [], is_child: false, amount: 1600 },
  { id: 'l2', name: 'Menu of the day', quantity: '1.000', unit: 'ud', modifiers: [], components: ['Lentils', 'Hake'], is_child: false, amount: 1350 },
  { id: 'l3', name: 'Extra bread', quantity: '1.000', unit: 'ud', modifiers: [], components: [], is_child: true, amount: 120 },
  { id: 'l4', name: 'Ham', quantity: '0.350', unit: 'kg', modifiers: [], components: [], is_child: false, amount: 840 },
];

async function setup(locale: 'en' | 'es' = 'en') {
  const host = defineComponent(() => () => h(IonList, () => h(CheckLineItems, { lines: LINES, money: MONEY, testid: 'paid-line' })));
  return mountSale(host, { locale, attachTo: document.body.appendChild(document.createElement('div')) });
}

describe('CheckLineItems', () => {
  it('paints each line with its quantity, name, what it comes with and its amount', async () => {
    const s = await setup();
    expect(words(s.inDoc('paid-line-l1')!)).toBe('2× Croquettes Aioli €16.00');
    expect(words(s.inDoc('paid-line-l2')!)).toBe('1× Menu of the day Lentils, Hake €13.50');
    expect(words(s.inDoc('paid-line-l4')!)).toBe('0.35 kg Ham €8.40');
  });

  it('puts an option on a line of its own under its dish', async () => {
    const s = await setup();
    expect(s.inDoc('paid-line-l3')?.dataset.child).toBe('true');
    expect(s.inDoc('paid-line-l3')?.classList.contains('ion-padding-start')).toBe(true);
    expect(s.inDoc('paid-line-l1')?.dataset.child).toBe('false');
  });

  it('writes the quantity and the money the way the language does', async () => {
    const s = await setup('es');
    expect(words(s.inDoc('paid-line-l4')!)).toBe('0,35 kg Ham 8,40 €');
  });
});
