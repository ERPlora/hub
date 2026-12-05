<script setup lang="ts">
// One print of a payment's receipt: the receipt printer first; without one, the device prints the paper and only then
// the payment is marked as printed. Any other refusal (its fiscal document pending) is said and nothing is printed.
import { useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { onMounted, shallowRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { printPaper } from '../../../../base/frontend/lib/print';
import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import type { ReceiptOut } from '../operations/payments';
import PaymentReceipt from './PaymentReceipt.vue';

const props = defineProps<{ paymentId: string }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useBaseI18n();
const print = useCommand('redsys.payment.print_receipt');
const onDevice = shallowRef(false);
let finished = false;
let printing = false;

function finish(reason?: string | null): void {
  if (finished) return;
  finished = true;
  if (reason !== undefined) toastError(withReason(t('redsys.payments.printFailed'), reason));
  emit('done');
}

onMounted(async () => {
  try {
    const sent = await print.run({ id: props.paymentId });
    toastSuccess(t('redsys.payments.queued', { printer: sent.printer ?? '' }));
    finish();
  } catch (refused) {
    const { code, message } = refused as { code?: string; message?: string };
    if (code === 'sale.no_printer') onDevice.value = true;
    else finish(message ?? null);
  }
});

async function printHere(paper: HTMLElement, receipt: ReceiptOut): Promise<void> {
  if (printing || finished) return;
  printing = true;
  try {
    await printPaper(paper, { title: receipt.sale.invoice_number || receipt.sale.number });
    await print.run({ id: props.paymentId, on_device: true });
    finish();
  } catch (failure) {
    finish(printRefusal(failure, t) ?? (failure instanceof Error ? failure.message : null));
  }
}
</script>

<template>
  <div hidden>
    <PaymentReceipt
      v-if="onDevice"
      :payment-id="paymentId"
      @ready="printHere"
      @failed="finish"
    />
  </div>
</template>
