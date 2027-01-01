import { ChoiceButton, DecimalInput, FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { holdLeaveAnimations } from '../../../../packages/ui/src/components/FormModal/__tests__/ionModalStub';

import { useOrderDraft } from '../composables/useOrderDraft';
import { flush, LOIN, mountSalesOrder, productRow } from '../__tests__/mount-sales-order';
import DeliverModal from './DeliverModal.vue';

async function setup(weighed = true, props: Record<string, unknown> = {}, { locale = 'es', kilos = '' }: { locale?: 'en' | 'es'; kilos?: string } = {}) {
  const draft = useOrderDraft('2026-12-10');
  draft.setBoxes(productRow(), 10);
  if (weighed) draft.setBoxes(LOIN, 2);
  if (kilos) draft.setKilos('p17', kilos);
  const m = await mountSalesOrder(DeliverModal, {
    props: { open: true, draft, customerName: 'Restaurante La Huerta', number: 'P-2026-0142', today: '2026-12-10', ...props },
    locale,
  });
  await m.live();
  await flush();
  const modal = () => m.wrapper.findComponent(FormModal);
  const submit = async () => {
    modal().vm.$emit('submit');
    await flush();
  };
  const choose = async (label: string) => {
    const button = m.wrapper.findAllComponents(ChoiceButton).find((each) => each.text() === label);
    await button!.trigger('click');
    await flush();
  };
  return { ...m, draft, modal, submit, choose };
}

describe('DeliverModal (SALES_ORDER-F06, F07)', () => {
  it('names a customer whose data was erased as deleted, beside the order’s number', async () => {
    const s = await setup(false, { customerName: '' });
    expect(s.find('sales-order-deliver-who').find('span').text().replace(/\s+/g, ' ')).toBe('Cliente borrado · P-2026-0142');
  });

  it('says over the total to charge that the VAT changed since the order was taken', async () => {
    const changed = await setup(false, { taxChanged: true });
    expect(changed.find('sales-order-deliver-tax-changed').text()).toBe('El IVA ha cambiado desde que se tomó el pedido: el total es el de hoy, el que tendrá su factura.');
    const same = await setup(false);
    expect(same.find('sales-order-deliver-tax-changed').exists()).toBe(false);
  });

  it('weighs first the lines sold by weight, and waits until every one has its kilos', async () => {
    const s = await setup();
    expect([s.modal().props('title'), s.modal().props('submitLabel')]).toEqual(['Pesar', 'Continuar']);
    const kilos = s.wrapper.findComponent(DecimalInput);
    expect([kilos.props('label'), kilos.props('helperText')]).toEqual(['Kilos reales', 'Aprox. 10 kg']);
    expect(s.find('sales-order-weigh-rest').findAll('span, strong').map((part) => part.text().replace(/\s+/g, ' '))).toEqual(['Resto del pedido · 1 línea', '159,60 €']);

    await s.submit();
    expect(s.find('sales-order-weigh-missing').text()).toContain('Falta pesar 1 línea');
    expect(kilos.props('errorText')).toBe('Escribe los kilos');
    expect(s.modal().props('title')).toBe('Pesar');

    kilos.vm.$emit('update:modelValue', '10,35');
    await flush();
    expect(s.draft.weightsIn()).toEqual([{ product_id: 'p17', kilos: '10.35' }]);
    await s.submit();
    expect([s.modal().props('title'), s.modal().props('submitLabel')]).toEqual(['Entregar y facturar', 'Emitir factura']);
  });

  it.each([['es', '10,35'], ['en', '10.35']] as const)('opened again in %s, it writes the kilos already weighed as %s', async (locale, written) => {
    const s = await setup(true, {}, { locale, kilos: '10.35' });
    expect(s.wrapper.findComponent(DecimalInput).props('modelValue')).toBe(written);
  });

  it('asks how it is paid: on credit at 30 days by default, with the day it falls due', async () => {
    const s = await setup(false);
    expect(s.modal().props('title')).toBe('Entregar y facturar');
    expect(s.find('sales-order-deliver-due').text()).toBe('Vence el 9 de enero');
    await s.choose('60 días');
    expect(s.find('sales-order-deliver-due').text()).toBe('Vence el 8 de febrero');
    await s.submit();
    expect(s.wrapper.emitted('confirm')).toEqual([[{ payment: 'credit', days: 60 }]]);
  });

  it('paid on the spot, in cash or by transfer, it falls due on no day', async () => {
    const s = await setup(false);
    await s.choose('Efectivo');
    expect(s.find('sales-order-deliver-due').exists()).toBe(false);
    await s.submit();
    await s.choose('Transferencia');
    await s.submit();
    expect(s.wrapper.emitted('confirm')).toEqual([[{ payment: 'cash', days: 30 }], [{ payment: 'transfer', days: 30 }]]);
  });

  it('goes back to weighing from the payment', async () => {
    const s = await setup();
    s.wrapper.findComponent(DecimalInput).vm.$emit('update:modelValue', '10,35');
    await flush();
    await s.submit();
    await s.find('sales-order-back-to-weigh').trigger('click');
    await flush();
    expect(s.modal().props('title')).toBe('Pesar');
    expect(s.wrapper.findComponent(DecimalInput).props('modelValue')).toBe('10,35');
  });

  it('says what the server refused', async () => {
    const s = await setup(false, { error: { code: 'conflict', message: 'A full invoice needs the customer’s tax ID.', status: 409 } });
    expect(s.modal().props('error')).toEqual({ code: 'conflict', message: 'A full invoice needs the customer’s tax ID.', status: 409 });
  });
});

describe('DeliverModal: closing with a way to pay chosen and not delivered (BASE-F05)', () => {
  it.each([
    ['its due date', '60 días', '30 días'],
    ['how it is paid', 'Efectivo', 'A crédito'],
  ])('as opened closes; a change of %s asks «Discard changes?»; back as opened closes again', async (_what, changed, opened) => {
    const s = await setup(false);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('sales-order-deliver-modal'),
      change: () => s.choose(changed),
      restore: () => s.choose(opened),
    });
  });
});

