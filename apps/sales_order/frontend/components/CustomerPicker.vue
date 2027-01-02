<script setup lang="ts">
// Choose the customer (SALES_ORDER-F01): «Recent» (the three with the newest orders) and the customers by name, searched
// by name or tax ID on the server, each with their town, their last order and what they owe (the overdue part in red).
import { DataTable, EmptyState, formatMoney, useLiveList, useServerTable } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { CustomerRow } from '../../../../frontend/generated/operation-types/sales_order';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailure } from '../../../../base/frontend/lib/live-read';

defineEmits<{ choose: [customer: CustomerRow] }>();

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();
const money = useBusinessMoney();
// The server orders the customers by name: the table has no sort of its own.
const table = useServerTable({ sort: 'name' });
const words = computed(() => table.query.value.search);

const { data, status, pending, error, refresh } = useLiveList(
  'sales_order.order.customers',
  () => (words.value ? { search: words.value } : {}),
  () => table.windows.value,
);

const amount = (cents: number) => formatMoney(cents, locale.value, money.value);
const day = (iso: string) => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: zone.value }).format(new Date(iso));
const recent = computed(() => (words.value ? [] : (data.value?.recent ?? [])));
const columns = computed(() => [
  { key: 'name', label: t('sales_order.customers.columns.customer'), cell: 'customer' },
  { key: 'last_order_at', label: t('sales_order.customers.columns.lastOrder'), cell: 'last', priority: 2 },
  { key: 'owed', label: t('sales_order.customers.columns.owed'), cell: 'owed', align: 'right' as const, priority: 1 },
]);
</script>

<template>
  <div class="customer-picker">
    <template v-if="recent.length">
      <h3 class="customer-picker__group">
        {{ $t('sales_order.customers.recent') }}
      </h3>
      <div
        class="customer-picker__recent"
        role="group"
        :aria-label="$t('sales_order.customers.recent')"
      >
        <ion-button
          v-for="customer in recent"
          :key="customer.id"
          data-testid="sales-order-recent"
          fill="outline"
          size="small"
          @click="$emit('choose', customer)"
        >
          {{ customer.name }}
        </ion-button>
      </div>
    </template>
    <h3 class="customer-picker__group">
      {{ $t('sales_order.customers.all') }}
    </h3>
    <DataTable
      v-model:search="table.search.value"
      testid="sales-order-customers"
      server-side
      searchable
      row-clickable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :loading="pending"
      :error="readFailure(status, error, data !== undefined)?.message"
      :search-placeholder="$t('sales_order.customers.search')"
      :entity-label="{ one: $t('sales_order.customers.entity.one'), many: $t('sales_order.customers.entity.many') }"
      :labels="{ loadError: $t('sales_order.customers.loadError'), retry: $t('sales_order.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @row-click="$emit('choose', $event)"
      @retry="refresh()"
    >
      <template #customer="{ row }">
        <span
          data-testid="sales-order-customer-cell"
          class="customer-picker__who"
        >
          <strong>{{ row.name }}</strong>
          <span class="customer-picker__town">{{ row.city }}</span>
        </span>
      </template>
      <template #last="{ row }">
        <span data-testid="sales-order-customer-last">{{ row.last_order_at ? day(row.last_order_at) : '—' }}</span>
      </template>
      <template #owed="{ row }">
        <span
          data-testid="sales-order-customer-owed"
          class="customer-picker__owed"
        >
          <span>{{ row.owed ? amount(row.owed) : '—' }}</span>
          <span
            v-if="row.overdue"
            class="customer-picker__overdue"
          >{{ $t('sales_order.customers.overdue', { amount: amount(row.overdue) }) }}</span>
        </span>
      </template>
      <template #empty>
        <EmptyState
          icon="people-outline"
          :heading="words ? $t('sales_order.customers.noResults', { query: words }) : $t('sales_order.customers.empty')"
          :message="words ? undefined : $t('sales_order.customers.emptyMessage')"
        />
      </template>
    </DataTable>
  </div>
</template>

<style scoped>
.customer-picker {
  display: grid;
  gap: 8px;
  padding: 8px 12px 16px;
}

.customer-picker__group {
  margin: 8px 4px 0;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ep-text-muted, #5f6b7a);
}

.customer-picker__recent {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.customer-picker__who,
.customer-picker__owed {
  display: grid;
  gap: 2px;
}

.customer-picker__town {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.customer-picker__owed {
  justify-items: end;
  font-variant-numeric: tabular-nums;
}

.customer-picker__overdue {
  font-size: 0.8125rem;
  color: var(--ion-color-danger, #c5000f);
}
</style>
