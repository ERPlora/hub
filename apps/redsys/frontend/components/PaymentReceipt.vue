<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { IonSpinner } from '@ionic/vue';
import { nextTick, useTemplateRef, watch } from 'vue';

import ReceiptPaper from '../../../sale/frontend/components/document/ReceiptPaper.vue';
import type { ReceiptOut } from '../operations/payments';

const props = defineProps<{ paymentId: string }>();
const emit = defineEmits<{ ready: [paper: HTMLElement, receipt: ReceiptOut]; failed: [reason: string] }>();
const { data: receipt, status, error } = useLive('redsys.payment.receipt', () => ({ id: props.paymentId }));
const paper = useTemplateRef<HTMLElement>('paper');

watch(
  receipt,
  async (current) => {
    if (!current) return;
    await nextTick();
    if (paper.value) emit('ready', paper.value, current);
  },
  { immediate: true },
);
watch(error, (failure) => {
  if (failure) emit('failed', failure.message);
});
</script>

<template>
  <div
    v-if="!receipt && status === 'loading'"
    data-testid="redsys-payment-receipt-loading"
  >
    <ion-spinner aria-hidden="true" />
    {{ $t('redsys.payments.loading') }}
  </div>
  <InlineFeedback
    v-else-if="error"
    tone="danger"
    data-testid="redsys-payment-receipt-error"
  >
    {{ error.message }}
  </InlineFeedback>
  <div
    v-else-if="receipt"
    ref="paper"
    data-testid="redsys-payment-receipt"
  >
    <ReceiptPaper
      :sale="receipt.sale"
      :letterhead="receipt.letterhead"
      :duplicate="receipt.duplicate"
    />
  </div>
</template>
