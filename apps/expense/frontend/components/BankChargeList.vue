<script setup lang="ts">
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  EmptyState,
  FilePicker,
  InlineFeedback,
  StatusPill,
  type StatusPillTone,
  tablePaging,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref, useTemplateRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { sayRowChanged } from '../../../../base/frontend/lib/row-changed';
import { useWindowMount } from '../../../../base/frontend/lib/window-mount';
import { formatDate } from '../../../invoice/frontend/lib/format';
import { uploadContent } from '../lib/uploadContent';
import type { ChargeListIn, ChargeOut } from '../../../../frontend/generated/operation-types/expense';
import BankChargeLinkModal from './BankChargeLinkModal.vue';
import { readFailure } from '../../../../base/frontend/lib/live-read';

const props = withDefaults(
  defineProps<{
    /** The statements uploaded, for the filter. */
    statements?: { value: string; label: string }[];
    /** No statement uploaded yet: the empty list says so. */
    noStatements?: boolean;
  }>(),
  { statements: () => [], noStatements: false },
);
const emit = defineEmits<{ files: [files: File[]] }>();

const STATUSES: ChargeOut['status'][] = ['missing', 'matched', 'not_needed'];
const PILL: Record<ChargeOut['status'], { label: string; tone: StatusPillTone; icon: string }> = {
  missing: { label: 'missing', tone: 'warning', icon: 'ion:alert-circle-outline' },
  matched: { label: 'matched', tone: 'success', icon: 'ion:checkmark-circle-outline' },
  not_needed: { label: 'notNeeded', tone: 'neutral', icon: 'ion:ban-outline' },
};

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const session = useSession();
const canManage = computed(() => session.can('expense.manage_bank'));
// It opens on the charges without invoice. The table keeps the search and the filters in the address.
const filters = ref<DataTableFilters>({ status: 'missing' });
/** The filters the table applied; a link with `status=all` (the charges of a statement) asks for every state. */
function setFilters({ status, ...rest }: DataTableFilters): void {
  filters.value = status && status !== 'all' ? { ...rest, status } : rest;
}
const table = useServerTable<NonNullable<ChargeListIn['sort']>, 'split'>({
  operation: 'expense.charge.list',
  sort: '-date',
  sortForm: 'split',
  filters: () => filters.value,
});
const paging = tablePaging(table);
const { data, status, pending, error, refresh } = useLiveList('expense.charge.list', () => table.query.value, () => table.windows.value);
const commands = {
  not_needed: useCommand('expense.charge.mark_not_needed'),
  needed: useCommand('expense.charge.mark_needed'),
  unmatch: useCommand('expense.charge.unmatch'),
};
const uploadCommand = useCommand('expense.charge.upload_invoice');
const picker = useTemplateRef<{ open: () => void }>('picker');
const uploadingFor = ref<string>();
const linking = ref<ChargeOut | null>(null);
const { open: linkOpen, mounted: linkMounted, dismissed: linkDismissed } = useWindowMount();

const columns = computed<DataTableColumn<ChargeOut>[]>(() => [
  {
    key: 'description', label: t('expense.bank.description'), sortable: true, format: (value) => String(value || '—'),
    identity: { icon: () => 'ion:card-outline', subtitle: (row) => row.details || undefined },
  },
  // What the concept paints under it, for the download.
  { key: 'details', label: t('expense.bank.details'), exportOnly: true },
  { key: 'date', label: t('expense.bank.date'), cell: 'date', priority: 3, minWidth: '4.5rem', sortable: true, filter: { type: 'daterange' } },
  // Low enough to stay beside the name on a 360 px phone; the amount itself is never cut.
  { key: 'amount', label: t('expense.bank.amount'), cell: 'amount', align: 'right', priority: 1, minWidth: '4.5rem', sortable: true },
  {
    key: 'status', label: t('expense.bank.status'), cell: 'status', priority: 2, minWidth: '7.5rem',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`expense.bank.${PILL[value].label}`) })) },
  },
  { key: 'expense', label: t('expense.bank.invoice'), cell: 'expense', priority: 4, minWidth: '8rem', exportKey: 'expense.title' },
  // What the invoice paints beside its name, each in a column of its own of the download.
  { key: 'expense.number', label: t('expense.bank.invoiceNumber'), exportOnly: true },
  { key: 'expense.issue_date', label: t('expense.bank.invoiceDate'), exportOnly: true },
  { key: 'difference', label: t('expense.bank.invoiceDifference'), exportOnly: true },
  { key: 'statement_name', label: t('expense.bank.statement'), priority: 5, minWidth: '7rem' },
]);
const filterFields = computed<DataTableFilterField[]>(() =>
  props.noStatements ? [] : [{ key: 'statement_id', label: t('expense.bank.statement'), type: 'select', options: props.statements }],
);
const actions = computed<DataTableAction<ChargeOut>[]>(() => (canManage.value ? [
  {
    id: 'upload_invoice', label: t('expense.bank.uploadInvoice'), icon: 'ion:cloud-upload-outline',
    hidden: (row) => row.status !== 'missing', loading: (row) => uploadingFor.value === row.id,
  },
  { id: 'link', label: t('expense.bank.linkExpense'), icon: 'ion:attach-outline', hidden: (row) => row.status !== 'missing' },
  { id: 'not_needed', label: t('expense.bank.markNotNeeded'), icon: 'ion:ban-outline', hidden: (row) => row.status !== 'missing' },
  { id: 'unmatch', label: t('expense.bank.unmatch'), icon: 'lucide:unlink', hidden: (row) => row.status !== 'matched' },
  { id: 'needed', label: t('expense.bank.markNeeded'), icon: 'ion:arrow-undo-outline', hidden: (row) => row.status !== 'not_needed' },
] : []));
const filteredBeyondStart = computed(() => Boolean(table.query.value.search)
  || Object.entries(filters.value).some(([key, value]) => value && key !== 'status' && key !== 'statement_id'));
