<script setup lang="ts">
// Services → Services (WORKBOOK «Pantallas · Servicios»; SERVICE-F01 to F05): the live
// `service.service.list` in a server-side DataTable — Name, Category, Pricing, Price (in the business's currency,
// service-business-currency), Duration (min) and Status (Active, Not configured with its reason, Archived) —,
// «Search service…», column filters
// (Status on Archived is the archived view), 50 a page. «New service» (whoever may add)
// and a row (whoever may edit) open the form, which has an address of its own while it shows a service. A row offers
// Edit and Archive (with its confirmation);
// the archived view only Restore. Changes come back through the stream.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  StatusPill,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, useSession } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import ServiceFormModal from '../components/ServiceFormModal.vue';
import { useLocale, useT } from '../composables/useT';
import { amountFilterErrors, filterCents, formatMoney, useBusinessMoney } from '../lib/format';
import type { ServiceDetailOut, ServiceListIn, ServiceListRow } from '../../../../frontend/generated/operation-types/service';
import { useCustomFieldList } from '../../../../base/frontend/lib/custom-field-list';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { wholeFilter, wholeFilterErrors } from '../../../../base/frontend/lib/whole-filters';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('service');

const PRICING: readonly ServiceListRow['pricing_type'][] = ['fixed', 'hourly', 'from', 'variable', 'free'];
const STATUSES: readonly ServiceListRow['status'][] = ['active', 'unconfigured', 'archived'];
const TONE: Record<ServiceListRow['status'], 'success' | 'danger' | 'neutral'> = { active: 'success', unconfigured: 'danger', archived: 'neutral' };

const session = useSession();
const t = useT();
const locale = useLocale();
/** The business's currency (its country's), a dash until it answers: never a euro by default. */
const money = useBusinessMoney();
const canAdd = computed(() => session.can('service.add_service'));
const canChange = computed(() => session.can('service.change_service'));
const canArchive = computed(() => session.can('service.delete_service'));
// Appointments' permission only exists while that app is on: without it there is no agenda to ask.
const readsAgenda = computed(() => session.can('appointment.view_own_appointment'));

/** The business's own fields: searched and filtered with the rest, and written in the download. */
const own = useCustomFieldList<ServiceListRow>('service.service');
const filters = ref<DataTableFilters>({});
/** Under an end of a filter that cannot be read (it is not asked for): a price that is no amount of the business's money,
 *  or reads two ways, and a duration that is no whole number. */
const filterErrors = computed(() => ({
  ...amountFilterErrors(filters.value, ['price_from', 'price_to'], { t, locale: locale.value, money: money.value }),
  ...wholeFilterErrors(filters.value, ['duration_minutes_from', 'duration_minutes_to'], t),
}));
const archivedView = computed(() => filters.value.status === 'archived');

/** Minor units of the business's currency of a typed price filter; nothing when it is not an amount. */
const cents = (text: string | undefined): number | undefined => filterCents(text, money.value);

/** The table's filters as the query takes them: prices in minor units, minutes as numbers. */
const query = computed<Partial<ServiceListIn>>(() => {
  const f = filters.value;
  const out: Partial<ServiceListIn> = {
    ...own.params(f),
    ...(f.name ? { name: f.name } : {}),
    ...(f.category_id ? { category_id: f.category_id } : {}),
    ...(f.pricing_type ? { pricing_type: f.pricing_type as ServiceListRow['pricing_type'] } : {}),
    ...(f.status ? { status: f.status as ServiceListRow['status'] } : {}),
  };
  const bounds: Array<[keyof ServiceListIn, number | undefined]> = [
    ['price_min', cents(f.price_from)],
    ['price_max', cents(f.price_to)],
    ['duration_min', wholeFilter(f.duration_minutes_from)],
    ['duration_max', wholeFilter(f.duration_minutes_to)],
  ];
  for (const [key, value] of bounds) if (value !== undefined) (out as Record<string, number>)[key] = value;
  return out;
});
const table = useServerTable<NonNullable<ServiceListIn['sort']>>({ operation: 'service.service.list', sort: 'name', filters: () => query.value });

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

