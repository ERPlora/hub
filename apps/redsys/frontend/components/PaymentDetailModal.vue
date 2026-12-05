<script setup lang="ts">
import { FormModal, formatDateTime, formatMoney, InlineFeedback, StatusPill, quantityWithUnit } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import type { PaymentRefundOut, PaymentStatus } from '../operations/payments';
import PaymentReceipt from './PaymentReceipt.vue';

const props = withDefaults(
  defineProps<{ paymentId: string; busyPayments?: ReadonlySet<string>; busyRefunds?: ReadonlySet<string> }>(),
  { busyPayments: () => new Set<string>(), busyRefunds: () => new Set<string>() },
);
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{
  print: [id: string];
  'payment-action': [{ id: string; action: 'mark-paid' | 'mark-not-paid' }];
  'refund-action': [{ refund: PaymentRefundOut; action: 'retry' | 'mark-done' }];
}>();

const { locale } = useBaseI18n();
const money = useBusinessMoney();
const zone = useBusinessZone();
const { data: payment, status, error, refresh } = useLive('redsys.payment.get', () => ({ id: props.paymentId }));
const showReceipt = shallowRef(false);
const amount = (cents: number) => formatMoney(cents, locale.value, money.value);
const when = (value: string) => formatDateTime(value, locale.value, { timeZone: zone.value });
const unconfirmed = computed(() => payment.value?.status === 'unconfirmed');
const paymentTone = computed(() => {
  const tones: Record<PaymentStatus, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
    unconfirmed: 'warning', paid: 'success', not_paid: 'neutral', refund_pending: 'danger', refunded: 'info', partly_refunded: 'info', test: 'warning',
  };
  return payment.value ? tones[payment.value.status] : 'neutral';
});
const toSettle = (refund: PaymentRefundOut) => refund.status !== 'done';
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="showReceipt ? (payment?.sale?.number ?? payment?.title ?? '') : (payment?.title ?? $t('redsys.payments.detail'))"
    readonly
    size="lg"
    phone-layout="fullscreen"
    testid="redsys-payment-detail-modal"
  >
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="redsys-payment-reconnecting"
    >
      {{ $t('redsys.payments.reconnecting') }}
    </InlineFeedback>
    <div
      v-if="!payment && status === 'loading'"
      data-testid="redsys-payment-loading"
    >
      <ion-spinner aria-hidden="true" />
      {{ $t('redsys.payments.loading') }}
    </div>
    <InlineFeedback
      v-else-if="!payment && error"
      tone="danger"
      :heading="$t('redsys.payments.detailError')"
      data-testid="redsys-payment-error"
    >
      {{ error.message }}
      <template #actions>
        <ion-button
          data-testid="redsys-payment-retry"
          @click="refresh()"
        >
          {{ $t('redsys.payments.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <template v-else-if="payment">
      <template v-if="showReceipt">
        <ion-button
          data-testid="redsys-payment-back"
          @click="showReceipt = false"
        >
          {{ $t('redsys.payments.backToDetail') }}
        </ion-button>
        <PaymentReceipt :payment-id="paymentId" />
      </template>
      <article
        v-else
        data-testid="redsys-payment-detail"
      >
        <StatusPill
          :label="$t(`redsys.payments.status.${payment.status}`)"
          :tone="paymentTone"
        />
        <div>
          <div>
            <div>{{ $t('redsys.payments.columns.amount') }}</div>
            <strong>{{ amount(payment.amount) }}</strong>
          </div>
          <div>
            <div>{{ $t('redsys.payments.columns.order_number') }}</div>
            <span>{{ payment.order_number }}</span>
          </div>
          <div v-if="payment.authorization_code">
            <div>{{ $t('redsys.payments.authorization') }}</div>
            <span>{{ payment.authorization_code }}</span>
          </div>
          <div v-if="payment.environment === 'test'">
            <div>{{ $t('redsys.settings.environment') }}</div>
            <span>{{ $t('redsys.settings.environments.test') }}</span>
          </div>
          <div v-if="payment.sale">
            <div>{{ $t('redsys.payments.sale') }}</div>
            <ion-button
              v-if="payment.sale.opens"
              data-testid="redsys-payment-sale"
              @click="showReceipt = true"
            >
              {{ payment.sale.number }}
            </ion-button>
            <span v-else>{{ payment.sale.number }}</span>
          </div>
          <div v-if="payment.decided_by">
            <div>
              {{ $t('redsys.payments.decidedBy', { name: payment.decided_by }) }}
              <p v-if="payment.decided_at">
                {{ when(payment.decided_at) }}
              </p>
            </div>
          </div>
        </div>

        <h2>{{ $t('redsys.payments.lines') }}</h2>
        <div>
          <div
            v-for="line in payment.lines"
            :key="line.id"
          >
            <div>
              <h3>{{ line.name }}</h3>
              <p>{{ quantityWithUnit(line.quantity, line.unit, locale) }} · {{ amount(line.amount) }}</p>
              <p v-if="line.modifiers.length || line.components.length">
                {{ [...line.modifiers, ...line.components].join(', ') }}
              </p>
            </div>
          </div>
        </div>

        <ion-button
          v-if="payment.sale"
          :aria-label="$t('redsys.payments.actions.print')"
          :title="$t('redsys.payments.actions.print')"
          :disabled="busyPayments.has(payment.id)"
          data-testid="redsys-payment-print"
          @click="emit('print', payment.id)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:receipt-outline"
          />
        </ion-button>
        <template v-if="unconfirmed">
          <ion-button
            color="success"
            :aria-label="$t('redsys.payments.actions.mark-paid')"
            :title="$t('redsys.payments.actions.mark-paid')"
            :disabled="busyPayments.has(payment.id)"
            data-testid="redsys-payment-mark-paid"
            @click="emit('payment-action', { id: payment.id, action: 'mark-paid' })"
          >
            <HubIcon
              slot="icon-only"
              name="ion:checkmark-outline"
            />
          </ion-button>
          <ion-button
            color="danger"
            :aria-label="$t('redsys.payments.actions.mark-not-paid')"
            :title="$t('redsys.payments.actions.mark-not-paid')"
            :disabled="busyPayments.has(payment.id)"
            data-testid="redsys-payment-mark-not-paid"
            @click="emit('payment-action', { id: payment.id, action: 'mark-not-paid' })"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close-outline"
            />
          </ion-button>
        </template>

        <template v-if="payment.refunds.length">
          <h2>{{ $t('redsys.payments.refunds') }}</h2>
          <div>
            <div
              v-for="refund in payment.refunds"
              :key="refund.id"
            >
              <div>
                <h3>{{ amount(refund.amount) }} · {{ $t(`redsys.payments.refundReasons.${refund.reason}`) }}</h3>
                <p>{{ when(refund.created_at) }} · {{ $t(`redsys.payments.refundStatus.${refund.status}`) }}</p>
                <p v-if="refund.response_code">
                  {{ refund.response_code }}
                </p>
                <p v-if="refund.resolved_by">
                  {{ $t('redsys.payments.resolvedBy', { name: refund.resolved_by }) }}
                  <span v-if="refund.resolved_at"> · {{ when(refund.resolved_at) }}</span>
                </p>
              </div>
              <template v-if="toSettle(refund)">
                <ion-button
                  :disabled="busyRefunds.has(refund.id)"
                  :data-testid="`redsys-refund-${refund.id}-retry`"
                  @click="emit('refund-action', { refund, action: 'retry' })"
                >
                  {{ $t('redsys.payments.actions.retry') }}
                </ion-button>
                <ion-button
                  color="success"
                  :aria-label="$t('redsys.payments.actions.mark-done')"
                  :title="$t('redsys.payments.actions.mark-done')"
                  :disabled="busyRefunds.has(refund.id)"
                  :data-testid="`redsys-refund-${refund.id}-mark-done`"
                  @click="emit('refund-action', { refund, action: 'mark-done' })"
                >
                  <HubIcon
                    slot="icon-only"
                    name="ion:checkmark-done-outline"
                  />
                </ion-button>
              </template>
            </div>
          </div>
        </template>
      </article>
    </template>
  </FormModal>
</template>
