<script setup lang="ts">
// Time clock → Records (WORKBOOK «Pantallas · Registros»; ATTENDANCE-F06, F07, F08, F09, F10, F11), the old
// `erp-attendance-records`: the working days of the chosen month in a server-side DataTable — Date, Person (for a
// manager), Clock-in, Clock-out, Breaks (min), Worked, Status and Location —, 50 a page,
// with «Correct» (whoever may correct) and «History» on each row; the table's «Download» gives the month. The server
// limits an employee to their own days (no Person, no search); a manager sees the team, filters by
// Person (searched on the server), Month (the four years the law keeps) and Status, and «Clocked in
// now» on top. Times are the business's; the worked time of an open day runs on by the minute.
import {
  Combo,
  type ComboOption,
  type ComboSearch,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  EmptyState,
  StatusPill,
  type StatusPillTone,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, reactive, ref, watch } from 'vue';

import CorrectionModal from '../components/CorrectionModal.vue';
import HistoryModal from '../components/HistoryModal.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import PresenceCard from '../components/PresenceCard.vue';
import { useClock } from '../composables/useClock';
import { useServerNow } from '../composables/useServerNow';
import { useLocale, useT } from '../composables/useT';
import { formatDay, formatHm, liveSeconds, monthBounds, monthLabel, recentMonths, timeOfDay } from '../lib/time';
import type { RecordListIn, RecordOut } from '../../../../frontend/generated/operation-types/attendance';
import { useAddressValue } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('attendance');

const STATUSES: readonly RecordOut['status'][] = ['open', 'closed', 'needs_review'];
const TONE: Record<RecordOut['status'], StatusPillTone> = { open: 'info', closed: 'neutral', needs_review: 'warning' };
/** This month and the 48 before it: the four years the law keeps the record (RD-ley 8/2019). */
const MONTHS_OFFERED = 49;
/** People asked at once by the «Person» search: the manager narrows them by typing. */
const PEOPLE_PAGE = 20;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const session = useSession();
const client = useLiveClient();
const t = useT();
const locale = useLocale();
const team = computed(() => session.can('attendance.view_all'));
const canCorrect = computed(() => session.can('attendance.correct'));

const clock = useClock();
/** The month in the address; without one, the business's current one, which turns at its midnight by itself. */
const today = useBusinessToday();
const month = useAddressValue('month', { valid: (said) => MONTH.test(said), fallback: () => today.value.slice(0, 7) });
const months = computed(() => {
  const offered = recentMonths(today.value.slice(0, 7), MONTHS_OFFERED);
  return offered.includes(month.value) ? offered : [...offered, month.value];
});
/** Whose days, in the address by id (a manager's filter): named as the filter of people names them. */
const personId = useAddressValue('person', { valid: (said) => said !== '', fallback: () => '' });
const names = reactive<Record<string, string>>({});
const person = computed<ComboOption | null>(() => (team.value && personId.value ? { id: personId.value, label: names[personId.value] ?? '' } : null));
watch(
  person,
  async (shown) => {
    if (!shown || shown.id in names) return;
    try {
      names[shown.id] = (await client.api.call('attendance.person.detail', { id: shown.id })).name;
    } catch {
      // Someone the address names that the filter cannot name (gone, or not an id): the list goes back to everyone.
      personId.value = '';
    }
  },
  { immediate: true },
);
const filters = ref<DataTableFilters>({});

/** What the list and the CSV share: the month, the person and the status. */
const query = computed<Partial<RecordListIn>>(() => ({
  ...monthBounds(month.value),
  ...(person.value ? { member_id: person.value.id } : {}),
  ...(filters.value.status ? { status: filters.value.status as RecordOut['status'] } : {}),
}));
const table = useServerTable<NonNullable<RecordListIn['sort']>>({
  operation: 'attendance.record.list',
  sort: '-clock_in_at',
  filters: () => query.value,
  narrowed: () => person.value !== null || !!filters.value.status,
});

function setMonth(value: unknown): void {
  if (typeof value === 'string') month.value = value;
}

function setPerson(option: ComboOption | null): void {
  if (option) names[option.id] = option.label;
  personId.value = option?.id ?? '';
}

function onFilters(next: DataTableFilters): void {
  filters.value = next;
}

const { data: result, status, pending, error, refresh } = useLiveList(
  'attendance.record.list',
  () => table.query.value,
  () => table.windows.value,
);
// The server's clock (the rows' `as_of`), ticking by the minute: never the device's own.
const now = useServerNow(() => result.value?.rows[0]?.as_of, 60_000);
const blocked = computed(() => blockingError(error.value));

