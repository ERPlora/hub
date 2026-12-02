<script setup lang="ts">
// «New manual invoice» (INVOICE-F03): the terms of the invoice (`useInvoiceTerms`: series, dates, payment details,
// recipient and withholding), «Notes» and the lines (description, quantity, price WITHOUT the tax, rate %). The rate is
// named by the tax of the business's territory and starts at its general rate, both followed live (TAX-F11). «Issue
// invoice» stays grey until the business has answered its money, every line is complete and, for an invoice series (F1),
// the recipient is complete; a price that is not an amount is said with its line before anything is sent.
// It runs `invoice.invoice.create`, says «Invoice <number> issued» and closes; the list paints the new row by itself. A
// refusal stays in the window, under its field when it is one, and what was written is kept.
import { FormModal, type FormModalError } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { useDocumentLines } from '../composables/useDocumentLines';
import { useInvoiceTerms } from '../composables/useInvoiceTerms';
import { useT } from '../composables/useT';
import { refusal } from '../lib/refusal';
import type { InvoiceOut } from '../operations/invoices';
import InvoiceFormFields from './InvoiceFormFields.vue';

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [invoice: InvoiceOut] }>();

const t = useT();
const command = useCommand('invoice.invoice.create');
const draft = useDocumentLines();
const { lines } = draft;
const terms = useInvoiceTerms();
const notes = shallowRef('');
watch(
  open,
  (now) => {
    if (!now) return;
    terms.reset();
    notes.value = '';
    draft.reset();
    command.error.value = null;
  },
  { immediate: true },
);

/** The window always opens blank, its line at the territory's rate (which may arrive after it opened). */
const opened = () => ({ ...terms.opened(), notes: '', lines: draft.blank() });
const written = () => ({ ...terms.written(), notes: notes.value, lines: lines.value });
const canDismiss = useUnsavedForm(
  'invoice-create',
  () => (open.value ? written() : opened()),
  opened,
);

const ready = computed(() => draft.ready.value && terms.ready.value);
const error = computed<FormModalError | null>(() => {
  if (draft.refused.value) return { message: draft.refused.value };
  const unknownTerritory = draft.territoryUnknown.value ? { message: draft.territoryUnknown.value } : null;
  return refusal(command.error.value, t('invoice.create.failed')) ?? unknownTerritory;
});

async function issue(): Promise<void> {
  if (!ready.value || command.pending.value) return;
  const sent = draft.payload();
  if (!sent) return;
  let invoice;
  try {
    invoice = await command.run({ ...terms.payload(), notes: notes.value.trim(), lines: sent });
  } catch {
    return; // The window shows `command.error`.
  }
  toastSuccess(t('invoice.create.done', { number: invoice.number }));
  open.value = false;
  emit('created', invoice);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="invoice-create"
    :title="$t('invoice.create.title')"
    :submit-label="$t('invoice.create.submit')"
    :cancel-label="$t('invoice.cancel')"
    :pending="command.pending.value"
    :error="error"
    :submit-disabled="!ready"
    @submit="issue"
  >
    <template #default="{ fieldErrors }">
      <InvoiceFormFields
        v-model:notes="notes"
        v-model:lines="lines"
        testid="invoice-create"
        :terms="terms"
        :field-errors="fieldErrors"
        :tax="draft.tax.value"
        :default-rate="draft.defaultRate.value"
      />
    </template>
  </FormModal>
</template>
