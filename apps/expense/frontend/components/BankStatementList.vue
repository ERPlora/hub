<script setup lang="ts">
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  EmptyState,
  StatusPill,
  type StatusPillTone,
  useConfirm,
} from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useServerPage } from '../../../../base/frontend/lib/server-page';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { BankStatement, StatementSort, StatementStatus } from '../operations/bank';

const emit = defineEmits<{ open: [id: string] }>();
const PILL: Record<StatementStatus, { label: string; tone: StatusPillTone }> = {
  reading: { label: 'reading', tone: 'info' },
  read: { label: 'read', tone: 'success' },
  not_read: { label: 'notRead', tone: 'danger' },
};
const { t, locale } = useBaseI18n();
const session = useSession();
const { confirm } = useConfirm();
const canManage = computed(() => session.can('expense.manage_bank'));
const table = useServerPage<StatementSort>({ sort: 'created_at', dir: 'desc' });
const listParams = computed(() => ({ sort: table.sort.value, dir: table.dir.value }));
const { data, status, error, refresh } = useLive('expense.statement.list', () => ({ ...listParams.value, ...table.window.value }));
stepBackWhenEmptied(data, table.pageSize, table.goToPage);
const remove = useCommand('expense.statement.delete');

const columns = computed<DataTableColumn<BankStatement>[]>(() => [
  { key: 'file_name', label: t('expense.bank.name'), identity: { icon: () => 'ion:document-text-outline' }, sortable: true },
  { key: 'created_at', label: t('expense.bank.uploaded'), cell: 'uploaded', priority: 4, minWidth: '4.5rem', sortable: true },
  { key: 'period_from', label: t('expense.bank.period'), cell: 'period', priority: 2, minWidth: '9rem', sortable: true },
  { key: 'charges_read', label: t('expense.bank.chargesRead'), align: 'right', priority: 3, minWidth: '4rem', sortable: true },
  {
    key: 'status', label: t('expense.bank.status'), cell: 'status', priority: 1, minWidth: '7rem',
    exportOptions: (Object.keys(PILL) as StatementStatus[]).map((value) => ({ value, label: t(`expense.bank.${PILL[value].label}`) })),
  },
]);
const actions = computed<DataTableAction<BankStatement>[]>(() => (canManage.value
  ? [{ id: 'delete', label: t('expense.bank.delete'), icon: 'ion:trash-outline', color: 'danger', loading: () => remove.pending.value }]
  : []));

async function act(event: DataTableActionEvent<BankStatement>): Promise<void> {
  const sure = await confirm({
    title: t('expense.bank.deleteTitle'),
    message: t('expense.bank.deleteMessage'),
    confirmLabel: t('expense.bank.delete'),
    tone: 'danger',
  });
  if (!sure) return;
  try {
    await remove.run({ id: event.row.id });
    toastSuccess(t('expense.bank.deleted'));
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  }
}
</script>

<template>
  <section data-testid="expense-bank-statements">
    <DataTable
      testid="expense-bank-statements-table"
      server-side
      :list-query="{ operation: 'expense.statement.list', params: listParams }"
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :max-window="table.max"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :actions="actions"
      row-clickable
      :loading="!data && status === 'loading'"
      :error="status === 'error' ? error?.message : undefined"
      :labels="{ loadError: $t('expense.bank.statementsError'), retry: $t('expense.live.retry') }"
      route-query="statements"
      @page-change="table.goToPage"
      @page-size-change="table.setPageSize"
      @load-more="table.loadMore"
      @sort-change="table.setSort"
      @row-click="emit('open', $event.id)"
      @action="act"
      @retry="refresh()"
    >
      <template #toolbar>
        <slot name="toolbar" />
      </template>
      <template #uploaded="{ row }">
        {{ formatDate(row.created_at.slice(0, 10), locale) }}
      </template>
      <template #period="{ row }">
        {{ row.period_from ? `${formatDate(row.period_from, locale)} – ${formatDate(row.period_to, locale)}` : '—' }}
      </template>
      <template #status="{ row }">
        <span class="bank-statements__status">
          <StatusPill
            :label="$t(`expense.bank.${PILL[row.status as StatementStatus].label}`)"
            :tone="PILL[row.status as StatementStatus].tone"
            :busy="row.status === 'reading'"
          />
          <small v-if="row.status === 'not_read'">{{ $t(`expense.bank.failures.${row.reading_failure || 'unreadable'}`) }}</small>
        </span>
      </template>
      <template #empty>
        <EmptyState
          icon="ion:document-text-outline"
          :heading="$t('expense.bank.noStatements')"
        />
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.bank-statements__status {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bank-statements__status small {
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
</style>
