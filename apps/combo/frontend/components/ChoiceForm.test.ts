// The two fields of a choice in the menu's builder (COMBO-F06): the product picked from the catalogue and its
// supplement, named in the business's currency, each with what the server refused of it until it is corrected.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { ionValue, mountCombo, settle } from '../__tests__/mount-combo';
import ChoiceForm from './ChoiceForm.vue';

const PRODUCT = '“Sole” is deactivated in Inventory: activate it before putting it in a menu.';
const AMOUNT = 'Enter an amount.';
const refusal = (fields: Record<string, string>) => ({ status: 422, code: 'invalid_payload', message: 'Check the highlighted details.', fields });

async function setup(props: Record<string, unknown> = {}) {
  const m = await mountCombo(ChoiceForm, {
    props: { testid: 'choice', money: { currency: 'EUR', decimals: 2 }, error: null, tried: true, article: null, delta: '', ...props },
  });
  const picker = () => m.wrapper.findComponent(Combo);
  const supplement = () => m.inDoc('choice-delta') as HTMLElement & { errorText?: string; label?: string };
  const said = () => [picker().props('errorText') || '', supplement().errorText || ''];
  const changed = async (el: Element) => {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  };
  return { ...m, picker, supplement, said, changed };
}

describe('ChoiceForm', () => {
  it('hands back the product picked and the supplement typed, named in the business’s currency', async () => {
    const s = await setup();
    expect([s.picker().props('label'), s.supplement().label]).toEqual(['Catalogue product', 'Supplement (EUR)']);
    s.picker().vm.$emit('update:modelValue', { id: 'p9', label: 'Sole' });
    await ionValue(s.supplement(), '1,50', 'ionInput');
    expect([s.wrapper.emitted('update:article')?.at(-1), s.wrapper.emitted('update:delta')?.at(-1)]).toEqual([[{ id: 'p9', label: 'Sole' }], ['1,50']]);
  });

  it('until the business answers its money, the supplement is named without a currency', async () => {
    const s = await setup({ money: undefined });
    expect(s.supplement().label).toBe('Supplement');
  });

  it.each(['product_id', 'new_product_id', 'product'])('%s refused is said under the product until another is picked; the supplement keeps its own', async (key) => {
    const s = await setup({ error: refusal({ [key]: PRODUCT, price_delta: AMOUNT }) });
    expect(s.said()).toEqual([PRODUCT, AMOUNT]);
    await s.changed(s.picker().element);
    expect(s.said()).toEqual(['', AMOUNT]);
    await s.changed(s.supplement());
    expect(s.said()).toEqual(['', '']);
  });

  it('the product and the supplement refused with the same words are told apart', async () => {
    const s = await setup({ error: refusal({ new_product_id: AMOUNT, price_delta: AMOUNT }) });
    await s.changed(s.supplement());
    expect(s.said()).toEqual([AMOUNT, '']);
    await s.wrapper.setProps({ error: refusal({ product_id: AMOUNT, price_delta: AMOUNT }) });
    await s.changed(s.picker().element.querySelector('ion-input')!);
    expect(s.said()).toEqual(['', AMOUNT]);
  });

  it('a new try refused says it again', async () => {
    const s = await setup({ error: refusal({ price_delta: AMOUNT }) });
    await s.changed(s.supplement());
    await s.wrapper.setProps({ error: null });
    await s.wrapper.setProps({ error: refusal({ price_delta: AMOUNT }) });
    expect(s.said()).toEqual(['', AMOUNT]);
  });
});
