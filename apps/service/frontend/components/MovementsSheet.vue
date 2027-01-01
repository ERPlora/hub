<script setup lang="ts">
// SERVICE-F19 «Ver los movimientos de un bono»: «Voucher movements — {package}» lists `service.movement.list` live in
// a server-side table, the most recent first: each session with its step and its service, and each courtesy and
// correction with what moved, who and why; a session spent outside the till (SERVICE-F21), who spent it and its note.
import { DataTable, type DataTableColumn, EmptyState, StatusPill, useLiveList, useServerTable } from '@erplora/ui/components';
import { computed } from 'vue';

import { byWhom } from '../../../../base/frontend/lib/who-acted';
import { useLocale, useT } from '../composables/useT';
import { formatDate, sessionsAndDays } from '../lib/format';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import type { MovementKind, MovementOut } from '../operations/movements';
import type { PackageOut } from '../operations/packages';
import SheetModal from './SheetModal.vue';

import { readFailed } from '../../../../base/frontend/lib/live-read';
const props = defineProps<{ pkg: PackageOut }>();
const open = defineModel<boolean>('open', { default: false });

const TONE: Record<MovementKind, 'success' | 'info' | 'warning' | 'neutral'> = {
  held: 'info',
  consumed: 'success',
  released: 'neutral',
  expired: 'neutral',
  returned: 'warning',
  adjusted: 'info',
  corrected: 'warning',
};
/** The steps of a session (SERVICE-F22–F27): what is shown is its service. */
const SESSION: readonly MovementKind[] = ['held', 'consumed', 'released', 'expired', 'returned'];

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();

const table = useServerTable({ sort: '-at' });
const { data: result, status, pending, error, refresh } = useLiveList('service.movement.list', () => ({ package_id: props.pkg.id }), () => table.windows.value);

function what(movement: MovementOut): string {
  if (SESSION.includes(movement.kind)) return movement.service_name ?? t('service.movements.noService');
  const counts = sessionsAndDays(t, Math.abs(movement.uses_delta), movement.days_delta);
  return movement.kind === 'corrected' ? t('service.movements.correctedDelta', counts) : t('service.movements.given', counts);
}

function andWhy(said: string, why: string): string {
  return why ? `${said} — ${why}` : said;
}

function who(movement: MovementOut): string {
  const named = { who: byWhom(t, movement.actor, movement.by_platform) };
  if (movement.kind === 'released') return t('service.movements.releasedBy', named);
  if (movement.kind === 'returned') return andWhy(t('service.movements.returnedBy', named), movement.reason);
  // One of the till says neither: its sale is its why.
  if (movement.kind === 'consumed' && !movement.at_till) return andWhy(t('service.movements.spentBy', named), movement.note);
  if (SESSION.includes(movement.kind)) return '';
  const key = movement.kind === 'corrected' ? 'service.movements.correctedBy' : 'service.movements.givenBy';
  return andWhy(t(key, named), movement.reason);
}

const columns = computed<DataTableColumn<MovementOut>[]>(() => [
  { key: 'at', label: t('service.movements.columns.date'), minWidth: '6.5rem', format: (_, row) => formatDate(row.at, locale.value, zone.value) },
  { key: 'kind', label: t('service.movements.columns.movement'), priority: 1, cell: 'kind' },
  { key: 'what', label: t('service.movements.columns.detail'), priority: 2, minWidth: '8rem', cell: 'what' },
  { key: 'customer', label: t('service.movements.columns.customer'), priority: 3, minWidth: '9rem', cell: 'customer' },
  { key: 'who', label: t('service.movements.columns.who'), priority: 4, minWidth: '11rem', cell: 'who' },
  { key: 'member_name', label: t('service.movements.columns.professional'), priority: 5, minWidth: '9rem', cell: 'member' },
  { key: 'sale_number', label: t('service.movements.columns.sale'), priority: 6, format: (_, row) => row.sale_number ?? '' },
]);
</script>

<template>
  <SheetModal
    v-model:open="open"
    testid="service-movements"
    :title="`${t('service.movements.title')} — ${pkg.name}`"
  >
    <DataTable
      testid="service-movements"
      server-side
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :entity-label="{ one: t('service.movements.entity.one'), many: t('service.movements.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) ? error?.message || t('service.movements.error') : undefined"
      :labels="{ loadError: t('service.movements.error'), retry: t('service.live.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @retry="refresh()"
    >
      <template #kind="{ row }">
        <StatusPill
          size="sm"
          :tone="TONE[row.kind]"
          :label="t(`service.movements.kind.${row.kind}`)"
        />
      </template>
      <template #what="{ row }">
        <span>{{ what(row) }}</span>
      </template>
      <template #customer="{ row }">
        <span>{{ row.customer_name ?? row.customer_id }}</span>
      </template>
      <template #who="{ row }">
        <span>{{ who(row) }}</span>
      </template>
      <template #member="{ row }">
        <span>{{ row.member_name ?? '' }}</span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="service-movements-empty"
          icon="time-outline"
          :heading="t('service.movements.empty')"
        />
      </template>
    </DataTable>
  </SheetModal>
</template>
