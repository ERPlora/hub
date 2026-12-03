/* eslint-disable vue/one-component-per-file -- the stubs of the children the test drives */
// What the tests of a manual invoice share (INVOICE-F03, F35, F38): the series select and the customer search as stubs
// the test drives, a recipient, and what issuing answers.
import { defineComponent, h } from 'vue';

import type { Recipient } from '../lib/recipient';
import type { MountedInvoice } from './mount-invoice';

/** The series select, as a stub the test drives (its own test follows the live list). */
export const SeriesSelectStub = defineComponent({
  name: 'SeriesSelect',
  props: { modelValue: { type: String, default: '' }, invoiceType: { type: String, default: undefined }, errorText: { type: String, default: '' } },
  emits: ['update:modelValue', 'update:invoiceType'],
  setup: () => () => h('div', { 'data-testid': 'series-select-stub' }),
});
export const CustomerSearchStub = defineComponent({ name: 'CustomerSearch', setup: () => () => h('div') });

/** Picks the series `code`, whose documents are of `type`, in the window's series select (a stub). */
export function seriesPicker(m: MountedInvoice) {
  return async (code: string, type: string): Promise<void> => {
    const series = m.wrapper.findComponent(SeriesSelectStub);
    series.vm.$emit('update:modelValue', code);
    series.vm.$emit('update:invoiceType', type);
    await m.wrapper.vm.$nextTick();
  };
}

export const DEFAULTS = 'invoice.invoice.line_defaults';
export const RECIPIENT: Recipient = { customerId: null, name: 'Talleres Pérez SL', taxId: 'B12345674', address: 'Calle Luna 3', country: 'ES', idType: '' };
export const CREATED = { id: 'i9', number: 'FACT-2026-000009' };
/** Where `invoice.invoice.create` goes. */
export const ISSUE = '/api/invoice/invoices';
