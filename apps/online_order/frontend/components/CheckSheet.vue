<script setup lang="ts">
// «Your check» (REDSYS-F03): what the table has had and is left to charge, as Sales keeps it (also what the waiter noted
// and what another phone ordered), with its discount and total, and «Pay by card». A refusal says its reason right above
// the button, where the customer is about to tap.
import { FormModal, formatMoney, InlineFeedback, type Money, orderTicketQuantity } from '@erplora/ui/components';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSpinner } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { signedMoney } from '../../../sale/frontend/lib/format';
import type { TableCheckLineOut, TableCheckOut } from '../operations/table-payment';

const props = defineProps<{
  check: TableCheckOut | null;
  money: Money | undefined;
  loading: boolean;
  failed: boolean;
  payError: string | null;
  paying: boolean;
}>();
const open = defineModel<boolean>('open', { required: true });
defineEmits<{ pay: []; retry: [] }>();

const { t, locale } = useBaseI18n();
const money = (minor: number) => formatMoney(minor, locale.value, props.money);
const offered = computed(() => (props.check?.payable ? props.check : null));
const total = computed(() => money(offered.value?.total ?? 0));

function served(line: TableCheckLineOut): string {
  return [...line.modifiers, ...line.components].join(', ');
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="t('online_order.check.title')"
    :submit-label="t('online_order.check.pay', { total })"
    :submit-disabled="!offered || loading"
    :pending="paying"
    size="md"
    testid="oo-check-sheet"
    @submit="$emit('pay')"
  >
    <p
      v-if="loading"
      role="status"
      data-testid="oo-check-loading"
    >
      <ion-spinner name="crescent" />
      {{ t('online_order.check.loading') }}
    </p>
    <InlineFeedback
      v-else-if="failed"
      tone="danger"
      role="alert"
      data-testid="oo-check-error"
    >
      {{ t('online_order.check.loadError') }}
      <template #actions>
        <ion-button
          fill="clear"
          data-testid="oo-check-retry"
          @click="$emit('retry')"
        >
          {{ t('online_order.menu.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <!-- The check opens on its lines, not on its first button. -->
    <ion-list
      v-else-if="offered"
      lines="inset"
      data-autofocus
      tabindex="-1"
      data-testid="oo-check-lines"
    >
      <ion-item
        v-for="line in offered.lines"
        :key="line.id"
        :class="{ 'ion-padding-start': line.is_child }"
        :data-child="String(line.is_child)"
        :data-testid="`oo-check-line-${line.id}`"
      >
        <ion-label class="ion-text-wrap">
          <h3>{{ orderTicketQuantity(line.quantity, line.unit, locale) }} {{ line.name }}</h3>
          <p v-if="served(line)">
            {{ served(line) }}
          </p>
        </ion-label>
        <ion-note slot="end">
          {{ money(line.amount) }}
        </ion-note>
      </ion-item>
      <ion-item
        v-if="offered.discount"
        data-testid="oo-check-discount"
      >
        <ion-label>{{ t('online_order.check.discount') }}</ion-label>
        <ion-note slot="end">
          {{ signedMoney('−', offered.discount, locale, props.money) }}
        </ion-note>
      </ion-item>
      <ion-item
        lines="none"
        data-testid="oo-check-total"
      >
        <ion-label>
          <strong>{{ t('online_order.order.total') }}</strong>
        </ion-label>
        <ion-note slot="end">
          <strong>{{ total }}</strong>
        </ion-note>
      </ion-item>
    </ion-list>
    <InlineFeedback
      v-if="payError"
      class="ion-margin-top"
      tone="danger"
      role="alert"
      data-testid="oo-check-pay-error"
    >
      {{ payError }}
    </InlineFeedback>
  </FormModal>
</template>