const searchPeople: ComboSearch = async (text) => {
  const found = await client.api.call('attendance.person.list', { ...(text.trim() ? { search: text.trim() } : {}), limit: PEOPLE_PAGE });
  return found.rows.map((row) => ({ id: row.id, label: row.name }));
};

/** The person and the month, picked beside the table. */
const screenFilters = computed<DataTableFilterField[]>(() => [
  // Someone the address names is said once their name arrives, never by their id.
  ...(person.value?.label ? [{ key: 'member_id', type: 'select' as const, label: t('attendance.records.person'), options: [{ value: person.value.id, label: person.value.label }] }] : []),
  { key: 'date', type: 'daterange', label: t('attendance.records.columns.date') },
]);

const running = (row: RecordOut): boolean => row.status === 'open';
const worked = (row: RecordOut): number | null =>
  row.worked_seconds === null ? null : liveSeconds(row.worked_seconds, row.as_of, now.value, running(row) && !row.break_started_at);
const breakMinutes = (row: RecordOut): number =>
  Math.floor(liveSeconds(row.break_seconds, row.as_of, now.value, running(row) && !!row.break_started_at) / 60);

/** What names a working day: its day and, for whoever sees the team, whose it is. */
function dayOf(row: RecordOut): string {
  const day = formatDay(row.work_date, locale.value);
  return team.value ? `${day} · ${row.member_name}` : day;
}

const columns = computed<DataTableColumn<RecordOut>[]>(() => [
  // The cell paints the day; this text names the working day for its row actions.
  { key: 'work_date', label: t('attendance.records.columns.date'), sortable: true, cell: 'day', format: (_, row) => dayOf(row) },
  ...(team.value
    ? [
        // Fits beside the day on a 360 px phone; a longer name goes onto a second line there, never cut.
        { key: 'member_name', label: t('attendance.records.columns.person'), sortable: true, priority: 1, minWidth: '8rem' } as DataTableColumn<RecordOut>,
      ]
    : []),
  { key: 'clock_in_at', label: t('attendance.records.columns.in'), sortable: true, priority: 3, minWidth: '6.5rem', format: (_, row) => timeOfDay(row.clock_in_at, row.work_date, clock.value) },
  { key: 'clock_out_at', label: t('attendance.records.columns.out'), sortable: true, priority: 4, minWidth: '6.5rem', format: (_, row) => timeOfDay(row.clock_out_at, row.work_date, clock.value) },
  // Leaves the table first (the worked time already takes the breaks off).
  { key: 'break_minutes', label: t('attendance.records.columns.breaks'), align: 'right', priority: 6, minWidth: '7rem', format: (_, row) => String(breakMinutes(row)) },
  { key: 'worked', exportKey: 'worked_time', label: t('attendance.records.columns.worked'), align: 'right', priority: 2, minWidth: '6.5rem', cell: 'worked' },
  {
    key: 'status',
    label: t('attendance.records.columns.status'),
    sortable: true,
    priority: 1,
    cell: 'status',
    // Room for «Needs review» / «Por revisar» on one line.
    minWidth: '7.5rem',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`attendance.status.${value}`) })) },
  },
  { key: 'location', label: t('attendance.records.columns.location'), priority: 5, minWidth: '6rem', cell: 'location' },
]);

const actions = computed<DataTableAction<RecordOut>[]>(() => [
  ...(canCorrect.value ? [{ id: 'correct', label: t('attendance.records.actions.correct'), icon: 'create-outline' }] : []),
  { id: 'history', label: t('attendance.records.actions.history'), icon: 'time-outline' },
]);

// Dialogs
const correcting = ref<RecordOut | null>(null);
const correctOpen = ref(false);
const historyOf = ref<RecordOut | null>(null);
const historyOpen = ref(false);

function onAction({ actionId, row }: { actionId: string; row: RecordOut }): void {
  if (actionId === 'correct') {
    correcting.value = row;
    correctOpen.value = true;
  }
  if (actionId === 'history') {
    historyOf.value = row;
    historyOpen.value = true;
  }
}

function onCorrected(): void {
  toastSuccess(t('attendance.correct.corrected'));
}
</script>

