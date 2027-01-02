<script setup lang="ts">
// Reports (REPORTS-F07): the saved reports in a server-side table, the most recently changed first, searched by title.
// A row opens its notebook; Rename, Duplicate and Delete are its actions for whoever manages; «+» opens a new, empty one.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  EmptyState,
  InlineFeedback,
  tablePaging,
  useConfirm,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import NameModal from '../../../../base/frontend/components/NameModal.vue';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useAttempted } from '../../../../base/frontend/lib/attempted';
import { actionFailed } from '../lib/action-failed';
import type { ReportListIn, ReportRowOut } from '../../../../frontend/generated/operation-types/reports';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const t = useT();
const locale = useLocale();
const router = useRouter();
const session = useSession();
const client = useLiveClient();
const { confirm } = useConfirm();
const canManage = computed(() => session.can('reports.manage'));
const list = useServerTable<NonNullable<ReportListIn['sort']>>({ operation: 'reports.report.list', sort: '-updated_at' });
const paging = tablePaging(list);
const { data, status, pending: listPending, error, refresh } = useLiveList('reports.report.list', () => list.query.value, () => list.windows.value);
const renaming = shallowRef<ReportRowOut | null>(null);
const renameOpen = shallowRef(false);
const renameTitle = shallowRef('');
const mayCloseRename = useUnsavedFormOnOpen('report-rename-modal', renameTitle, renameOpen);
const pending = shallowRef(false);
const duplicating = useAttempted('reports.report.duplicate', 'report-copy', () => t('reports.duplicate.unknown'));
const inactive = computed(() => error.value?.code === 'app_inactive');
const forbidden = computed(() => error.value?.code === 'permission_denied');

async function run(action: () => Promise<void>): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    await action();
  } catch (failure) {
    toastError(actionFailed(t, failure));
  } finally {
    pending.value = false;
  }
}

// A new report starts empty: the data comes with each question, and only «Analyze» on a list brings some from the start.
async function newReport(): Promise<void> {
  await run(async () => {
    const created = await client.api.call('reports.report.create', {});
    await router.push(`/reports/reports/${created.id}`);
  });
}

function beginRename(report: ReportRowOut): void {
  renaming.value = report;
  renameTitle.value = report.title;
  renameOpen.value = true;
}

async function rename(): Promise<void> {
  const report = renaming.value;
  if (!report || !renameTitle.value.trim()) return;
  await run(async () => {
    await client.api.call('reports.report.rename', { id: report.id, title: renameTitle.value.trim() });
    renameOpen.value = false;
    toastSuccess(t('reports.rename.done'));
  });
}

async function duplicate(report: ReportRowOut): Promise<void> {
  await run(async () => {
    await duplicating.run({ id: report.id }, report.id);
    toastSuccess(t('reports.duplicate.done'));
  });
}

async function remove(report: ReportRowOut): Promise<void> {
  const accepted = await confirm({
    title: t('reports.delete.title', { title: report.title }),
    message: t('reports.delete.message'),
    tone: 'danger',
    confirmLabel: t('reports.delete.confirm'),
  });
  if (!accepted) return;
  await run(async () => {
    await client.api.call('reports.report.delete', { id: report.id });
    toastSuccess(t('reports.delete.done'));
  });
}

const open = (report: ReportRowOut) => router.push(`/reports/reports/${report.id}`);
const zone = useBusinessZone();
const moment = (value: string) => formatMoment(value, locale.value, { timeZone: zone.value })?.text ?? '';

const columns = computed<DataTableColumn<ReportRowOut>[]>(() => [
  { key: 'title', label: t('reports.list.columns.title'), sortable: true },
  { key: 'updated_at', label: t('reports.list.columns.changed'), sortable: true, priority: 1, format: (_, row) => moment(row.updated_at) },
  { key: 'saved_by', label: t('reports.list.columns.savedBy'), priority: 2 },
  { key: 'blocks', label: t('reports.list.columns.blocks'), priority: 3, align: 'right' },
  {
    key: 'calculated_at',
    label: t('reports.list.columns.calculated'),
    priority: 4,
    format: (_, row) => (row.calculated_at ? moment(row.calculated_at) : t('reports.list.neverCalculated')),
    exportOptions: [{ value: '', label: t('reports.list.neverCalculated') }],
  },
]);

const actions = computed<DataTableAction<ReportRowOut>[]>(() =>
  canManage.value
    ? [
        { id: 'rename', label: t('reports.list.rename'), icon: 'create-outline' },
        { id: 'duplicate', label: t('reports.list.duplicate'), icon: 'copy-outline' },
        { id: 'delete', label: t('reports.list.delete'), icon: 'trash-outline', color: 'danger' },
      ]
    : [],
);

function onAction({ actionId, row }: { actionId: string; row: ReportRowOut }): void {
  if (actionId === 'rename') beginRename(row);
  if (actionId === 'duplicate') void duplicate(row);
  if (actionId === 'delete') void remove(row);
}
</script>

<template>
  <AppPage
    :title="$t('reports.title')"
    content-layout="fill"
  >
    <InlineFeedback
      v-if="inactive || forbidden"
      tone="warning"
      :heading="inactive ? $t('reports.appInactive') : $t('reports.noPermission')"
      data-testid="reports-inactive"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="list.search.value"
      testid="reports-list"
      fill
      server-side
      :table="list"
      searchable
      hide-toolbar-when-empty
      row-clickable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      v-bind="paging"
      :search-placeholder="$t('reports.search')"
      :entity-label="{ one: $t('reports.list.entity.one'), many: $t('reports.list.entity.many') }"
      :loading="listPending"
      :error="readFailed(status, error, data !== undefined) ? error?.message || $t('reports.loadError') : undefined"
      :addable="canManage"
      :actions="actions"
      :labels="{ add: $t('reports.new'), loadError: $t('reports.loadError'), retry: $t('reports.retry') }"
      :columns="columns"
      route-query
      @row-click="open"
      @add="newReport"
      @action="onAction"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          icon="ion:trending-up-outline"
          :heading="list.filtered.value ? $t('reports.noResults') : $t('reports.empty')"
          :message="list.filtered.value ? $t('reports.noResultsMessage') : $t('reports.emptyAction')"
          data-testid="reports-empty"
        >
          <template
            v-if="canManage && !list.filtered.value"
            #action
          >
            <ion-button
              data-testid="reports-empty-new"
              @click="newReport"
            >
              {{ $t('reports.new') }}
            </ion-button>
          </template>
        </EmptyState>
      </template>
    </DataTable>
    <NameModal
      v-model:open="renameOpen"
      v-model:name="renameTitle"
      :title="$t('reports.rename.title')"
      :submit-label="$t('reports.rename.submit')"
      :label="$t('reports.rename.label')"
      :maxlength="120"
      :pending="pending"
      testid="report-rename-modal"
      field-testid="report-rename-input"
      :can-dismiss="mayCloseRename"
      @submit="rename"
    />
  </AppPage>
</template>
