<script setup lang="ts">
// «Repeating» (APPOINTMENT-F12 to F15), the third segment of the agenda: the series as a table — Customer,
// Service, Professional, Repeats («Every week · Monday · 11:00»), Starts, Ends («No end», «After {n}
// appointments» or the date) and the «Active» switch (pause / reactivate). Per row «Edit series», «Book
// appointments» and «Delete» (asked first: the booked appointments are kept); add opens «New repeating
// appointment». Booking runs turn after turn (50 a turn) until the window is booked, then says what was
// booked and what was skipped, with each date's reason, and what is left or when the next date comes.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  InlineFeedback,
} from '@erplora/ui/components';
import { type ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { IonToggle } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatShortDate, formatTime } from '../lib/clock';
import { describeOutcome, describeUpdate, type OutcomeText, type SeriesChange } from '../lib/outcome';
import type { Frequency, MaterializeOut, RecurringListIn, RecurringOut, RecurringUpdatedOut } from '../operations/series';
import SeriesFormModal from './SeriesFormModal.vue';
import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { useServerPage } from '../../../../base/frontend/lib/server-page';

const props = withDefaults(
  defineProps<{
    canAdd: boolean;
    canChange: boolean;
    businessToday: string;
    ownStaff?: { id: string; name: string } | null;
  }>(),
  { ownStaff: null },
);

/** Turns of 50 a single «Book appointments» runs at most. */
const MAX_TURNS = 20;

const t = useT();
const locale = useLocale();
/** The columns the server sorts the series by; `-` in front, the other way. */
type SeriesSort = 'customer_name' | 'staff_name' | 'start_date';
const table = useServerPage<SeriesSort>({ sort: 'customer_name' });
const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'biweekly', 'monthly'];

/** The table's filters as the list takes them: «Active» is a yes or no. */
function filterParams({ frequency, is_active: active }: DataTableFilters): Partial<RecurringListIn> {
  return { ...(frequency ? { frequency: frequency as Frequency } : {}), ...(active ? { is_active: active === 'true' } : {}) };
}

/** What the list reads, but its page: the search, the filters and the order (the table's «Download» reads it too). */
const query = computed(() => ({
  ...filterParams(table.filters.value),
  ...(table.words.value ? { search: table.words.value } : {}),
  sort: `${table.dir.value === 'desc' ? '-' : ''}${table.sort.value}`,
}));
const list = useLive('appointment.recurring.list', () => ({ ...query.value, ...table.window.value }));
stepBackWhenEmptied(list.data, table.pageSize, table.goToPage);

const activate = useCommand('appointment.recurring.activate');
const deactivate = useCommand('appointment.recurring.deactivate');
const materialize = useCommand('appointment.recurring.materialize');
const remove = useCommand('appointment.recurring.delete');
const rowError = ref<ApiError | null>(null);
const said = ref<OutcomeText | null>(null);

const formOpen = ref(false);
const editing = ref<RecurringOut | null>(null);
const deleting = ref<RecurringOut | null>(null);
const deleteOpen = ref(false);

function pattern(row: RecurringOut): string {
  const parts = [t(`appointment.series.frequency.${row.frequency}`)];
  if ((row.frequency === 'weekly' || row.frequency === 'biweekly') && row.day_of_week !== null) {
    parts.push(t(`appointment.weekday.${row.day_of_week}`));
  }
  parts.push(formatTime(row.time, locale.value));
  return parts.join(' · ');
}

const customerOf = (row: RecurringOut): string => row.customer_name || t('appointment.list.erasedCustomer');

function ends(row: RecurringOut): string {
  if (row.max_occurrences) return t('appointment.series.endsAfter', { n: row.max_occurrences });
  if (row.end_date) return formatShortDate(row.end_date, locale.value);
  return t('appointment.series.noEnd');
}

const columns = computed<DataTableColumn<RecurringOut>[]>(() => [
  // The cell paints the customer; this text names the series for its row actions.
  {
    key: 'customer_name',
    label: t('appointment.series.columns.customer'),
    cell: 'customer',
    sortable: true,
    format: (_, row) => `${customerOf(row)} · ${pattern(row)}`,
  },
  { key: 'service_names', label: t('appointment.series.columns.service'), priority: 4 },
  {
    key: 'staff_name',
    label: t('appointment.series.columns.staff'),
    priority: 5,
    sortable: true,
    format: (_, row) => (row.staff_id ? row.staff_name : t('appointment.series.noStaff')),
  },
  {
    key: 'frequency',
    label: t('appointment.series.columns.pattern'),
    priority: 2,
    format: (_, row) => pattern(row),
    filter: { type: 'select', options: FREQUENCIES.map((value) => ({ value, label: t(`appointment.series.frequency.${value}`) })) },
  },
  {
    key: 'start_date',
    label: t('appointment.series.columns.starts'),
    priority: 7,
    sortable: true,
    format: (_, row) => formatShortDate(row.start_date, locale.value),
  },
  { key: 'end_date', label: t('appointment.series.columns.ends'), format: (_, row) => ends(row), priority: 6 },
  {
    key: 'is_active',
    label: t('appointment.series.columns.active'),
    priority: 3,
    cell: 'active',
    minWidth: '6rem',
    filter: {
      type: 'select',
      options: [
        { value: 'true', label: t('appointment.series.yes') },
        { value: 'false', label: t('appointment.series.no') },
      ],
    },
  },
]);

