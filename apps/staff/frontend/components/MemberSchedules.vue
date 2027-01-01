<script setup lang="ts">
// The schedules of one member (WORKBOOK «Pantallas · Horarios»; STAFF-F13–F15): the live
// `staff.schedule.list` of that member — Schedule, Default, From, To, Active and Hours (the week at a
// glance) —, the default first. A member has a handful: they come in one page of the server's cap (100)
// and the table pages them itself. Whoever manages schedules adds, edits (a row or «Edit», in a window at an address of
// its own that the table keeps), toggles at once and deletes after confirming; a refused action is said above the table.
import {
  ConfirmDialog,
  type DataTableAction,
  type DataTableColumn,
  DataTable,
  EmptyState,
  InlineFeedback,
  useRecordWindow,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatDate, hoursSummary } from '../lib/format';
import type { ScheduleOut } from '../../../../frontend/generated/operation-types/staff';
import PageNotices, { blockingError } from './PageNotices.vue';
import ScheduleFormModal from './ScheduleFormModal.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{
  memberId: string;
}>();

const session = useSession();
const t = useT();
const locale = useLocale();
const canManage = computed(() => session.can('staff.manage_settings'));

const { data: result, status, pending, error, refresh } = useLive('staff.schedule.list', () => ({ member_id: props.memberId, limit: 100 }));
const blocked = computed(() => blockingError(error.value));
/** Whether the member has a default schedule: a new one is not proposed as «Default» then. */
const hasDefault = computed(() => (result.value?.rows ?? []).some((schedule) => schedule.is_default));

const columns = computed<DataTableColumn<ScheduleOut>[]>(() => [
  { key: 'name', label: t('staff.schedules.columns.name') },
  { key: 'is_default', label: t('staff.schedules.columns.default'), priority: 3, minWidth: '5.5rem', format: (_, row) => (row.is_default ? t('staff.yes') : '—') },
  { key: 'effective_from', label: t('staff.schedules.columns.from'), priority: 4, minWidth: '6.5rem', format: (_, row) => formatDate(row.effective_from, locale.value) },
  { key: 'effective_until', label: t('staff.schedules.columns.to'), priority: 5, minWidth: '6.5rem', format: (_, row) => formatDate(row.effective_until, locale.value) },
  { key: 'is_active', label: t('staff.schedules.columns.active'), priority: 1, minWidth: '4.75rem', format: (_, row) => (row.is_active ? t('staff.yes') : t('staff.no')) },
  { key: 'hours', label: t('staff.schedules.columns.hours'), priority: 2, minWidth: '12rem', sortable: false, cell: 'hours' },
]);
/** The stretches of a schedule's week: each its own box in the cell, which the table puts under the one before when
 *  they do not fit side by side, so the week is read whole, never cut with «…». */
const stretches = (row: ScheduleOut) => hoursSummary(row.days, (weekday) => t(`staff.days.short.${weekday}`), locale.value);

const pageError = ref('');
const busy = ref<string | null>(null);

const actions = computed<DataTableAction<ScheduleOut>[]>(() =>
  canManage.value
    ? [
        { id: 'edit', label: t('staff.schedules.actions.edit'), icon: 'create-outline' },
        { id: 'toggle', label: t('staff.schedules.actions.toggle'), icon: 'sync-outline', loading: (row) => busy.value === row.id },
        { id: 'delete', label: t('staff.schedules.actions.delete'), icon: 'trash-outline', color: 'danger' },
      ]
    : [],
);

const client = useLiveClient();
/** The schedule open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show, create } = useRecordWindow<ScheduleOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('staff.schedule.detail', { id }),
  readError: () => t('staff.schedules.loadError'),
  allowed: () => canManage.value,
});
const deleting = ref<ScheduleOut | null>(null);
const deleteOpen = ref(false);
const activation = useCommand('staff.schedule.set_active');
const removal = useCommand('staff.schedule.delete');

const failed = (failure: unknown): string => (failure instanceof Error ? failure.message : String(failure));

function openForm(schedule: ScheduleOut | null): void {
  pageError.value = '';
  if (schedule) show(schedule);
  else create();
}

async function toggle(row: ScheduleOut): Promise<void> {
  busy.value = row.id;
  try {
    await activation.run({ id: row.id, is_active: !row.is_active });
  } catch (failure) {
    pageError.value = failed(failure);
  } finally {
    busy.value = null;
  }
}

function onAction({ actionId, row }: { actionId: string; row: ScheduleOut }): void {
  if (!canManage.value) return;
  pageError.value = '';
  if (actionId === 'edit') openForm(row);
  else if (actionId === 'toggle') void toggle(row);
  else if (actionId === 'delete') {
    deleting.value = row;
    deleteOpen.value = true;
  }
}

async function remove(): Promise<void> {
  const row = deleting.value;
  if (!row) return;
  try {
    await removal.run({ id: row.id });
  } catch (failure) {
    pageError.value = failed(failure);
  } finally {
    deleteOpen.value = false;
  }
}
</script>

<template>
  <PageNotices
    testid="staff-schedules"
    :status="status"
    :error="error"
  />
  <InlineFeedback
    v-if="pageError"
    tone="danger"
    answers
    data-testid="staff-schedules-error"
  >
    {{ pageError }}
  </InlineFeedback>
  <DataTable
    v-if="!blocked"
    v-model:record="record"
    testid="staff-schedules"
    fill
    :rows="result?.rows ?? []"
    :entity-label="{ one: $t('staff.schedules.entity.one'), many: $t('staff.schedules.entity.many') }"
    :loading="pending"
    :error="readFailed(status, error, result !== undefined) && !blocked ? error?.message : undefined"
    :addable="canManage"
    :row-clickable="canManage"
    :actions="actions"
    :labels="{ add: $t('staff.add'), loadError: $t('staff.schedules.loadError'), retry: $t('staff.live.retry') }"
    :columns="columns"
    route-query
    @action="onAction"
    @row-click="openForm"
    @add="openForm(null)"
    @retry="refresh()"
  >
    <template #hours="{ row }">
      <span
        v-for="(stretch, at) in stretches(row)"
        :key="stretch"
        data-testid="staff-schedules-hours"
      >{{ at ? ' · ' : '' }}{{ stretch }}</span>
    </template>
    <template #empty>
      <EmptyState
        data-testid="staff-schedules-empty"
        icon="time-outline"
        :heading="$t('staff.schedules.empty')"
      />
    </template>
  </DataTable>
  <template v-if="canManage">
    <ScheduleFormModal
      v-model:open="formOpen"
      :member-id="memberId"
      :schedule="editing"
      :propose-default="!hasDefault"
      :copy-link="!!editing"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="staff-schedule-delete"
      tone="danger"
      confirm-icon="ion:trash-outline"
      :title="$t('staff.schedules.delete.title')"
      :message="$t('staff.schedules.delete.message', { name: deleting?.name ?? '' })"
      :confirm-label="$t('staff.schedules.delete.confirm')"
      :pending="removal.pending.value"
      @confirm="remove"
    />
  </template>
</template>
