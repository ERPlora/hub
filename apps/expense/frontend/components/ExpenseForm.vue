<script setup lang="ts">
import { DateField, InlineFeedback, MoneyInput } from '@erplora/ui/components';
import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { expectedTotal, totalMismatch, type ExpenseDraft, type TaxLineDraft } from '../lib/expenseDraft';
import type { ExpenseCategory } from '../operations/expense';
import ExpenseChoiceSegment from './ExpenseChoiceSegment.vue';

defineProps<{ errors: Record<string, string>; readonly: boolean }>();
const model = defineModel<ExpenseDraft>({ required: true });
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const categories: ExpenseCategory[] = ['goods', 'supplies', 'rent', 'services', 'repairs', 'insurance', 'marketing', 'transport', 'bank_fees', 'other'];
const mismatch = computed(() => totalMismatch(model.value, money.value));
const expected = computed(() => formatMoney(expectedTotal(model.value, money.value), locale.value, money.value));
const numberLabel = computed(() => t(model.value.kind === 'receipt' ? 'expense.form.numberOptional' : 'expense.form.number'));
const kindOptions = computed(() => ['invoice', 'receipt'].map((value) => ({ value, label: t(`expense.list.${value}`) })));
const paidOptions = computed(() => [true, false].map((value) => ({ value: String(value), label: t(value ? 'expense.list.yes' : 'expense.list.pending') })));

function change<K extends keyof ExpenseDraft>(field: K, value: ExpenseDraft[K]): void {
  model.value = { ...model.value, [field]: value };
}

function input(field: keyof ExpenseDraft, event: CustomEvent): void {
  change(field, String(event.detail.value ?? '') as never);
}

function setVat(index: number, field: keyof TaxLineDraft, value: string): void {
  const lines = model.value.vat_breakdown.map((line, position) => position === index ? { ...line, [field]: value } : line);
  change('vat_breakdown', lines);
}

function addVat(): void {
  change('vat_breakdown', [...model.value.vat_breakdown, { base: '', rate: '21', tax: '' }]);
}

function removeVat(index: number): void {
  change('vat_breakdown', model.value.vat_breakdown.filter((_, position) => position !== index));
}
</script>

