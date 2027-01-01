<script setup lang="ts">
// The «Series» of a manual invoice (INVOICE-F03): every series that issues invoices (F1) or tickets (F2), once,
// as «CODE — name (type)» of its latest year, offered while that year's row is active, followed live; the last
// one marked default to begin with, while its latest year keeps it, else FACT. A series the new year has not opened yet is still offered, and FACT and
// TICKET even without any row: the server opens a series' year on its first use, as active as the last one. It
// says the type of the chosen series (`invoiceType`): an invoice needs the whole recipient, a ticket does not. What the
// server refused of the series is said under it.
// Mounted inside the dialog, so the list is only followed while the dialog is open.
import { useLive } from '@erplora/ui/sdk';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, watch } from 'vue';

import { useT } from '../composables/useT';
import { invalidMarks } from '../lib/refusal';
import type { InvoiceRowOut, SeriesOut } from '../../../../frontend/generated/operation-types/invoice';

withDefaults(defineProps<{ errorText?: string }>(), { errorText: '' });
const code = defineModel<string>({ required: true });
const invoiceType = defineModel<InvoiceRowOut['invoice_type'] | undefined>('invoiceType');

const t = useT();
const { data } = useLive('invoice.series.list', () => ({ sort: 'year' as const, dir: 'desc' as const, limit: 100, offset: 0 }));

interface Option {
  value: string;
  label: string;
  type: InvoiceRowOut['invoice_type'];
  isDefault: boolean;
}

const FALLBACK: readonly { code: string; type: InvoiceRowOut['invoice_type'] }[] = [
  { code: 'FACT', type: 'F1' },
  { code: 'TICKET', type: 'F2' },
];

function latestOfEachCode(rows: SeriesOut[]): SeriesOut[] {
  const latest = new Map<string, SeriesOut>();
  for (const row of rows) {
    const seen = latest.get(row.code);
    if (!seen || row.year > seen.year) latest.set(row.code, row);
  }
  return [...latest.values()];
}

const options = computed<Option[]>(() => {
  const rows = data.value?.rows ?? [];
  const lastDefault = rows.find((row) => row.is_default);
  const series = latestOfEachCode(rows);
  const issuing = series.filter((row) => row.is_active && (row.invoice_type === 'F1' || row.invoice_type === 'F2'));
  const missing = FALLBACK.filter((item) => !series.some((row) => row.code === item.code));
  return [
    ...issuing.map((row) => ({
      value: row.code,
      label: `${row.code} — ${row.display_name || t(`invoice.types.${row.invoice_type}`)} (${row.invoice_type})`,
      type: row.invoice_type,
      isDefault: row === lastDefault,
    })),
    ...missing.map((item) => ({
      value: item.code,
      label: `${item.code} — ${t(`invoice.typeNames.${item.type}`)}`,
      type: item.type,
      isDefault: false,
    })),
  ];
});

// The first answer (and a list that loses the chosen series) picks the default one, else FACT, else the first.
watch(
  [options, () => data.value],
  () => {
    if (!data.value) return;
    if (options.value.some((option) => option.value === code.value)) return;
    const pick = options.value.find((option) => option.isDefault) ?? options.value.find((option) => option.value === 'FACT') ?? options.value[0];
    if (pick) code.value = pick.value;
  },
  { immediate: true },
);

watch(
  [code, options],
  () => {
    const chosen = options.value.find((option) => option.value === code.value);
    if (chosen && chosen.type !== invoiceType.value) invoiceType.value = chosen.type;
  },
  { immediate: true },
);
</script>

<template>
  <ion-select
    data-testid="invoice-create-series"
    :label="$t('invoice.create.series')"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    :error-text="errorText"
    :class="invalidMarks(errorText)"
    :value="code"
    @ion-change="code = String($event.detail.value ?? '')"
  >
    <ion-select-option
      v-for="option in options"
      :key="option.value"
      :value="option.value"
    >
      {{ option.label }}
    </ion-select-option>
  </ion-select>
</template>