// A price typed in a filter before the business answered is read again in its currency when it does, from the
// first page (the rows it narrows change).
watch([() => money.value?.currency, () => money.value?.decimals], () => {
  if (filters.value.price_from || filters.value.price_to) table.restart({ narrowed: true });
});

const { data: result, status, pending, error, refresh } = useLiveList('service.service.list', () => table.query.value, () => table.windows.value);
const blocked = computed(() => blockingError(error.value));

// The category filter offers the business's categories (a salon has a handful).
const { data: categories } = useLive('service.category.list', { limit: 100 });

const columns = computed<DataTableColumn<ServiceListRow>[]>(() => [
  { key: 'name', label: t('service.services.columns.name'), sortable: true, identity: { icon: () => 'ion:briefcase-outline', image: (row) => row.image_url }, filter: { type: 'text' } },
  {
    key: 'category_name',
    label: t('service.services.columns.category'),
    sortable: true,
    priority: 5,
    format: (_, row) => row.category_name ?? t('service.none'),
    filter: { type: 'select', key: 'category_id', options: (categories.value?.rows ?? []).map((c) => ({ value: c.id, label: c.name })) },
  },
  {
    key: 'pricing_type',
    label: t('service.services.columns.pricingType'),
    sortable: true,
    priority: 6,
    format: (_, row) => t(`service.pricing.${row.pricing_type}`),
    filter: { type: 'select', options: PRICING.map((value) => ({ value, label: t(`service.pricing.${value}`) })) },
  },
  {
    key: 'price',
    label: t('service.services.columns.price'),
    sortable: true,
    priority: 2,
    align: 'right',
    // Stays beside the name on a 360 px phone; the price itself is never cut.
    minWidth: '4.5rem',
    format: (_, row) => formatMoney(row.price, locale.value, money.value),
    filter: { type: 'range', amount: true },
  },
  {
    key: 'duration_minutes',
    label: t('service.services.columns.duration'),
    sortable: true,
    priority: 4,
    align: 'right',
    format: (_, row) => String(row.duration_minutes),
    filter: { type: 'range', step: 1 },
  },
  {
    key: 'status',
    label: t('service.services.columns.status'),
    sortable: true,
    priority: 3,
    cell: 'status',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`service.services.status.${value}`) })) },
  },
  ...own.columns.value,
]);

const actions = computed<DataTableAction<ServiceListRow>[]>(() => {
  if (archivedView.value) {
    return canChange.value ? [{ id: 'restore', label: t('service.services.actions.restore'), icon: 'arrow-undo-outline', color: 'success' }] : [];
  }
  return [
    ...(canChange.value ? [{ id: 'edit', label: t('service.services.actions.edit'), icon: 'create-outline' }] : []),
    ...(canArchive.value ? [{ id: 'archive', label: t('service.services.actions.archive'), icon: 'archive-outline', color: 'danger' }] : []),
  ];
});

// The form: a service opens in it by its id, which the table keeps in the address, so a reload or a link opens it.
// A service archived since its link was copied opens no form, as its row in the archived view: the link says why.
function offered(found: ServiceDetailOut): ServiceDetailOut {
  if (!found.is_active) throw new Error(t('service.services.archivedLink'));
  return found;
}
const client = useLiveClient();
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<ServiceListRow | ServiceDetailOut>({
  rows: () => result.value?.rows ?? [],
  read: async (id) => offered(await client.api.call('service.service.get', { id })),
  readError: () => t('service.services.loadError'),
  allowed: () => canChange.value,
  readOnly: () => archivedView.value,
});

