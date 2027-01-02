<script setup lang="ts">
// SERVICE-F16 «Ver quién ha comprado un bono»: «Sold vouchers — {package}» lists `service.grant.list` live in a
// server-side table, the most recent first. Spend a session (SERVICE-F21), Adjust (SERVICE-F18) and Void (SERVICE-F17)
// are the row's actions where they apply and for whoever may; each opens its dialog.
import { DataTable, type DataTableAction, type DataTableColumn, EmptyState, StatusPill, useLiveList, useServerTable } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../composables/useT';
import { formatDate, formatMoney, sessionsAndDays, useBusinessMoney } from '../lib/format';
import { byWhom } from '../../../../base/frontend/lib/who-acted';
import type { GrantListIn, GrantOut, ListedGrantOut, PackageOut } from '../../../../frontend/generated/operation-types/service';
import GrantAdjustModal from './GrantAdjustModal.vue';
import GrantRedeemModal from './GrantRedeemModal.vue';
import GrantVoidModal from './GrantVoidModal.vue';
import SheetModal from './SheetModal.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ pkg: PackageOut }>();
const open = defineModel<boolean>('open', { default: false });

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const zone = useBusinessZone();
const session = useSession();

const table = useServerTable<NonNullable<GrantListIn['sort']>>({ sort: '-granted_at' });
const { data: result, status, pending, error, refresh } = useLiveList(
  'service.grant.list',
  () => ({ package_id: props.pkg.id, sort: table.query.value.sort }),
  () => table.windows.value,
);

const day = (value: string | null) => formatDate(value, locale.value, zone.value);

function sessions(grant: ListedGrantOut): string {
  const left = grant.remaining === null ? t('service.grants.noLimit') : t('service.grants.left', { count: grant.remaining });
  return `${t('service.grants.used', { count: grant.used })} · ${left}`;
}

function changes(grant: ListedGrantOut): string {
  const lines: string[] = [];
  if (grant.uses_added || grant.days_added) lines.push(t('service.grants.given', sessionsAndDays(t, grant.uses_added, grant.days_added)));
  if (grant.uses_removed) lines.push(t('service.grants.corrected', sessionsAndDays(t, grant.uses_removed, 0)));
  if (grant.status === 'voided') lines.push(`${t('service.grants.voidedBy', { who: byWhom(t, grant.voided_by, grant.voided_by_platform), when: day(grant.voided_at) })} — ${grant.void_reason}`);
  return lines.join('\n');
}

const columns = computed<DataTableColumn<ListedGrantOut>[]>(() => [
  {
    key: 'customer',
    label: t('service.grants.columns.customer'),
    format: (_, row) => row.customer_name ?? t('service.grants.customerRef', { id: row.customer_id }),
  },
  { key: 'status', label: t('service.grants.columns.status'), priority: 1, cell: 'status' },
  { key: 'sessions', label: t('service.grants.columns.sessions'), priority: 2, format: (_, row) => sessions(row) },
  { key: 'granted_at', label: t('service.grants.columns.sold'), sortable: true, priority: 3, format: (_, row) => day(row.granted_at) },
  {
    key: 'amount',
    label: t('service.grants.columns.amount'),
    sortable: true,
    priority: 4,
    align: 'right',
    format: (_, row) => formatMoney(row.amount, locale.value, money.value),
  },
  {
    key: 'expires_at',
    label: t('service.grants.columns.expiry'),
    priority: 5,
    format: (_, row) => (row.expires_at ? day(row.expires_at) : t('service.grants.noExpiry')),
  },
  { key: 'sale_number', label: t('service.grants.columns.sale'), priority: 6, format: (_, row) => row.sale_number ?? '' },
  { key: 'changes', label: t('service.grants.columns.changes'), priority: 7, cell: 'changes' },
]);

/** Where «Spend a session» applies: a voucher not voided, not expired and with a session left (or no limit). The
 *  server still has the last word (`service.grant.redeem_check`, in the dialog). */
const spendable = (grant: GrantOut): boolean => grant.status === 'active' && !grant.is_expired && grant.remaining !== 0;

const actions = computed<DataTableAction<ListedGrantOut>[]>(() => [
  ...(session.can('service.redeem_package')
    ? [{ id: 'redeem', label: t('service.grants.redeem'), icon: 'checkmark-circle-outline', hidden: (row: ListedGrantOut) => !spendable(row) }]
    : []),
  ...(session.can('service.adjust_grant')
    ? [{ id: 'adjust', label: t('service.grants.adjust'), icon: 'options-outline', hidden: (row: ListedGrantOut) => !row.can_adjust }]
    : []),
  ...(session.can('service.void_grant')
    ? [{ id: 'void', label: t('service.grants.void'), icon: 'ban-outline', color: 'danger', hidden: (row: ListedGrantOut) => !row.can_void }]
    : []),
]);

const voiding = ref<GrantOut | null>(null);
const voidOpen = ref(false);
const adjusting = ref<GrantOut | null>(null);
const adjustOpen = ref(false);
const redeeming = ref<GrantOut | null>(null);
const redeemOpen = ref(false);

function onAction({ actionId, row }: { actionId: string; row: ListedGrantOut }): void {
  if (actionId === 'redeem') {
    redeeming.value = row;
    redeemOpen.value = true;
  } else if (actionId === 'adjust') {
    adjusting.value = row;
    adjustOpen.value = true;
  } else if (actionId === 'void') {
    voiding.value = row;
    voidOpen.value = true;
  }
}
</script>

<template>
  <SheetModal
    v-model:open="open"
    testid="service-grants"
    :title="`${t('service.grants.title')} — ${pkg.name}`"
  >
    <DataTable
      testid="service-grants"
      server-side
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: t('service.grants.entity.one'), many: t('service.grants.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) ? error?.message || t('service.grants.error') : undefined"
      :actions="actions"
      :labels="{ loadError: t('service.grants.error'), retry: t('service.live.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="row.status === 'voided' ? 'neutral' : 'success'"
          :label="t(`service.grants.status.${row.status}`)"
        />
        <StatusPill
          v-if="row.is_expired"
          size="sm"
          tone="warning"
          :label="t('service.grants.expired')"
        />
      </template>
      <template #changes="{ row }">
        <span class="service-grants__changes">{{ changes(row) }}</span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="service-grants-empty"
          icon="people-outline"
          :heading="t('service.grants.empty')"
        />
      </template>
    </DataTable>
  </SheetModal>
  <GrantVoidModal
    v-model:open="voidOpen"
    :grant="voiding"
  />
  <GrantAdjustModal
    v-model:open="adjustOpen"
    :grant="adjusting"
  />
  <GrantRedeemModal
    v-model:open="redeemOpen"
    :grant="redeeming"
    :pkg="pkg"
  />
</template>

<style scoped>
.service-grants__changes {
  white-space: pre-line;
}
</style>
