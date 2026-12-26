<script setup lang="ts">
// APPOINTMENT-F14: what editing a series from a date changes, and what it leaves alone (charged, with its
// check open at the till, already started), each said only when there are some.
// Live: it follows the date picked. Each count is its own phrase, so each picks its own singular or plural.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatDay } from '../lib/clock';

const props = defineProps<{ seriesId: string; fromDate: string }>();

const t = useT();
const locale = useLocale();
const { data } = useLive(
  'appointment.recurring.get',
  computed(() => ({ id: props.seriesId, from_date: props.fromDate })),
);
const hint = computed(() => {
  const reach = data.value;
  if (!reach) return '';
  const phrases = [t('appointment.series.form.scopeUpcoming', { count: reach.upcoming })];
  if (reach.charged) phrases.push(t('appointment.series.form.scopeCharged', { count: reach.charged }));
  if (reach.open_check) phrases.push(t('appointment.series.form.scopeOpenCheck', { count: reach.open_check }));
  if (reach.started) phrases.push(t('appointment.series.form.scopeStarted', { count: reach.started }));
  return t('appointment.series.form.scopeHint', { from: formatDay(props.fromDate, locale.value), reach: phrases.join('; ') });
});
</script>

<template>
  <InlineFeedback
    v-if="hint"
    tone="info"
    data-testid="series-form-scope"
  >
    {{ hint }}
  </InlineFeedback>
</template>
