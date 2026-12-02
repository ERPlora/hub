<script setup lang="ts">
// The body of a manual invoice's window, the same in «New manual invoice» (INVOICE-F03) and «Convert into invoice»
// (INVOICE-F35): its terms (`useInvoiceTerms`: the series, the two dates, the payment details, the recipient and, except
// on a ticket, the withholding) around the notes and the lines, which only the window that types them has: those, with
// the tax of the lines, go straight to `DocumentFormFields`.
import type { InvoiceTerms } from '../composables/useInvoiceTerms';
import DocumentFormFields from './DocumentFormFields.vue';
import InvoiceDateFields from './InvoiceDateFields.vue';
import PaymentDetailsFields from './PaymentDetailsFields.vue';
import RecipientFields from './RecipientFields.vue';
import SeriesSelect from './SeriesSelect.vue';
import WithholdingSelect from './WithholdingSelect.vue';

const props = withDefaults(
  defineProps<{
    /** Prefix of the hooks: `<testid>-issue-date`, `<testid>-payment-method`… */
    testid: string;
    terms: InvoiceTerms;
    fieldErrors?: Readonly<Record<string, string>>;
  }>(),
  { fieldErrors: () => ({}) },
);

const { seriesCode, invoiceType, issueDate, dueDate, paymentMethod, paymentIban, recipient, withholding, today, full } = props.terms;
</script>

<template>
  <DocumentFormFields
    :testid="testid"
    :field-errors="fieldErrors"
  >
    <template #head>
      <SeriesSelect
        v-model="seriesCode"
        v-model:invoice-type="invoiceType"
      />
    </template>
    <template #dates>
      <InvoiceDateFields
        v-model:issue-date="issueDate"
        v-model:due-date="dueDate"
        :testid="testid"
        :today="today"
        :field-errors="fieldErrors"
      />
    </template>
    <PaymentDetailsFields
      v-model:method="paymentMethod"
      v-model:iban="paymentIban"
      :testid="testid"
      :field-errors="fieldErrors"
    />
    <RecipientFields
      v-model="recipient"
      :field-errors="fieldErrors"
    />
    <template #after>
      <WithholdingSelect
        v-if="full"
        v-model="withholding"
        name="withholding_rate"
        :error-text="fieldErrors.withholding_rate"
      />
    </template>
  </DocumentFormFields>
</template>
