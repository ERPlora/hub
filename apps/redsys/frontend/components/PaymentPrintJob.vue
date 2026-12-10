<script setup lang="ts">
// One print of a payment's receipt: the receipt printer first; without one, its paper is read once, with the QR of its
// VeriFactu record, painted out of sight and printed by the device, and only then is the payment noted as printed. Any
// other refusal (its fiscal document pending, its record unreadable) is said and nothing is printed.
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { nextTick, onMounted, shallowRef, useTemplateRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { printPaper } from '../../../../base/frontend/lib/print';
import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import ReceiptPaper from '../../../sale/frontend/components/document/ReceiptPaper.vue';
import type { ReceiptOut } from '../operations/payments';

const props = defineProps<{ paymentId: string }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useBaseI18n();
const client = useLiveClient();
const print = useCommand('redsys.payment.print_receipt');
const receipt = shallowRef<ReceiptOut | null>(null);
/** The paper itself, never the hidden box around it: a copy of that box would print blank. */
const paper = useTemplateRef<InstanceType<typeof ReceiptPaper>>('paper');

const reasonOf = (failure: unknown): string | null =>
  printRefusal(failure, t) ?? (failure instanceof Error && failure.message ? failure.message : null);

async function printHere(): Promise<void> {
  receipt.value = await client.api.call('redsys.payment.receipt', { id: props.paymentId });
  await nextTick();
  const element = paper.value?.$el as HTMLElement | undefined;
  if (!element) return;
  await printPaper(element, { title: receipt.value.sale.invoice_number || receipt.value.sale.number });
  await print.run({ id: props.paymentId, on_device: true });
}

onMounted(async () => {
  try {
    try {
      const sent = await print.run({ id: props.paymentId });
      toastSuccess(t('redsys.payments.queued', { printer: sent.printer ?? '' }));
    } catch (refused) {
      if ((refused as { code?: string }).code !== 'sale.no_printer') throw refused;
      await printHere();
    }
  } catch (failure) {
    toastError(withReason(t('redsys.payments.printFailed'), reasonOf(failure)));
  } finally {
    emit('done');
  }
});
</script>

<template>
  <div
    v-if="receipt"
    hidden
  >
    <ReceiptPaper
      ref="paper"
      :sale="receipt.sale"
      :letterhead="receipt.letterhead"
      :duplicate="receipt.duplicate"
      :record="receipt.record"
    />
  </div>
</template>
