<script setup lang="ts">
import { FormModal } from '@erplora/ui/components';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { useStatementImport } from '../composables/useStatementImport';
import type { StatementField } from '../lib/statementTable';

const props = defineProps<{ importer: ReturnType<typeof useStatementImport> }>();
const NONE = -1;
const FIELDS: { field: StatementField; label: string }[] = [
  { field: 'date', label: 'expense.bank.date' },
  { field: 'description', label: 'expense.bank.description' },
  { field: 'amount', label: 'expense.bank.amount' },
  { field: 'debit', label: 'expense.bank.import.debit' },
];
const { t, locale } = useBaseI18n();
const summary = computed(() => {
  const { count, from, to } = props.importer.summary.value;
  if (!count) return t('expense.bank.import.noCharges');
  return t('expense.bank.import.summary', { n: count, from: formatDate(from, locale.value), to: formatDate(to, locale.value) });
});

function chosenDetails(value: unknown): void {
  props.importer.chooseDetails((Array.isArray(value) ? value : []).map(Number).filter((column) => column !== NONE));
}

function chosen(field: StatementField, value: unknown): void {
  const column = Number(value);
  props.importer.choose(field, column === NONE || Number.isNaN(column) ? undefined : column);
}
</script>

<template>
  <FormModal
    :open="importer.opened.value"
    testid="bank-import"
    :title="$t('expense.bank.import.title')"
    :submit-label="$t('expense.bank.import.submit')"
    submit-icon="ion:cloud-upload-outline"
    :pending="importer.pending.value"
    :error="importer.error.value"
    :submit-disabled="!importer.summary.value.count"
    @update:open="(value: boolean) => value || importer.close()"
    @submit="importer.submit()"
  >
    <div class="bank-import">
      <ion-select
        v-for="{ field, label } in FIELDS"
        :key="field"
        :data-testid="`bank-import-${field}`"
        mode="md"
        fill="outline"
        label-placement="stacked"
        interface="popover"
        :label="$t(label)"
        :value="importer.mapping.value[field] ?? NONE"
        @ion-change="chosen(field, $event.detail.value)"
      >
        <ion-select-option :value="NONE">
          {{ $t('expense.bank.import.none') }}
        </ion-select-option>
        <ion-select-option
          v-for="(header, index) in importer.headers.value"
          :key="index"
          :value="index"
        >
          {{ header || `#${index + 1}` }}
        </ion-select-option>
      </ion-select>
      <ion-select
        data-testid="bank-import-details"
        mode="md"
        fill="outline"
        label-placement="stacked"
        interface="popover"
        multiple
        :label="$t('expense.bank.import.details')"
        :value="importer.mapping.value.details ?? []"
        @ion-change="chosenDetails($event.detail.value)"
      >
        <ion-select-option
          v-for="(header, index) in importer.headers.value"
          :key="index"
          :value="index"
        >
          {{ header || `#${index + 1}` }}
        </ion-select-option>
      </ion-select>
      <p
        class="bank-import__summary"
        data-testid="bank-import-summary"
        role="status"
      >
        {{ summary }}
      </p>
    </div>
  </FormModal>
</template>

<style scoped>
.bank-import {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.bank-import__summary {
  margin: 0;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
</style>
