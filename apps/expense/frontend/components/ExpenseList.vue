<script setup lang="ts">
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  type DataTableSort,
  EmptyState,
  InlineFeedback,
  StatusPill,
  useLiveList,
  useTablePages,
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAddressValue } from '../../../../base/frontend/lib/address-choice';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { listLink } from '../../../../base/frontend/lib/list-link';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useSearchedFilter } from '../../../../base/frontend/lib/searched-filter';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import { formatDate } from '../../../invoice/frontend/lib/format';
import { useExpenseUploads } from '../composables/useExpenseUploads';
import { ALL_DATES, readExpensePeriod, type ExpensePeriodSelection } from '../lib/expensePeriod';
import { paymentLabel, paymentOptions } from '../lib/payment';
import type { ExpenseListIn, ExpenseOut, ExpenseRowOut } from '../../../../frontend/generated/operation-types/expense';
import ExpenseListFigures from './ExpenseListFigures.vue';
import ExpensePeriodPicker from './ExpensePeriodPicker.vue';
import ExpenseUpload from './ExpenseUpload.vue';
import { readFailure } from '../../../../base/frontend/lib/live-read';

const LIST_PATH = '/expense/expenses';
const FILTER_KEYS = ['status', 'paid', 'kind', 'category', 'supplier_id', 'no_data'];
const PERIOD_KEYS = ['period', 'date_from', 'date_to'];
/** What an expense keeps, and what the list reads of the confirmed ones: still to pay, and overdue. */
const STATUSES: NonNullable<ExpenseListIn['status']>[] = ['reading', 'to_review', 'confirmed', 'unpaid', 'overdue'];
const KINDS: ExpenseOut['kind'][] = ['invoice', 'receipt'];
const CATEGORIES: NonNullable<ExpenseListIn['category']>[] = ['goods', 'supplies', 'rent', 'services', 'repairs', 'insurance', 'marketing', 'transport', 'bank_fees', 'other'];
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const route = useRoute();
const router = useRouter();
const session = useSession();
const client = useLiveClient();
const canManage = computed(() => session.can('expense.manage'));
const pages = useTablePages();
const sort = ref<NonNullable<ExpenseListIn['sort']>>('created_at');
const dir = ref<'asc' | 'desc'>('desc');

/** A new order starts again from the first page. */
function setSort(next: DataTableSort): void {
  sort.value = next.sort as NonNullable<ExpenseListIn['sort']>;
  dir.value = next.dir;
  pages.goToPage(0);
}

/** The search and the filters are told by the table, which reads them from the address. Never computed from the route
 *  here: closing the filters panel, or an expense opened from the list, goes back in the history, and what the address
 *  said on the way would undo them. */
const search = ref('');
const filters = ref<DataTableFilters>({});
const chosen = (name: string) => filters.value[name] || undefined;
const oneOf = <V extends string>(values: readonly V[], name: string) => values.find((value) => value === chosen(name));
const yesOrNo = (name: string) => (chosen(name) ? chosen(name) === 'true' : undefined);
const today = useBusinessToday();
/** What the address says of the period, kept while an expense opened from the list is on view over it. */
const inAddress = (name: string) => useAddressValue(name, { valid: Boolean, fallback: () => '' });
const periodName = inAddress('period');
const dateFrom = inAddress('date_from');
const dateTo = inAddress('date_to');
const period = computed(() => readExpensePeriod(today.value, { period: periodName.value, dateFrom: dateFrom.value, dateTo: dateTo.value }));
const everyDate = computed(() => periodName.value === ALL_DATES);
/** What narrows the list: its search, filters and period; its figures add it up without the status. */
const filterParams = computed(() => ({
  search: search.value.trim() || undefined,
  status: oneOf(STATUSES, 'status'),
  kind: oneOf(KINDS, 'kind'),
  category: oneOf(CATEGORIES, 'category'),
  paid: yesOrNo('paid'),
  no_data: yesOrNo('no_data'),
  supplier_id: chosen('supplier_id'),
  date_from: everyDate.value ? undefined : dateFrom.value || period.value.date_from,
  date_to: everyDate.value ? undefined : dateTo.value || period.value.date_to,
}));
/** What narrows and orders the list, without its page: also the table's list query. */
const listParams = computed(() => ({ ...filterParams.value, sort: sort.value, dir: dir.value }));
const tableLink = listLink('expense.expense.list', () => listParams.value);
const { data: result, status: liveStatus, pending: livePending, error, refresh } = useLiveList('expense.expense.list', () => listParams.value, () => pages.windows.value);
const liveRows = computed(() => result.value?.rows ?? []);
const open = (id: string) => router.push(`/expense/expenses/${id}`);

