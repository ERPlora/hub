import { DateField, EmptyState } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { useOrderDraft } from '../composables/useOrderDraft';
import { flush, mountSalesOrder, productRow, TAKER } from '../__tests__/mount-sales-order';
import OrderPanel from './OrderPanel.vue';

async function setup(props: Record<string, unknown> = {}, filled = true, options: Record<string, unknown> = {}) {
  const draft = useOrderDraft('2026-12-10');
  if (filled) draft.setBoxes(productRow(), 10);
  const m = await mountSalesOrder(OrderPanel, { props: { draft, customerName: 'Bar La Plaza', today: '2026-12-10', heading: true, ...props }, locale: 'es', ...options });
  // Without lines nothing follows the business's money: no stream opens.
  await m.live().catch(() => undefined);
  await flush();
  const off = (testid: string) => (m.find(testid).element as HTMLElement & { disabled?: boolean }).disabled;
  return { ...m, draft, off };
}

describe('OrderPanel (SALES_ORDER-F04, F05, F06)', () => {
  it('heads the order with its customer, and says it has no lines yet with both buttons off', async () => {
    const s = await setup({}, false);
    expect(s.find('sales-order-panel-title').text()).toBe('Pedido');
    expect(s.find('sales-order-panel-customer').text()).toBe('Bar La Plaza');
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Sin líneas todavía');
    expect([s.off('sales-order-save'), s.off('sales-order-deliver')]).toEqual([true, true]);
  });

  it('only saves the order of whoever may not issue invoices', async () => {
    const s = await setup({}, true, { session: TAKER });
    expect([s.find('sales-order-save').exists(), s.find('sales-order-deliver').exists()]).toEqual([true, false]);
  });

  it('keeps the delivery day and the note, not before today, and asks to save or to deliver and invoice', async () => {
    const s = await setup();
    const day = s.wrapper.findComponent(DateField);
    expect([day.props('modelValue'), day.props('min'), day.props('label')]).toEqual(['2026-12-11', '2026-12-10', 'Entrega']);
    day.vm.$emit('update:modelValue', '2026-12-14');
    await flush();
    expect(s.draft.delivery.value).toBe('2026-12-14');
    await s.find('sales-order-save').trigger('click');
    await s.find('sales-order-deliver').trigger('click');
    expect([s.wrapper.emitted('save'), s.wrapper.emitted('deliver')]).toEqual([[[]], [[]]]);
  });

  it('says a pending order is being changed', async () => {
    const s = await setup();
    s.draft.editing.value = { id: 'o142', number: 'P-2026-0142' };
    await flush();
    expect(s.find('sales-order-panel-title').text()).toBe('Cambiar P-2026-0142');
    expect(s.find('sales-order-panel-title').find('.ep-text-whole').text()).toBe('P-2026-0142');
  });

  it('keeps the order on screen when it could not be saved, with «Reintentar»', async () => {
    const s = await setup({ failure: 'Sin conexión' });
    expect(s.find('sales-order-save-failed').text()).toContain('No se pudo guardar el pedido');
    await s.find('sales-order-save-retry').trigger('click');
    expect(s.wrapper.emitted('save')).toHaveLength(1);
    expect(s.find('sales-order-line-p1').exists()).toBe(true);
  });

  it('says that it could not be confirmed, not that it failed, when the answer was lost, with «Reintentar» (hub#4538)', async () => {
    const said = 'No hemos podido confirmar si el pedido se guardó. Si vuelves a guardarlo no se duplicará.';
    const s = await setup({ failure: said, unconfirmed: true });
    const notice = s.find('sales-order-save-failed').text();
    expect([notice.includes(said), notice.includes('No se pudo guardar el pedido')]).toEqual([true, false]);
    await s.find('sales-order-save-retry').trigger('click');
    expect(s.wrapper.emitted('save')).toHaveLength(1);
  });

  it('neither saves nor delivers while a discount says its reason, and takes the person to that field', async () => {
    const s = await setup({ failure: 'Sin conexión' });
    s.draft.setDiscount('p1', '101');
    await flush();
    const field = s.find('sales-order-line-p1-discount-field').element as HTMLElement & { setFocus?: () => Promise<void> };
    field.scrollIntoView = vi.fn();
    field.setFocus = vi.fn(async () => undefined);
    for (const button of ['sales-order-save', 'sales-order-deliver', 'sales-order-save-retry']) await s.find(button).trigger('click');
    expect([s.wrapper.emitted('save'), s.wrapper.emitted('deliver')]).toEqual([undefined, undefined]);
    expect([vi.mocked(field.scrollIntoView).mock.calls.length, vi.mocked(field.setFocus).mock.calls.length]).toEqual([3, 3]);
    s.draft.setDiscount('p1', '5,5');
    await flush();
    await s.find('sales-order-save').trigger('click');
    expect(s.wrapper.emitted('save')).toHaveLength(1);
  });

  it('waits while it saves', async () => {
    const s = await setup({ saving: true });
    expect([s.off('sales-order-save'), s.off('sales-order-deliver')]).toEqual([true, true]);
  });

  it('waits while the lines are priced for the customer chosen instead', async () => {
    const s = await setup({ pricing: 'loading' });
    expect([s.off('sales-order-save'), s.off('sales-order-deliver'), s.find('sales-order-prices-failed').exists()]).toEqual([true, true, false]);
  });

  it('says when the lines could not be priced for the customer chosen instead, with «Reintentar», and saves nothing meanwhile', async () => {
    const s = await setup({ pricing: 'error', pricingFailure: 'Sin conexión' });
    const failed = s.find('sales-order-prices-failed').text();
    expect([failed.includes('No se pudieron cargar los precios de este cliente'), failed.includes('Sin conexión')]).toEqual([true, true]);
    expect([s.off('sales-order-save'), s.off('sales-order-deliver')]).toEqual([true, true]);
    await s.find('sales-order-prices-retry').trigger('click');
    expect(s.wrapper.emitted('reprice')).toHaveLength(1);
  });

  // Its window starts on what its `data-autofocus` marks: the lines are taller than a phone, and starting on them hid a
  // notice above, out of view (hub#4087).
  it('opens its window on what it has to say first: the prices it could not read, or the save that failed', async () => {
    const opensOn = (s: Awaited<ReturnType<typeof setup>>) =>
      [...(s.wrapper.element as HTMLElement).querySelectorAll<HTMLElement>('[data-autofocus]')].map((el) => [el.dataset.testid, el.getAttribute('tabindex')]);
    expect(opensOn(await setup())).toEqual([['sales-order-lines', '-1']]);
    expect(opensOn(await setup({ pricing: 'error', pricingFailure: 'Sin conexión' }))).toEqual([['sales-order-prices-failed', '-1']]);
    expect(opensOn(await setup({ failure: 'Sin conexión', pricing: 'error' }))).toEqual([['sales-order-save-failed', '-1']]);
  });
});
