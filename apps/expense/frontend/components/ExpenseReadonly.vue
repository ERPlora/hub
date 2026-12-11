<script setup lang="ts">
import { IonSkeletonText } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { formatDate } from '../../../invoice/frontend/lib/format';
import { paymentLabel } from '../lib/payment';
import type { ExpenseDetail } from '../operations/expense';

const props = defineProps<{ expense: ExpenseDetail }>();
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const reading = computed(() => props.expense.status === 'reading');

function amount(value: number): string {
  return formatMoney(value, locale.value, money.value);
}

function percent(value: string | null): string {
  return value === null ? '—' : `${new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(Number(value))} %`;
}

function text(value: string): string {
  return value || '—';
}

const fields = computed(() => {
  const expense = props.expense;
  return [
    { key: 'kind', label: t('expense.form.type'), values: [t(`expense.list.${expense.kind}`)] },
    { key: 'supplier', label: t('expense.form.supplier'), values: [text(expense.supplier_name)] },
    { key: 'tax-id', label: t('expense.form.supplierTaxId'), values: [text(expense.supplier_tax_id)] },
    { key: 'number', label: t(expense.kind === 'receipt' ? 'expense.form.numberOptional' : 'expense.form.number'), values: [text(expense.number)] },
    { key: 'date', label: t('expense.list.date'), values: [formatDate(expense.issue_date, locale.value)] },
    { key: 'category', label: t('expense.list.category'), values: [t(`expense.categories.${expense.category || 'none'}`)] },
    {
      key: 'vat', label: t('expense.form.vatLines'),
      values: expense.vat_breakdown.length
        ? expense.vat_breakdown.map((line) => `${t('expense.list.base')} ${amount(line.base)} · ${percent(line.rate)} · ${t('expense.list.vat')} ${amount(line.tax)}`)
        : ['—'],
    },
    { key: 'withholding', label: t('expense.form.withholding'), values: [`${percent(expense.withholding_rate)} · ${amount(expense.withholding_amount)}`] },
    { key: 'total', label: t('expense.form.total'), values: [amount(expense.total)] },
    { key: 'payment', label: t('expense.form.payment'), values: [paymentLabel(t, expense.paid)] },
    { key: 'due-date', label: t('expense.form.dueDate'), values: [expense.paid ? '—' : formatDate(expense.due_date, locale.value)] },
  ];
});
</script>

<template>
  <dl
    class="expense-readonly"
    data-testid="expense-readonly"
    :aria-busy="reading || undefined"
  >
    <div
      v-for="field in fields"
      :key="field.key"
    >
      <dt>{{ field.label }}</dt>
      <dd v-if="reading">
        <ion-skeleton-text
          class="expense-readonly__loading"
          animated
        />
      </dd>
      <template v-else>
        <dd
          v-for="value in field.values"
          :key="value"
          :data-testid="`expense-readonly-${field.key}`"
        >
          {{ value }}
        </dd>
      </template>
    </div>
  </dl>
</template>

<style scoped>
.expense-readonly {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: 20px 16px;
  margin: 0;
}
.expense-readonly dt {
  margin-bottom: 4px;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 650;
}
.expense-readonly dd {
  margin: 0;
  color: var(--ion-text-color);
  font-weight: 500;
  overflow-wrap: break-word;
}
.expense-readonly__loading {
  width: 60%;
  height: 1.1em;
}
</style>