const actions = computed<DataTableAction<RecurringOut>[]>(() =>
  props.canChange
    ? [
        { id: 'edit', label: t('appointment.series.actions.edit'), icon: 'create-outline', color: 'primary' },
        { id: 'materialize', label: t('appointment.series.actions.materialize'), icon: 'calendar-outline', color: 'success', disabled: (row) => !row.is_active },
        { id: 'delete', label: t('appointment.series.actions.delete'), icon: 'trash-outline', color: 'danger' },
      ]
    : [],
);

async function toggle(row: RecurringOut, active: boolean): Promise<void> {
  rowError.value = null;
  try {
    await (active ? activate : deactivate).run({ id: row.id });
  } catch (error) {
    rowError.value = error as ApiError;
  }
}

async function bookWindow(row: RecurringOut): Promise<void> {
  rowError.value = null;
  said.value = null;
  let total: MaterializeOut | null = null;
  let next: { from_date?: string; to_date?: string } = {};
  try {
    for (let turn = 0; turn < MAX_TURNS; turn += 1) {
      const answer = await materialize.run({ id: row.id, ...next });
      total = total
        ? { ...answer, booked: total.booked + answer.booked, skipped: [...total.skipped, ...answer.skipped] }
        : answer;
      if (!answer.next_from) break;
      next = { from_date: answer.next_from, to_date: answer.to };
    }
  } catch (error) {
    rowError.value = error as ApiError;
  }
  if (total) said.value = describeOutcome(total, t, locale.value);
}

async function onAction({ actionId, row }: { actionId: string; row: RecurringOut }): Promise<void> {
  if (actionId === 'edit') {
    editing.value = row;
    formOpen.value = true;
  }
  if (actionId === 'materialize') await bookWindow(row);
  if (actionId === 'delete') {
    remove.error.value = null;
    deleting.value = row;
    deleteOpen.value = true;
  }
}

async function confirmDelete(): Promise<void> {
  if (!deleting.value) return;
  try {
    await remove.run({ id: deleting.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}

function openNew(): void {
  editing.value = null;
  formOpen.value = true;
}

function onCreated(outcome: MaterializeOut): void {
  said.value = describeOutcome(outcome, t, locale.value);
}

function onUpdated(outcome: RecurringUpdatedOut, change: SeriesChange): void {
  said.value = describeUpdate(outcome, change, t, locale.value);
}
</script>

<template>
  <div class="series-list page-fill">
    <InlineFeedback
      v-if="said"
      tone="info"
      dismissible
      data-testid="appointment-series-outcome"
      :heading="said.summary"
      @dismiss="said = null"
    >
      <ul
        v-if="said.skipped.length"
        class="series-list__skipped"
      >
        <li
          v-for="line in said.skipped"
          :key="line"
        >
          {{ line }}
        </li>
      </ul>
      <p v-if="said.more">
        {{ said.more }}
      </p>
    </InlineFeedback>
    <InlineFeedback
      v-if="rowError"
      tone="danger"
      dismissible
      data-testid="appointment-series-error"
      :heading="$t('appointment.series.toggleError')"
      @dismiss="rowError = null"
    >
      {{ rowError.message }}
    </InlineFeedback>
    <DataTable
      v-model:search="table.search.value"
      testid="appointment-series"
      fill
      searchable
      server-side
      :list-query="{ operation: 'appointment.recurring.list', params: query }"
      :filters="table.filters.value"
      :rows="list.data.value?.rows ?? []"
      :total="list.data.value?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :max-window="table.max"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :actions="actions"
      :search-placeholder="$t('appointment.series.search')"
      :entity-label="{ one: $t('appointment.series.entity.one'), many: $t('appointment.series.entity.many') }"
      :loading="list.status.value === 'loading'"
      :error="list.status.value === 'error' ? $t('appointment.series.loadError') : undefined"
      :addable="canAdd"
      :labels="{ add: $t('appointment.series.add'), loadError: $t('appointment.series.loadError'), retry: $t('appointment.retry') }"
      route-query="series"
      @action="onAction"
      @add="openNew"
      @page-change="table.goToPage"
      @page-size-change="table.setPageSize"
      @load-more="table.loadMore"
      @sort-change="table.setSort"
      @filters-change="table.setFilters"
      @retry="list.refresh()"
    >
      <template #customer="{ row }">
        {{ customerOf(row as RecurringOut) }}
      </template>
      <template #active="{ row }">
        <ion-toggle
          :checked="(row as RecurringOut).is_active"
          :disabled="!canChange"
          :aria-label="$t('appointment.series.columns.active')"
          :data-testid="`appointment-series-toggle-${(row as RecurringOut).id}`"
          @ion-change="toggle(row as RecurringOut, $event.detail.checked)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="appointment-series-empty"
          icon="calendar-outline"
          :heading="table.filtered.value ? $t('appointment.series.noMatches') : $t('appointment.series.empty')"
        />
      </template>
    </DataTable>
    <SeriesFormModal
      v-model:open="formOpen"
      :series="editing"
      :business-today="businessToday"
      :own-staff="ownStaff"
      @outcome="onCreated"
      @updated="onUpdated"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="appointment-series-delete"
      tone="danger"
      :title="t('appointment.series.deleteDialog.title', { name: deleting?.customer_name || t('appointment.list.erasedCustomer') })"
      :message="t('appointment.series.deleteDialog.message')"
      :confirm-label="t('appointment.series.deleteDialog.confirm')"
      :cancel-label="t('appointment.series.deleteDialog.keep')"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </div>
</template>

<style scoped>
/* A `.page-fill` stack (polish.css): in AgendaPage's `fill` layout the series list takes the page's height. */
.series-list {
  gap: 12px;
}
.series-list__skipped {
  margin: 6px 0;
  padding-left: 18px;
}
</style>
