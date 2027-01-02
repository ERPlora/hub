// TableMenu with a set menu whose dish asks options (ONLINE_ORDER-F04): a dish picked in a course asks the groups of
// options its product has right under the course, as the till's menu sheet does. «Add» waits until each group has what
// it asks, its price adds what they cost, the order names them under their dish and sends them with it by their ids.
import { beforeEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { CODE, MENU, setup } from '../__tests__/menu-page';
import { click, ionValue, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import { ApiError } from '@erplora/ui/sdk';
import type { OptionGroupOut, PublicOptionsOut } from '../../../../frontend/generated/operation-types/online_order';

beforeEach(() => sessionStorage.clear());

const DONENESS: OptionGroupOut = {
  id: 'g-done',
  name: 'Doneness',
  min_choices: 1,
  max_choices: 1,
  allow_repeat: false,
  options: [
    { id: 'o-rare', name: 'Rare', price_delta: 0, allergens: [] },
    { id: 'o-cheese', name: 'Cheese', price_delta: 100, allergens: ['milk'] },
  ],
};
const HAKE_OPTIONS: PublicOptionsOut = { product_id: 'p-hake', groups: [DONENESS] };

const disabled = (element: Element | null) => (element as (Element & { disabled?: boolean }) | null)?.disabled;

async function pickHake(s: Awaited<ReturnType<typeof setup>>) {
  await click(s.inDoc('oo-menu-combo-m1'));
  await ionValue(s.inDoc('oo-pick-check-c1'), true);
  await settle();
}

describe('TableMenu: the options of a dish of a set menu', () => {
  it('reads the options of a dish picked, by its product, and waits until its group has what it asks', async () => {
    const s = await setup(MENU, HAKE_OPTIONS);
    await pickHake(s);
    expect(s.call).toHaveBeenCalledWith('online_order.public.options', { code: CODE, product_id: 'p-hake' });
    expect(words(s.inDoc('oo-menu-dish-options-c1')!)).toContain('Hake');
    expect(words(s.inDoc('oo-menu-dish-options-c1')!)).toContain('Doneness');
    expect(await markedOnPress(s.inDoc('oo-menu-sheet-submit'))).toEqual(['Choose your options in “Doneness” to add it.']);
    await ionValue(s.inDoc('oo-pick-check-o-cheese'), true);
    expect(disabled(s.inDoc('oo-menu-sheet-submit'))).toBe(false);
    expect(words(s.inDoc('oo-menu-sheet-submit')!)).toBe('Add · €16.50');
  });

  it('names the options under their dish in the order and sends them with it', async () => {
    const s = await setup(MENU, HAKE_OPTIONS);
    await pickHake(s);
    await ionValue(s.inDoc('oo-pick-check-o-rare'), true);
    await click(s.inDoc('oo-menu-sheet-submit'));
    await click(s.inDoc('oo-order-view'));
    expect(words(s.inDoc('oo-order-sheet')!)).toContain('Hake (Rare)');
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      code: CODE,
      lines: [{ combo_id: 'm1', choices: [{ option_id: 'c1', quantity: 1, option_ids: ['o-rare'] }], quantity: 1, notes: '' }],
      shown_total: 1550,
      attempt_key: expect.stringMatching(/^order-/),
    });
  });

  it('says under the dish that its options could not be read, and the menu waits until Retry reads them', async () => {
    const s = await setup(MENU, new ApiError(0, 'network_error', 'offline'));
    await pickHake(s);
    expect(s.inDoc('oo-menu-dish-options-error-c1')).not.toBeNull();
    expect(disabled(s.inDoc('oo-menu-sheet-submit'))).toBe(true);
    s.answers['online_order.public.options'] = [HAKE_OPTIONS];
    await click(s.inDoc('oo-menu-dish-options-retry-c1'));
    await settle();
    expect(s.inDoc('oo-menu-dish-options-error-c1')).toBeNull();
    expect(words(s.inDoc('oo-menu-dish-options-c1')!)).toContain('Doneness');
  });

  it('asks nothing more for a dish without options', async () => {
    const s = await setup(MENU, { product_id: 'p-hake', groups: [] });
    await pickHake(s);
    expect(s.inDoc('oo-menu-dish-options-c1')).toBeNull();
    expect(words(s.inDoc('oo-menu-sheet-submit')!)).toBe('Add · €15.50');
  });
});
