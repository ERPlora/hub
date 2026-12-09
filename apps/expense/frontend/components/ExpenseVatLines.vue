<script setup lang="ts">
import { InlineFeedback, MoneyInput } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput } from '@ionic/vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { TaxLineDraft } from '../lib/expenseDraft';
import { withChange } from '../lib/vatLine';

defineProps<{ errors: Record<string, string>; readonly: boolean }>();
const lines = defineModel<TaxLineDraft[]>({ required: true });
const { locale } = useBaseI18n();
const money = useBusinessMoney();

function setLine(index: number, change: Partial<TaxLineDraft>): void {
  const format = { locale: locale.value, money: money.value };
  lines.value = lines.value.map((line, position) => position === index ? withChange(line, change, format) : line);
}

function addLine(): void {
  lines.value = [...lines.value, { base: '', rate: '21', tax: '' }];
}

function removeLine(index: number): void {
  lines.value = lines.value.filter((_, position) => position !== index);
}
</script>

<template>
  <FieldGroup class="expense-vat">
    <legend>{{ $t('expense.form.vatLines') }}</legend>
    <ion-button
      v-if="!readonly"
      fill="clear"
      data-testid="expense-vat-add"
      :aria-label="$t('expense.form.addVat')"
      :title="$t('expense.form.addVat')"
      @click="addLine"
    >
      <HubIcon
        slot="icon-only"
        name="ion:add-outline"
      />
    </ion-button>
    <InlineFeedback
      v-if="errors.vat_breakdown"
      class="expense-vat__error"
      tone="danger"
      data-testid="expense-vat-error"
    >
      {{ errors.vat_breakdown }}
    </InlineFeedback>
    <div
      v-for="(line, index) in lines"
      :key="index"
      class="expense-vat__row"
    >
      <MoneyInput
        :testid="`expense-vat-base-${index}`"
        :model-value="line.base"
        :label="$t('expense.list.base')"
        :money="money"
        :disabled="readonly"
        :error-text="errors[`vat_breakdown.${index}.base`]"
        @update:model-value="setLine(index, { base: $event })"
      />
      <ion-input
        :data-testid="`expense-vat-rate-${index}`"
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
        :error-text="errors[`vat_breakdown.${index}.rate`]"
        :aria-invalid="errors[`vat_breakdown.${index}.rate`] ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': errors[`vat_breakdown.${index}.rate`] }"
        @ion-input="setLine(index, { rate: String($event.detail.value ?? '') })"
      />
      <MoneyInput
        :testid="`expense-vat-tax-${index}`"
        :model-value="line.tax"
        :label="$t('expense.list.vat')"
        :money="money"
        :disabled="readonly"
        :error-text="errors[`vat_breakdown.${index}.tax`]"
        @update:model-value="setLine(index, { tax: $event })"
      />
      <ion-button
        v-if="!readonly"
        fill="clear"
        color="danger"
        :data-testid="`expense-vat-remove-${index}`"
        :aria-label="$t('expense.form.removeVat', { n: index + 1 })"
        :title="$t('expense.form.removeVat', { n: index + 1 })"
        @click="removeLine(index)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:trash-outline"
        />
      </ion-button>
    </div>
  </FieldGroup>
</template>

<style scoped>
.expense-vat {
  position: relative;
}
.expense-vat legend {
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 650;
}
.expense-vat > ion-button {
  position: absolute;
  inset-block-start: -16px;
  inset-inline-end: 0;
  min-width: 44px;
  min-height: 44px;
}
/* Clear of the add button, which sits in the top corner. */
.expense-vat__error {
  margin-inline-end: 52px;
}
.expense-vat__row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(80px, 0.7fr) minmax(0, 1fr) 44px;
  gap: 8px;
  margin-top: 10px;
}
@media (max-width: 700px) {
  .expense-vat__row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 8px;
    border: 1px solid var(--ep-border-color);
    border-radius: var(--ep-radius-md);
  }
}
</style>