describe('DeliverModal: closing it after weighing (SALES_ORDER-F07)', () => {
  it('asks nothing, as the kilos typed stay in the order while its boxes do not change', async () => {
    const s = await setup();
    s.wrapper.findComponent(DecimalInput).vm.$emit('update:modelValue', '10,35');
    await flush();
    const { expectUntouchedWindowClosesAtOnce } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUntouchedWindowClosesAtOnce(s, 'sales-order-deliver-modal');
    expect(s.draft.weightsIn()).toEqual([{ product_id: 'p17', kilos: '10.35' }]);
  });

  it('asks «Discard changes?» for kilos the order could not take, which are not there when it opens again', async () => {
    const s = await setup();
    const kilos = () => s.wrapper.findComponent(DecimalInput);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('sales-order-deliver-modal'),
      change: async () => {
        kilos().vm.$emit('update:modelValue', '0');
        await flush();
      },
      restore: async () => {
        kilos().vm.$emit('update:modelValue', '');
        await flush();
      },
    });
  });
});

describe('DeliverModal: the invoice issued, while the window closes (SALES_ORDER-F06)', () => {
  const said = (s: Awaited<ReturnType<typeof setup>>) =>
    s
      .find('sales-order-deliver-who')
      .findAll(':scope > span, :scope > strong')
      .map((part) => part.text().replace(/\s+/g, ' '))
      .join(' | ');

  /** «Issue invoice» pressed and the invoice issued: the page lets go of the order and closes the window, which Ionic keeps
   *  painted while it leaves. */
  async function issued(s: Awaited<ReturnType<typeof setup>>): Promise<void> {
    await s.submit();
    s.draft.reset();
    await s.wrapper.setProps({ customerName: '', number: '', taxChanged: undefined, open: false });
    await flush();
  }

  it('keeps saying the customer, the number and the total the invoice was issued for', async () => {
    const endLeaves = holdLeaveAnimations();
    try {
      const s = await setup(false);
      expect(said(s)).toBe('Restaurante La Huerta · P-2026-0142 | 193,12 €');
      await issued(s);
      expect(said(s)).toBe('Restaurante La Huerta · P-2026-0142 | 193,12 €');
    } finally {
      endLeaves();
    }
  });

  it('keeps the notice that the VAT changed since the order was taken', async () => {
    const endLeaves = holdLeaveAnimations();
    try {
      const s = await setup(false, { taxChanged: true });
      await issued(s);
      expect(s.find('sales-order-deliver-tax-changed').exists()).toBe(true);
    } finally {
      endLeaves();
    }
  });

  it('opened again for another order, says that one', async () => {
    const s = await setup(false);
    await issued(s);
    s.draft.setBoxes(productRow(), 1);
    await s.wrapper.setProps({ customerName: 'Bar La Plaza', number: 'P-2026-0143', open: true });
    await flush();
    expect(said(s)).toBe('Bar La Plaza · P-2026-0143 | 19,31 €');
  });

  it('refused, says the order as its page has it now', async () => {
    const s = await setup(false);
    await s.submit();
    s.draft.setBoxes(productRow(), 1);
    await s.wrapper.setProps({ error: { code: 'sales_order.order_changed', message: 'Someone changed this order.', status: 409 } });
    await flush();
    expect(said(s)).toBe('Restaurante La Huerta · P-2026-0142 | 19,31 €');
  });
});
