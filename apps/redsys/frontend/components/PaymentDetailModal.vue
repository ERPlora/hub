<script setup lang="ts">
// The window of one online payment, at its own address with «Copy link»: its facts, what was paid line by line, its sale
// (which opens its document of Sales) and its refunds. What a person does here, the page does: this window only asks for it, so a decision made
// from a row or from here waits and is said the same way.
import { FormModal, formatDateTime, formatMoney, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { byWhom, whoDidIt } from '../../../../base/frontend/lib/who-acted';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import CheckDiscountItem from '../../../sale/frontend/components/CheckDiscountItem.vue';
import CheckLineItems from '../../../sale/frontend/components/CheckLineItems.vue';
import DocumentModal from '../../../sale/frontend/components/document/DocumentModal.vue';
import { type Decision, type Settlement, settles, statusTone } from '../lib/payments';
import type { PaymentRefundOut } from '../../../../frontend/generated/operation-types/redsys';

const props = withDefaults(defineProps<{ paymentId: string; busy?: ReadonlySet<string> }>(), { busy: () => new Set<string>() });
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ print: []; decide: [action: Decision]; settle: [{ refund: PaymentRefundOut; action: Settlement }] }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const zone = useBusinessZone();
const session = useSession();
const canDecide = computed(() => session.can('redsys.change_payment'));
const { data: payment, status, pending, error, refresh } = useLive('redsys.payment.get', () => ({ id: props.paymentId }));
const saleOpen = shallowRef(false);
const held = computed(() => props.busy.has(props.paymentId));

const amount = (cents: number): string => formatMoney(cents, locale.value, money.value);
const when = (value: string): string => formatDateTime(value, locale.value, { timeZone: zone.value });
const decided = computed(() => {
  const shown = payment.value;
  if (!shown?.decided_by) return '';
  const who = whoDidIt(t, shown.decided_by, shown.decided_by_platform);
  return shown.decided_at ? `${who} · ${when(shown.decided_at)}` : who;
});

function answer(refund: PaymentRefundOut): string {
  if (refund.response_code) return t('redsys.payments.refund.answered', { code: refund.response_code });
  return refund.status === 'failed' ? t('redsys.payments.refund.noAnswer') : '';
}

