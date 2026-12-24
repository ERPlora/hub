<script setup lang="ts">
// «New numbering series» and «Edit series <code>» (INVOICE-F12, F13; the old panel of the Series table): Code,
// Name, Invoice type (F1–R5), Year (the business's to begin with), Prefix (empty = the code), Number format (one of
// the usual ones or written by hand) and Next number (to continue another system), Active and Default series, with the
// hints of the old screen.
// Editing, code, type and year are locked, and once the series has numbered a document so are prefix, format
// and next number (it says why: the number is part of the VeriFactu chain); «Next number» is the one the
// server would hand out with what is typed. Saving runs `invoice.series.create`, or `invoice.series.update` with
// only what changed, says so and closes; the table catches up by itself. A refusal stays in the window, under its
// field when it is one until that field is corrected (FormModal's `fieldErrors`, hub#461); each field carries the
// command's name of its datum, so the window tells the corrected one even when another says the same words (hub#888).
import { DecimalInput, FormModal, InlineFeedback, missingOf, serverWhole } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonInput, IonItem, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../composables/useT';
import { TYPE_CODES } from '../lib/invoice';
import { refusal } from '../lib/refusal';
import type { InvoiceType } from '../operations/fields';
import type { SeriesOut, SeriesUpdateIn } from '../operations/series';
import NumberFormatField from './NumberFormatField.vue';
import SeriesNextNumber from './SeriesNextNumber.vue';

const props = defineProps<{
  /** The series to edit; none = a new one. */
  series: SeriesOut | null;
  /** The year a new series starts on (the business's). */
  year: number;
  /** The series is open at its own address: «Copy link», and the whole screen on a phone. */
  copyLink?: boolean;
}>();

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const creating = useCommand('invoice.series.create');
const updating = useCommand('invoice.series.update');

interface Form {
  code: string;
  name: string;
  invoiceType: InvoiceType;
  year: string;
  prefix: string;
  format: string;
  nextNumber: string;
  active: boolean;
  isDefault: boolean;
}

const blank = (): Form => ({
  code: '',
  name: '',
  invoiceType: 'F1',
  year: String(props.year),
  prefix: '',
  format: '',
  nextNumber: '1',
  active: true,
  isDefault: false,
});

// A series created by itself stores its English name and reads in the reader's language: the field shows what the
// list shows, and the stored name only changes when the person types another one.
const fromSeries = (series: SeriesOut): Form => ({
  code: series.code,
  name: series.display_name,
  invoiceType: series.invoice_type,
  year: String(series.year),
  prefix: series.prefix,
  format: series.format,
  nextNumber: String(series.current_number + 1),
  active: series.is_active,
  isDefault: series.is_default,
});

const form = ref<Form>(blank());
const editing = computed(() => props.series !== null);
const locked = computed(() => props.series?.format_locked ?? false);
const command = computed(() => (editing.value ? updating : creating));

watch(
  open,
  (now) => {
    if (!now) return;
    form.value = props.series ? fromSeries(props.series) : blank();
    creating.error.value = null;
    updating.error.value = null;
  },
  { immediate: true },
);

const error = computed(() => refusal(command.value.error.value, t('invoice.series.form.failed')));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
const title = computed(() =>
  editing.value ? t('invoice.series.form.editTitle', { code: props.series?.code ?? '' }) : t('invoice.series.form.createTitle'),
);

function set<K extends keyof Form>(field: K, value: Form[K]): void {
  form.value = { ...form.value, [field]: value };
}

/** A typed whole number as the server takes it: the number, or what was typed for the server to refuse. */
const whole = (text: string): number => serverWhole(text) as number;

/** The prefix the numbers will carry: the one written, else the code, as the server takes it. */
const numberPrefix = computed(() => form.value.prefix.trim() || form.value.code.trim().toUpperCase());
const numberYear = computed(() => {
  const year = whole(form.value.year);
  return typeof year === 'number' && year ? year : props.year;
});

/** What an edit changes: only the fields that differ from the series (locked ones never travel). */
function changes(series: SeriesOut): SeriesUpdateIn {
  const out: SeriesUpdateIn = { series_id: series.id };
  if (form.value.name.trim() !== series.display_name) out.name = form.value.name.trim();
  if (!locked.value) {
    if (form.value.prefix.trim() !== series.prefix) out.prefix = form.value.prefix.trim();
    if (form.value.format.trim() !== series.format) out.format = form.value.format.trim();
    if (whole(form.value.nextNumber) !== series.current_number + 1) out.next_number = whole(form.value.nextNumber);
  }
  if (form.value.active !== series.is_active) out.is_active = form.value.active;
  if (form.value.isDefault !== series.is_default) out.is_default = form.value.isDefault;
  return out;
}

