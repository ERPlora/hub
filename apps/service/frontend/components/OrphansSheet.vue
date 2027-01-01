<script setup lang="ts">
// SERVICE-F30 «Rescatar los bonos sin cliente»: «Vouchers with no customer» lists `service.grant.list_orphans` live in
// a server-side table, the most recent first: what is left, the voucher, the amount (in the business's currency), when
// the card was deleted, «Expired» if it is, and the customer's reference — no name, email or phone.
import { DataTable, type DataTableColumn, EmptyState, StatusPill, useLiveList, useServerTable } from '@erplora/ui/components';
import { computed } from 'vue';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../composables/useT';
import { formatDate, formatMoney, useBusinessMoney } from '../lib/format';
import type { OrphanOut } from '../../../../frontend/generated/operation-types/service';
import SheetModal from './SheetModal.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const open = defineModel<boolean>('open', { default: false });

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const zone = useBusinessZone();

const table = useServerTable({ sort: '-customer_deleted_at' });
const { data: result, status, pending, error, refresh } = useLiveList('service.grant.list_orphans', () => ({}), () => table.windows.value);

function left(orphan: OrphanOut): string {
  if (orphan.remaining === null) return t('service.orphans.unlimited');
  return orphan.remaining > 0 ? t('service.orphans.remaining', { count: orphan.remaining }) : t('service.orphans.noValue');
}

const columns = computed<DataTableColumn<OrphanOut>[]>(() => [
  { key: 'package_name', label: t('service.orphans.columns.voucher') },
  { key: 'remaining', label: t('service.orphans.columns.left'), priority: 1, cell: 'left' },
  { key: 'amount', label: t('service.orphans.columns.amount'), priority: 2, align: 'right', format: (_, row) => formatMoney(row.amount, locale.value, money.value) },
  { key: 'customer_deleted_at', label: t('service.orphans.columns.deleted'), priority: 3, format: (_, row) => formatDate(row.customer_deleted_at, locale.value, zone.value) },
  // A reference is one long word: shown whole or under the row, never cut.
  { key: 'customer_id', label: t('service.orphans.columns.reference'), priority: 4, minWidth: '19rem' },
]);
</script>

<template>
  <SheetModal
    v-model:open="open"
    testid="service-orphans"
    :title="t('service.orphans.title')"
  >
    <DataTable
      testid="service-orphans"
      server-side
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :entity-label="{ one: t('service.orphans.entity.one'), many: t('service.orphans.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) ? error?.message || t('service.orphans.error') : undefined"
      :labels="{ loadError: t('service.orphans.error'), retry: t('service.live.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @retry="refresh()"
    >
      <template #left="{ row }">
        <StatusPill
          size="sm"
          :tone="row.remaining === 0 ? 'neutral' : 'warning'"
          :label="left(row)"
        />
        <StatusPill
          v-if="row.is_expired"
          size="sm"
          tone="neutral"
          :label="t('service.orphans.expired')"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="service-orphans-empty"
          icon="gift-outline"
          :heading="t('service.orphans.empty')"
        />
      </template>
    </DataTable>
  </SheetModal>
</template>
