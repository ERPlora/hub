<script setup lang="ts">
// «Your automations» (WORKBOOK FLOW-F02, F03, F06, F07; `flow.flow.list`, live): the business's
// automations in the Hub's server-side DataTable. Each row says its name and when it starts in words,
// how its last run ended, and Active/Paused with its switch (saved at once). Search, «Order», and
// «Showing» and «Starts with» behind the table's filters button query the server again, with the count
// «Showing N of M». Several chosen are turned on or paused, one after another. A row is copied (paused,
// with no permission) or deleted (asked first); tapping it opens the editor. A refusal is said above the list.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  EmptyState,
  InlineFeedback,
  StatusPill,
  useConfirm,
} from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { toastInfo, toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import { useFirstAnswer } from '../composables/useFirstAnswer';
import { useLiveList } from '../composables/useLiveList';
import { usePhrasing } from '../composables/usePhrasing';
import { wording } from '../lib/refusal';
import { useServerTable } from '../composables/useServerTable';
import { describeTrigger, runStatusPill, statePill } from '../lib/phrasing';
import type { CatalogOut } from '../operations/catalog';
import type { TriggerKind } from '../operations/fields';
import type { FlowListIn, FlowOut, FlowState } from '../operations/flows';

defineProps<{ catalog: CatalogOut | null; /** Automations of the business, unfiltered. */ allTotal: number }>();
const emit = defineEmits<{ open: [flow: FlowOut]; ready: [] }>();
const phrasing = usePhrasing();
const { confirm } = useConfirm();

type Order = 'updated' | 'name';
const table = useServerTable({ sort: '-updated_at' });
const filters = ref<DataTableFilters>({});
const order = ref<Order>('updated');
watch(order, (now) => table.setSort(now === 'name' ? { sort: 'name', dir: 'asc' } : { sort: 'updated_at', dir: 'desc' }));

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

const TRIGGER_KINDS = { event: 'triggerEvent', schedule: 'triggerSchedule', at: 'triggerAt', manual: 'triggerManual' } as const;
const filterFields = computed<DataTableFilterField[]>(() => {
  const t = phrasing.value.t;
  return [
    {
      key: 'state',
      label: t('flow.list.filterState'),
      type: 'select',
      options: [
        { value: 'active', label: t('flow.list.stateActive') },
        { value: 'paused', label: t('flow.list.statePaused') },
      ],
    },
    {
      key: 'trigger_kind',
      label: t('flow.list.filterTrigger'),
      type: 'select',
      options: Object.entries(TRIGGER_KINDS).map(([value, key]) => ({ value, label: t(`flow.list.${key}`) })),
    },
  ];
});

const query = computed<Omit<FlowListIn, 'limit' | 'offset'>>(() => ({
  ...table.query.value,
  sort: table.query.value.sort as FlowListIn['sort'],
  ...(filters.value.state ? { enabled: filters.value.state === 'active' } : {}),
  ...(filters.value.trigger_kind ? { trigger_kind: filters.value.trigger_kind as TriggerKind } : {}),
}));
const { data: result, status, error: listError, refresh } = useLiveList('flow.flow.list', () => query.value, () => table.windows.value);
table.followResult(result);
// Its first page (or failure) is painted: the page opens a linked card of the gallery below only then.
useFirstAnswer({ data: result, error: listError }, () => emit('ready'));

const selected = ref<string[]>([]);
const error = shallowRef<ApiError | null>(null);
const switching = useCommand('flow.flow.set_enabled');
const duplicating = useCommand('flow.flow.duplicate');
/** The automation being copied: its button waits with a spinner, and a second tap on any copy is ignored. */
const copying = ref('');
const deleting = useCommand('flow.flow.delete');

async function attempt(work: () => Promise<void>): Promise<void> {
  error.value = null;
  try {
    await work();
  } catch (failure) {
    error.value = failure as ApiError;
  }
}

async function setEnabled(flow: Pick<FlowOut, 'id'>, enabled: boolean): Promise<void> {
  const saved = await switching.run({ id: flow.id, enabled });
  if (saved.enabled && saved.missing_grants.length) toastInfo(phrasing.value.t('flow.list.enabledMissing'));
}

function toggle(flow: FlowOut, enabled: boolean): void {
  if (enabled !== flow.enabled) void attempt(() => setEnabled(flow, enabled));
}

async function bulk(enabled: boolean): Promise<void> {
  const ids = [...selected.value];
  // Let go first: a second press on a bar that is still there would repeat the whole thing.
  selected.value = [];
  await attempt(async () => {
    for (const id of ids) await setEnabled({ id }, enabled);
  });
}

async function onAction({ actionId, row }: { actionId: string; row: FlowOut }): Promise<void> {
  const t = phrasing.value.t;
  if (actionId === 'duplicate') {
    if (copying.value) return;
    copying.value = row.id;
    await attempt(async () => {
      await duplicating.run({ id: row.id });
      toastSuccess(t('flow.list.copied'));
    });
    copying.value = '';
    return;
  }
  const yes = await confirm({
    title: t('flow.list.deleteTitle', { name: row.name }),
    message: t('flow.list.deleteMessage'),
    tone: 'danger',
    confirmLabel: t('flow.list.deleteYes'),
    cancelLabel: t('flow.list.deleteNo'),
  });
  if (!yes) return;
  await attempt(async () => {
    await deleting.run({ id: row.id });
    toastSuccess(t('flow.list.deleted'));
  });
}

function clearFilters(): void {
  onFilters({});
  table.search.value = '';
}

function when(iso: string): string {
  return new Intl.DateTimeFormat(phrasing.value.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

const STATES: readonly FlowState[] = ['active', 'paused', 'unfinished'];
const columns = computed<DataTableColumn<FlowOut>[]>(() => [
  { key: 'name', label: phrasing.value.t('flow.list.columns.name'), cell: 'name', minWidth: '12rem' },
  {
    key: 'last_run',
    exportKey: 'last_run.started_at',
    exportOptions: [{ value: '', label: phrasing.value.t('flow.list.neverRan') }],
    label: phrasing.value.t('flow.list.columns.lastRun'),
    cell: 'lastRun',
    priority: 3,
  },
  {
    key: 'enabled',
    label: phrasing.value.t('flow.list.columns.state'),
    cell: 'state',
    priority: 2,
    minWidth: '11rem',
    // The state of its pill, from the row: on without every permission it asks for is «Unfinished», never «Active».
    exportKey: 'state',
    exportOptions: STATES.map((value) => ({ value, label: phrasing.value.t(`flow.${value}`) })),
  },
]);

const actions = computed<DataTableAction<FlowOut>[]>(() => [
  { id: 'duplicate', label: phrasing.value.t('flow.list.duplicate'), icon: 'ion:copy-outline', loading: (row) => row.id === copying.value },
  { id: 'delete', label: phrasing.value.t('flow.list.delete'), icon: 'ion:trash-outline', color: 'danger' },
]);

const tableError = computed(() => (status.value === 'error' && listError.value ? wording(listError.value, phrasing.value.t('flow.errors.read')) : undefined));
</script>

<template>
  <section
    class="flow-list"
    data-testid="flow-list-section"
  >
    <h2 class="flow-section">
      {{ $t('flow.list.heading') }}
    </h2>
    <span
      class="flow-list__count"
      data-testid="flow-list-count"
    >{{ $t('flow.list.count', { shown: result?.total ?? 0, total: allTotal }) }}</span>
    <InlineFeedback
      v-if="error"
      tone="danger"
      data-testid="flow-list-error"
    >
      {{ wording(error, $t('flow.errors.action')) }}
    </InlineFeedback>
    <DataTable
      v-model:search="table.search.value"
      v-model:selected="selected"
      testid="flow-list"
      :list-query="{ operation: 'flow.flow.list', params: query }"
      server-side
      searchable
      selectable
      row-clickable
      row-key="id"
      :column-picker="false"
      :filters="filters"
      :filter-fields="filterFields"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :entity-label="{ one: $t('flow.list.entity.one'), many: $t('flow.list.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :search-placeholder="$t('flow.list.search')"
      :labels="{ loadError: $t('flow.list.loadError'), retry: $t('flow.live.retry') }"
      :columns="columns"
      :actions="actions"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @row-click="emit('open', $event)"
      @action="onAction"
      @retry="refresh()"
      @filters-change="onFilters"
    >
      <template #filters>
        <IonSelect
          data-testid="flow-list-sort"
          :value="order"
          :aria-label="$t('flow.list.sortLabel')"
          interface="popover"
          @ion-change="order = $event.detail.value"
        >
          <IonSelectOption value="updated">
            {{ $t('flow.list.sortUpdated') }}
          </IonSelectOption>
          <IonSelectOption value="name">
            {{ $t('flow.list.sortName') }}
          </IonSelectOption>
        </IonSelect>
      </template>
      <template #toolbar>
        <div
          v-if="selected.length"
          class="flow-list__bulk"
        >
          <IonButton
            size="small"
            fill="outline"
            mode="md"
            data-testid="flow-list-bulk-enable"
            @click="bulk(true)"
          >
            {{ $t('flow.list.bulkEnable', selected.length) }}
          </IonButton>
          <IonButton
            size="small"
            fill="outline"
            mode="md"
            data-testid="flow-list-bulk-pause"
            @click="bulk(false)"
          >
            {{ $t('flow.list.bulkPause', selected.length) }}
          </IonButton>
        </div>
      </template>
      <template #name="{ row }">
        <span class="flow-list__name">
          <strong :title="row.name">{{ row.name }}</strong>
          <span
            class="flow-list__when"
            :title="describeTrigger(row.trigger, catalog, phrasing)"
          >{{ describeTrigger(row.trigger, catalog, phrasing) }}</span>
        </span>
      </template>
      <template #lastRun="{ row }">
        <span
          v-if="row.last_run"
          class="flow-list__run"
        >
          <StatusPill
            size="sm"
            v-bind="runStatusPill(row.last_run.status, phrasing)"
          />
          <span class="flow-list__when">{{ when(row.last_run.started_at) }}</span>
        </span>
        <span
          v-else
          class="flow-list__when"
        >{{ $t('flow.list.neverRan') }}</span>
      </template>
      <template #state="{ row }">
        <span
          class="flow-list__state"
          @click.stop
        >
          <StatusPill v-bind="statePill(row, phrasing)" />
          <IonToggle
            :checked="row.enabled"
            :aria-label="$t('flow.list.enable', { name: row.name })"
            :data-testid="`flow-list-toggle-${row.id}`"
            @ion-change="toggle(row, $event.detail.checked)"
          />
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="flow-list-nomatch"
          icon="search-outline"
          :heading="$t('flow.list.noMatch')"
        >
          <template #action>
            <IonButton
              size="small"
              fill="outline"
              mode="md"
              data-testid="flow-list-clear"
              @click="clearFilters"
            >
              {{ $t('flow.list.clear') }}
            </IonButton>
          </template>
        </EmptyState>
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.flow-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.flow-section {
  margin: 0.5rem 0 0;
  font-size: 1.05rem;
  font-weight: 600;
}
.flow-list__count,
.flow-list__when {
  font-size: 0.82rem;
  color: var(--ep-muted, var(--ion-color-medium));
}
.flow-list__bulk {
  display: flex;
  gap: 0.4rem;
}
.flow-list__name,
.flow-list__run {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}
/* FLOW-F02 - The table's cell keeps its span on one line with «…», but not the lines stacked inside it: the name ran
   on to the edge and was cut mid-word. Each line ends in «…» itself; its one line comes from the cell, so on a card,
   which wraps, the «Name» is still read whole. */
.flow-list__name > * {
  overflow: hidden;
  text-overflow: ellipsis;
}
.flow-list__state {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}
</style>
