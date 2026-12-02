// The body of a manual invoice's window, the same in «New manual invoice» (INVOICE-F03) and «Convert into invoice»
// (INVOICE-F35): the series, the two dates, the payment details and the recipient of its terms, the notes and the lines
// when the window has them, and the withholding last, except on a ticket.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { CustomerSearchStub, SeriesSelectStub } from '../__tests__/invoice-create';
import { mountInvoice } from '../__tests__/mount-invoice';
import { type InvoiceTerms, useInvoiceTerms } from '../composables/useInvoiceTerms';
import InvoiceDateFields from './InvoiceDateFields.vue';
import InvoiceFormFields from './InvoiceFormFields.vue';
import InvoiceLinesEditor from './InvoiceLinesEditor.vue';
import PaymentDetailsFields from './PaymentDetailsFields.vue';
import RecipientFields from './RecipientFields.vue';
import WithholdingSelect from './WithholdingSelect.vue';
import { blankLine } from './lines';

async function setup(withLines: boolean) {
  let terms!: InvoiceTerms;
  const Host = defineComponent({
    setup() {
      terms = useInvoiceTerms();
      const lines = withLines ? { notes: '', lines: [blankLine(1, '21')] } : {};
      return () => h(InvoiceFormFields, { testid: 'quote-convert', terms, fieldErrors: { due_date: 'Before its date.' }, ...lines });
    },
  });
  const m = await mountInvoice(Host, { stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub } });
  return { ...m, terms: () => terms };
}

describe('InvoiceFormFields', () => {
  it('asks the terms of the invoice, hooked by the window, and says a refusal under its field', async () => {
    const s = await setup(false);
    expect(s.wrapper.findComponent(SeriesSelectStub).exists()).toBe(true);
    const dates = s.wrapper.findComponent(InvoiceDateFields);
    expect([dates.props('testid'), dates.props('today'), dates.props('fieldErrors')]).toEqual(['quote-convert', s.terms().today.value, { due_date: 'Before its date.' }]);
    expect(s.wrapper.findComponent(PaymentDetailsFields).props('testid')).toBe('quote-convert');
    expect(s.wrapper.findComponent(RecipientFields).props('modelValue')).toEqual(s.terms().recipient.value);
    expect(s.find('quote-convert-notes').exists()).toBe(false);
    expect(s.wrapper.findComponent(InvoiceLinesEditor).exists()).toBe(false);
  });

  it('what is chosen goes to the terms', async () => {
    const s = await setup(false);
    s.wrapper.findComponent(SeriesSelectStub).vm.$emit('update:modelValue', 'FACT');
    s.wrapper.findComponent(SeriesSelectStub).vm.$emit('update:invoiceType', 'F1');
    s.wrapper.findComponent(InvoiceDateFields).vm.$emit('update:dueDate', '2026-12-24');
    s.wrapper.findComponent(PaymentDetailsFields).vm.$emit('update:method', 'Cash');
    s.wrapper.findComponent(WithholdingSelect).vm.$emit('update:modelValue', 15);
    await s.wrapper.vm.$nextTick();
    const terms = s.terms();
    expect([terms.seriesCode.value, terms.invoiceType.value, terms.dueDate.value, terms.paymentMethod.value, terms.withholding.value]).toEqual(['FACT', 'F1', '2026-12-24', 'Cash', 15]);
  });

  it('a ticket asks no withholding', async () => {
    const s = await setup(false);
    expect(s.wrapper.findComponent(WithholdingSelect).exists()).toBe(true);
    s.wrapper.findComponent(SeriesSelectStub).vm.$emit('update:invoiceType', 'F2');
    await s.wrapper.vm.$nextTick();
    expect(s.wrapper.findComponent(WithholdingSelect).exists()).toBe(false);
  });

  it('with notes and lines, asks them too', async () => {
    const s = await setup(true);
    expect(s.find('quote-convert-notes').exists()).toBe(true);
    expect(s.wrapper.findComponent(InvoiceLinesEditor).exists()).toBe(true);
  });
});
