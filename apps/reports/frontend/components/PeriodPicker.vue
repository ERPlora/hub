<script setup lang="ts">
import { DateField, FormModal } from '@erplora/ui/components';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { shallowRef, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import type { ReportOut, ReportPeriodIn } from '../../../../frontend/generated/operation-types/reports';
import { customPeriodError, PERIOD_KEYS } from '../lib/periods';
import './notebook.css';

const props = defineProps<{
  period: ReportOut['period'];
  periodFrom: string | null;
  periodTo: string | null;
  pending: boolean;
}>();
const emit = defineEmits<{ submit: [period: ReportPeriodIn extends infer T ? Omit<T, 'id'> : never] }>();
const open = defineModel<boolean>('open', { default: false });
const selected = shallowRef<ReportOut['period']>(props.period);
const from = shallowRef(props.periodFrom ?? '');
const to = shallowRef(props.periodTo ?? '');
const mayClose = useUnsavedFormOnOpen('period-picker', () => [selected.value, from.value, to.value], open);

watch(open, (isOpen) => {
  if (!isOpen) return;
  selected.value = props.period;
  from.value = props.periodFrom ?? '';
  to.value = props.periodTo ?? '';
}, { immediate: true });

function submit(): void {
  if (customPeriodError(selected.value, from.value, to.value)) return;
  emit('submit', {
    period: selected.value,
    period_from: selected.value === 'custom' ? from.value : null,
    period_to: selected.value === 'custom' ? to.value : null,
  });
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="$t('reports.period.title')"
    :submit-label="$t('reports.period.apply')"
    :submit-disabled="customPeriodError(selected, from, to)"
    :submit-hint="customPeriodError(selected, from, to) ? $t('reports.period.invalid') : ''"
    :pending="pending"
    testid="period-picker"
    :can-dismiss="mayClose"
    @submit="submit"
  >
    <div class="ep-form-fields">
      <ion-select
        mode="md"
        fill="outline"
        data-testid="period-select"
        :label="$t('reports.period.label')"
        :value="selected"
        @ion-change="selected = $event.detail.value"
      >
        <ion-select-option
          v-for="key in PERIOD_KEYS"
          :key="key"
          :value="key"
        >
          {{ $t(`reports.periods.${key || 'all'}`) }}
        </ion-select-option>
      </ion-select>
      <div
        v-if="selected === 'custom'"
        class="ep-form-fields period-picker__days"
      >
        <DateField
          v-model="from"
          data-testid="period-from"
          :label="$t('reports.period.from')"
          required
        />
        <DateField
          v-model="to"
          data-testid="period-to"
          :label="$t('reports.period.to')"
          required
        />
      </div>
    </div>
  </FormModal>
</template>
