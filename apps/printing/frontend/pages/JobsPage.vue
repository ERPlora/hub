<script setup lang="ts">
// Printing → Queue (WORKBOOK «Pantallas · Cola»; the old screen's queue list): «Print queue», the live
// `printing.job.list` newest first in a server-side DataTable — Document («Receipt T-000123»), Role,
// Printer, Status, Attempts, Asked on and Detail (the last error, no answer, who sent it again or cancelled
// it and why) —, «Search document…», a filter per column (status, role, printer), 50 a page.
// Whoever manages the queue (PRINTING-F14) sees «Try again» on a failed, unknown or unanswered job and «Cancel» on a
// queued, failed, unknown or unanswered one; nothing is ever deleted. While a job nobody knows came out is listed, a
// notice above the list says what to do with it. Every change comes back through the stream.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  formatDateTime,
  InlineFeedback,
  StatusPill,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref, shallowRef } from 'vue';

import CancelJobModal from '../components/CancelJobModal.vue';
import { useNow } from '../composables/useNow';
import { useLocale, useT } from '../composables/useT';
import { JOB_TONE, jobDetail, jobFlags, jobTitle } from '../lib/format';
import { refusal } from '../lib/refusal';
import type { JobListIn, JobOut, PrinterOut } from '../../../../frontend/generated/operation-types/printing';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('printing');

const STATUSES: readonly JobOut['status'][] = ['pending', 'sent', 'done', 'failed', 'unknown', 'cancelled'];
const USAGES: readonly PrinterOut['usage'][] = ['receipt', 'kitchen', 'bar', 'label'];

const session = useSession();
const canManage = computed(() => session.can('printing.manage_jobs'));
const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
/** A sent job past its lease turns «no answer» by the clock, without another result. */
const now = useNow();

const filters = ref<DataTableFilters>({});
/** The table's filters as the list takes them. */
const query = computed<Partial<JobListIn>>(() => {
  const f = filters.value;
  return {
    ...(f.status ? { status: f.status as JobOut['status'] } : {}),
    ...(f.usage ? { usage: f.usage as PrinterOut['usage'] } : {}),
    ...(f.printer_id ? { printer_id: f.printer_id } : {}),
  };
});
const table = useServerTable({
  operation: 'printing.job.list',
  sort: '-created_at',
  sortForm: 'split',
  maxSearch: 64,
  filters: () => query.value,
  narrowed: () => Object.keys(filters.value).length > 0,
});
const { data: result, status, pending, error, refresh } = useLiveList('printing.job.list', () => table.query.value as JobListIn, () => table.windows.value);
const printers = useLive('printing.printer.list', { limit: 100 });
const retry = useCommand('printing.job.retry');

/** A job on screen nobody knows came out: the notice above the list says what to do with it. */
const unknownListed = computed(() => (result.value?.rows ?? []).some((row) => row.status === 'unknown'));

const blocked = computed(() => (error.value?.code === 'app_inactive' || error.value?.code === 'permission_denied' ? error.value.code : null));
const tableError = computed(() => (readFailed(status.value, error.value, result.value !== undefined) && !blocked.value ? t('printing.jobs.loadError') : undefined));

const columns = computed<DataTableColumn<JobOut>[]>(() => [
  { key: 'document', label: t('printing.jobs.columns.document'), exportKey: 'label', format: (_, row) => jobTitle(row, t, { locale: locale.value, timeZone: zone.value }) },
  {
    key: 'usage',
    label: t('printing.jobs.columns.usage'),
    sortable: true,
    priority: 5,
    format: (_, row) => t(`printing.usage.${row.usage}`),
    filter: { type: 'select', options: USAGES.map((value) => ({ value, label: t(`printing.usage.${value}`) })) },
  },
  {
    key: 'printer_id',
    label: t('printing.jobs.columns.printer'),
    priority: 4,
    exportKey: 'printer_name',
    exportOptions: [{ value: '', label: t('printing.jobs.noPrinter') }],
    format: (_, row) => row.printer_name ?? t('printing.jobs.noPrinter'),
    filter: { type: 'select', options: (printers.data.value?.rows ?? []).map((p) => ({ value: p.id, label: p.name })) },
  },
  {
    key: 'status',
    label: t('printing.jobs.columns.status'),
    sortable: true,
    priority: 2,
    cell: 'status',
    format: (_, row) => t(`printing.status.${row.status}`),
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`printing.status.${value}`) })) },
  },
  { key: 'attempts', label: t('printing.jobs.columns.attempts'), sortable: true, priority: 6, align: 'right' },
  { key: 'created_at', label: t('printing.jobs.columns.created'), sortable: true, priority: 3, format: (_, row) => formatDateTime(row.created_at, locale.value, { timeZone: zone.value }) },
  { key: 'detail', label: t('printing.jobs.columns.detail'), priority: 7, format: (_, row) => jobDetail(row, t, now.value) },
]);