/** Opens the review of a file uploaded alone; an upload can outlast the list, and whoever left it stays where they went. */
function review(id: string): void {
  if (router.currentRoute.value.path === LIST_PATH) void open(id);
}

const uploads = useExpenseUploads(liveRows, { open, review });
const rows = computed(() => [...uploads.rows.value, ...liveRows.value]);
const inactive = computed(() => error.value?.code === 'app_inactive');
const filtered = computed(() => Boolean(search.value.trim() || FILTER_KEYS.some(chosen)));
const paidCommand = useCommand('expense.expense.mark_paid');

// New search, filters or period: from the first page again. The table keeps its page in the address too, so a change of
// page alone is no reason.
watch(() => JSON.stringify(listParams.value), () => pages.goToPage(0));

const columns = computed<DataTableColumn<ExpenseRowOut>[]>(() => [
  {
    key: 'supplier_name', exportKey: 'title', label: t('expense.list.supplier'), format: (_value, row) => row.title,
    identity: { icon: () => 'ion:receipt-outline' }, sortable: true,
  },
  { key: 'registry', label: t('expense.list.registry'), cell: 'registry', priority: 5, minWidth: '4.5rem' },
  { key: 'number', label: t('expense.list.number'), cell: 'number', priority: 6, minWidth: '7rem', sortable: true },
  { key: 'issue_date', label: t('expense.list.date'), cellType: 'date', format: () => '—', priority: 3, sortable: true },
  { key: 'base', label: t('expense.list.base'), cell: 'base', align: 'right', priority: 7, minWidth: '4.5rem' },
  { key: 'vat', label: t('expense.list.vat'), cell: 'vat', align: 'right', priority: 8, minWidth: '4.5rem' },
  // Low enough to stay beside the name on a 360 px phone; the amount itself is never cut.
  { key: 'total', label: t('expense.list.total'), cell: 'total', align: 'right', priority: 1, minWidth: '4.5rem', sortable: true },
  {
    key: 'status', label: t('expense.list.status'), cell: 'status', priority: 2, minWidth: '6.5rem', sortable: true,
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`expense.list.${value === 'to_review' ? 'toReview' : value}`) })) },
  },
  { key: 'paid', label: t('expense.list.payment'), cell: 'paid', filter: { type: 'select', options: paymentOptions(t) }, priority: 4, minWidth: '6rem', sortable: true },
  // «Payment» paints it under a pending one; its own column only in the file.
  { key: 'due_date', label: t('expense.form.dueDate'), exportOnly: true },
]);

const bySupplier = useSearchedFilter({
  value: () => chosen('supplier_id'),
  search: async (typed) => {
    const answer = await client.api.call('expense.supplier.list', { search: typed || undefined, limit: 10 });
    return answer.rows.map((supplier) => ({ value: supplier.id, label: supplier.name }));
  },
  nameOf: async (id) => (await client.api.call('expense.supplier.get', { id })).name,
});