async function save(): Promise<void> {
  let saved: SeriesOut;
  try {
    if (props.series) {
      saved = await updating.run(changes(props.series));
    } else {
      saved = await creating.run({
        code: form.value.code.trim(),
        name: form.value.name.trim(),
        invoice_type: form.value.invoiceType,
        year: whole(form.value.year),
        prefix: form.value.prefix.trim(),
        format: form.value.format.trim(),
        next_number: whole(form.value.nextNumber),
        is_active: form.value.active,
        is_default: form.value.isDefault,
      });
    }
  } catch {
    return; // The window shows the command's error.
  }
  toastSuccess(t(editing.value ? 'invoice.series.form.saved' : 'invoice.series.form.created', { code: saved.code }));
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('invoice-series-form', form, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="invoice-series-form"
    :copy-link="copyLink"
    :phone-layout="copyLink ? 'fullscreen' : 'sheet'"
    :title="title"
    :submit-label="editing ? $t('invoice.series.form.save') : $t('invoice.series.form.create')"
    :cancel-label="$t('invoice.cancel')"
    :pending="command.pending.value"
    :error="error"
    :ranges="[['code', 'year', 'prefix', 'format']]"
    :missing="missingOf({ code: editing || form.code })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="invoice-series-form">
        <ion-input
          data-testid="invoice-series-code"
          name="code"
          :label="$t('invoice.series.form.code')"
          label-placement="floating"
          fill="outline"
          mode="md"
          autocapitalize="characters"
          :maxlength="20"
          :disabled="editing"
          :value="form.code"
          :error-text="fieldErrors.code"
          :class="invalid(fieldErrors.code)"
          @ion-input="set('code', String($event.detail.value ?? ''))"
        />
        <ion-input
          data-testid="invoice-series-name"
          name="name"
          :label="$t('invoice.series.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="120"
          :value="form.name"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
          @ion-input="set('name', String($event.detail.value ?? ''))"
        />
        <ion-select
          data-testid="invoice-series-type"
          name="invoice_type"
          :label="$t('invoice.series.form.type')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :disabled="editing"
          :helper-text="editing ? $t('invoice.series.form.fixedHint') : undefined"
          :value="form.invoiceType"
          :error-text="fieldErrors.invoice_type"
          :class="invalid(fieldErrors.invoice_type)"
          @ion-change="set('invoiceType', $event.detail.value as InvoiceType)"
        >
          <ion-select-option
            v-for="code in TYPE_CODES"
            :key="code"
            :value="code"
          >
            {{ $t(`invoice.typeNames.${code}`) }}
          </ion-select-option>
        </ion-select>
        <DecimalInput
          whole
          testid="invoice-series-year"
          name="year"
          :label="$t('invoice.series.form.year')"
          :disabled="editing"
          :model-value="form.year"
          :error-text="fieldErrors.year"
          @update:model-value="set('year', $event)"
        />
        <ion-input
          data-testid="invoice-series-prefix"
          name="prefix"
          :label="$t('invoice.series.form.prefix')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="20"
          :disabled="locked"
          :value="form.prefix"
          :error-text="fieldErrors.prefix"
          :class="invalid(fieldErrors.prefix)"
          @ion-input="set('prefix', String($event.detail.value ?? ''))"
        />
        <NumberFormatField
          testid="invoice-series-format"
          name="format"
          :model-value="form.format"
          :prefix="numberPrefix"
          :year="numberYear"
          :disabled="locked"
          :error-text="fieldErrors.format"
          @update:model-value="set('format', $event)"
        />
        <DecimalInput
          whole
          testid="invoice-series-next-number"
          name="next_number"
          :label="$t('invoice.series.form.nextNumber')"
          :disabled="locked"
          :model-value="form.nextNumber"
          :error-text="fieldErrors.next_number"
          @update:model-value="set('nextNumber', $event)"
        />
        <p
          v-if="!editing"
          class="invoice-series-form__hint"
          data-testid="invoice-series-code-hint"
        >
          {{ $t('invoice.series.form.codeHint') }}
        </p>
        <p class="invoice-series-form__hint">
          {{ $t('invoice.series.form.prefixHint') }}
        </p>
        <InlineFeedback
          v-if="locked"
          tone="warning"
          icon="lock-closed-outline"
          data-testid="invoice-series-format-locked"
        >
          {{ $t('invoice.series.form.lockedHint') }}
        </InlineFeedback>
        <SeriesNextNumber
          v-if="series"
          class="invoice-series-form__hint"
          :series="series"
          :prefix="form.prefix"
          :format="form.format"
          :next-number="form.nextNumber"
        />
        <ion-item lines="none">
          <ion-toggle
            data-testid="invoice-series-active"
            :checked="form.active"
            @ion-change="set('active', !!$event.detail.checked)"
          >
            {{ $t('invoice.series.form.active') }}
          </ion-toggle>
        </ion-item>
        <ion-item lines="none">
          <ion-toggle
            data-testid="invoice-series-default"
            :checked="form.isDefault"
            @ion-change="set('isDefault', !!$event.detail.checked)"
          >
            {{ $t('invoice.series.form.default') }}
          </ion-toggle>
        </ion-item>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.invoice-series-form {
  display: grid;
  gap: 12px;
}
.invoice-series-form__hint {
  margin: -0.25rem 0 0;
  font-size: 0.72rem;
  color: var(--ion-color-medium, #8a8577);
}
.invoice-series-form ion-item {
  --background: transparent;
  --padding-start: 0;
  --inner-padding-end: 0;
}
</style>
