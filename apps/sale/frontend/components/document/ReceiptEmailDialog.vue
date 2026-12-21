<script setup lang="ts">
// The window that emails a sale's receipt (SALE-F45): from ERPlora's address it goes to one of the business's people,
// who forwards it (whoever sends it, by default), never to an address typed freely; and «Send». It then follows that email in the sale's emails (`sale.email.list`) until it ends: sent, or not sent and why; sent
// again it is another email, with its own key, while a retry of the same press keeps the key, so nobody gets it twice.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import MailRecipientSelect from '../../../../../base/frontend/components/MailRecipientSelect.vue';
import { useUnsavedForm } from '../../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../../composables/useT';
import { refusal } from '../../lib/refusal';
import type { ReceiptEmailOut } from '../../operations/sales';
import '../../operations/sales';

const props = defineProps<{
  saleId: string;
  /** «DUPLICATE» on the paper it carries. */
  duplicate: boolean;
}>();

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const emails = useLive('sale.email.list', () => ({ sale_id: props.saleId }));
const command = useCommand('sale.email.send');
const to = shallowRef('');
const attempt = shallowRef('');
/** The email this window sent and where to, as the press answered it; its end comes in the sale's emails. */
const asked = shallowRef<{ email: ReceiptEmailOut; to: string } | null>(null);

const newAttempt = (): string => `receipt-email-${globalThis.crypto.randomUUID()}`;

watch(
  open,
  (now) => {
    if (!now) return;
    to.value = '';
    asked.value = null;
    attempt.value = newAttempt();
    command.error.value = null;
  },
  { immediate: true },
);

const recipients = computed(() => emails.data.value?.recipients ?? null);
const whoeverSends = computed(() => recipients.value?.[0]?.email ?? '');

watch(
  [open, whoeverSends],
  ([now, first]) => {
    if (now && !to.value) to.value = first;
  },
  { immediate: true },
);

const address = computed(() => to.value);
const followed = computed(() => {
  const sent = asked.value;
  return sent && (emails.data.value?.emails.find((email) => email.id === sent.email.id) ?? sent.email);
});
const ended = computed(() => followed.value?.status === 'sent' || followed.value?.status === 'failed');
const sent = computed(() => followed.value?.status === 'sent');
const sending = computed(() => !!followed.value && !ended.value);
const state = computed(() => {
  const email = followed.value;
  if (!email || !asked.value) return null;
  if (email.status === 'sent') return { tone: 'success', role: 'status', text: t('sale.document.email.sent', { to: asked.value.to }) } as const;
  if (email.status === 'failed') return { tone: 'danger', role: 'alert', text: t('sale.document.email.failed', { reason: email.reason }) } as const;
  return { tone: 'info', role: 'status', text: t('sale.document.email.sending', { to: asked.value.to }) } as const;
});
const help = computed(() => {
  if (emails.error.value && !emails.data.value) return t('sale.document.email.unread');
  return emails.data.value ? t('sale.document.email.help') : t('sale.document.email.looking');
});
const error = computed(() => refusal(command.error.value, t('sale.document.email.notSent')));

// Another person chosen and not sent to yet asks «Discard changes?» before the window closes.
const canDismiss = useUnsavedForm('sale-receipt-email', address, () => asked.value?.to ?? whoeverSends.value);

async function send(): Promise<void> {
  if (!address.value) return;
  if (ended.value) attempt.value = newAttempt();
  const request = { sale_id: props.saleId, to: address.value, duplicate: props.duplicate, attempt_key: attempt.value };
  try {
    asked.value = { email: await command.run(request), to: request.to };
  } catch {
    // The window shows `command.error`.
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="sale-receipt-email"
    :title="$t('sale.document.email.send')"
    :submit-label="$t('sale.document.email.submit')"
    :submit-hint="sending ? '' : $t('sale.document.email.missing')"
    :submit-disabled="!address || sending"
    :pending="command.pending.value"
    :error="error"
    :readonly="sent"
    @submit="send"
  >
    <template #default="{ fieldErrors }">
      <MailRecipientSelect
        v-model="to"
        :recipients="recipients"
        :label="$t('sale.document.email.to')"
        :helper-text="help"
        :error-text="fieldErrors.to"
        :disabled="sent"
        testid="sale-receipt-email-to"
        name="to"
      />
      <InlineFeedback
        v-if="state"
        :tone="state.tone"
        :role="state.role"
        data-testid="sale-receipt-email-state"
      >
        {{ state.text }}
      </InlineFeedback>
    </template>
  </FormModal>
</template>
