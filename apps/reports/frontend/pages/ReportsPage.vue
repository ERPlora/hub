<script setup lang="ts">
// Reports (REPORTS-F07): the saved reports in a server-side table, the most recently changed first, searched by title.
// A row opens its notebook; Rename, Duplicate and Delete are its actions for whoever manages; «+» starts a new one.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  EmptyState,
  FormModal,
  InlineFeedback,
  useConfirm,
} from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonInput } from '@ionic/vue';
import { computed, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { PAGE_MAX, usePageWindow } from '../../../../base/frontend/lib/page-window';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { ReportRowOut, ReportSort, SourceInfoOut, SourceIn } from '../operations';
import SourcePicker from '../components/SourcePicker.vue';

const t = useT();
const locale = useLocale();
const router = useRouter();
const session = useSession();
const client = useLiveClient();
const { confirm } = useConfirm();
const canManage = computed(() => session.can('reports.manage'));
const list = usePageWindow();
const text = ref('');
/** `v-model:search` of the table: a new search starts from the first page. */
const search = computed({
  get: () => text.value,
  set: (value: string) => {
    text.value = value;
    list.goToPage(0);
  },
});
const sort = ref('updated_at');
const dir = ref<'asc' | 'desc'>('desc');
function setSort(next: { sort: string; dir: 'asc' | 'desc' }): void {
  sort.value = next.sort;
  dir.value = next.dir;
  list.goToPage(0);
}
/** What the list is asked for, without its page: also the query the table's «Download» reads. */
const query = computed(() => ({
  ...(text.value.trim() ? { search: text.value.trim() } : {}),
  sort: (dir.value === 'desc' ? `-${sort.value}` : sort.value) as ReportSort,
}));
const { data, status, error, refresh } = useLive('reports.report.list', () => ({ ...query.value, ...list.window.value }));
stepBackWhenEmptied(data, list.pageSize, list.goToPage);
const sources = shallowRef<SourceInfoOut[]>([]);
const pickerOpen = shallowRef(false);
const renaming = shallowRef<ReportRowOut | null>(null);
const renameOpen = shallowRef(false);
const renameTitle = shallowRef('');
const pending = shallowRef(false);
const filtered = computed(() => text.value.trim() !== '');
const inactive = computed(() => error.value?.code === 'app_inactive');
const forbidden = computed(() => error.value?.code === 'permission_denied');

function reason(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}

async function run(action: () => Promise<void>): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    await action();
  } catch (failure) {
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  } finally {
    pending.value = false;
  }
}

async function newReport(): Promise<void> {
  pickerOpen.value = true;
  try {
    sources.value = (await client.api.call('reports.source.list', {})).sources;
  } catch (failure) {
    pickerOpen.value = false;
    toastError(t('reports.actionFailed', { reason: reason(failure) }));
  }
}

async function create(source: SourceIn): Promise<void> {
  await run(async () => {
    const created = await client.api.call('reports.report.create', { sources: [source] });
    pickerOpen.value = false;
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
    await client.api.call('reports.report.duplicate', { id: report.id });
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
const moment = (value: string) => formatMoment(value, locale.value)?.text ?? '';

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
      v-model:search="search"
      testid="reports-list"
      fill
      server-side
      :list-query="{ operation: 'reports.report.list', params: query }"
      searchable
      hide-toolbar-when-empty
      row-clickable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      :page="list.page.value"
      :page-size="list.pageSize.value"
      :max-window="PAGE_MAX"
      :sort="sort"
      :sort-dir="dir"
      :search-placeholder="$t('reports.search')"
      :entity-label="{ one: $t('reports.list.entity.one'), many: $t('reports.list.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' ? error?.message || $t('reports.loadError') : undefined"
      :addable="canManage"
      :actions="actions"
      :labels="{ add: $t('reports.new'), loadError: $t('reports.loadError'), retry: $t('reports.retry') }"
      :columns="columns"
      route-query
      @page-change="list.goToPage"
      @load-more="list.loadMore"
      @page-size-change="list.setPageSize"
      @sort-change="setSort"
      @row-click="open"
      @add="newReport"
      @action="onAction"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          icon="ion:trending-up-outline"
          :heading="filtered ? $t('reports.noResults') : $t('reports.empty')"
          :message="filtered ? $t('reports.noResultsMessage') : $t('reports.emptyAction')"
          data-testid="reports-empty"
        >
          <template
            v-if="canManage && !filtered"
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
    <SourcePicker
      v-model:open="pickerOpen"
      :sources="sources"
      :pending="pending"
      @submit="create"
    />
    <FormModal
      v-model:open="renameOpen"
      :title="$t('reports.rename.title')"
      :submit-label="$t('reports.rename.submit')"
      :submit-disabled="!renameTitle.trim()"
      :pending="pending"
      testid="report-rename-modal"
      @submit="rename"
    >
      <ion-input
        v-model="renameTitle"
        mode="md"
        fill="outline"
        data-testid="report-rename-input"
        :label="$t('reports.rename.label')"
        :maxlength="120"
      />
    </FormModal>
  </AppPage>
</template>