// Row actions
const archive = useCommand('service.service.archive');
const restore = useCommand('service.service.restore');
const archiving = ref<ServiceListRow | null>(null);
const archiveOpen = ref(false);
/** Upcoming appointments that keep using the service being archived (Appointments' count). */
const upcoming = ref(0);
const archiveConsequences = computed(() =>
  upcoming.value > 0 ? [t('service.services.archive.upcoming', { count: upcoming.value })] : [],
);

/** Asks Appointments how many upcoming appointments carry `row`. The line is advice, never a gate: when the
 *  agenda cannot answer, the dialog goes without it (WORKBOOK SERVICE-F04). */
async function countUpcoming(row: ServiceListRow): Promise<void> {
  upcoming.value = 0;
  if (!readsAgenda.value) return;
  let count = 0;
  try {
    count = (await client.api.call('appointment.appointment.count_active_for_service', { service_id: row.id })).count;
  } catch {
    count = 0;
  }
  if (archiving.value?.id === row.id) upcoming.value = count;
}

async function confirmArchive(): Promise<void> {
  if (!archiving.value) return;
  try {
    await archive.run({ id: archiving.value.id });
  } catch {
    return; // The dialog says why.
  }
  archiveOpen.value = false;
}

async function onAction({ actionId, row }: { actionId: string; row: ServiceListRow }): Promise<void> {
  if (actionId === 'edit') openForm(row);
  if (actionId === 'archive') {
    archive.error.value = null;
    archiving.value = row;
    archiveOpen.value = true;
    await countUpcoming(row);
  }
  if (actionId === 'restore') {
    try {
      await restore.run({ id: row.id });
    } catch {
      toastError(restore.error.value?.message || t('service.services.restoreError'));
    }
  }
}

function onRowClick(row: ServiceListRow): void {
  if (canChange.value && !archivedView.value) openForm(row);
}
</script>

<template>
  <AppPage
    :title="$t('service.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('service.tabs.label')"
  >
    <PageNotices
      testid="service-services"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="service-services"
      :table="table"
      fill
      server-side
      searchable
      :filters="filters"
      :filter-fields="own.filterFields.value"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('service.services.entity.one'), many: $t('service.services.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? $t('service.services.loadError') : undefined"
      :filter-errors="filterErrors"
      :addable="canAdd"
      :row-clickable="canChange && !archivedView"
      :actions="actions"
      :search-placeholder="$t('service.services.search')"
      :labels="{ add: $t('service.services.new'), loadError: $t('service.services.loadError'), retry: $t('service.live.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="onRowClick"
      @add="create()"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <span class="service-status">
          <StatusPill
            size="sm"
            :tone="TONE[row.status]"
            :label="t(`service.services.status.${row.status}`)"
          />
          <small
            v-if="row.status === 'unconfigured'"
            class="service-status__reason"
          >{{ t('service.services.statusReason') }}</small>
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="service-services-empty"
          icon="briefcase-outline"
          :heading="table.filtered.value ? $t('service.noResults') : $t('service.services.empty')"
          :message="table.filtered.value ? $t('service.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <ServiceFormModal
      v-model:open="formOpen"
      :service="editing"
      :can-change="canChange"
      :custom-fields="own.of(editing)"
    />
    <ConfirmDialog
      v-model:open="archiveOpen"
      testid="service-services-archive"
      tone="danger"
      :title="t('service.services.archive.title')"
      :message="archiving ? t('service.services.archive.message', { name: archiving.name }) : ''"
      :consequences="archiveConsequences"
      :confirm-label="t('service.services.archive.confirm')"
      :cancel-label="t('service.cancel')"
      :pending="archive.pending.value"
      :error="archive.error.value"
      @confirm="confirmArchive"
      @cancel="archiveOpen = false"
    />
  </AppPage>
</template>

<style scoped>
.service-status {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}
.service-status__reason {
  font-size: 0.72rem;
  line-height: 1.2;
  color: var(--ion-color-danger-shade, #c5000f);
}
</style>
