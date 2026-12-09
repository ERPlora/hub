<script setup lang="ts">
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  EmptyState,
  InlineFeedback,
  StatusPill,
  type StatusPillTone,
} from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { bytesToBase64 } from '../../../../base/frontend/lib/data';
import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useServerPage } from '../../../../base/frontend/lib/server-page';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { BankCharge, ChargeSort, ChargeStatus } from '../operations/bank';
import BankChargeLinkModal from './BankChargeLinkModal.vue';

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

const STATUSES: ChargeStatus[] = ['missing', 'matched', 'not_needed'];
const PILL: Record<ChargeStatus, { label: string; tone: StatusPillTone; icon: string }> = {
  missing: { label: 'missing', tone: 'warning', icon: 'ion:alert-circle-outline' },
  matched: { label: 'matched', tone: 'success', icon: 'ion:checkmark-circle-outline' },
  not_needed: { label: 'notNeeded', tone: 'neutral', icon: 'ion:ban-outline' },
};
const FILTER_KEYS = ['status', 'statement_id', 'date_from', 'date_to'];

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const session = useSession();
const canManage = computed(() => session.can('expense.manage_bank'));
const route = useRoute();
const router = useRouter();
const table = useServerPage<ChargeSort>({ sort: 'date', dir: 'desc' });
const query = (name: string): string => (typeof route.query[name] === 'string' ? route.query[name] : '');
/** The filters the address names: without a state, the charges without invoice; `all`, every state. */
const filters = computed<DataTableFilters>(() => {
  const status = query('status') === 'all' ? '' : query('status') || 'missing';
  return Object.fromEntries(FILTER_KEYS.map((key) => [key, key === 'status' ? status : query(key)]).filter(([, value]) => value));
});
const search = computed({ get: () => query('search'), set: (value: string) => void changeQuery({ ...filters.value, search: value.trim() }) });
watch(() => route.query, () => table.goToPage(0));
/** The search, the filters and the order, without the page: also the table's list query. */
const listParams = computed(() => ({
  ...(query('search').trim() ? { search: query('search').trim() } : {}),
  ...filters.value,
  sort: table.sort.value,
  dir: table.dir.value,
}));
const { data, status, error, refresh } = useLive('expense.charge.list', () => ({ ...listParams.value, ...table.window.value }));
stepBackWhenEmptied(data, table.pageSize, table.goToPage);
const commands = {
  not_needed: useCommand('expense.charge.mark_not_needed'),
  needed: useCommand('expense.charge.mark_needed'),
  unmatch: useCommand('expense.charge.unmatch'),
};
const uploadCommand = useCommand('expense.charge.upload_invoice');
const picker = useTemplateRef<HTMLInputElement>('picker');
const uploadingFor = ref<string>();
const linking = ref<BankCharge | null>(null);

const columns = computed<DataTableColumn<BankCharge>[]>(() => [
  {
    key: 'description', label: t('expense.bank.description'), sortable: true, format: (value) => String(value || '—'),
    identity: { icon: () => 'ion:card-outline', subtitle: (row) => row.details || undefined },
  },
  { key: 'date', label: t('expense.bank.date'), cell: 'date', priority: 3, minWidth: '4.5rem', sortable: true, filter: { type: 'daterange' } },
  { key: 'amount', label: t('expense.bank.amount'), cell: 'amount', align: 'right', priority: 1, minWidth: '5.5rem', sortable: true },
  {
    key: 'status', label: t('expense.bank.status'), cell: 'status', priority: 2, minWidth: '7.5rem',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`expense.bank.${PILL[value].label}`) })) },
  },
  { key: 'expense', label: t('expense.bank.invoice'), cell: 'expense', priority: 4, minWidth: '8rem', exportKey: 'expense.supplier_name' },
  { key: 'statement_name', label: t('expense.bank.statement'), priority: 5, minWidth: '7rem' },
]);
const filterFields = computed<DataTableFilterField[]>(() =>
  props.statements.length ? [{ key: 'statement_id', label: t('expense.bank.statement'), type: 'select', options: props.statements }] : [],
);
const actions = computed<DataTableAction<BankCharge>[]>(() => (canManage.value ? [
  {
    id: 'upload_invoice', label: t('expense.bank.uploadInvoice'), icon: 'ion:cloud-upload-outline',
    hidden: (row) => row.status !== 'missing', loading: (row) => uploadingFor.value === row.id,
  },
  { id: 'link', label: t('expense.bank.linkExpense'), icon: 'ion:attach-outline', hidden: (row) => row.status !== 'missing' },
  { id: 'not_needed', label: t('expense.bank.markNotNeeded'), icon: 'ion:ban-outline', hidden: (row) => row.status !== 'missing' },
  { id: 'unmatch', label: t('expense.bank.unmatch'), icon: 'lucide:unlink', hidden: (row) => row.status !== 'matched' },
  { id: 'needed', label: t('expense.bank.markNeeded'), icon: 'ion:arrow-undo-outline', hidden: (row) => row.status !== 'not_needed' },
] : []));
const filteredBeyondStart = computed(() => Boolean(query('search').trim())
  || Object.entries(filters.value).some(([key, value]) => value && key !== 'status' && key !== 'statement_id'));
