<script setup lang="ts">
// «New manual invoice» (INVOICE-F03; the old create panel of the table, now a dialog): the «Series» (the
// active invoice and ticket series), the «Date» (today on the business's clock, or an earlier day: left as it is,
// the server dates it), the «Due date», if any, the «Payment method» and the «IBAN» (the business's payment details,
// followed live and left to the server until the person changes them: INVOICE-F27), the recipient (a card of Customers or typed: name, country, tax ID,
// address), «Notes», the lines (description, quantity, price WITHOUT the tax, rate %) and, except on a ticket, the «IRPF
// withholding», none to begin with. The rate is named by
// the tax of the business's territory, as Taxes publishes it (`useTaxKind`, `tax.settings.get`), and starts at
// its general rate (`invoice.invoice.line_defaults`); both followed live (TAX-F11): «VAT %» and 21 on the
// peninsula, «IGIC %» in the Canary Islands, «IPSI %» in Ceuta and Melilla, blank when the territory has no
// rule of its own tax; a plain «Tax %» while the territory's tax is not known. «Issue invoice» stays grey until the
// business has answered its money (each price is read in it; if that read fails the window says so with «Retry»,
// hub#938), every line has a description, a quantity, a price
// and a rate and, for an invoice series (F1), until the recipient is complete; a price that is not an amount is
// said with its line before anything is sent.
// It runs `invoice.invoice.create` (the server computes the tax, closed once per rate, and numbers it),
// says «Invoice <number> issued» and closes; the list paints the new row by itself, live. A refusal stays in
// the window, under its field when it is one (recipient, notes or line) until that field is corrected
// (FormModal's `fieldErrors`, hub#461), and what was written is kept.
import { DateField, FormModal, type FormModalError } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useDocumentLines } from '../composables/useDocumentLines';
import { useT } from '../composables/useT';
import type { WithholdingRate } from '../invoice-withholding';
import { type Recipient, recipientComplete, recipientFrom, recipientPayload } from '../lib/recipient';
import { refusal } from '../lib/refusal';
import type { InvoiceType } from '../operations/fields';
import type { InvoiceOut } from '../operations/invoices';
import DocumentFormFields from './DocumentFormFields.vue';
import PaymentDetailsFields from './PaymentDetailsFields.vue';
import RecipientFields from './RecipientFields.vue';
import SeriesSelect from './SeriesSelect.vue';
import WithholdingSelect from './WithholdingSelect.vue';

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [invoice: InvoiceOut] }>();

const t = useT();
const command = useCommand('invoice.invoice.create');
const draft = useDocumentLines();
const { lines } = draft;
const seriesCode = shallowRef('');
const invoiceType = shallowRef<InvoiceType | undefined>(undefined);
const recipient = shallowRef<Recipient>(recipientFrom(null));
const zone = useBusinessZone();
const openedAt = shallowRef(new Date());
const today = computed(() => todayIn(zone.value, openedAt.value));
/** The day chosen; none is today. */
const issueDate = shallowRef('');
const dueDate = shallowRef('');
const notes = shallowRef('');
const withholding = shallowRef<WithholdingRate | null>(null);
const issuer = useLive('invoice.issuer.get', () => ({}));
/** What the person typed of the payment details; `null` is the business's, which the server puts itself. */
const typedMethod = shallowRef<string | null>(null);
const typedIban = shallowRef<string | null>(null);
const paymentMethod = computed({
  get: () => typedMethod.value ?? issuer.data.value?.payment_method ?? '',
  set: (value: string) => (typedMethod.value = value),
});
const paymentIban = computed({
  get: () => typedIban.value ?? issuer.data.value?.payment_iban ?? '',
  set: (value: string) => (typedIban.value = value),
});
watch(
  open,
  (now) => {
    if (!now) return;
    recipient.value = recipientFrom(null);
    openedAt.value = new Date();
    issueDate.value = '';
    dueDate.value = '';
    notes.value = '';
    draft.reset();
    withholding.value = null;
    typedMethod.value = null;
    typedIban.value = null;
    command.error.value = null;
  },
  { immediate: true },
);

