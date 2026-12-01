// «Payments taken» of a split payment (SALE-F03): one row per leg — its method's icon, name and amount, what
// another app added to it («+ €0.50 tip», SALE-F39) and «Change x» when cash gave change; tapping the row brings the leg back to the keypad, ✕ removes it.
// Both named with the method and the amount for a screen reader.
import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, mountSale } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import type { Leg, TenderMethod } from '../../lib/checkout/tender';
import TenderList from './TenderList.vue';

const CASH: TenderMethod = { id: 'm-cash', display_name: 'Cash', type: 'cash', requires_change: true };
const CARD: TenderMethod = { id: 'm-card', display_name: 'Card', type: 'card', requires_change: false };
const LEGS: Leg[] = [
  { id: 'leg-1', method: CARD, amount: 2000, tendered: 2000 },
  { id: 'leg-2', method: CASH, amount: 2250, tendered: 3000 },
];
const TIP = { amount: 50, label: 'Tip', issue: '' };

async function setup(locale: 'en' | 'es' = 'en', legs: Leg[] = LEGS) {
  const m = await mountSale(TenderList, { props: { legs }, locale });
  await m.live();
  const rows = () => m.wrapper.findAll('[data-testid="sale-checkout-leg"]');
  return { ...m, rows };
}

describe('TenderList', () => {
  it('lists the legs under «Payments taken»: icon, name, amount and the change cash gave', async () => {
    const s = await setup();
    expect(s.find('sale-checkout-legs-label').text()).toBe('Payments taken');
    const parts = (i: number) => s.rows()[i].findAll('.tender-name, .tender-amount, .tender-change').map((p) => plain(p.text()));
    expect([parts(0), parts(1)]).toEqual([
      ['Card', '€20.00'],
      ['Cash', '€22.50', 'Change €7.50'],
    ]);
    expect(s.wrapper.findAllComponents(HubIcon).map((i) => i.props('name'))).toEqual([
      'ion:card-outline',
      'ion:close-outline',
      'ion:cash-outline',
      'ion:close-outline',
    ]);
  });

  it('names each action with the method and the amount', async () => {
    const s = await setup();
    const row = s.rows()[1];
    expect(plain(row.find('[data-testid="sale-checkout-leg-edit"]').attributes('aria-label') ?? '')).toBe('Edit Cash, €22.50');
    expect(plain(row.find('[data-testid="sale-checkout-leg-remove"]').attributes('aria-label') ?? '')).toBe('Remove Cash, €22.50');
    const remove = row.find('[data-testid="sale-checkout-leg-remove"]');
    expect(remove.attributes('title')).toBe(remove.attributes('aria-label'));
  });

  it('brings a leg back to the keypad or removes it', async () => {
    const s = await setup();
    await click(s.rows()[0].find('[data-testid="sale-checkout-leg-edit"]').element);
    await click(s.rows()[1].find('[data-testid="sale-checkout-leg-remove"]').element);
    expect([s.wrapper.emitted('edit'), s.wrapper.emitted('remove')]).toEqual([[['leg-1']], [['leg-2']]]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.find('sale-checkout-legs-label').text()).toBe('Cobros tomados');
    expect(plain(s.rows()[1].find('.tender-change').text())).toBe('Cambio 7,50 €');
    expect(plain(s.rows()[0].find('[data-testid="sale-checkout-leg-remove"]').attributes('aria-label') ?? '')).toBe('Quitar Card, 20,00 €');
  });
});

describe('TenderList: what another app added to each leg (SALE-F39)', () => {
  const tipped: Leg[] = [
    { ...LEGS[0], added: TIP },
    { ...LEGS[1], added: { ...TIP, amount: 250, label: 'Propina' } },
  ];

  it('says it next to the leg’s amount, and the change of cash takes it off', async () => {
    const s = await setup('en', tipped);
    const parts = (i: number) => s.rows()[i].findAll('.tender-amount, .tender-added, .tender-change').map((p) => plain(p.text()));
    expect([parts(0), parts(1)]).toEqual([
      ['€20.00', '+ €0.50 tip'],
      ['€22.50', '+ €2.50 propina', 'Change €5.00'],
    ]);
  });

  it('nothing added, nothing said', async () => {
    const s = await setup();
    expect(s.wrapper.findAll('.tender-added')).toHaveLength(0);
  });

  it('in Spanish', async () => {
    const s = await setup('es', [{ ...LEGS[0], added: { ...TIP, label: 'Propina' } }]);
    expect(plain(s.rows()[0].find('.tender-added').text())).toBe('+ 0,50 € de propina');
  });
});