const emptyHeading = computed(() => {
  if (props.noStatements) return t('expense.bank.noStatements');
  if (filteredBeyondStart.value) return t('expense.list.noResultsHeading');
  return filters.value.status === 'missing' ? t('expense.bank.noneMissing') : t('expense.bank.noCharges');
});

const amount = (value: number) => formatMoney(value, locale.value, money.value);
const expenseName = (row: ChargeOut) => {
  const name = [row.expense?.title, row.expense?.number].filter(Boolean).join(' ');
  return row.expense?.issue_date ? `${name} · ${formatDate(row.expense.issue_date, locale.value)}` : name;
};

async function act(event: DataTableActionEvent<ChargeOut>): Promise<void> {
  if (event.actionId === 'upload_invoice') {
    uploadingFor.value = event.row.id;
    picker.value?.open();
    return;
  }
  if (event.actionId === 'link') {
    linking.value = event.row;
    linkOpen.value = true;
    return;
  }
  try {
    const done = await commands[event.actionId as keyof typeof commands].run({ id: event.row.id });
    sayRowChanged(done.description || '—', t(`expense.bank.${PILL[done.status].label}`), t);
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  }
}

async function picked([file]: File[]): Promise<void> {
  const id = uploadingFor.value;
  if (!file || !id) return;
  try {
    const answer = await uploadCommand.run({ id, name: file.name, content_base64: await uploadContent(file, t) });
    toastSuccess(t(answer.existing ? 'expense.bank.invoiceExisting' : 'expense.bank.invoiceUploaded'));
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  } finally {
    uploadingFor.value = undefined;
  }
}
</script>

<template>
  <section data-testid="expense-bank-charges">
    <FilePicker
      ref="picker"
      :title="$t('expense.bank.uploadInvoice')"
      accept="application/pdf,image/*"
      testid="bank-invoice-input"
      @files="picked"
    />
    <InlineFeedback
      v-if="error?.code === 'app_inactive'"
      tone="warning"
      :heading="$t('expense.live.appInactive')"
    >
      {{ error.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      testid="expense-bank-charges-table"
      server-side
      :table="table"
      searchable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      v-bind="paging"
      :columns="columns"
      :actions="actions"
      :filters="filters"
      :filter-fields="filterFields"
      :file-drop="canManage"
      :loading="!data && pending"
      :error="readFailure(status, error, data !== undefined)?.message"
      :search-placeholder="$t('expense.bank.search')"
      :labels="{ loadError: $t('expense.bank.chargesError'), retry: $t('expense.live.retry'), fileDrop: $t('expense.bank.drop'), fileDropHint: $t('expense.bank.formats') }"
      route-query
      @filters-change="setFilters"
      @files-drop="emit('files', $event)"
      @action="act"
      @retry="refresh()"
    >
      <template #toolbar>
        <slot name="toolbar" />
      </template>
      <template #date="{ row }">
        {{ formatDate(row.date, locale) }}
      </template>
      <template #amount="{ row }">
        <strong class="bank-charges__money">{{ amount(row.amount) }}</strong>
      </template>
      <template #status="{ row }">
        <StatusPill
          :label="$t(`expense.bank.${PILL[row.status as ChargeOut['status']].label}`)"
          :tone="PILL[row.status as ChargeOut['status']].tone"
          :icon="PILL[row.status as ChargeOut['status']].icon"
        />
      </template>
      <template #expense="{ row }">
        <span
          v-if="row.expense"
          class="bank-charges__invoice"
        >
          <RouterLink
            class="bank-charges__expense"
            data-testid="bank-charge-expense"
            :to="`/expense/expenses/${row.expense.id}`"
          >
            {{ expenseName(row) }}
          </RouterLink>
          <small
            v-if="row.difference"
            class="bank-charges__difference"
            data-testid="bank-charge-difference"
          >
            {{ $t('expense.bank.difference', { amount: amount(row.difference) }) }}
          </small>
        </span>
        <span v-else>—</span>
      </template>
      <template #empty>
        <EmptyState
          icon="ion:card-outline"
          :heading="emptyHeading"
        />
      </template>
    </DataTable>
    <BankChargeLinkModal
      v-if="linkMounted && linking"
      v-model:open="linkOpen"
      :charge="linking"
      @did-dismiss="linkDismissed"
    />
  </section>
</template>

<style scoped>
.bank-charges__money {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.bank-charges__expense {
  color: var(--ion-color-primary);
}
.bank-charges__invoice {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.bank-charges__difference {
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
  font-variant-numeric: tabular-nums;
}
</style>
