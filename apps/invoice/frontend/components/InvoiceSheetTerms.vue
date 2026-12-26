<script setup lang="ts">
// What a manual invoice says in its head under its number (INVOICE-F03, F38): its series, its date and its due date,
// and how it is paid (the business's payment details until they are changed). A refused field says it under itself.
import type { InvoiceTerms } from '../composables/useInvoiceTerms';
import InvoiceDateFields from './InvoiceDateFields.vue';
import PaymentDetailsFields from './PaymentDetailsFields.vue';
import SeriesSelect from './SeriesSelect.vue';
import './quote-sheet.css';

const props = withDefaults(defineProps<{ terms: InvoiceTerms; errors?: Readonly<Record<string, string>> }>(), { errors: () => ({}) });

const { seriesCode, invoiceType, issueDate, dueDate, paymentMethod, paymentIban, today } = props.terms;
</script>

<template>
  <div
    class="sheet-terms"
    data-testid="invoice-sheet-terms"
  >
    <SeriesSelect
      v-model="seriesCode"
      v-model:invoice-type="invoiceType"
      class="sheet-terms__wide"
      :error-text="errors.series_code"
    />
    <InvoiceDateFields
      v-model:issue-date="issueDate"
      v-model:due-date="dueDate"
      testid="invoice-sheet"
      :today="today"
      :field-errors="errors"
    />
    <div class="sheet-terms__payment">
      <PaymentDetailsFields
        v-model:method="paymentMethod"
        v-model:iban="paymentIban"
        testid="invoice-sheet"
        :field-errors="errors"
      />
    </div>
  </div>
</template>
