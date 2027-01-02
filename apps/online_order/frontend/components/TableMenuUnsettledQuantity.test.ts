// TableMenu with a weight typed that reads two ways (ONLINE_ORDER-F04, F09): «1.250» in Spanish could be 1,25 or 1250,
// and the quantity's stepper keeps it as typed with both readings under it. Until the customer writes one of the two,
// «Add» adds nothing and «Send order» sends nothing: either would go on with the quantity from before. The tap that
// leaves the field can be the very tap on «Add» or «Send order»; a figure that reads one way is taken before the tap.
import { beforeEach, describe, expect, it } from 'vitest';

import { CODE, MENU, OPTIONS, setup } from '../__tests__/menu-page';
import { click, settle } from '../__tests__/mount-online-order';
import type { MenuItemOut, PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';

beforeEach(() => sessionStorage.clear());

/** Cheese sold by the kilo at €18.00. */
const CHEESE: MenuItemOut = {
  id: 'p5',
  name: 'Cheese',
  description: '',
  price: 1800,
  image_url: '',
  allergens: ['milk'],
  unit: 'kg',
  step: '0.001',
  price_quantity: '1.000',
  pricing_unit: 'kg',
  price_ratio: [1, 1],
};
const WEIGHED: PublicMenuOut = { ...MENU, groups: [{ name: 'Cheeses', items: [CHEESE] }, ...MENU.groups] };
const NO_OPTIONS = { ...OPTIONS, product_id: 'p5', groups: [] };

type Page = Awaited<ReturnType<typeof setup>>;

/** Types `value` in the field of the stepper `testid` and leaves it, with nothing in between. */
function typeIn(s: Page, testid: string, value: string): void {
  const field = s.inDoc(`${testid}-field`) as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

const sends = (s: Page) => s.call.mock.calls.filter(([name]) => name === 'online_order.public.send');

async function cheeseSheet(): Promise<Page> {
  const s = await setup(WEIGHED, NO_OPTIONS, 'es');
  await click(s.inDoc('oo-menu-dish-p5'));
  await settle();
  return s;
}

/** 0,8 kg of cheese in the order, and the order open. */
async function cheeseOrdered(): Promise<Page> {
  const s = await cheeseSheet();
  typeIn(s, 'oo-dish-qty', '0,8');
  await settle();
  await click(s.inDoc('oo-menu-sheet-submit'));
  await click(s.inDoc('oo-order-view'));
  return s;
}

describe('TableMenu: a weight typed that reads two ways', () => {
  it('adds nothing with «1.250» typed in the dish, and keeps the sheet open with both readings under it', async () => {
    const s = await cheeseSheet();
    typeIn(s, 'oo-dish-qty', '1.250');
    await click(s.inDoc('oo-menu-sheet-submit'));
    expect(s.inDoc('oo-order-view')).toBeNull();
    expect(s.inDoc('oo-menu-sheet-submit')).not.toBeNull();
    expect(s.inDoc('oo-dish-qty-doubt')).not.toBeNull();
    expect((s.inDoc('oo-dish-qty-field') as HTMLInputElement).value).toBe('1.250');
  });

  it('adds the dish with the reading the customer then writes, in one tap', async () => {
    const s = await cheeseSheet();
    typeIn(s, 'oo-dish-qty', '1.250');
    await click(s.inDoc('oo-menu-sheet-submit'));
    typeIn(s, 'oo-dish-qty', '1,25');
    await settle();
    await click(s.inDoc('oo-menu-sheet-submit'));
    await click(s.inDoc('oo-order-view'));
    await click(s.inDoc('oo-order-sheet-submit'));
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      code: CODE,
      lines: [{ product_id: 'p5', option_ids: [], quantity: 1.25, notes: '' }],
      shown_total: 2250,
      attempt_key: expect.stringMatching(/^order-/),
    });
  });

  it('sends nothing with «1.250» typed in a line of the order, and keeps it as typed with both readings', async () => {
    const s = await cheeseOrdered();
    typeIn(s, 'oo-order-qty-1', '1.250');
    await click(s.inDoc('oo-order-sheet-submit'));
    expect(sends(s)).toEqual([]);
    expect(s.inDoc('oo-order-qty-1-doubt')).not.toBeNull();
    expect((s.inDoc('oo-order-qty-1-field') as HTMLInputElement).value).toBe('1.250');
  });

  it('sends the order with the reading the customer then writes, in one tap', async () => {
    const s = await cheeseOrdered();
    typeIn(s, 'oo-order-qty-1', '1.250');
    await click(s.inDoc('oo-order-sheet-submit'));
    typeIn(s, 'oo-order-qty-1', '1,25');
    await settle();
    await click(s.inDoc('oo-order-sheet-submit'));
    expect(sends(s)).toEqual([
      [
        'online_order.public.send',
        { code: CODE, lines: [{ product_id: 'p5', option_ids: [], quantity: 1.25, notes: '' }], shown_total: 2250, attempt_key: expect.stringMatching(/^order-/) },
      ],
    ]);
  });

  it('sends again once the line that held the doubt is taken out of the order', async () => {
    const s = await cheeseOrdered();
    await click(s.inDoc('oo-menu-dish-p2'));
    await settle();
    await click(s.inDoc('oo-menu-sheet-submit'));
    await click(s.inDoc('oo-order-view'));
    typeIn(s, 'oo-order-qty-1', '1.250');
    await click(s.inDoc('oo-order-sheet-submit'));
    expect(sends(s)).toEqual([]);
    typeIn(s, 'oo-order-qty-1', '0');
    await settle();
    await click(s.inDoc('oo-order-sheet-submit'));
    expect(sends(s)).toHaveLength(1);
  });
});
