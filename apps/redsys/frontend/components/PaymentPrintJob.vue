<script setup lang="ts">
// One print of a payment's receipt: the receipt printer first, and a toast names it, or warns that it waits in its queue
// while no device prints that printer; without one, its paper is read once, the sale's document with the QR of its
// VeriFactu record, the QR to ask for the full invoice and its footer, painted out of sight and printed by the device,
// and only then is the payment noted as printed. Any other refusal (its fiscal document pending, its record unreadable)
// is said and nothing is printed.
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { nextTick, onMounted, shallowRef, useTemplateRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { printPaper } from '../../../../base/frontend/lib/print';
import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import { sayQueued } from '../../../../base/frontend/lib/print-queued';
import ReceiptPaper from '../../../sale/frontend/components/document/ReceiptPaper.vue';
import { type ReceiptClaim, receiptClaim } from '../../../sale/frontend/composables/useReceiptClaim';
import type { ReceiptOut } from '../../../../frontend/generated/operation-types/redsys';

const props = defineProps<{ paymentId: string }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useBaseI18n();
const client = useLiveClient();
const print = useCommand('redsys.payment.print_receipt');
const receipt = shallowRef<ReceiptOut | null>(null);
const claim = shallowRef<ReceiptClaim | null>(null);
/** The paper itself, never the hidden box around it: a copy of that box would print blank. */
const paper = useTemplateRef<InstanceType<typeof ReceiptPaper>>('paper');

const reasonOf = (failure: unknown): string | null =>
  printRefusal(failure, t) ?? (failure instanceof Error && failure.message ? failure.message : null);

async function printHere(): Promise<void> {
  const read = await client.api.call('redsys.payment.receipt', { id: props.paymentId });
  // Drawn before the paper is painted: it never goes to the device without it.
  claim.value = read.sale.receipt_code ? await receiptClaim(read.sale.receipt_code) : null;
  receipt.value = read;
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
      sayQueued(sent, t);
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
      :settings="receipt.settings"
      :duplicate="receipt.duplicate"
      :record="receipt.record"
      :claim="claim"
    />
  </div>
</template>
