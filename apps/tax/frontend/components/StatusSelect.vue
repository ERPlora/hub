<script setup lang="ts">
// The Status filter of a list of Taxes that keeps what is deactivated (Rules, Categories): beside the table's funnel.
import { IonSelect, IonSelectOption } from '@ionic/vue';

import { STATUS_FILTERS, type StatusFilter } from '../composables/useStatusFilter';

defineProps<{ testid: string }>();
const status = defineModel<StatusFilter>({ required: true });

function choose(event: CustomEvent<{ value?: unknown }>): void {
  const value = event.detail.value;
  status.value = STATUS_FILTERS.includes(value as StatusFilter) ? (value as StatusFilter) : 'active';
}
</script>

<template>
  <ion-select
    :data-testid="testid"
    interface="popover"
    :aria-label="$t('tax.status.label')"
    :value="status"
    @ion-change="choose"
  >
    <ion-select-option
      v-for="value in STATUS_FILTERS"
      :key="value"
      :value="value"
    >
      {{ $t(`tax.status.${value}`) }}
    </ion-select-option>
  </ion-select>
</template>
