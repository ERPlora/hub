<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import {
  changeExpensePeriodKind,
  moveExpensePeriod,
  readExpensePeriod,
  type ExpensePeriodKind,
  type ExpensePeriodSelection,
} from '../lib/expensePeriod';

const props = defineProps<{ period?: string; dateFrom?: string; dateTo?: string; error?: string }>();
const emit = defineEmits<{ update: [selection: ExpensePeriodSelection] }>();
const { t, locale } = useBaseI18n();
const selected = computed(() => readExpensePeriod(props.period, props.dateFrom, props.dateTo));
const kinds: ExpensePeriodKind[] = ['month', 'quarter', 'half', 'year'];
const label = computed(() => {
  const { kind, year, index } = selected.value;
  if (kind === 'month') {
    return new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, index - 1, 1)));
  }
  if (kind === 'quarter') return t('expense.period.quarterLabel', { n: index, year });
  if (kind === 'half') return t(index === 1 ? 'expense.period.halfFirst' : 'expense.period.halfSecond', { year });
  return String(year);
});
</script>

<template>
  <div class="expense-period">
    <div class="expense-period__controls">
      <ion-select
        class="expense-period__type"
        data-testid="expense-period-type"
        mode="md"
        fill="outline"
        interface="popover"
        :value="selected.kind"
        :aria-label="$t('expense.period.type')"
        @ion-change="emit('update', changeExpensePeriodKind(selected, $event.detail.value as ExpensePeriodKind))"
      >
        <ion-select-option
          v-for="kind in kinds"
          :key="kind"
          :value="kind"
        >
          {{ $t(`expense.period.${kind}`) }}
        </ion-select-option>
      </ion-select>
      <div class="expense-period__stepper">
        <ion-button
          fill="clear"
          data-testid="expense-period-previous"
          :aria-label="$t('expense.period.previous')"
          :title="$t('expense.period.previous')"
          @click="emit('update', moveExpensePeriod(selected, -1))"
        >
          <HubIcon
            slot="icon-only"
            name="ion:chevron-back-outline"
          />
        </ion-button>
        <output
          class="expense-period__current"
          data-testid="expense-period-current"
          aria-live="polite"
        >{{ label }}</output>
        <ion-button
          fill="clear"
          data-testid="expense-period-next"
          :aria-label="$t('expense.period.next')"
          :title="$t('expense.period.next')"
          @click="emit('update', moveExpensePeriod(selected, 1))"
        >
          <HubIcon
            slot="icon-only"
            name="ion:chevron-forward-outline"
          />
        </ion-button>
      </div>
    </div>
    <InlineFeedback
      v-if="error"
      tone="danger"
      data-testid="expense-period-error"
      role="alert"
    >
      {{ error }}
    </InlineFeedback>
  </div>
</template>

<style scoped>
.expense-period__controls {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.expense-period__type {
  flex: 0 0 7.5rem;
  min-height: 44px;
  padding: 0;
}
.expense-period__stepper {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
}
.expense-period__stepper ion-button {
  flex: none;
  min-width: 44px;
  min-height: 44px;
  margin: 0;
}
.expense-period__current {
  flex: 1;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 600;
  text-align: center;
  overflow-wrap: normal;
  word-break: normal;
}
</style>