function resolved(refund: PaymentRefundOut): string {
  const by = t('redsys.payments.refund.resolvedBy', { name: byWhom(t, refund.resolved_by, refund.resolved_by_platform) });
  return refund.resolved_at ? `${by} · ${when(refund.resolved_at)}` : by;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="payment?.title ?? $t('redsys.payments.detail')"
    readonly
    size="lg"
    phone-layout="fullscreen"
    copy-link
    testid="redsys-payment-detail"
  >
    <InlineFeedback
      v-if="payment && status === 'reconnecting'"
      tone="warning"
      data-testid="redsys-payment-reconnecting"
    >
      {{ $t('redsys.payments.reconnecting') }}
    </InlineFeedback>
    <p
      v-if="!payment && pending"
      role="status"
      data-testid="redsys-payment-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('redsys.payments.loading') }}
    </p>
    <InlineFeedback
      v-else-if="!payment && error"
      tone="danger"
      role="alert"
      :heading="$t('redsys.payments.detailError')"
      data-testid="redsys-payment-error"
    >
      {{ error.message }}
      <template #actions>
        <ion-button
          fill="clear"
          data-testid="redsys-payment-retry"
          @click="refresh()"
        >
          {{ $t('redsys.payments.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <template v-else-if="payment">
      <ion-list data-testid="redsys-payment-facts">
        <ion-item data-testid="redsys-payment-status">
          <ion-label>{{ $t('redsys.payments.columns.status') }}</ion-label>
          <ion-note slot="end">
            <StatusPill
              :label="$t(`redsys.payments.status.${payment.status}`)"
              :tone="statusTone(payment.status)"
              :busy="payment.status === 'unconfirmed'"
            />
          </ion-note>
        </ion-item>
        <ion-item data-testid="redsys-payment-amount">
          <ion-label>{{ $t('redsys.payments.columns.amount') }}</ion-label>
          <ion-note slot="end">
            {{ amount(payment.amount) }}
          </ion-note>
        </ion-item>
        <ion-item data-testid="redsys-payment-order">
          <ion-label>{{ $t('redsys.payments.columns.order_number') }}</ion-label>
          <ion-note slot="end">
            {{ payment.order_number }}
          </ion-note>
        </ion-item>
        <ion-item
          v-if="payment.authorization_code"
          data-testid="redsys-payment-authorization"
        >
          <ion-label>{{ $t('redsys.payments.authorization') }}</ion-label>
          <ion-note slot="end">
            {{ payment.authorization_code }}
          </ion-note>
        </ion-item>
        <ion-item
          v-if="payment.environment === 'test'"
          data-testid="redsys-payment-environment"
        >
          <ion-label>{{ $t('redsys.settings.environment') }}</ion-label>
          <ion-note slot="end">
            {{ $t('redsys.settings.environments.test') }}
          </ion-note>
        </ion-item>
        <ion-item
          v-if="payment.sale"
          data-testid="redsys-payment-sale"
        >
          <ion-label>{{ $t('redsys.payments.sale') }}</ion-label>
          <ion-button
            v-if="payment.sale.opens"
            slot="end"
            fill="clear"
            data-testid="redsys-payment-open-sale"
            @click="saleOpen = true"
          >
            {{ payment.sale.number }}
          </ion-button>
          <ion-note
            v-else
            slot="end"
          >
            {{ payment.sale.number }}
          </ion-note>
        </ion-item>
        <ion-item
          v-if="decided"
          data-testid="redsys-payment-decided"
        >
          <ion-label>{{ $t('redsys.payments.decidedBy') }}</ion-label>
          <ion-note slot="end">
            {{ decided }}
          </ion-note>
        </ion-item>
      </ion-list>
      <ion-list data-testid="redsys-payment-lines">
        <ion-list-header>{{ $t('redsys.payments.lines') }}</ion-list-header>
        <CheckLineItems
          :lines="payment.lines"
          :money="money"
          testid="redsys-payment-line"
        />
        <CheckDiscountItem
          :amount="payment.discount"
          :label="$t('redsys.payments.discount')"
          :money="money"
          data-testid="redsys-payment-discount"
        />
      </ion-list>
      <ion-list
        v-if="payment.refunds.length"
        data-testid="redsys-payment-refunds"
      >
        <ion-list-header>{{ $t('redsys.payments.refunds') }}</ion-list-header>
        <ion-item
          v-for="refund in payment.refunds"
          :key="refund.id"
          :data-testid="`redsys-refund-${refund.id}`"
        >
          <ion-label class="ion-text-wrap">
            <h3>{{ amount(refund.amount) }} · {{ $t(`redsys.payments.refund.reasons.${refund.reason}`) }}</h3>
            <p>{{ when(refund.created_at) }} · {{ $t(`redsys.payments.refund.status.${refund.status}`) }}</p>
            <p v-if="answer(refund)">
              {{ answer(refund) }}
            </p>
            <p v-if="refund.resolved_by">
              {{ resolved(refund) }}
            </p>
          </ion-label>
          <ion-buttons
            v-if="canDecide && settles(refund)"
            slot="end"
          >
            <ion-button
              size="small"
              fill="outline"
              :disabled="busy.has(refund.id)"
              :data-testid="`redsys-refund-${refund.id}-retry`"
              @click="emit('settle', { refund, action: 'retry' })"
            >
              {{ $t('redsys.payments.actions.retry') }}
            </ion-button>
            <ion-button
              size="small"
              color="success"
              :aria-label="$t('redsys.payments.actions.mark-done')"
              :title="$t('redsys.payments.actions.mark-done')"
              :disabled="busy.has(refund.id)"
              :data-testid="`redsys-refund-${refund.id}-mark-done`"
              @click="emit('settle', { refund, action: 'mark-done' })"
            >
              <HubIcon
                slot="icon-only"
                name="ion:checkmark-outline"
              />
            </ion-button>
          </ion-buttons>
        </ion-item>
      </ion-list>
      <DocumentModal
        v-if="payment.sale?.opens"
        v-model:open="saleOpen"
        :sale-id="payment.sale.id"
      />
    </template>
    <template #footer="{ cancel }">
      <template v-if="payment">
        <ion-button
          v-if="payment.sale"
          :aria-label="$t('redsys.payments.actions.print')"
          :title="$t('redsys.payments.actions.print')"
          :disabled="held"
          data-testid="redsys-payment-print"
          @click="emit('print')"
        >
          <HubIcon
            slot="icon-only"
            name="ion:receipt-outline"
          />
        </ion-button>
        <template v-if="canDecide && payment.status === 'unconfirmed'">
          <ion-button
            color="success"
            :aria-label="$t('redsys.payments.actions.mark-paid')"
            :title="$t('redsys.payments.actions.mark-paid')"
            :disabled="held"
            data-testid="redsys-payment-mark-paid"
            @click="emit('decide', 'mark-paid')"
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
            :disabled="held"
            data-testid="redsys-payment-mark-not-paid"
            @click="emit('decide', 'mark-not-paid')"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close-outline"
            />
          </ion-button>
        </template>
      </template>
      <ion-button
        fill="clear"
        data-testid="redsys-payment-close"
        @click="cancel"
      >
        {{ $t('redsys.payments.close') }}
      </ion-button>
    </template>
  </FormModal>
</template>
