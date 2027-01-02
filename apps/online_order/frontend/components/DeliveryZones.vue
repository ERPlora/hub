<script setup lang="ts">
// The delivery zones of Settings, live and by name. «+» adds one and Edit changes it in its window; Delete asks first.
// With delivery on and no zone nobody can order delivery, so the empty list says that instead, with «Add zone».
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  EmptyState,
  formatMoney,
  InlineFeedback,
  useConfirm,
  useLiveAllRows,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref } from 'vue';

import type { DeliveryZoneOut } from '../../../../frontend/generated/operation-types/online_order';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import DeliveryZoneFormModal from './DeliveryZoneFormModal.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

defineProps<{
  /** Whether «Orders ahead for delivery» is on in the settings form, saved or not. */
  deliveryOn: boolean;
}>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const { confirm } = useConfirm();
const list = useLiveAllRows('online_order.delivery_zone.list');
const deletion = useCommand('online_order.delivery_zone.delete');

const amount = (cents: number, none: string) => (cents ? formatMoney(cents, locale.value, money.value) : t(none));

const columns = computed<DataTableColumn<DeliveryZoneOut>[]>(() => [
  { key: 'name', label: t('online_order.zones.columns.name') },
  { key: 'postal_codes', label: t('online_order.zones.columns.postalCodes'), priority: 3, minWidth: '12rem', format: (_, row) => row.postal_codes.join(', ') },
  {
    key: 'min_order',
    label: t('online_order.zones.columns.minOrder'),
    priority: 2,
    minWidth: '7.5rem',
    format: (_, row) => amount(row.min_order, 'online_order.zones.noMinimum'),
  },
  {
    key: 'delivery_fee',
    label: t('online_order.zones.columns.deliveryFee'),
    priority: 1,
    minWidth: '8.5rem',
    format: (_, row) => amount(row.delivery_fee, 'online_order.zones.free'),
  },
]);

const actions = computed<DataTableAction<DeliveryZoneOut>[]>(() => [
  { id: 'edit', label: t('online_order.zones.actions.edit'), icon: 'ion:create-outline' },
  { id: 'delete', label: t('online_order.zones.actions.delete'), icon: 'ion:trash-outline', color: 'danger' },
]);

const formOpen = ref(false);
const editing = ref<DeliveryZoneOut | null>(null);

function openForm(zone: DeliveryZoneOut | null): void {
  editing.value = zone;
  formOpen.value = true;
}

async function remove(zone: DeliveryZoneOut): Promise<void> {
  const yes = await confirm({
    title: t('online_order.zones.delete.title', { name: zone.name }),
    message: t('online_order.zones.delete.message'),
    confirmLabel: t('online_order.zones.delete.confirm'),
    tone: 'danger',
  });
  if (!yes) return;
  try {
    await deletion.run({ id: zone.id });
    toastSuccess(t('online_order.zones.deleted', { name: zone.name }));
  } catch (error) {
    toastError(error instanceof Error && error.message ? error.message : t('online_order.zones.failed'));
  }
}

function onAction({ actionId, row }: DataTableActionEvent<DeliveryZoneOut>): void {
  if (actionId === 'edit') openForm(row);
  else void remove(row);
}
</script>

<template>
  <section
    class="settings-card"
    data-testid="online-order-zones-section"
  >
    <h2
      class="settings-card__title"
      data-testid="online-order-zones-title"
    >
      {{ t('online_order.zones.title') }}
    </h2>
    <InlineFeedback
      v-if="list.status.value === 'reconnecting'"
      tone="warning"
      data-testid="online-order-zones-reconnecting"
    >
      {{ t('online_order.zones.reconnecting') }}
    </InlineFeedback>
    <DataTable
      testid="online-order-zones"
      :rows="list.rows.value"
      row-key="id"
      :columns="columns"
      :actions="actions"
      :entity-label="{ one: t('online_order.zones.entity.one'), many: t('online_order.zones.entity.many') }"
      addable
      :loading="list.pending.value"
      :error="readFailed(list.status.value, list.error.value, list.complete.value) ? (list.error.value?.message ?? t('online_order.zones.loadError')) : undefined"
      :labels="{ add: t('online_order.zones.add'), loadError: t('online_order.zones.loadError'), retry: t('online_order.zones.retry') }"
      route-query
      @add="openForm(null)"
      @action="onAction"
      @retry="list.refresh()"
    >
      <template #empty>
        <InlineFeedback
          v-if="deliveryOn"
          tone="warning"
          data-testid="online-order-zones-none"
        >
          {{ t('online_order.zones.none') }}
          <template #actions>
            <ion-button
              fill="clear"
              data-testid="online-order-zones-none-add"
              @click="openForm(null)"
            >
              {{ t('online_order.zones.add') }}
            </ion-button>
          </template>
        </InlineFeedback>
        <EmptyState
          v-else
          data-testid="online-order-zones-empty"
          icon="home-outline"
          :heading="t('online_order.zones.empty')"
          :message="t('online_order.zones.emptyMessage')"
        />
      </template>
    </DataTable>
    <DeliveryZoneFormModal
      v-model:open="formOpen"
      :zone="editing"
    />
  </section>
</template>
