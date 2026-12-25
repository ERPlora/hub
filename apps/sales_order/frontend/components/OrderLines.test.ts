import { DecimalInput, QuantityStepper } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { expectHeard } from '../../../../base/frontend/__tests__/native-button';
import { useOrderDraft } from '../composables/useOrderDraft';
import { COLA, flush, LOIN, mountSalesOrder, productRow } from '../__tests__/mount-sales-order';
import OrderLines from './OrderLines.vue';

async function setup(locale: 'en' | 'es' = 'es', attachTo?: HTMLElement) {
  const draft = useOrderDraft('2026-12-10');
  draft.setBoxes(productRow(), 10);
  draft.setBoxes(COLA, 4);
  draft.setBoxes(LOIN, 2);
  const m = await mountSalesOrder(OrderLines, { props: { draft }, locale, attachTo });
  await m.live();
  await flush();
  const said = (testid: string) => m.find(testid).text().replace(/\s+/g, ' ');
  return { ...m, draft, said };
}

describe('OrderLines (SALES_ORDER-F04)', () => {
  it('lists each line with its price, its amount and, sold by weight, its kilos', async () => {
    const s = await setup();
    expect(s.said('sales-order-line-p1')).toContain('15,96 €');
    expect(s.said('sales-order-line-p1')).toContain('159,60 €');
    expect(s.said('sales-order-line-p17')).toContain('≈ 10 kg · 8,10 €/kg');
    expect(s.said('sales-order-line-p17')).toContain('≈ 81,00 €');
  });

  it('says what the price of a line priced for a hundred units is for', async () => {
    const s = await setup();
    s.draft.setBoxes(productRow({ product_id: 'p9', name: 'Tornillo', price: 350, price_quantity: '100.000' }), 250);
    await flush();
    expect(s.said('sales-order-line-p9')).toContain('3,50 € / 100 ud');
    expect(s.said('sales-order-line-p9')).toContain('8,75 €');
    expect(s.said('sales-order-line-p1')).not.toContain('/');
  });

  it('changes the boxes of a line and removes it with its bin', async () => {
    const s = await setup();
    s.wrapper.findAllComponents(QuantityStepper)[1].vm.$emit('change', '6');
    await flush();
    expect(s.draft.boxesOf('p5')).toBe(6);
    await s.find('sales-order-line-p5-remove').trigger('click');
    await flush();
    expect(s.draft.items.value.map((item) => item.productId)).toEqual(['p1', 'p17']);
  });

  it('opens a line’s discount with its tag, and refuses one that is no percent', async () => {
    const s = await setup();
    const tag = s.find('sales-order-line-p1-discount');
    expect([tag.attributes('aria-label'), tag.text()]).toEqual(['Descuento: Cerveza rubia caja 24 × 33 cl', '']);
    await tag.trigger('click');
    await flush();
    const field = s.wrapper.findComponent(DecimalInput);
    field.vm.$emit('update:modelValue', '5');
    await flush();
    expect(s.draft.linesIn()[0].discount).toBe('5');
    expect(s.said('sales-order-line-p1')).toContain('151,60 €');
    field.vm.$emit('update:modelValue', '150');
    await flush();
    expect(field.props('errorText')).toBe('Escribe un descuento de 0 a 100, con dos decimales como mucho');
    expect(s.draft.linesIn()[0].discount).toBe('5');
  });

  it('a screen reader hears the tag expanded while the discount of its line is open', async () => {
    const s = await setup('es', document.body);
    const tag = () => s.find('sales-order-line-p1-discount').element;
    await expectHeard(tag, 'aria-expanded', 'false');
    await s.find('sales-order-line-p1-discount').trigger('click');
    await expectHeard(tag, 'aria-expanded', 'true');
    s.wrapper.unmount();
  });

  it('says a discount with three decimals is refused for its decimals', async () => {
    const s = await setup('en');
    await s.find('sales-order-line-p1-discount').trigger('click');
    await flush();
    s.wrapper.findComponent(DecimalInput).vm.$emit('update:modelValue', '5.555');
    await flush();
    expect(s.wrapper.findComponent(DecimalInput).props('errorText')).toBe('Write a discount from 0 to 100, with at most two decimals');
  });

  it('keeps a refused discount on screen, as typed and with its reason, until it is put right', async () => {
    const s = await setup();
    await s.find('sales-order-line-p1-discount').trigger('click');
    await flush();
    s.wrapper.findComponent(DecimalInput).vm.$emit('update:modelValue', '101');
    await flush();
    const p1Field = () => s.wrapper.findAllComponents(DecimalInput).find((field) => field.props('testid') === 'sales-order-line-p1-discount-field');
    await s.find('sales-order-line-p5-discount').trigger('click');
    await flush();
    expect([p1Field()?.props('modelValue'), p1Field()?.props('errorText')]).toEqual(['101', 'Escribe un descuento de 0 a 100, con dos decimales como mucho']);
    await s.find('sales-order-line-p1-discount').trigger('click');
    await flush();
    expect(p1Field()?.props('modelValue')).toBe('101');
    expect(s.find('sales-order-line-p1-discount').attributes('aria-expanded')).toBe('true');
    p1Field()?.vm.$emit('update:modelValue', '7,5');
    await flush();
    expect([p1Field()?.props('errorText'), s.draft.linesIn()[0].discount]).toEqual([undefined, '7.5']);
  });

  it('names its icon buttons for whoever does not see them', async () => {
    const s = await setup('en');
    const remove = s.find('sales-order-line-p5-remove');
    expect([remove.attributes('aria-label'), remove.attributes('title')]).toEqual([
      'Remove: Refresco de cola caja 24 × 33 cl',
      'Remove: Refresco de cola caja 24 × 33 cl',
    ]);
  });

  it('says the discount of a Price lists rule in its line, and a typed one replaces it', async () => {
    const s = await setup();
    s.draft.reprice([{ ...COLA, discount: '10.00', rule: '10 % desde 4' }]);
    await flush();
    expect(s.said('sales-order-line-p5')).toContain('13,68 € · −10 % · 10 % desde 4');
    expect(s.said('sales-order-line-p5')).toContain('49,24 €');
    await s.find('sales-order-line-p5-discount').trigger('click');
    await flush();
    const field = s.wrapper.findComponent(DecimalInput);
    expect([field.props('modelValue'), field.props('helperText')]).toEqual(['', 'Regla de descuento: 10 % desde 4']);
    field.vm.$emit('update:modelValue', '5');
    await flush();
    expect(s.said('sales-order-line-p5')).toContain('13,68 € · −5 %');
    expect(s.said('sales-order-line-p5')).not.toContain('10 % desde 4');
    expect(field.props('helperText')).toBeUndefined();
    expect(s.said('sales-order-line-p5')).toContain('52,00 €');
  });
});
