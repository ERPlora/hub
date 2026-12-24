<script setup lang="ts">
// The two parties at the top of the sheet, which the app puts and nobody removes: the issuer, with the business's tax
// details, and the customer. The customer is chosen in Customers, whose card puts their name, tax ID and address; the
// name can be written by hand too. A document that asks more of its customer hands its own fields (`customer`).
// «Attention of» is the person the document is addressed to and changes no card. While it is written, the customer the
// assistant proposes waits under it (INVOICE-F41).
import { shallowRef } from 'vue';

import CustomerSearch, { type CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { SheetProposals } from '../composables/useSheetProposals';
import SheetProposedCustomer from './SheetProposedCustomer.vue';
import './quote-sheet.css';

withDefaults(
  defineProps<{
    issuer: { legal_name: string; vat_number: string; address_line: string } | null;
    /** What the issuer is called while its details are not set: the business's name. */
    businessName?: string;
    card: CustomerSnapshot | null;
    readonly?: boolean;
    customerError?: string;
    /** What the server refused of «Attention of». */
    contactError?: string;
    /** What the assistant proposes on the sheet: its customer waits here. */
    proposals?: SheetProposals;
  }>(),
  { businessName: '', readonly: false, customerError: '', contactError: '', proposals: undefined },
);

const customerName = defineModel<string>('customerName', { default: '' });
const contact = defineModel<string>('contact', { required: true });
const emit = defineEmits<{ pick: [card: CustomerSnapshot | null] }>();
const choosing = shallowRef(false);
</script>

<template>
  <div class="sheet-parties">
    <div
      class="sheet-party"
      data-testid="sheet-issuer"
    >
      <p class="sheet-label">
        {{ $t('invoice.sheet.issuer') }}
      </p>
      <strong>{{ issuer?.legal_name || businessName }}</strong>
      <template v-if="issuer">
        <span v-if="issuer.vat_number">{{ issuer.vat_number }}</span>
        <span v-if="issuer.address_line">{{ issuer.address_line }}</span>
      </template>
    </div>
    <div
      class="sheet-party"
      data-testid="sheet-customer"
    >
      <p class="sheet-label">
        {{ $t('invoice.sheet.customer') }}
      </p>
      <slot name="customer">
        <template v-if="readonly">
          <strong>{{ customerName }}</strong>
        </template>
        <div
          v-else
          class="sheet-party__pick"
        >
          <input
            v-model="customerName"
            class="sheet-cell sheet-party__name"
            maxlength="120"
            autocomplete="off"
            :aria-label="$t('invoice.sheet.customer')"
            :placeholder="$t('invoice.sheet.customer')"
            :aria-invalid="customerError ? 'true' : 'false'"
            data-testid="sheet-customer-name"
          >
          <CustomerSearch
            v-model:open="choosing"
            :model-value="card"
            @update:model-value="emit('pick', $event)"
          />
        </div>
        <p
          v-if="customerError"
          class="sheet-error"
          data-testid="sheet-customer-error"
        >
          {{ customerError }}
        </p>
        <div
          v-if="card"
          class="sheet-party__details"
          data-testid="sheet-customer-details"
        >
          <span v-if="card.customer_tax_id">{{ card.customer_tax_id }}</span>
          <span v-if="card.customer_address">{{ card.customer_address }}</span>
        </div>
        <SheetProposedCustomer
          v-if="proposals && !readonly"
          :proposals="proposals"
        />
      </slot>
      <span v-if="readonly && contact">{{ $t('invoice.document.attention') }}: {{ contact }}</span>
      <input
        v-if="!readonly"
        v-model="contact"
        class="sheet-cell"
        maxlength="120"
        autocomplete="off"
        :aria-label="$t('invoice.sheet.contact')"
        :placeholder="$t('invoice.sheet.contact')"
        :aria-invalid="contactError ? 'true' : 'false'"
        data-testid="sheet-contact"
      >
      <p
        v-if="!readonly && contactError"
        class="sheet-error"
        data-testid="sheet-contact-error"
      >
        {{ contactError }}
      </p>
    </div>
  </div>
</template>
