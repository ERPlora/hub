<script setup lang="ts">
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  EmptyState,
  StatusPill,
  type StatusPillTone,
  tablePaging,
  useConfirm,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { StatementListIn, StatementOut } from '../../../../frontend/generated/operation-types/expense';
import { readFailure } from '../../../../base/frontend/lib/live-read';

/** Why a statement was not read. */
const STATEMENT_FAILURES: readonly Exclude<StatementOut['reading_failure'], ''>[] = [
  'quota',
  'unsupported',
  'too_large',
  'unreadable',
  'unavailable',
  'cut',
  'empty',
];

const emit = defineEmits<{ open: [id: string]; files: [files: File[]] }>();
const PILL: Record<StatementOut['status'], { label: string; tone: StatusPillTone }> = {
  reading: { label: 'reading', tone: 'info' },
  read: { label: 'read', tone: 'success' },
  not_read: { label: 'notRead', tone: 'danger' },
};
const { t, locale } = useBaseI18n();
const session = useSession();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const canManage = computed(() => session.can('expense.manage_bank'));
const table = useServerTable<NonNullable<StatementListIn['sort']>, 'split'>({ operation: 'expense.statement.list', sort: '-created_at', sortForm: 'split' });
const paging = tablePaging(table);
const { data, status, pending, error, refresh } = useLiveList('expense.statement.list', () => table.query.value, () => table.windows.value);
const remove = useCommand('expense.statement.delete');

const columns = computed<DataTableColumn<StatementOut>[]>(() => [
  { key: 'file_name', label: t('expense.bank.name'), identity: { icon: () => 'ion:document-text-outline' }, sortable: true },
  { key: 'created_at', label: t('expense.bank.uploaded'), cell: 'uploaded', priority: 4, minWidth: '4.5rem', sortable: true },
  { key: 'period_from', label: t('expense.bank.period'), cell: 'period', priority: 2, minWidth: '9rem', sortable: true },
  // «Period» paints it after the first day; its own column only in the file.
  { key: 'period_to', label: t('expense.period.end'), exportOnly: true },
  { key: 'charges_read', label: t('expense.bank.chargesRead'), align: 'right', priority: 3, minWidth: '4rem', sortable: true },
  {
    key: 'status', label: t('expense.bank.status'), cell: 'status', priority: 1, minWidth: '7rem',
    exportOptions: (Object.keys(PILL) as StatementOut['status'][]).map((value) => ({ value, label: t(`expense.bank.${PILL[value].label}`) })),
  },
  // «Status» paints it under «Not read»; its own column only in the file.
  {
    key: 'reading_failure', label: t('expense.bank.whyNotRead'), exportOnly: true,
    exportOptions: STATEMENT_FAILURES.map((value) => ({ value, label: t(`expense.bank.failures.${value}`) })),
  },
]);
const actions = computed<DataTableAction<StatementOut>[]>(() => (canManage.value
  ? [{ id: 'delete', label: t('expense.bank.delete'), icon: 'ion:trash-outline', color: 'danger', loading: () => remove.pending.value }]
  : []));

async function act(event: DataTableActionEvent<StatementOut>): Promise<void> {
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
      :table="table"
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      v-bind="paging"
      :columns="columns"
      :actions="actions"
      row-clickable
      :file-drop="canManage"
      :loading="!data && pending"
      :error="readFailure(status, error, data !== undefined)?.message"
      :labels="{ loadError: $t('expense.bank.statementsError'), retry: $t('expense.live.retry'), fileDrop: $t('expense.bank.drop'), fileDropHint: $t('expense.bank.formats') }"
      route-query="statements"
      @row-click="emit('open', $event.id)"
      @files-drop="emit('files', $event)"
      @action="act"
      @retry="refresh()"
    >
      <template #toolbar>
        <slot name="toolbar" />
      </template>
      <template #uploaded="{ row }">
        {{ formatDate(todayIn(zone, new Date(row.created_at)), locale) }}
      </template>
      <template #period="{ row }">
        {{ row.period_from ? `${formatDate(row.period_from, locale)} – ${formatDate(row.period_to, locale)}` : '—' }}
      </template>
      <template #status="{ row }">
        <span class="bank-statements__status">
          <StatusPill
            :label="$t(`expense.bank.${PILL[row.status as StatementOut['status']].label}`)"
            :tone="PILL[row.status as StatementOut['status']].tone"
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
