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
import { IonInput } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useTaxKind } from '../../../tax/frontend/composables/useTaxName';
import { useLocale, useT } from '../composables/useT';
import { typedRate, useBusinessMoney } from '../lib/format';
import type { WithholdingRate } from '../invoice-withholding';
import { type Recipient, recipientComplete, recipientFrom, recipientPayload } from '../lib/recipient';
import { refusal } from '../lib/refusal';
import type { InvoiceType } from '../operations/fields';
import type { InvoiceOut } from '../operations/invoices';
import InvoiceLinesEditor from './InvoiceLinesEditor.vue';
import { blankLine, type DraftLine, linePayload, linesReady, unreadablePrice } from './lines';
import PaymentDetailsFields from './PaymentDetailsFields.vue';
import RecipientFields from './RecipientFields.vue';
import SeriesSelect from './SeriesSelect.vue';
import WithholdingSelect from './WithholdingSelect.vue';

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [invoice: InvoiceOut] }>();

const t = useT();
const locale = useLocale();
const command = useCommand('invoice.invoice.create');
/** The tax a typed rate is declared with (the business territory's, from Taxes) and its general rate. */
const tax = useTaxKind();
const defaults = useLive('invoice.invoice.line_defaults', () => ({}));
const defaultRate = computed(() => typedRate(defaults.data.value?.tax_rate ?? null, locale.value));
/** The business's money: each price is read in it (its symbol is no part of it; its own decimals). */
const money = useBusinessMoney();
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
const lines = shallowRef<DraftLine[]>([blankLine(1)]);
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
/** The form's own refusal (a price that is not an amount), before anything is sent. */
const local = shallowRef<string | null>(null);

watch(
  open,
  (now) => {
    if (!now) return;
    recipient.value = recipientFrom(null);
    openedAt.value = new Date();
    issueDate.value = '';
    dueDate.value = '';
    notes.value = '';
    lines.value = [blankLine(1, defaultRate.value)];
    withholding.value = null;
    typedMethod.value = null;
    typedIban.value = null;
    local.value = null;
    command.error.value = null;
  },
  { immediate: true },
);

// A line still at the rate it started with follows the territory's answer (it may come after the window
// opens, or change while it is open); a rate the person typed stays.
watch(defaultRate, (now, before) => {
  lines.value = lines.value.map((line) => (line.taxRate === before ? { ...line, taxRate: now } : line));
});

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
  lines: [blankLine(1, defaultRate.value)],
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
// No price is read before the business answers its money: until then «12,50 zł» is not an amount and «1234»
// would be read with two decimals, whatever its currency counts (hub#907).
const ready = computed(
  () => !!money.value && linesReady(lines.value) && (!full.value || recipientComplete(recipient.value)),
);
const error = computed<FormModalError | null>(() => {
  if (local.value) return { message: local.value };
  // Without the territory's general rate the line starts blank: the person types it.
  const unknownTerritory = defaults.error.value ? { message: t('invoice.create.defaultsFailed') } : null;
  return refusal(command.error.value, t('invoice.create.failed')) ?? unknownTerritory;
});
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

/** What the person changed of the payment details; the rest goes as the business's. */
function paymentPayload() {
  return {
    ...(typedMethod.value === null ? {} : { payment_method: typedMethod.value.trim() }),
    ...(typedIban.value === null ? {} : { payment_iban: typedIban.value.trim() }),
  };
}

async function issue(): Promise<void> {
  const business = money.value;
  if (!business || !ready.value || command.pending.value) return;
  const unreadable = unreadablePrice(lines.value, business);
  local.value = unreadable === null ? null : t('invoice.create.notAnAmount', { line: unreadable });
  if (local.value) return;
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
      lines: lines.value.map((line) => linePayload(line, business)),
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
      <div class="invoice-create__fields">
        <BusinessMoneyError />
        <SeriesSelect
          v-model="seriesCode"
          v-model:invoice-type="invoiceType"
        />
        <div class="invoice-create__dates">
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
        </div>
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
        <ion-input
          data-testid="invoice-create-notes"
          name="notes"
          :label="$t('invoice.create.notes')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="2000"
          :value="notes"
          :error-text="fieldErrors.notes"
          :class="invalid(fieldErrors.notes)"
          @ion-input="notes = String($event.detail.value ?? '')"
        />
        <InvoiceLinesEditor
          v-model="lines"
          :field-errors="fieldErrors"
          :tax="tax"
          :default-rate="defaultRate"
        />
        <WithholdingSelect
          v-if="full"
          v-model="withholding"
          name="withholding_rate"
          :error-text="fieldErrors.withholding_rate"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.invoice-create__fields {
  display: grid;
  gap: 14px;
}
.invoice-create__dates {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 14px;
}
</style>
