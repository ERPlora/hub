<script setup lang="ts">
import { DateField, InlineFeedback } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import {
  ALL_DATES,
  changeExpensePeriodKind,
  expenseRange,
  moveExpensePeriod,
  readExpensePeriod,
  type ExpensePeriodKind,
  type ExpensePeriodSelection,
} from '../lib/expensePeriod';

const props = defineProps<{ period?: string; error?: string; allowAll?: boolean }>();
const emit = defineEmits<{ update: [selection: ExpensePeriodSelection | null] }>();
const { t, locale } = useBaseI18n();
const today = useBusinessToday();
const selected = computed(() => readExpensePeriod(today.value, { period: props.period }));
const everyDate = computed(() => props.allowAll && props.period === ALL_DATES);
const kinds = computed(() => ['month', 'quarter', 'half', 'year', 'range', ...(props.allowAll ? [ALL_DATES] : [])]);

function changeKind(value: string): void {
  emit('update', value === ALL_DATES ? null : changeExpensePeriodKind(selected.value, value as ExpensePeriodKind, today.value));
}
const label = computed(() => {
  const { kind, year, index } = selected.value;
  if (kind === 'month') {
    return new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, index - 1, 1)));
  }
  if (kind === 'quarter' || kind === 'half') return t(`expense.period.${kind}${index}`, { year });
  return String(year);
});
</script>

<template>
  <div class="expense-period">
    <div
      class="expense-period__controls"
      :class="{ 'expense-period__controls--range': selected.kind === 'range' }"
    >
      <ion-select
        class="expense-period__type"
        :class="{ 'expense-period__type--alone': everyDate }"
        data-testid="expense-period-type"
        mode="md"
        fill="outline"
        interface="popover"
        :value="everyDate ? ALL_DATES : selected.kind"
        :aria-label="$t('expense.period.type')"
        @ion-change="changeKind(String($event.detail.value))"
      >
        <ion-select-option
          v-for="kind in kinds"
          :key="kind"
          :value="kind"
        >
          {{ $t(`expense.period.${kind}`) }}
        </ion-select-option>
      </ion-select>
      <div
        v-if="!everyDate && selected.kind === 'range'"
        class="expense-period__range"
      >
        <DateField
          compact
          required
          testid="expense-period-start"
          :label="$t('expense.period.start')"
          :model-value="selected.date_from"
          :max="selected.date_to"
          @update:model-value="emit('update', expenseRange($event, selected.date_to))"
        />
        <span aria-hidden="true">–</span>
        <DateField
          compact
          required
          testid="expense-period-end"
          :label="$t('expense.period.end')"
          :model-value="selected.date_to"
          :min="selected.date_from"
          @update:model-value="emit('update', expenseRange(selected.date_from, $event))"
        />
      </div>
      <div
        v-else-if="!everyDate"
        class="expense-period__stepper"
      >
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
.expense-period {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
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
.expense-period__type--alone {
  flex-basis: 12rem;
}
.expense-period__stepper {
  display: flex;
  flex: 0 1 20rem;
  align-items: center;
  min-width: 0;
}
/* The two dates keep their whole text: on a phone they go together under the type of period. */
.expense-period__controls--range {
  flex-wrap: wrap;
}
.expense-period__range {
  display: flex;
  align-items: center;
  gap: 8px;
}
.expense-period__range > :not(span) {
  flex: 0 0 8.75rem;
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