const retrying = shallowRef<string | null>(null);
const actions = computed<DataTableAction<JobOut>[]>(() =>
  canManage.value
    ? [
        {
          id: 'retry',
          label: t('printing.jobs.actions.retry'),
          icon: 'refresh-outline',
          showLabel: true,
          hidden: (row) => !jobFlags(row, now.value).retryable,
          loading: (row) => retrying.value === row.id,
        },
        {
          id: 'cancel',
          label: t('printing.jobs.actions.cancel'),
          icon: 'close-circle-outline',
          color: 'danger',
          hidden: (row) => !jobFlags(row, now.value).cancellable,
        },
      ]
    : [],
);

const cancelling = shallowRef(false);
const target = shallowRef<JobOut | null>(null);

async function sendBack(row: JobOut): Promise<void> {
  retrying.value = row.id;
  try {
    await retry.run({ job_id: row.id });
    toastSuccess(t('printing.jobs.retried'));
  } catch {
    toastError(refusal(retry.error.value, t('printing.jobs.retryFailed'))?.message ?? t('printing.jobs.retryFailed'));
  } finally {
    retrying.value = null;
  }
}

function onAction({ actionId, row }: { actionId: string; row: JobOut }): void {
  if (!canManage.value) return;
  const flags = jobFlags(row, now.value);
  if (actionId === 'retry' && flags.retryable && !retrying.value) void sendBack(row);
  else if (actionId === 'cancel' && flags.cancellable) {
    target.value = row;
    cancelling.value = true;
  }
}
</script>

<template>
  <AppPage
    :title="$t('printing.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('printing.tabs.label')"
  >
    <h2
      class="printing-jobs__heading"
      data-testid="printing-jobs-heading"
    >
      {{ $t('printing.jobs.heading') }}
    </h2>
    <InlineFeedback
      v-if="unknownListed && !blocked"
      tone="warning"
      class="printing-jobs__hint"
      data-testid="printing-jobs-unknown-hint"
    >
      {{ $t('printing.jobs.unknownHint') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="blocked"
      tone="warning"
      :data-testid="blocked === 'app_inactive' ? 'printing-jobs-inactive' : 'printing-jobs-forbidden'"
      :heading="blocked === 'app_inactive' ? $t('printing.live.appInactive') : $t('printing.live.noPermission')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="printing-jobs"
      fill
      server-side
      :table="table"
      searchable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :page-size-chooser="false"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('printing.jobs.entity.one'), many: $t('printing.jobs.entity.many') }"
      :loading="pending"
      :error="tableError"
      :actions="actions"
      :max-inline-actions="2"
      :search-placeholder="$t('printing.jobs.search')"
      :labels="{ loading: $t('printing.jobs.loading'), loadError: $t('printing.jobs.loadError'), retry: $t('printing.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @sort-change="table.setSort"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <span :data-testid="`printing-jobs-status-${row.id}`">
          <StatusPill
            size="sm"
            :tone="JOB_TONE[row.status as JobOut['status']]"
            :busy="row.status === 'sent' && !jobFlags(row as JobOut, now).stale"
            :label="t(`printing.status.${row.status}`)"
          />
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="printing-jobs-empty"
          icon="file-tray-outline"
          :heading="table.filtered.value ? $t('printing.jobs.noMatches') : $t('printing.jobs.empty')"
        />
      </template>
    </DataTable>

    <CancelJobModal
      v-if="canManage"
      v-model:open="cancelling"
      :job="target"
    />
  </AppPage>
</template>

<style scoped>
.printing-jobs__heading {
  margin: 0 0 8px;
  padding-inline: 0.25rem;
  font-size: 1.05rem;
  font-weight: 600;
}
.printing-jobs__hint {
  margin-bottom: 8px;
}
</style>
