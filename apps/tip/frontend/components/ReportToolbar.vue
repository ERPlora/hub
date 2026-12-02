<script setup lang="ts">
// The report's toolbar: the period (none for a view with no period), the view and «Export».
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption } from '@ionic/vue';

import type { Period } from '../composables/usePeriod';
import { REPORT_VIEWS, type ReportView } from '../lib/report';
import PeriodSelect from './PeriodSelect.vue';

defineProps<{ view: ReportView; period: Period | null; canExport: boolean }>();
const emit = defineEmits<{ pickPeriod: [value: unknown]; pickView: [value: unknown]; export: [] }>();
</script>

<template>
  <PeriodSelect
    v-if="period"
    testid="tip-report-period"
    :value="period"
    @pick="emit('pickPeriod', $event)"
  />
  <ion-select
    data-testid="tip-report-by"
    interface="popover"
    :value="view"
    :aria-label="$t('tip.report.by.label')"
    @ion-change="emit('pickView', $event.detail.value)"
  >
    <ion-select-option
      v-for="option in REPORT_VIEWS"
      :key="option"
      :value="option"
    >
      {{ $t(`tip.report.by.${option}`) }}
    </ion-select-option>
  </ion-select>
  <ion-button
    size="small"
    fill="outline"
    data-testid="tip-report-export"
    :aria-label="$t('tip.report.export')"
    :title="$t('tip.report.export')"
    :disabled="!canExport"
    @click="emit('export')"
  >
    <HubIcon
      slot="icon-only"
      name="ion:download-outline"
    />
  </ion-button>
</template>
