<script setup lang="ts">
// One appointment of the day grid: its text at the top, its state's look, and the bottom grip that stretches it.
// The grid places it (the style it hands down) and owns the drag; the grip's press goes to it without bubbling.
import { useT } from '../composables/useT';
import { customerLabel } from '../lib/states';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import './DayGridBlock.css';

defineProps<{
  row: AppointmentRow;
  movable: boolean;
  /** The whole appointment, for the block's name and title. */
  label: string;
  /** The lines its height holds; past them its text ends in «…». */
  lines: number;
}>();

const emit = defineEmits<{ resizeDown: [event: PointerEvent] }>();

const t = useT();
</script>

<template>
  <button
    type="button"
    class="day-grid__appointment"
    :class="[`day-grid__appointment--${row.status}`, { 'day-grid__appointment--movable': movable }]"
    data-testid="appointment-grid-appointment"
    :data-id="row.id"
    :aria-label="label"
    :title="label"
  >
    <span
      class="day-grid__text"
      :style="{ '--day-grid-lines': lines }"
    ><strong>{{ customerLabel(row, t) }}</strong><br>{{ row.service_names }}</span>
    <span
      v-if="movable"
      class="day-grid__grip"
      data-testid="appointment-grid-resize"
      aria-hidden="true"
      :title="t('appointment.grid.resize')"
      @pointerdown.stop="emit('resizeDown', $event)"
    />
  </button>
</template>
