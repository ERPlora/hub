<script setup lang="ts">
// «New quote» and «Edit quote <number>» (INVOICE-F28, F29): the customer (a card of Customers fills the name; the name
// is what the quote keeps, so it always travels, with the card's id when one is chosen; editing opens with the card the
// quote is linked to, and taking it away unlinks it), the date (today unless
// chosen), the validity (left empty, 30 days after its date: the server's), «Notes» and the lines of the manual
// invoice. It runs `invoice.quote.create` or `invoice.quote.update` (the server computes the tax and numbers it),
// says so and closes; a refusal stays in the window, under its field when it is one, with what was written.
import { DateField, FormModal, type FormModalError } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonInput } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import CustomerSearch, { type CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useDocumentLines } from '../composables/useDocumentLines';
import { useLocale, useT } from '../composables/useT';
import { moneyOf } from '../lib/format';
import { draftLinesOf } from '../lib/quote';
import { invalidMarks, refusal } from '../lib/refusal';
import type { QuoteOut } from '../operations/quotes';
import DocumentFormFields from './DocumentFormFields.vue';

const props = withDefaults(defineProps<{ quote?: QuoteOut | null }>(), { quote: null });
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ saved: [quote: QuoteOut] }>();

const t = useT();
const locale = useLocale();
const create = useCommand('invoice.quote.create');
const update = useCommand('invoice.quote.update');
const command = computed(() => (props.quote ? update : create));
const draft = useDocumentLines();
const { lines } = draft;
const zone = useBusinessZone();
const openedAt = shallowRef(new Date());
const today = computed(() => todayIn(zone.value, openedAt.value));

const card = shallowRef<CustomerSnapshot | null>(null);
const choosing = shallowRef(false);
const customerId = shallowRef<string | null>(null);
const customerName = shallowRef('');
/** The day chosen; none is today. */
const date = shallowRef('');
/** The last valid day chosen; none is 30 days after its date. */
const validUntil = shallowRef('');
const notes = shallowRef('');

/** What the window opens with: the quote's, or a blank one at the territory's rate. */
const opened = () => ({
  customer: [props.quote?.customer_id ?? null, props.quote?.customer_name ?? ''],
  date: props.quote?.date ?? '',
  validUntil: props.quote?.valid_until ?? '',
  notes: props.quote?.notes ?? '',
  lines: props.quote ? draftLinesOf(props.quote.lines, locale.value, moneyOf(props.quote)) : draft.blank(),
});
const written = () => ({
  customer: [customerId.value, customerName.value],
  date: date.value,
  validUntil: validUntil.value,
  notes: notes.value,
  lines: lines.value,
});
const canDismiss = useUnsavedForm('quote-form', () => (open.value ? written() : opened()), opened);

watch(
  open,
  (now) => {
    if (!now) return;
    const start = opened();
    openedAt.value = new Date();
    card.value = linkedCard(props.quote);
    [customerId.value, customerName.value] = start.customer as [string | null, string];
    date.value = start.date;
    validUntil.value = start.validUntil;
    notes.value = start.notes;
    draft.reset(start.lines);
    create.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);

/** The card a quote is linked to, as the search shows it: by the name the quote keeps. */
function linkedCard(quote: QuoteOut | null): CustomerSnapshot | null {
  if (!quote?.customer_id) return null;
  return { customer_id: quote.customer_id, customer_name: quote.customer_name, customer_tax_id: '', customer_address: '', customer_country: '' };
}

function pick(picked: CustomerSnapshot | null): void {
  card.value = picked;
  customerId.value = picked?.customer_id ?? null;
  if (picked) customerName.value = picked.customer_name;
}

const ready = computed(() => customerName.value.trim() !== '' && draft.ready.value);
const error = computed<FormModalError | null>(() => {
  if (draft.refused.value) return { message: draft.refused.value };
  const territory = draft.territoryUnknown.value ? { message: draft.territoryUnknown.value } : null;
  return refusal(command.value.error.value, t('invoice.quotes.form.failed')) ?? territory;
});

async function save(): Promise<void> {
  if (!ready.value || command.value.pending.value) return;
  const sent = draft.payload();
  if (!sent) return;
  const body = {
    // A change sends the card it shows, an empty one too: that unlinks it.
    ...(customerId.value || props.quote ? { customer_id: customerId.value ?? '' } : {}),
    customer_name: customerName.value.trim(),
    ...(date.value ? { date: date.value } : {}),
    ...(validUntil.value ? { valid_until: validUntil.value } : {}),
    notes: notes.value.trim(),
    lines: sent,
  };
  let quote: QuoteOut;
  try {
    quote = props.quote ? await update.run({ quote_id: props.quote.id, ...body }) : await create.run(body);
  } catch {
    return; // The window shows the command's error.
  }
  toastSuccess(t(props.quote ? 'invoice.quotes.form.saved' : 'invoice.quotes.form.created', { number: quote.number }));
  open.value = false;
  emit('saved', quote);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="quote-form"
    :title="quote ? $t('invoice.quotes.form.editTitle', { number: quote.number }) : $t('invoice.quotes.form.newTitle')"
    :submit-label="quote ? $t('invoice.quotes.form.save') : $t('invoice.quotes.form.create')"
    :cancel-label="$t('invoice.cancel')"
    :pending="command.pending.value"
    :error="error"
    :submit-disabled="!ready"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <DocumentFormFields
        v-model:notes="notes"
        v-model:lines="lines"
        testid="quote-form"
        :field-errors="fieldErrors"
        :tax="draft.tax.value"
        :default-rate="draft.defaultRate.value"
      >
        <template #head>
          <CustomerSearch
            v-model:open="choosing"
            :model-value="card"
            @update:model-value="pick"
          />
          <ion-input
            data-testid="quote-form-customer"
            name="customer_name"
            :label="$t('invoice.quotes.form.customer')"
            label-placement="floating"
            fill="outline"
            mode="md"
            autocomplete="off"
            :maxlength="120"
            :value="customerName"
            :error-text="fieldErrors.customer_name"
            :class="invalidMarks(fieldErrors.customer_name)"
            @ion-input="customerName = String($event.detail.value ?? '')"
          />
        </template>
        <template #dates>
          <DateField
            testid="quote-form-date"
            name="date"
            required
            :label="$t('invoice.quotes.form.date')"
            :model-value="date || today"
            :error-text="fieldErrors.date"
            @update:model-value="date = $event === today && !quote ? '' : $event"
          />
          <DateField
            v-model="validUntil"
            testid="quote-form-valid-until"
            name="valid_until"
            :label="$t('invoice.quotes.form.validUntil')"
            :helper-text="$t('invoice.quotes.form.validUntilHint')"
            :min="date || today"
            :error-text="fieldErrors.valid_until"
          />
        </template>
      </DocumentFormFields>
    </template>
  </FormModal>
</template>
