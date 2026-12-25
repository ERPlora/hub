<script setup lang="ts">
// The first day of a time off in its list and, when it takes hours from each of several days, those hours on a quieter
// line under it: a column of their own would push the last day out of the table on a tablet.
defineProps<{ day: string; hours: string | null }>();
</script>

<template>
  <span class="staff-first-day">
    <span>{{ day }}</span>
    <!-- The leading space keeps the words apart for a screen reader, not only for the eye. -->
    <small
      v-if="hours"
      data-testid="staff-time-off-daily-hours"
    >{{ ` ${hours}` }}</small>
  </span>
</template>

<style scoped>
.staff-first-day {
  display: grid;
  gap: 2px;
}
.staff-first-day small {
  color: var(--ep-text-muted);
  font-size: 12px;
  line-height: 1.35;
}
</style>
