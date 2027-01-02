<script setup lang="ts">
import { DateField, DecimalInput, InlineFeedback, MoneyInput, useFormRefusal, type FormModalError } from '@erplora/ui/components';
import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { expectedTotal, totalMismatch, withTotal, workedOutAfter, type ExpenseDraft, type TaxLineDraft } from '../lib/expenseDraft';
import { paymentOptions } from '../lib/payment';
import type { ExpenseListIn, ExpenseOut } from '../../../../frontend/generated/operation-types/expense';
import ExpenseChoiceSegment from './ExpenseChoiceSegment.vue';
import ExpenseVatLine from './ExpenseVatLine.vue';

const props = defineProps<{ error?: FormModalError | null; readonly: boolean; tried?: boolean }>();
const model = defineModel<ExpenseDraft>({ required: true });
/** A refused field's reason goes as soon as that field changes, by the person or worked out from what they type. */
const { fieldErrors: errors, changed } = useFormRefusal(useTemplateRef('expenseForm'), () => props.error);
const vatLinesChanged = useGroupChange('vatGroup');
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const categories: NonNullable<ExpenseListIn['category']>[] = ['goods', 'supplies', 'rent', 'services', 'repairs', 'insurance', 'marketing', 'transport', 'bank_fees', 'other'];
const mismatch = computed(() => totalMismatch(model.value, money.value));
const expected = computed(() => formatMoney(expectedTotal(model.value, money.value), locale.value, money.value));
/** A receipt need not carry a number: it says so under the field, so that the label fits half a row on a tablet. */
const numberHelp = computed(() => (model.value.kind === 'receipt' ? t('expense.form.numberHelp') : undefined));
const kindOptions = computed(() => ['invoice', 'receipt'].map((value) => ({ value, label: t(`expense.list.${value}`) })));
const paidOptions = computed(() => paymentOptions(t));

function change<K extends keyof ExpenseDraft>(field: K, value: ExpenseDraft[K]): void {
  const before = model.value;
  const after = withTotal(before, { [field]: value }, { locale: locale.value, money: money.value });
  for (const amount of workedOutAfter(field, before, after)) changed(amount);
  model.value = after;
}

function input(field: keyof ExpenseDraft, event: CustomEvent): void {
  change(field, String(event.detail.value ?? '') as never);
}

/** What confirming asks of one kind of document only: switching to the other kind takes their reasons away. */
const ASKED_ONLY_OF: Record<ExpenseOut['kind'], readonly string[]> = { invoice: ['number', 'vat_breakdown'], receipt: ['total'] };
const LINE_FIELD = /^vat_breakdown\.(\d+)\./;

function setKind(kind: string): void {
  if (kind === model.value.kind) return;
  for (const field of ASKED_ONLY_OF[model.value.kind]) changed(field);
  change('kind', kind as ExpenseOut['kind']);
}

function setVat(index: number, line: TaxLineDraft): void {
  change('vat_breakdown', model.value.vat_breakdown.map((current, position) => position === index ? line : current));
}

function addVat(): void {
  vatLinesChanged();
  change('vat_breakdown', withRow(model.value.vat_breakdown, { base: '', rate: '21', tax: '' }));
}

/** A removed line takes its reasons away, and so do the lines after it: they move up into another line's place. */
function removeVat(index: number): void {
  for (const field of Object.keys(errors.value)) {
    const line = LINE_FIELD.exec(field);
    if (line && Number(line[1]) >= index) changed(field);
  }
  change('vat_breakdown', withoutRow(model.value.vat_breakdown, index));
}
</script>

<template>
  <form
    ref="expenseForm"
    class="expense-form"
    data-testid="expense-form"
    :aria-label="$t('expense.form.label')"
    @submit.prevent
  >
    <div class="expense-form__grid">
      <ExpenseChoiceSegment
        :model-value="model.kind"
        class="expense-form__full"
        testid="expense-form-kind"
        :label="$t('expense.form.type')"
        :options="kindOptions"
        :readonly="readonly"
        @update:model-value="setKind"
      />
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
        :label="$t('expense.form.number')"
        :helper-text="numberHelp"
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
        @ion-change="change('category', String($event.detail.value ?? '') as NonNullable<ExpenseListIn['category']>)"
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
      <FieldGroup
        ref="vatGroup"
        class="expense-form__vat expense-form__full"
        name="vat_breakdown"
      >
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
          <ExpenseVatLine
            :line="line"
            :index="index"
            :errors="errors"
            :readonly="readonly"
            :tried="tried"
            @update:line="setVat(index, $event)"
            @remove="removeVat(index)"
          />
        </div>
      </FieldGroup>
      <DecimalInput
        testid="expense-form-withholding-rate"
        name="withholding_rate"
        :model-value="model.withholding_rate"
        :label="$t('expense.form.withholdingRate')"
        :disabled="readonly"
        :error-text="errors.withholding_rate"
        :aria-invalid="errors.withholding_rate ? 'true' : 'false'"
        @update:model-value="change('withholding_rate', $event)"
      />
      <MoneyInput
        testid="expense-form-withholding-amount"
        name="withholding_amount"
        :model-value="model.withholding_amount"
        :label="$t('expense.form.withholdingAmount')"
        :money="money"
        :disabled="readonly"
        :error-text="errors.withholding_amount"
        :show-error="tried"
        @update:model-value="change('withholding_amount', $event)"
      />
      <MoneyInput
        class="expense-form__full"
        testid="expense-form-total"
        name="total"
        :model-value="model.total"
        :label="$t('expense.form.total')"
        :money="money"
        :disabled="readonly"
        :error-text="errors.total"
        :show-error="tried"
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
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
}
/* A floated legend is not drawn on the fieldset's border: it is one more cell of the grid, beside the «+». */
.expense-form__vat legend {
  float: inline-start;
  padding: 0;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 650;
}
.expense-form__vat > :not(legend, ion-button) {
  grid-column: 1 / -1;
}
.expense-form__vat > ion-button {
  min-width: 44px;
  min-height: 44px;
  margin: 0;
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
    border: 1px solid var(--ep-border);
    border-radius: var(--ep-radius-md);
  }
}
</style>
