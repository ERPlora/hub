<script setup lang="ts">
import { useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { onMounted, shallowRef } from 'vue';

import { printPaper } from '../../../../base/frontend/lib/print';
import { printRefusal } from '../../../../base/frontend/lib/print-paper';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { ReceiptOut } from '../operations/payments';
import PaymentReceipt from './PaymentReceipt.vue';

const props = defineProps<{ paymentId: string }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useBaseI18n();
const queue = useCommand('redsys.payment.print_receipt');
const note = useCommand('redsys.payment.print_receipt');
const onDevice = shallowRef(false);
let finished = false;
let printing = false;

function finish(reason?: string): void {
  if (finished) return;
  finished = true;
  if (reason !== undefined) {
    const failed = t('redsys.payments.printFailed');
    toastError(reason ? `${failed}: ${reason}` : failed);
  }
  emit('done');
}

onMounted(async () => {
  try {
    const sent = await queue.run({ id: props.paymentId });
    if (sent.queued) {
      toastSuccess(t('redsys.payments.queued', { printer: sent.printer ?? '' }));
      finish();
      return;
    }
    onDevice.value = true;
  } catch (reason) {
    finish(reason instanceof Error ? reason.message : '');
  }
});

async function print(paper: HTMLElement, receipt: ReceiptOut): Promise<void> {
  if (printing || finished) return;
  printing = true;
  try {
    await printPaper(paper, { title: receipt.sale.invoice_number || receipt.sale.number });
    await note.run({ id: props.paymentId, on_device: true });
    finish();
  } catch (reason) {
    finish(printRefusal(reason, t) ?? (reason instanceof Error ? reason.message : ''));
  }
}
</script>

<template>
  <div hidden>
    <PaymentReceipt
      v-if="onDevice"
      :payment-id="paymentId"
      @ready="print"
      @failed="finish"
    />
  </div>
</template>
