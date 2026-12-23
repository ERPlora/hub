<script setup lang="ts">
// THE interval editor (SCHEDULE-F02, F04, F05), shared by the weekly day, the special day and the
// override as in the old screen: one line per interval — «Opens», «Closes» (time fields: they hold
// `HH:MM`) and «Remove interval» (44 px, never the last line) —, «+ Add interval» and the hint. The
// server judges overlaps, empty intervals and the 12-line cap: its refusal goes under the lines.
import { OpenHours } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';

import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import type { IntervalRow } from '../lib/intervals';

defineProps<{
  /** Prefix of the hooks: `<testid>-interval-<i>`, `-open-<i>`, `-close-<i>`, `-remove-<i>`, `-add`, `-hint`, `-error`. */
  testid: string;
  /** The server's refusal of the intervals (the 422's `fields.intervals`). */
  error?: string;
}>();

const rows = defineModel<IntervalRow[]>({ required: true });
/** Adding or removing a line changes the intervals as a time does: the form around takes their refusal away. */
const said = useGroupChange('intervals');

function set(index: number, field: keyof IntervalRow, value: string): void {
  rows.value = rows.value.map((row, i) => (i === index ? { ...row, [field]: value } : row));
}

function add(): void {
  rows.value = withRow(rows.value, { open_time: '', close_time: '' });
  said();
}

function remove(index: number): void {
  if (rows.value.length <= 1) return;
  rows.value = withoutRow(rows.value, index);
  said();
}
</script>

<template>
  <div
    ref="intervals"
    class="schedule-intervals"
  >
    <OpenHours
      v-for="(row, index) in rows"
      :key="index"
      :data-testid="`${testid}-interval-${index}`"
      :opens="row.open_time"
      :closes="row.close_time"
      :opens-label="$t('schedule.intervals.open')"
      :closes-label="$t('schedule.intervals.close')"
      :remove-label="$t('schedule.intervals.remove')"
      :opens-testid="`${testid}-open-${index}`"
      :closes-testid="`${testid}-close-${index}`"
      :remove-testid="`${testid}-remove-${index}`"
      :keep="rows.length <= 1"
      @opens="set(index, 'open_time', $event)"
      @closes="set(index, 'close_time', $event)"
      @remove="remove(index)"
    />
    <p
      v-if="error"
      class="schedule-intervals__error"
      :data-testid="`${testid}-error`"
    >
      {{ error }}
    </p>
    <ion-button
      :data-testid="`${testid}-add`"
      class="schedule-intervals__add"
      fill="outline"
      size="small"
      @click="add"
    >
      {{ $t('schedule.intervals.add') }}
    </ion-button>
    <p
      class="schedule-intervals__hint"
      :data-testid="`${testid}-hint`"
    >
      {{ $t('schedule.intervals.hint') }}
    </p>
  </div>
</template>

<style scoped>
.schedule-intervals {
  display: grid;
  gap: 8px;
}
.schedule-intervals__add {
  justify-self: start;
}
.schedule-intervals__hint {
  margin: 0;
  color: var(--ion-color-medium-shade, #5f5f5f);
  font-size: 0.85rem;
}
.schedule-intervals__error {
  margin: 0;
  color: var(--ion-color-danger, #c5000f);
  font-size: 0.85rem;
}
</style>
