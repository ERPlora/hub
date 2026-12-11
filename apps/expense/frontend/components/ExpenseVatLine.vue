<script setup lang="ts">
// The fields of one VAT line, laid out by the form's row around them.
import { MoneyInput } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput } from '@ionic/vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { withVat, type TaxLineDraft } from '../lib/expenseDraft';

const props = defineProps<{ line: TaxLineDraft; index: number; errors: Record<string, string>; readonly: boolean }>();
const emit = defineEmits<{ 'update:line': [line: TaxLineDraft]; remove: [] }>();
const { locale } = useBaseI18n();
const money = useBusinessMoney();

function set(field: keyof TaxLineDraft, value: string): void {
  emit('update:line', withVat(props.line, { [field]: value }, { locale: locale.value, money: money.value }));
}

function refusal(field: keyof TaxLineDraft): string | undefined {
  return props.errors[`vat_breakdown.${props.index}.${field}`];
}
</script>

<template>
  <MoneyInput
    :testid="`expense-vat-base-${index}`"
    :name="`vat_breakdown.${index}.base`"
    :model-value="line.base"
    :label="$t('expense.list.base')"
    :money="money"
    :disabled="readonly"
    :error-text="refusal('base')"
    @update:model-value="set('base', $event)"
  />
  <ion-input
    :data-testid="`expense-vat-rate-${index}`"
    :name="`vat_breakdown.${index}.rate`"
    mode="md"
    fill="outline"
    label-placement="stacked"
    type="number"
    min="0"
    max="100"
    step="0.01"
    :label="$t('expense.form.rate')"
    :value="line.rate"
    :readonly="readonly"
    :error-text="refusal('rate')"
    :aria-invalid="refusal('rate') ? 'true' : 'false'"
    :class="{ 'ion-invalid ion-touched': refusal('rate') }"
    @ion-input="set('rate', String($event.detail.value ?? ''))"
  />
  <MoneyInput
    :testid="`expense-vat-tax-${index}`"
    :name="`vat_breakdown.${index}.tax`"
    :model-value="line.tax"
    :label="$t('expense.list.vat')"
    :money="money"
    :disabled="readonly"
    :error-text="refusal('tax')"
    @update:model-value="set('tax', $event)"
  />
  <ion-button
    v-if="!readonly"
    fill="clear"
    color="danger"
    :data-testid="`expense-vat-remove-${index}`"
    :aria-label="$t('expense.form.removeVat', { n: index + 1 })"
    :title="$t('expense.form.removeVat', { n: index + 1 })"
    @click="emit('remove')"
  >
    <HubIcon
      slot="icon-only"
      name="ion:trash-outline"
    />
  </ion-button>
</template>
