import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { SeriesSelectStub } from '../__tests__/invoice-create';
import { mountInvoice } from '../__tests__/mount-invoice';
import { type InvoiceTerms, useInvoiceTerms } from '../composables/useInvoiceTerms';
import InvoiceDateFields from './InvoiceDateFields.vue';
import InvoiceSheetTerms from './InvoiceSheetTerms.vue';
import PaymentDetailsFields from './PaymentDetailsFields.vue';

async function setup() {
  let terms!: InvoiceTerms;
  const Host = defineComponent({
    setup() {
      terms = useInvoiceTerms();
      return () => h(InvoiceSheetTerms, { terms, errors: { due_date: 'Before its date.', payment_iban: 'That IBAN is not valid.', series_code: 'The series is not active.' } });
    },
  });
  const m = await mountInvoice(Host, { stubs: { SeriesSelect: SeriesSelectStub } });
  return { ...m, terms: () => terms };
}

describe('InvoiceSheetTerms', () => {
  it('asks the series, the dates and the payment details in the head, each refusal under its field', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(SeriesSelectStub).props('errorText')).toBe('The series is not active.');
    const dates = s.wrapper.findComponent(InvoiceDateFields);
    expect([dates.props('testid'), dates.props('today'), dates.props('fieldErrors')]).toEqual([
      'invoice-sheet',
      s.terms().today.value,
      { due_date: 'Before its date.', payment_iban: 'That IBAN is not valid.', series_code: 'The series is not active.' },
    ]);
    const payment = s.wrapper.findComponent(PaymentDetailsFields);
    expect([payment.props('testid'), payment.props('fieldErrors').payment_iban]).toEqual(['invoice-sheet', 'That IBAN is not valid.']);
  });

  it('what is chosen goes to the terms', async () => {
    const s = await setup();
    s.wrapper.findComponent(SeriesSelectStub).vm.$emit('update:modelValue', 'TICKET');
    s.wrapper.findComponent(SeriesSelectStub).vm.$emit('update:invoiceType', 'F2');
    s.wrapper.findComponent(InvoiceDateFields).vm.$emit('update:dueDate', '2026-12-24');
    s.wrapper.findComponent(PaymentDetailsFields).vm.$emit('update:iban', 'ES91 2100 0418 4502 0005 1332');
    await s.wrapper.vm.$nextTick();
    const terms = s.terms();
    expect([terms.seriesCode.value, terms.invoiceType.value, terms.dueDate.value, terms.paymentIban.value]).toEqual([
      'TICKET',
      'F2',
      '2026-12-24',
      'ES91 2100 0418 4502 0005 1332',
    ]);
  });
});
