// The one-tap switches of a choice in the menu's builder, for whoever manages the menus (WORKBOOK «Constructor del menú»;
// COMBO-F12, F19): «Sold out» / «Available», and the «Always on the menu» pin, an icon alone that says whether it is
// pressed. Each asks the course for the change; the course sends it and says a refusal.
import { untitledIconButtons } from '@erplora/ui/testing';
import { describe, expect, it } from 'vitest';

import { click, mountCombo } from '../__tests__/mount-combo';
import type { OptionOut } from '../operations';
import ChoiceToggles from './ChoiceToggles.vue';

const [source] = Object.values(
  import.meta.glob('./ChoiceToggles.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>,
);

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

async function setup(fields: Partial<OptionOut> = {}, options = {}) {
  const m = await mountCombo(ChoiceToggles, { props: { choice: choice(fields) }, ...options });
  const el = (testid: string) => m.inDoc(testid) as HTMLElement;
  return { ...m, el };
}

describe('ChoiceToggles', () => {
  it('COMBO-F19: the pin marks a choice always on the menu, and takes the mark off', async () => {
    const off = await setup();
    const pin = off.el('combo-choice-o1-always-toggle');
    expect([pin.getAttribute('aria-pressed'), pin.getAttribute('aria-label'), pin.getAttribute('title')]).toEqual([
      'false',
      'Always on the menu',
      'Always on the menu',
    ]);
    await click(pin);
    const on = await setup({ always_on_menu: true });
    expect(on.el('combo-choice-o1-always-toggle').getAttribute('aria-pressed')).toBe('true');
    await click(on.el('combo-choice-o1-always-toggle'));
    expect([off.wrapper.emitted('change'), on.wrapper.emitted('change')]).toEqual([
      [[{ id: 'o1', always_on_menu: true }]],
      [[{ id: 'o1', always_on_menu: false }]],
    ]);
  });

  it('the pin is filled and in the primary colour while the choice is always on the menu, outlined while not', async () => {
    const pin = async (always: boolean) => {
      const s = await setup({ always_on_menu: always });
      const button = s.el('combo-choice-o1-always-toggle') as HTMLElement & { color?: string };
      return [s.wrapper.findComponent({ name: 'HubIcon' }).props('name'), button.color ?? null];
    };
    expect([await pin(true), await pin(false)]).toEqual([
      ['ion:pin', 'primary'],
      ['ion:pin-outline', null],
    ]);
  });

  it('COMBO-F12: «Sold out» and «Available» switch the choice', async () => {
    const offered = await setup();
    expect(offered.el('combo-choice-o1-availability').textContent).toContain('Sold out');
    await click(offered.el('combo-choice-o1-availability'));
    const soldOut = await setup({ is_available: false, status: 'sold_out' });
    expect(soldOut.el('combo-choice-o1-availability').textContent).toContain('Available');
    await click(soldOut.el('combo-choice-o1-availability'));
    expect([offered.wrapper.emitted('change'), soldOut.wrapper.emitted('change')]).toEqual([
      [[{ id: 'o1', is_available: false }]],
      [[{ id: 'o1', is_available: true }]],
    ]);
  });

  it('the pin is an icon alone, named and titled', () => {
    expect(untitledIconButtons(source)).toEqual([]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, { locale: 'es' });
    expect(s.el('combo-choice-o1-always-toggle').getAttribute('aria-label')).toBe('Siempre en el menú');
    expect(s.el('combo-choice-o1-availability').textContent).toContain('Agotado');
  });
});