<template>
  <form
    class="expense-form"
    data-testid="expense-form"
    :aria-label="$t('expense.form.label')"
    @submit.prevent
  >
    <div class="expense-form__grid">
      <ExpenseChoiceSegment
        v-model="model.kind"
        class="expense-form__full"
        testid="expense-form-kind"
        :label="$t('expense.form.type')"
        :options="kindOptions"
        :readonly="readonly"
      />
      <InlineFeedback
        v-if="errors.kind"
        class="expense-form__full"
        tone="danger"
        role="alert"
      >
        {{ errors.kind }}
      </InlineFeedback>
      <ion-input
        class="expense-form__full"
        data-testid="expense-form-supplier"
        name="supplier_name"
        mode="md"
        fill="outline"
        label-placement="stacked"
        :label="$t('expense.form.supplier')"
        :value="model.supplier_name"
        :readonly="readonly"
        :error-text="errors.supplier_name"
        :aria-invalid="errors.supplier_name ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': errors.supplier_name }"
        @ion-input="input('supplier_name', $event)"
      />
      <ion-input
        data-testid="expense-form-tax-id"
        name="supplier_tax_id"
        mode="md"
        fill="outline"
        label-placement="stacked"
        autocapitalize="characters"
        :spellcheck="false"
        :label="$t('expense.form.supplierTaxId')"
        :value="model.supplier_tax_id"
        :readonly="readonly"
        :error-text="errors.supplier_tax_id"
        :aria-invalid="errors.supplier_tax_id ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': errors.supplier_tax_id }"
        @ion-input="input('supplier_tax_id', $event)"
      />
      <ion-input
        data-testid="expense-form-number"
        name="number"
        mode="md"
        fill="outline"
        label-placement="stacked"
        autocapitalize="characters"
        :spellcheck="false"
        :label="numberLabel"
        :value="model.number"
        :readonly="readonly"
        :error-text="errors.number"
        :aria-invalid="errors.number ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': errors.number }"
        @ion-input="input('number', $event)"
      />
      <DateField
        v-model="model.issue_date"
        data-testid="expense-form-date"
        name="issue_date"
        :label="$t('expense.list.date')"
        :disabled="readonly"
        :error-text="errors.issue_date"
      />
      <ion-select
        data-testid="expense-form-category"
        name="category"
        mode="md"
        fill="outline"
        label-placement="stacked"
        :label="$t('expense.list.category')"
        :value="model.category"
        :disabled="readonly"
        :error-text="errors.category"
        :aria-invalid="errors.category ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': errors.category }"
        @ion-change="change('category', String($event.detail.value ?? '') as ExpenseCategory)"
      >
        <ion-select-option value="">
          {{ $t('expense.categories.none') }}
        </ion-select-option>
        <ion-select-option
          v-for="category in categories"
          :key="category"
          :value="category"
        >
          {{ $t(`expense.categories.${category}`) }}
        </ion-select-option>
      </ion-select>
      <FieldGroup class="expense-form__vat expense-form__full">
        <legend>{{ $t('expense.form.vatLines') }}</legend>
        <ion-button
          v-if="!readonly"
          fill="clear"
          data-testid="expense-vat-add"
          :aria-label="$t('expense.form.addVat')"
          :title="$t('expense.form.addVat')"
          @click="addVat"
        >
          <HubIcon
            slot="icon-only"
            name="ion:add-outline"
          />
        </ion-button>
        <InlineFeedback
          v-if="errors.vat_breakdown"
          tone="danger"
        >
          {{ errors.vat_breakdown }}
        </InlineFeedback>
        <div
          v-for="(line, index) in model.vat_breakdown"
          :key="index"
          class="expense-form__vat-row"
        >
          <MoneyInput
            :testid="`expense-vat-base-${index}`"
            :model-value="line.base"
            :label="$t('expense.list.base')"
            :money="money"
            :disabled="readonly"
            @update:model-value="setVat(index, 'base', $event)"
          />
          <ion-input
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
            @ion-input="setVat(index, 'rate', String($event.detail.value ?? ''))"
          />
          <MoneyInput
            :testid="`expense-vat-tax-${index}`"
            :model-value="line.tax"
            :label="$t('expense.list.vat')"
            :money="money"
            :disabled="readonly"
            @update:model-value="setVat(index, 'tax', $event)"
          />
          <ion-button
            v-if="!readonly"
            fill="clear"
            color="danger"
            :data-testid="`expense-vat-remove-${index}`"
            :aria-label="$t('expense.form.removeVat', { n: index + 1 })"
            :title="$t('expense.form.removeVat', { n: index + 1 })"
            @click="removeVat(index)"
          >
            <HubIcon
              slot="icon-only"
              name="ion:trash-outline"
            />
          </ion-button>
        </div>
      </FieldGroup>
      <ion-input
        data-testid="expense-form-withholding-rate"
        name="withholding_rate"
        mode="md"
        fill="outline"
        label-placement="stacked"
        type="number"
        min="0"
        max="100"
        step="0.01"
        :label="$t('expense.form.withholdingRate')"
        :value="model.withholding_rate"
        :readonly="readonly"
        :error-text="errors.withholding_rate"
        :aria-invalid="errors.withholding_rate ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': errors.withholding_rate }"
        @ion-input="input('withholding_rate', $event)"
      />
      <MoneyInput
        testid="expense-form-withholding-amount"
        :model-value="model.withholding_amount"
        :label="$t('expense.form.withholdingAmount')"
        :money="money"
        :disabled="readonly"
        :error-text="errors.withholding_amount"
        @update:model-value="change('withholding_amount', $event)"
      />
      <MoneyInput
        class="expense-form__full"
        testid="expense-form-total"
        :model-value="model.total"
        :label="$t('expense.form.total')"
        :money="money"
        :disabled="readonly"
        :error-text="errors.total"
        @update:model-value="change('total', $event)"
      />
      <InlineFeedback
        v-if="mismatch"
        class="expense-form__full"
        tone="warning"
        :heading="$t('expense.form.totalMismatch')"
        role="alert"
      >
        {{ $t('expense.form.expectedTotal', { amount: expected }) }}
      </InlineFeedback>
      <ExpenseChoiceSegment
        class="expense-form__full"
        testid="expense-form-paid"
        :model-value="String(model.paid)"
        :label="$t('expense.form.payment')"
        :options="paidOptions"
        :readonly="readonly"
        @update:model-value="change('paid', $event === 'true')"
      />
      <InlineFeedback
        v-if="errors.paid"
        class="expense-form__full"
        tone="danger"
        role="alert"
      >
        {{ errors.paid }}
      </InlineFeedback>
      <DateField
        v-if="!model.paid"
        v-model="model.due_date"
        data-testid="expense-form-due-date"
        name="due_date"
        :label="$t('expense.form.dueDate')"
        :disabled="readonly"
        :error-text="errors.due_date"
      />
    </div>
  </form>
</template>

<style scoped>
.expense-form {
  min-width: 0;
}
.expense-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.expense-form__full {
  grid-column: 1 / -1;
  min-width: 0;
}
.expense-form__vat {
  position: relative;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.expense-form__vat legend {
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 650;
}
.expense-form__vat > ion-button {
  position: absolute;
  inset-block-start: -16px;
  inset-inline-end: 0;
  min-width: 44px;
  min-height: 44px;
}
.expense-form__vat-row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(80px, 0.7fr) minmax(0, 1fr) 44px;
  gap: 8px;
  margin-top: 10px;
}
@media (max-width: 700px) {
  .expense-form__grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .expense-form__full {
    grid-column: auto;
  }
  .expense-form__vat-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 8px;
    border: 1px solid var(--ep-border-color);
    border-radius: var(--ep-radius-md);
  }
}
</style>
