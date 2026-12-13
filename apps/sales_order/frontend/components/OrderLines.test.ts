import { DecimalInput, QuantityStepper } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { useOrderDraft } from '../composables/useOrderDraft';
import { COLA, flush, LOIN, mountSalesOrder, productRow } from '../__tests__/mount-sales-order';
import OrderLines from './OrderLines.vue';

async function setup(locale: 'en' | 'es' = 'es') {
  const draft = useOrderDraft('2026-12-10');
  draft.setBoxes(productRow(), 10);
  draft.setBoxes(COLA, 4);
  draft.setBoxes(LOIN, 2);
  const m = await mountSalesOrder(OrderLines, { props: { draft }, locale });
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
    expect(field.props('errorText')).toBe('Escribe un descuento de 0 a 100');
    expect(s.draft.linesIn()[0].discount).toBe('5');
  });

  it('names its icon buttons for whoever does not see them', async () => {
    const s = await setup('en');
    const remove = s.find('sales-order-line-p5-remove');
    expect([remove.attributes('aria-label'), remove.attributes('title')]).toEqual([
      'Remove: Refresco de cola caja 24 × 33 cl',
      'Remove: Refresco de cola caja 24 × 33 cl',
    ]);
  });
});
