<script setup lang="ts">
// Staff → Staff (WORKBOOK «Pantallas · Personal»; STAFF-F01–F06, F08, F21): the live
// `staff.member.list` in a server-side DataTable — Name, Role, Email (Phone starts hidden) for whoever sees the
// team's contact details, Status and, for whoever may see the pay, Rate/h (`staff.member.compensation`, the same
// rows page by page) —, «Search member…», sort by any column but the contact details and the pay, the old column
// filters behind the table's funnel, 50 a page. «+» opens «New»; a row or «Edit» opens «Edit · {name}», at an address
// of its own that the table keeps; «Deactivate» (confirmed) and «Terminate» (its dialog) for the owner and the admin.
// «My record» opens one's own record. Above the list, the figures of the old Home panels (STAFF-F20, F23). Nothing here
// refetches: changes come through the stream.
import {
  ConfirmDialog,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  StatusPill,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastError, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import MemberFormModal from '../components/MemberFormModal.vue';
import MyRecordModal from '../components/MyRecordModal.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import StaffFigures from '../components/StaffFigures.vue';
import TerminateDialog from '../components/TerminateDialog.vue';
import { useLocale, useT } from '../composables/useT';
import { MEMBER_STATUSES, memberStatusTone } from '../lib/enums';
import { formatMoney, useBusinessMoney } from '../lib/format';
import { accountName, accountSearch, roleSearch } from '../lib/pickers';
import { formatPhone } from '../../../../base/frontend/lib/phone-display';
import type { MemberDetailOut, MemberListIn, MemberRowOut } from '../../../../frontend/generated/operation-types/staff';
import { useCustomFieldList, withoutCustomFields } from '../../../../base/frontend/lib/custom-field-list';
import { useSearchedFilter } from '../../../../base/frontend/lib/searched-filter';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('staff');

const session = useSession();
const t = useT();
const locale = useLocale();
/** The business's currency (its country's): Rate/h is painted in it (staff-business-currency). */
const money = useBusinessMoney();
const client = useLiveClient();

const canAdd = computed(() => session.can('staff.add_member'));
const canChange = computed(() => session.can('staff.change_member'));
const canDelete = computed(() => session.can('staff.delete_member'));
const canPay = session.can('staff.view_compensation');
/** The team's email and phone reach only whoever sees them: for anyone else they come empty, so no column. */
const canContact = computed(() => session.can('base.view_team_contact'));
const canLink = computed(() => canAdd.value || canChange.value);

// ── The list ───────────────────────────────────────────────────────────────────────────────────
/** The business's own fields: searched and filtered with the rest, and written in the download. */
const own = useCustomFieldList<MemberRowOut>('staff.member');
/** The table's filters (its funnel): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const table = useServerTable<NonNullable<MemberListIn['sort']>>({ operation: 'staff.member.list', sort: 'name', filters: () => filterParams(filters.value) });
watch(filters, (now) => table.restart({ narrowed: Object.keys(now).length > 0 }));

/** The filters as the query takes them: Bookable is a yes/no and the Hub user its id. */
function filterParams(values: DataTableFilters): Partial<MemberListIn> {
  const { is_bookable: bookable, user_id: user, ...rest } = withoutCustomFields(values);
  return {
    ...rest,
    ...(bookable ? { is_bookable: bookable === 'true' } : {}),
    ...(user ? { user_id: String(user) } : {}),
    ...own.params(values),
  } as Partial<MemberListIn>;
}

const {
  data: result,
  status,
  pending,
  error,
  refresh,
} = useLiveList(
  'staff.member.list',
  () => table.query.value,
  () => table.windows.value,
);
const blocked = computed(() => blockingError(error.value));

/** One's own record, for «My record» (STAFF-F08). */
const { data: mine } = useLive('staff.member.mine', {});

/** Role (every one, by name) and Hub user filters search the server: there may be more than 100. */
const byRole = useSearchedFilter({
  value: () => filters.value.role_name,
  search: roleSearch(client, { activeOnly: false, by: 'name' }),
  nameOf: (name) => name,
});
const byAccount = useSearchedFilter({
  value: () => (canLink.value ? filters.value.user_id : undefined),
  search: accountSearch(client),
  nameOf: (id) => accountName(client, id),
});

/** The filters with no column of their own, after the columns' (the old table's order otherwise). */
const filterFields = computed<DataTableFilterField[]>(() => [
  { type: 'text', key: 'first_name', label: t('staff.members.filters.firstName') },
  { type: 'text', key: 'last_name', label: t('staff.members.filters.lastName') },
  { type: 'boolean', key: 'is_bookable', label: t('staff.members.filters.bookable') },
  { type: 'daterange', key: 'hire_date', label: t('staff.members.filters.hireDate'), keys: ['hire_date_from', 'hire_date_to'] },
  { type: 'text', key: 'color', label: t('staff.members.filters.color') },
  ...(canLink.value
    ? [{ ...byAccount.value, type: 'lookup' as const, key: 'user_id', label: t('staff.members.filters.user') }]
    : []),
  ...own.filterFields.value,
]);

const dash = (value: unknown): string => (value === null || value === undefined || value === '' ? '—' : String(value));

const columns = computed<DataTableColumn<MemberRowOut>[]>(() => [
  { key: 'name', label: t('staff.members.columns.name'), sortable: true, exportKey: 'full_name', format: (_, row) => row.full_name },
  { key: 'role_name', label: t('staff.members.columns.role'), sortable: true, priority: 2, minWidth: '9rem', format: dash, filter: byRole.value },
  ...(canContact.value
    ? [
        { key: 'email', label: t('staff.members.columns.email'), priority: 4, minWidth: '14rem', format: dash, filter: { type: 'text' as const } },
        { key: 'phone', label: t('staff.members.columns.phone'), hidden: true, minWidth: '8rem', format: (value: unknown) => dash(formatPhone(value as string | null)), filter: { type: 'text' as const } },
      ]
    : []),
  {
    key: 'status',
    label: t('staff.members.columns.status'),
    sortable: true,
    priority: 1,
    minWidth: '4.75rem',
    cell: 'status',
    format: (_, row) => t(`staff.memberStatus.${row.status}`),
    filter: { type: 'select', options: MEMBER_STATUSES.map((value) => ({ value, label: t(`staff.memberStatus.${value}`) })) },
  },
  ...(canPay
    ? [
        {
          key: 'hourly_rate',
          label: t('staff.members.columns.hourlyRate'),
          align: 'right' as const,
          priority: 3,
          format: (_: unknown, row: MemberRowOut) => (row.hourly_rate === null ? '—' : formatMoney(row.hourly_rate, locale.value, money.value)),
        },
      ]
    : []),
  ...own.columns.value,
]);

// ── Row actions ────────────────────────────────────────────────────────────────────────────────
/** What a row action was refused: above the table (a form's refusal stays in its dialog). */

const actions = computed<DataTableAction<MemberRowOut>[]>(() => [
  ...(canChange.value ? [{ id: 'edit', label: t('staff.members.actions.edit'), icon: 'create-outline' }] : []),
  ...(canDelete.value
    ? [
        {
          id: 'deactivate',
          label: t('staff.members.actions.deactivate'),
          icon: 'ban-outline',
          disabled: (row: MemberRowOut) => row.status !== 'active' && row.status !== 'on_leave',
        },
        { id: 'terminate', label: t('staff.members.actions.terminate'), icon: 'person-remove-outline', color: 'danger' },
      ]
    : []),
]);

/** The record open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<MemberRowOut | MemberDetailOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('staff.member.detail', { id }),
  readError: () => t('staff.members.loadError'),
  allowed: () => canChange.value,
});
const terminating = ref<MemberRowOut | null>(null);
const terminateOpen = ref(false);
const deactivating = ref<MemberRowOut | null>(null);
const deactivateOpen = ref(false);
const deactivation = useCommand('staff.member.deactivate');
const recordOpen = ref(false);

function onAction({ actionId, row }: { actionId: string; row: MemberRowOut }): void {
  if (actionId === 'edit' && canChange.value) openForm(row);
  else if (actionId === 'deactivate' && canDelete.value) {
    deactivating.value = row;
    deactivateOpen.value = true;
  } else if (actionId === 'terminate' && canDelete.value) {
    terminating.value = row;
    terminateOpen.value = true;
  }
}

function onRowClick(row: MemberRowOut): void {
  if (canChange.value) openForm(row);
}

async function deactivate(): Promise<void> {
  const row = deactivating.value;
  if (!row) return;
  try {
    await deactivation.run({ id: row.id });
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  } finally {
    deactivateOpen.value = false;
  }
}
</script>

<template>
  <AppPage
    :title="$t('staff.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('staff.tabs.label')"
  >
    <PageNotices
      testid="staff-members"
      :status="status"
      :error="error"
    />
    <StaffFigures v-if="!blocked" />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="record"
      testid="staff-members"
      fill
      server-side
      :table="table"
      searchable
      :filter-fields="filterFields"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('staff.members.entity.one'), many: $t('staff.members.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? error?.message : undefined"
      :addable="canAdd"
      :row-clickable="canChange"
      :actions="actions"
      :search-placeholder="$t('staff.members.search')"
      :labels="{ add: $t('staff.add'), loadError: $t('staff.members.loadError'), retry: $t('staff.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onAction"
      @row-click="onRowClick"
      @add="create()"
      @retry="refresh()"
    >
      <template #toolbar>
        <ion-button
          v-if="mine?.member"
          class="staff-members__mine"
          fill="outline"
          color="medium"
          data-testid="staff-members-mine"
          :aria-label="$t('staff.members.mine.button')"
          :title="$t('staff.members.mine.button')"
          @click="recordOpen = true"
        >
          <HubIcon
            slot="icon-only"
            name="ion:person-circle-outline"
          />
        </ion-button>
      </template>
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="memberStatusTone(row.status)"
          :label="$t(`staff.memberStatus.${row.status}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="staff-members-empty"
          icon="people-outline"
          :heading="table.filtered.value ? $t('staff.noResults') : $t('staff.members.empty')"
          :message="table.filtered.value ? $t('staff.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <MemberFormModal
      v-if="canAdd || canChange"
      v-model:open="formOpen"
      :member="editing"
      :copy-link="!!editing"
      :custom-fields="own.of(editing)"
    />
    <template v-if="canDelete">
      <TerminateDialog
        v-model:open="terminateOpen"
        :member="terminating"
      />
      <ConfirmDialog
        v-model:open="deactivateOpen"
        testid="staff-member-deactivate"
        tone="warning"
        confirm-icon="ion:ban-outline"
        :title="$t('staff.members.deactivate.title')"
        :message="$t('staff.members.deactivate.message', { name: deactivating?.full_name ?? '' })"
        :confirm-label="$t('staff.members.deactivate.confirm')"
        :pending="deactivation.pending.value"
        @confirm="deactivate"
      />
    </template>
    <MyRecordModal
      v-model:open="recordOpen"
      :record="mine?.member ?? null"
    />
  </AppPage>
</template>

<style scoped>
/* Boxed like the table's own toolbar buttons (38 px, radius 10). */
.staff-members__mine {
  min-height: 38px;
  margin: 0;
  --border-radius: 10px;
  --padding-start: 0.7rem;
  --padding-end: 0.7rem;
  font-size: 13px;
  text-transform: none;
}
</style>
