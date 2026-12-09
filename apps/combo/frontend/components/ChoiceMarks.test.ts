// What a choice's row says about it in the menu's builder, after its name and its supplement (WORKBOOK «Constructor del
// menú»; COMBO-F12, F13, F19): why the till does not offer it, and «Always on the menu» when it does not change from one
// day to the next. Everyone who sees the menus reads them.
import { StatusPill } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, mountCombo } from '../__tests__/mount-combo';
import type { OptionOut } from '../operations';
import ChoiceMarks from './ChoiceMarks.vue';

const choice = (fields: Partial<OptionOut> = {}): OptionOut => ({
  id: 'o1',
  group_id: 'g1',
  product_id: 'p1',
  product_name: 'Beef steak',
  sku: 'BEE',
  catalog_price: 1800,
  price_delta: 0,
  is_available: true,
  always_on_menu: false,
  sort_order: 0,
  status: 'offered',
  ...fields,
});

async function setup(fields: Partial<OptionOut>, session = {}) {
  const m = await mountCombo(ChoiceMarks, { props: { choice: choice(fields) }, ...session });
  const pill = (testid: string) => m.wrapper.findAllComponents(StatusPill).find((found) => found.attributes('data-testid') === testid);
  return { ...m, pill };
}

describe('ChoiceMarks', () => {
  it('a choice on offer that changes with the day says nothing', async () => {
    const s = await setup({});
    expect(s.wrapper.findAllComponents(StatusPill)).toHaveLength(0);
  });

  it('COMBO-F19: «Always on the menu», with its pin, beside why the till does not offer it', async () => {
    const s = await setup({ always_on_menu: true, is_available: false, status: 'sold_out' });
    const always = s.pill('combo-choice-o1-always');
    expect([always?.props('label'), always?.props('tone'), always?.props('icon')]).toEqual(['Always on the menu', 'info', 'ion:pin']);
    const status = s.pill('combo-choice-o1-status');
    expect([status?.props('label'), status?.props('tone')]).toEqual(['Sold out', 'warning']);
  });

  it('what Inventory lacks is a danger; sold out there, a warning that comes back', async () => {
    const lacking = await setup({ status: 'product_inactive' });
    expect([lacking.pill('combo-choice-o1-status')?.props('label'), lacking.pill('combo-choice-o1-status')?.props('tone')]).toEqual([
      'Deactivated in Inventory',
      'danger',
    ]);
    const soldOut = await setup({ status: 'product_sold_out' });
    expect(soldOut.pill('combo-choice-o1-status')?.props('tone')).toBe('warning');
  });

  it('an employee reads the mark too', async () => {
    const s = await setup({ always_on_menu: true }, { session: EMPLOYEE });
    expect(s.pill('combo-choice-o1-always')?.props('label')).toBe('Always on the menu');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ always_on_menu: true }, { locale: 'es' });
    expect(s.pill('combo-choice-o1-always')?.props('label')).toBe('Siempre en el menú');
  });
});