/** The series the window opened with; the first one the select picks for it, if it had none. */
const openedSeries = shallowRef('');
watch(
  open,
  (now) => {
    if (now) openedSeries.value = seriesCode.value;
  },
  { immediate: true },
);
watch(seriesCode, (code) => {
  if (!openedSeries.value) openedSeries.value = code;
});
/** The window always opens blank, its line at the territory's rate (which may arrive after it opened). */
const opened = () => ({
  series: openedSeries.value,
  issueDate: '',
  dueDate: '',
  recipient: recipientFrom(null),
  notes: '',
  lines: draft.blank(),
  withholding: null,
  payment: [issuer.data.value?.payment_method ?? '', issuer.data.value?.payment_iban ?? ''],
});
const written = () => ({
  series: seriesCode.value,
  issueDate: issueDate.value,
  dueDate: dueDate.value,
  recipient: recipient.value,
  notes: notes.value,
  lines: lines.value,
  withholding: withholding.value,
  payment: [paymentMethod.value, paymentIban.value],
});
const canDismiss = useUnsavedForm(
  'invoice-create',
  () => (open.value ? written() : opened()),
  opened,
);

/** An invoice (F1) names its recipient whole and may be withheld; a ticket (F2) may name nobody and never is. */
const full = computed(() => invoiceType.value !== 'F2');
const ready = computed(() => draft.ready.value && (!full.value || recipientComplete(recipient.value)));
const error = computed<FormModalError | null>(() => {
  if (draft.refused.value) return { message: draft.refused.value };
  const unknownTerritory = draft.territoryUnknown.value ? { message: draft.territoryUnknown.value } : null;
  return refusal(command.error.value, t('invoice.create.failed')) ?? unknownTerritory;
});

/** What the person changed of the payment details; the rest goes as the business's. */
function paymentPayload() {
  return {
    ...(typedMethod.value === null ? {} : { payment_method: typedMethod.value.trim() }),
    ...(typedIban.value === null ? {} : { payment_iban: typedIban.value.trim() }),
  };
}

async function issue(): Promise<void> {
  if (!ready.value || command.pending.value) return;
  const sent = draft.payload();
  if (!sent) return;
  let invoice;
  try {
    invoice = await command.run({
      ...(seriesCode.value ? { series_code: seriesCode.value } : {}),
      ...(issueDate.value ? { issue_date: issueDate.value } : {}),
      ...(dueDate.value ? { due_date: dueDate.value } : {}),
      ...recipientPayload(recipient.value),
      ...(full.value && withholding.value ? { withholding_rate: withholding.value } : {}),
      ...paymentPayload(),
      notes: notes.value.trim(),
      lines: sent,
    });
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
      <DocumentFormFields
        v-model:notes="notes"
        v-model:lines="lines"
        testid="invoice-create"
        :field-errors="fieldErrors"
        :tax="draft.tax.value"
        :default-rate="draft.defaultRate.value"
      >
        <template #head>
          <SeriesSelect
            v-model="seriesCode"
            v-model:invoice-type="invoiceType"
          />
        </template>
        <template #dates>
          <DateField
            testid="invoice-create-issue-date"
            name="issue_date"
            required
            :label="$t('invoice.create.issueDate')"
            :model-value="issueDate || today"
            :max="today"
            :error-text="fieldErrors.issue_date"
            @update:model-value="issueDate = $event === today ? '' : $event"
          />
          <DateField
            v-model="dueDate"
            testid="invoice-create-due-date"
            name="due_date"
            :label="$t('invoice.create.dueDate')"
            :min="issueDate || today"
            :error-text="fieldErrors.due_date"
          />
        </template>
        <PaymentDetailsFields
          v-model:method="paymentMethod"
          v-model:iban="paymentIban"
          testid="invoice-create"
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
  </FormModal>
</template>