const filterFields = computed<DataTableFilterField[]>(() => [
  { key: 'no_data', label: t('expense.list.noData'), type: 'boolean' },
  { key: 'kind', label: t('expense.list.kind'), type: 'select', options: KINDS.map((value) => ({ value, label: t(`expense.list.${value}`) })) },
  { key: 'category', label: t('expense.list.category'), type: 'select', options: CATEGORIES.map((value) => ({ value, label: t(`expense.categories.${value}`) })) },
  { ...bySupplier.value, type: 'lookup', key: 'supplier_id', label: t('expense.list.supplierFilter') },
]);

/** The days of the period picked above the table. */
const screenFilters = computed<DataTableFilterField[]>(() => [{ key: 'date', type: 'daterange', label: t('expense.list.date') }]);

const actions = computed<DataTableAction<ExpenseRowOut>[]>(() => canManage.value ? [{
  id: 'paid',
  label: t('expense.list.markPaid'),
  ariaLabel: (row) => `${t('expense.list.markPaid')}: ${row.supplier_name || row.file_name}`,
  icon: 'ion:card-outline',
  hidden: (row) => row.paid || row.status === 'reading',
}] : []);

async function changeQuery(values: Record<string, string>, replaced = ['search', ...FILTER_KEYS]): Promise<void> {
  const queryNext = { ...route.query };
  for (const key of replaced) delete queryNext[key];
  await router.replace({ path: LIST_PATH, query: { ...queryNext, ...Object.fromEntries(Object.entries(values).filter(([, value]) => value)) } });
}

/** A figure of the strip pressed: the list shows its status, or every status. */
function pickStatus(picked: NonNullable<ExpenseListIn['status']> | undefined): void {
  void changeQuery(picked ? { status: picked } : {}, ['status']);
}

function selectPeriod(selection: ExpensePeriodSelection | null): void {
  const dates: Record<string, string> = selection
    ? { period: selection.period, date_from: selection.date_from, date_to: selection.date_to }
    : { period: ALL_DATES };
  void changeQuery(dates, PERIOD_KEYS);
}

const amount = (value: number) => formatMoney(value, locale.value, money.value);

async function markPaid(row: ExpenseRowOut): Promise<void> {
  try {
    await paidCommand.run({ id: row.id });
    toastSuccess(t('expense.list.paidDone'));
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  }
}

function onAction(event: { actionId: string; row: ExpenseRowOut }): void {
  if (event.actionId === 'paid') void markPaid(event.row);
}

async function send(files: File[]): Promise<void> {
  // A document being read has no issue date yet: only the list of every date shows it.
  if (filtered.value || !everyDate.value) await changeQuery({ period: ALL_DATES }, ['search', ...FILTER_KEYS, ...PERIOD_KEYS]);
  await uploads.upload(files);
}
</script>

