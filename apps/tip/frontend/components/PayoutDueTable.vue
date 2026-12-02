<script setup lang="ts">
// The report's view «To pay» (TIP-F13, TIP-F12): what is owed to the team as of today, as `tip.payout.due` gives it. A
// pending amount below zero (they declared more than was theirs) is shown as it is; the pending payout does not
// subtract it.
import { DataTable, type DataTableColumn, EmptyState, StatCard } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { formatMoney } from '../../../sale/frontend/lib/format';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { PendingOut, PendingRowOut } from '../operations/payouts';

const props = defineProps<{
  /** None while it loads. */
  due: PendingOut | undefined;
  loading: boolean;
  error?: string;
}>();
const emit = defineEmits<{ retry: [] }>();

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();

const inMoney = (cents: number): string => formatMoney(cents, locale.value, money.value);
const pending = computed(() => (props.due ? inMoney(props.due.pending) : null));

const columns = computed<DataTableColumn<PendingRowOut>[]>(() => [
  { key: 'member_name', label: t('tip.report.columns.person'), priority: 'high' },
  { key: 'paid', label: t('tip.report.due.columns.paid'), align: 'right', format: (_, row) => inMoney(row.paid) },
  { key: 'pending', label: t('tip.report.due.columns.pending'), align: 'right', priority: 'high', format: (_, row) => inMoney(row.pending) },
]);
</script>

<template>
  <div class="ep-stat-grid ion-margin-bottom">
    <StatCard
      :label="$t('tip.report.due.pending')"
      :value="pending"
      icon="ion:time-outline"
      :tone="6"
      :loading="!due"
      testid="tip-report-due-pending"
    />
  </div>
  <DataTable
    testid="tip-report-due"
    fill
    :rows="due?.rows ?? []"
    row-key="member_id"
    :page-size="100"
    :page-size-chooser="false"
    :views="['table', 'cards']"
    :card-title="(row: PendingRowOut) => row.member_name"
    :card-icon="() => 'wallet-outline'"
    :entity-label="{ one: $t('tip.report.entity.one'), many: $t('tip.report.entity.many') }"
    :loading="loading"
    :error="error"
    :labels="{ loading: $t('tip.report.loading'), loadError: $t('tip.report.loadError'), retry: $t('sale.live.retry') }"
    :columns="columns"
    @retry="emit('retry')"
  >
    <template #toolbar>
      <slot name="toolbar" />
    </template>
    <template #empty>
      <EmptyState
        data-testid="tip-report-due-empty"
        icon="checkmark-done-outline"
        :heading="$t('tip.report.due.empty')"
        :message="$t('tip.report.due.emptyMessage')"
      />
    </template>
  </DataTable>
</template>
