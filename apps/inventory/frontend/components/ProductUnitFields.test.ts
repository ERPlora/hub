import { describe, expect, it } from 'vitest';

import { flush, mountInventory, UNITS } from '../__tests__/mount-inventory';
import ProductUnitFields from './ProductUnitFields.vue';

type Control = HTMLElement & { value?: unknown; label?: string };

async function setup(props: Record<string, unknown> = {}) {
  const m = await mountInventory(ProductUnitFields, {
    props: { unit: 'ud', boxWeight: '', units: UNITS.rows, fieldErrors: {}, showError: false, ...props },
    attach: true,
  });
  const el = (id: string) => document.querySelector<Control>(`[data-testid="${id}"]`);
  const fields = () => m.wrapper.findComponent(ProductUnitFields);
  return { ...m, el, fields };
}

describe('ProductUnitFields', () => {
  it('offers the units by their names and says which one the product has', async () => {
    const s = await setup({ unit: 'kg' });
    expect(s.el('inventory-product-unit')?.value).toBe('kg');
    expect([...document.querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim())).toContain('Kilogram (kg)');
    s.wrapper.unmount();
  });

  it('hands over the unit chosen', async () => {
    const s = await setup();
    const select = s.el('inventory-product-unit')!;
    select.value = 't';
    select.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 't' } }));
    await flush();
    expect(s.fields().emitted('update:unit')).toEqual([['t']]);
    s.wrapper.unmount();
  });

  it('asks for the weight of a box only for a unit of weight', async () => {
    const counted = await setup();
    expect(counted.el('inventory-product-box-weight')).toBeNull();
    counted.wrapper.unmount();

    const weighed = await setup({ unit: 'g', boxWeight: '5' });
    expect(weighed.el('inventory-product-box-weight')?.value).toBe('5');
    weighed.wrapper.unmount();
  });

  it('empties the weight of a box when the unit stops being a weight', async () => {
    const s = await setup({ unit: 'kg', boxWeight: '5' });
    await s.wrapper.setProps({ unit: 'l' });
    expect(s.fields().emitted('update:boxWeight')).toEqual([['']]);
    s.wrapper.unmount();
  });

  it('offers the unit it has while the units are still on their way', async () => {
    const s = await setup({ unit: 'kg', units: [] });
    expect([...document.querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim())).toEqual(['kg']);
    s.wrapper.unmount();
  });
});