<template>
  <section data-testid="expense-list">
    <InlineFeedback
      v-if="inactive"
      tone="warning"
      :heading="$t('expense.live.appInactive')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <template v-else>
      <ExpensePeriodPicker
        class="expense-list__period"
        :period="everyDate ? ALL_DATES : period.period"
        allow-all
        @update="selectPeriod"
      />
      <ExpenseListFigures
        :params="filterParams"
        @pick="pickStatus"
      />
      <InlineFeedback
        v-if="liveStatus === 'reconnecting'"
        tone="warning"
      >
        {{ $t('expense.live.reconnecting') }}
      </InlineFeedback>
      <InlineFeedback
        v-for="failure in uploads.failures.value"
        :key="failure.id"
        tone="danger"
        :heading="$t('expense.upload.failed', { name: failure.file.name })"
      >
        {{ failure.message }}
        <template #actions>
          <ion-button @click="uploads.retry(failure)">
            {{ $t('expense.upload.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <p
        v-if="uploads.progress.value"
        class="expense-list__reading"
        role="status"
        data-testid="expense-reading-progress"
      >
        {{ $t('expense.upload.reading', uploads.progress.value) }}
      </p>
      <DataTable
        v-model:search="search"
        v-model:filters="filters"
        testid="expense-table"
        server-side
        :table="tableLink"
        :screen-filters="screenFilters"
        searchable
        row-clickable
        :filter-fields="filterFields"
        :rows="rows"
        :total="(result?.total ?? 0) + uploads.rows.value.length"
        :page="pages.page.value"
        :page-size="pages.pageSize.value"
        :sort="sort"
        :sort-dir="dir"
        :loading="!result && livePending"
        :error="readFailure(liveStatus, error, result !== undefined)?.message"
        :columns="columns"
        :actions="actions"
        :search-placeholder="$t('expense.list.search')"
        :file-drop="canManage"
        :labels="{ loadError: $t('expense.list.loadError'), retry: $t('expense.live.retry'), fileDrop: $t('expense.upload.drop'), fileDropHint: $t('expense.upload.formats') }"
        route-query
        @page-change="pages.goToPage"
        @load-more="pages.loadMore"
        @sort-change="setSort"
        @page-size-change="pages.setPageSize"
        @row-click="open($event.id)"
        @action="onAction"
        @retry="refresh()"
        @files-drop="send"
      >
        <template #toolbar>
          <ExpenseUpload @files="send" />
        </template>
        <template #registry="{ row }">
          <span data-testid="expense-registry">{{ row.registry || '—' }}</span>
        </template>
        <template #number="{ row }">
          <span
            class="expense-list__wrap ep-text-whole"
            data-testid="expense-number"
          >{{ row.number || '—' }}</span>
        </template>
        <template #base="{ row }">
          <span
            class="expense-list__money"
            data-testid="expense-base"
          >{{ row.status !== 'reading' ? amount(row.base) : '—' }}</span>
        </template>
        <template #vat="{ row }">
          <span
            class="expense-list__money"
            data-testid="expense-vat"
          >{{ row.status !== 'reading' ? amount(row.vat) : '—' }}</span>
        </template>
        <template #total="{ row }">
          <strong
            class="expense-list__money"
            data-testid="expense-total"
          >{{ row.status === 'reading' ? '—' : amount(row.total) }}</strong>
        </template>
        <template #status="{ row }">
          <StatusPill
            :label="$t(`expense.list.${row.status === 'to_review' ? 'toReview' : row.status}`)"
            :tone="row.status === 'confirmed' ? 'success' : 'warning'"
            :busy="row.status === 'reading'"
            :icon="row.status === 'reading' ? 'ion:sparkles-outline' : row.status === 'confirmed' ? 'ion:checkmark-circle-outline' : 'ion:alert-circle-outline'"
          />
          <StatusPill
            v-if="row.no_data"
            :label="$t('expense.list.noData')"
            tone="warning"
            icon="ion:warning-outline"
          />
          <StatusPill
            v-if="row.possible_duplicate"
            :label="$t('expense.list.duplicate')"
            tone="warning"
            icon="ion:copy-outline"
          />
        </template>
        <template #paid="{ row }">
          <StatusPill
            v-if="row.status !== 'reading'"
            :label="paymentLabel(t, row.paid)"
            :tone="row.paid ? 'success' : 'warning'"
            :icon="row.paid ? 'ion:card-outline' : 'ion:time-outline'"
          />
          <small v-if="!row.paid && row.due_date">{{ formatDate(row.due_date, locale) }}</small>
        </template>
        <template #empty>
          <EmptyState
            icon="ion:receipt-outline"
            :heading="$t(filtered ? 'expense.list.noResultsHeading' : everyDate ? 'expense.list.emptyHeading' : 'expense.list.emptyPeriodHeading')"
            :message="filtered ? $t('expense.list.noResultsMessage') : canManage ? $t('expense.list.emptyMessage') : undefined"
          />
        </template>
      </DataTable>
    </template>
  </section>
</template>

<style scoped>
.expense-list__period {
  display: block;
  margin-block-end: 12px;
}
.expense-list__money {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.expense-list__wrap,
.expense-list :deep(.data-table__identity-title) {
  overflow: visible;
  text-overflow: clip;
  white-space: normal;
}
.expense-list__reading {
  margin: 0 0 8px;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  text-align: end;
}
</style>