<template>
  <AppPage
    :title="$t('attendance.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('attendance.tabs.label')"
  >
    <PageNotices
      testid="attendance-records"
      :status="status"
      :error="error"
    />
    <PresenceCard v-if="team && !blocked" />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      testid="attendance-records"
      fill
      server-side
      :table="table"
      :screen-filters="screenFilters"
      :searchable="team"
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('attendance.records.entity.one'), many: $t('attendance.records.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? $t('attendance.records.loadError') : undefined"
      :actions="actions"
      :search-placeholder="$t('attendance.records.search')"
      :labels="{ loadError: $t('attendance.records.loadError'), retry: $t('attendance.live.retry'), loading: $t('attendance.records.loading') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onAction"
      @retry="refresh()"
    >
      <template #filters>
        <div class="attendance-records__filters">
          <ion-select
            class="attendance-records__month"
            data-testid="attendance-records-month"
            interface="popover"
            mode="md"
            fill="outline"
            label-placement="floating"
            :label="$t('attendance.records.month')"
            :value="month"
            @ion-change="setMonth($event.detail.value)"
          >
            <ion-select-option
              v-for="value in months"
              :key="value"
              :value="value"
            >
              {{ monthLabel(value, locale) }}
            </ion-select-option>
          </ion-select>
          <Combo
            v-if="team"
            class="attendance-records__person"
            testid="attendance-records-person"
            :model-value="person"
            :search="searchPeople"
            :label="$t('attendance.records.person')"
            :placeholder="$t('attendance.records.personAll')"
            @update:model-value="setPerson"
          />
        </div>
      </template>
      <template #day="{ row }">
        {{ formatDay(row.work_date, locale) }}
      </template>
      <template #worked="{ row }">
        <span class="attendance-records__worked">
          <template v-if="worked(row) === null">—</template>
          <template v-else>{{ formatHm(worked(row) ?? 0) }}</template>
          <StatusPill
            v-if="row.status === 'open'"
            size="sm"
            tone="info"
            :label="t('attendance.records.inProgress')"
          />
        </span>
      </template>
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="TONE[row.status as RecordOut['status']]"
          :label="t(`attendance.status.${row.status}`)"
        />
      </template>
      <template #location="{ row }">
        <span
          v-if="row.in_within_radius === null && row.out_within_radius === null"
          :title="t('attendance.records.radius.none')"
          :aria-label="t('attendance.records.radius.none')"
        >—</span>
        <span
          v-else
          class="attendance-records__location"
        >
          <HubIcon
            v-if="row.in_within_radius !== null"
            data-testid="attendance-records-location-in"
            :class="row.in_within_radius ? 'attendance-records__inside' : 'attendance-records__outside'"
            :name="row.in_within_radius ? 'ion:checkmark-circle-outline' : 'ion:alert-circle-outline'"
            :label="t(row.in_within_radius ? 'attendance.records.radius.inInside' : 'attendance.records.radius.inOutside')"
          />
          <HubIcon
            v-if="row.out_within_radius !== null"
            data-testid="attendance-records-location-out"
            :class="row.out_within_radius ? 'attendance-records__inside' : 'attendance-records__outside'"
            :name="row.out_within_radius ? 'ion:checkmark-circle-outline' : 'ion:alert-circle-outline'"
            :label="t(row.out_within_radius ? 'attendance.records.radius.outInside' : 'attendance.records.radius.outOutside')"
          />
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="attendance-records-empty"
          icon="time-outline"
          :heading="table.filtered.value ? $t('attendance.noResults') : $t('attendance.records.empty')"
          :message="table.filtered.value ? $t('attendance.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <CorrectionModal
      v-model:open="correctOpen"
      :record="correcting"
      :team="team"
      @corrected="onCorrected"
    />
    <HistoryModal
      v-model:open="historyOpen"
      :record="historyOf"
    />
  </AppPage>
</template>

<style scoped>
/* Month and Person side by side in the toolbar, more for a name and the button that clears it; each on its own line
   where both do not fit. */
.attendance-records__filters {
  display: flex;
  flex: 0 1 30rem;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.attendance-records__month {
  flex: 1 1 12.5rem;
}
.attendance-records__person {
  flex: 1 1 16.5rem;
}
.attendance-records__worked {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  flex-wrap: wrap;
  justify-content: flex-end;
  font-variant-numeric: tabular-nums;
}
.attendance-records__location {
  display: inline-flex;
  gap: 0.25rem;
  font-size: 1.1rem;
}
.attendance-records__inside {
  color: var(--ion-color-success, #2dd36f);
}
.attendance-records__outside {
  color: var(--ion-color-danger, #c5000f);
}
</style>
