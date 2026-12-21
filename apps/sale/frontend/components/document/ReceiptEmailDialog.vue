<script setup lang="ts">
// Emails a sale's receipt (SALE-F45) and follows it in the sale's emails until it ends. Sent again it is another email,
// with its own key, while a retry of the same press keeps the key, so nobody gets it twice.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import MailAddressFields from '../../../../../base/frontend/components/MailAddressFields.vue';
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
const member = shallowRef('');
const from = shallowRef('');
/** null until written: the customer card's email meanwhile. */
const typed = shallowRef<string | null>(null);
const attempt = shallowRef('');
/** The email this window sent and where to, as the press answered it; its end comes in the sale's emails. */
const asked = shallowRef<{ email: ReceiptEmailOut; to: string; from: string } | null>(null);

const newAttempt = (): string => `receipt-email-${globalThis.crypto.randomUUID()}`;

watch(
  open,
  (now) => {
    if (!now) return;
    member.value = '';
    from.value = '';
    typed.value = null;
    asked.value = null;
    attempt.value = newAttempt();
    command.error.value = null;
  },
  { immediate: true },
);

const recipients = computed(() => emails.data.value?.recipients ?? null);
const senders = computed(() => emails.data.value?.senders ?? []);
const whoeverSends = computed(() => recipients.value?.[0]?.email ?? '');

watch(
  [open, whoeverSends],
  ([now, first]) => {
    if (now && !member.value) member.value = first;
  },
  { immediate: true },
);

const customer = computed(() => typed.value ?? emails.data.value?.customer_email ?? '');
const recipient = computed({
  get: () => (from.value ? customer.value : member.value),
  set: (value: string | string[]) => {
    if (from.value) typed.value = String(value);
    else member.value = String(value);
  },
});
const address = computed(() => (from.value ? customer.value.trim() : member.value));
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
  if (from.value) return t('sale.document.email.helpFrom', { from: from.value });
  return emails.data.value ? t('sale.document.email.help') : t('sale.document.email.looking');
});
const missing = computed(() => (from.value ? t('sale.document.email.missingAddress') : t('sale.document.email.missing')));
const error = computed(() => refusal(command.error.value, t('sale.document.email.notSent')));

// Another person or address chosen and not sent to yet asks «Discard changes?» before the window closes.
const chosen = computed(() => `${from.value} ${address.value}`);
const canDismiss = useUnsavedForm('sale-receipt-email', chosen, () =>
  asked.value ? `${asked.value.from} ${asked.value.to}` : ` ${whoeverSends.value}`,
);

async function send(): Promise<void> {
  if (!address.value) return;
  if (ended.value) attempt.value = newAttempt();
  const request = {
    sale_id: props.saleId,
    to: address.value,
    duplicate: props.duplicate,
    attempt_key: attempt.value,
    ...(from.value ? { send_from: from.value } : {}),
  };
  try {
    asked.value = { email: await command.run(request), to: request.to, from: from.value };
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
    :submit-hint="sending ? '' : missing"
    :submit-disabled="!address || sending"
    :pending="command.pending.value"
    :error="error"
    :readonly="sent"
    @submit="send"
  >
    <template #default="{ fieldErrors }">
      <MailAddressFields
        v-model:from="from"
        v-model:to="recipient"
        :senders="senders"
        :recipients="recipients"
        :address-label="$t('sale.document.email.address')"
        :member-label="$t('sale.document.email.to')"
        :helper-text="help"
        :from-error="fieldErrors.send_from"
        :to-error="fieldErrors.to"
        :disabled="sent"
        testid="sale-receipt-email"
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
