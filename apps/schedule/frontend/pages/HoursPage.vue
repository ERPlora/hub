<script setup lang="ts">
// Schedules → Hours (SCHEDULE-F01, F02, F03; WORKBOOK «Pantallas · Horario»): the live
// `schedule.week.get` as seven fixed rows — Day, Hours («10:00–14:00 · 17:00–20:00», «Open 24 hours»,
// «Closed», «Not set») and Status — in the order of «Week starts» (the server folds and turns the week).
// No «+»: a day is edited, never added (Google Business Profile, Square, Fresha). «Edit» or the row opens
// «Edit hours — {day}» for whoever can change the hours, at an address of its own that the table keeps (the day by its
// number, 0 for Monday). While the week is still the default one, the
// yellow notice with «Yes, these are my hours» (`schedule.week.confirm`); a refused confirmation is said
// above the table.
import { type DataTableAction, type DataTableColumn, DataTable, InlineFeedback, useRecordWindow } from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import DayHoursModal from '../components/DayHoursModal.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useLocale, useT } from '../composables/useT';
import { hoursSummary, statusOf } from '../lib/intervals';
import type { WeekDayOut } from '../operations';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

import { readFailed } from '../../../../base/frontend/lib/live-read';
const tabs = useAppTabs('schedule');

const session = useSession();
const t = useT();
const locale = useLocale();
const canChange = computed(() => session.can('schedule.change'));

const { data: week, status, pending, error, refresh } = useLive('schedule.week.get', {});
const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (readFailed(status.value, error.value, week.value !== undefined) && !blocked.value ? error.value?.message : undefined));
/** The default week nobody confirmed: the notice of the old screen (only over a week that is there). */
const unconfirmed = computed(() => !!week.value && !week.value.confirmed && week.value.days.some((d) => d.is_set));

const dayName = (weekday: number): string => t(`schedule.days.${weekday}`);

/** A day of the week as a row of the table, named by its number. */
type DayRow = WeekDayOut & { id: string };
const byWeekday = (day: WeekDayOut): DayRow => ({ ...day, id: String(day.weekday) });
const days = computed(() => (week.value?.days ?? []).map(byWeekday));

const columns = computed<DataTableColumn<DayRow>[]>(() => [
  { key: 'weekday', label: t('schedule.hours.columns.day'), format: (_, row) => dayName(row.weekday) },
  // Wide enough for a split day («10:00 AM–2:00 PM · 5:00 PM–8:00 PM»); on a phone it waits under the row and the
  // status says whether the day opens.
  { key: 'hours', label: t('schedule.hours.columns.hours'), priority: 2, minWidth: '16rem', format: (_, row) => hoursSummary(row, t, locale.value) },
  { key: 'status', label: t('schedule.hours.columns.status'), priority: 1, format: (_, row) => statusOf(row, t) },
]);

const actions = computed<DataTableAction<DayRow>[]>(() =>
  canChange.value ? [{ id: 'edit', label: t('schedule.actions.edit'), icon: 'create-outline' }] : [],
);

const client = useLiveClient();

/** The day of a link the table does not show yet: read from the week. */
async function readDay(id: string): Promise<DayRow> {
  const found = (await client.api.call('schedule.week.get', {})).days.find((day) => String(day.weekday) === id);
  if (!found) throw new Error(t('schedule.hours.loadError'));
  return byWeekday(found);
}

/** The day open in its window: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: edit } = useRecordWindow<DayRow>({
  rows: () => days.value,
  read: readDay,
  readError: () => t('schedule.hours.loadError'),
  allowed: () => canChange.value,
});

/** Another day chosen in the window: the address names it, in the same history entry. */
function switchDay(weekday: number): void {
  record.value = String(weekday);
}

const confirmation = useCommand('schedule.week.confirm');

async function confirmWeek(): Promise<void> {
  if (confirmation.pending.value) return;
  try {
    await confirmation.run({});
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  }
}
</script>

<template>
  <AppPage
    :title="$t('schedule.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('schedule.tabs.label')"
  >
    <PageNotices
      testid="schedule-hours"
      :status="status"
      :error="error"
    />
    <InlineFeedback
      v-if="unconfirmed"
      class="ion-margin-bottom"
      tone="warning"
      data-testid="schedule-hours-default-week"
    >
      <span>{{ $t('schedule.hours.defaultWeek.message') }}</span>
      <template
        v-if="canChange"
        #actions
      >
        <ion-button
          size="small"
          data-testid="schedule-hours-confirm-week"
          :disabled="confirmation.pending.value"
          @click="confirmWeek"
        >
          {{ $t('schedule.hours.defaultWeek.confirm') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <DataTable
      v-if="!blocked"
      v-model:record="record"
      testid="schedule-hours"
      fill
      :rows="days"
      :page-size="7"
      :page-size-options="[]"
      :entity-label="{ one: $t('schedule.hours.entity.one'), many: $t('schedule.hours.entity.many') }"
      :loading="pending"
      :error="tableError"
      :row-clickable="canChange"
      :actions="actions"
      :labels="{ loadError: $t('schedule.hours.loadError'), retry: $t('schedule.live.retry') }"
      :columns="columns"
      route-query
      @action="({ row }) => edit(row)"
      @row-click="edit"
      @retry="refresh()"
    />
    <DayHoursModal
      v-if="canChange"
      v-model:open="formOpen"
      :day="editing"
      @switch-day="switchDay"
    />
  </AppPage>
</template>