const emptyHeading = computed(() => {
  if (props.noStatements) return t('expense.bank.noStatements');
  if (filteredBeyondStart.value) return t('expense.list.noResultsHeading');
  return filters.value.status === 'missing' ? t('expense.bank.noneMissing') : t('expense.bank.noCharges');
});

const amount = (value: number) => formatMoney(value, locale.value, money.value);
const expenseName = (row: BankCharge) => {
  const name = [row.expense?.supplier_name, row.expense?.number].filter(Boolean).join(' ') || row.expense?.file_name;
  return row.expense?.issue_date ? `${name} · ${formatDate(row.expense.issue_date, locale.value)}` : name;
};
/** What the charge and its expense's total are apart, for a pair linked by hand with another amount. */
const difference = (row: BankCharge) => (row.expense && row.expense.total !== row.amount ? row.amount - row.expense.total : 0);

/** Writes the search and the filters in the address, a cleared state filter as `all`. */
async function changeQuery(values: DataTableFilters): Promise<void> {
  const next = { ...route.query };
  for (const key of ['search', ...FILTER_KEYS]) delete next[key];
  const named = Object.fromEntries(Object.entries(values).filter(([, value]) => value));
  await router.replace({ query: { ...next, ...named, status: values.status || 'all' } });
}

async function act(event: DataTableActionEvent<BankCharge>): Promise<void> {
  if (event.actionId === 'upload_invoice') {
    uploadingFor.value = event.row.id;
    picker.value?.click();
    return;
  }
  if (event.actionId === 'link') {
    linking.value = event.row;
    return;
  }
  try {
    await commands[event.actionId as keyof typeof commands].run({ id: event.row.id });
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  }
}

async function picked(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const [file] = Array.from(input.files ?? []);
  input.value = '';
  const id = uploadingFor.value;
  if (!file || !id) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const answer = await uploadCommand.run({ id, name: file.name, content_base64: bytesToBase64(bytes) });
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
    <input
      ref="picker"
      class="bank-charges__input"
      data-testid="bank-invoice-input"
      type="file"
      accept="application/pdf,image/*"
      tabindex="-1"
      aria-hidden="true"
      @change="picked"
    >
    <InlineFeedback
      v-if="error?.code === 'app_inactive'"
      tone="warning"
      :heading="$t('expense.live.appInactive')"
    >
      {{ error.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="search"
      testid="expense-bank-charges-table"
      server-side
      :list-query="{ operation: 'expense.charge.list', params: listParams }"
      searchable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :max-window="table.max"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :actions="actions"
      :filters="filters"
      :filter-fields="filterFields"
      :file-drop="canManage"
      :loading="!data && status === 'loading'"
      :error="status === 'error' ? error?.message : undefined"
      :search-placeholder="$t('expense.bank.search')"
      :labels="{ loadError: $t('expense.bank.chargesError'), retry: $t('expense.live.retry'), fileDrop: $t('expense.bank.drop'), fileDropHint: $t('expense.bank.formats') }"
      route-query="charges"
      @page-change="table.goToPage"
      @page-size-change="table.setPageSize"
      @load-more="table.loadMore"
      @sort-change="table.setSort"
      @filters-change="changeQuery"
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
          :label="$t(`expense.bank.${PILL[row.status as ChargeStatus].label}`)"
          :tone="PILL[row.status as ChargeStatus].tone"
          :icon="PILL[row.status as ChargeStatus].icon"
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
            v-if="difference(row)"
            class="bank-charges__difference"
            data-testid="bank-charge-difference"
          >
            {{ $t('expense.bank.difference', { amount: amount(difference(row)) }) }}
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
      v-if="linking"
      :charge="linking"
      @close="linking = null"
    />
  </section>
</template>

<style scoped>
.bank-charges__input {
  position: absolute;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
  overflow: hidden;
}
.bank-charges__money {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.bank-charges__expense {
  color: var(--ion-color-primary);
  overflow-wrap: anywhere;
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
