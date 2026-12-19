<script setup lang="ts">
// The window that emails a sale's receipt (SALE-F45): the email of the sale's customer proposed, editable, and «Send».
// It then follows that email in the sale's emails (`sale.email.list`) until it ends: sent, or not sent and why; sent
// again it is another email, with its own key, while a retry of the same press keeps the key, so nobody gets it twice.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonInput } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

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
const written = shallowRef(false);
const attempt = shallowRef('');
/** The email this window sent and where to, as the press answered it; its end comes in the sale's emails. */
const asked = shallowRef<{ email: ReceiptEmailOut; to: string } | null>(null);

const newAttempt = (): string => `receipt-email-${globalThis.crypto.randomUUID()}`;

watch(
  open,
  (now) => {
    if (!now) return;
    written.value = false;
    asked.value = null;
    attempt.value = newAttempt();
    command.error.value = null;
  },
  { immediate: true },
);

watch(
  [open, () => emails.data.value?.customer_email],
  ([now, proposed]) => {
    if (now && !written.value) to.value = proposed ?? '';
  },
  { immediate: true },
);

const address = computed(() => to.value.trim());
const followed = computed(() => {
  const sent = asked.value;
  return sent && (emails.data.value?.emails.find((email) => email.id === sent.email.id) ?? sent.email);
});
const ended = computed(() => followed.value?.status === 'sent' || followed.value?.status === 'failed');
const sent = computed(() => followed.value?.status === 'sent');
const sending = computed(() => !!followed.value && !ended.value);
/** What «Send» waits for. While the email is on its way it waits too, and the window already says so. */
const missing = computed(() => (address.value || sending.value ? '' : t('sale.document.email.missing')));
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

// Another address written and not sent yet asks «Discard changes?» before the window closes.
const canDismiss = useUnsavedForm('sale-receipt-email', address, () => asked.value?.to ?? emails.data.value?.customer_email ?? '');

function write(value: unknown): void {
  written.value = true;
  to.value = String(value ?? '');
}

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
    :submit-hint="missing"
    :submit-disabled="!address || sending"
    :pending="command.pending.value"
    :error="error"
    :readonly="sent"
    @submit="send"
  >
    <template #default="{ fieldErrors }">
      <ion-input
        data-testid="sale-receipt-email-to"
        name="to"
        type="email"
        inputmode="email"
        autocomplete="off"
        :label="$t('sale.document.email.to')"
        :helper-text="help"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="254"
        :readonly="sent"
        :value="to"
        :error-text="fieldErrors.to"
        :class="{ 'ion-invalid': !!fieldErrors.to, 'ion-touched': !!fieldErrors.to }"
        @ion-input="write($event.detail.value)"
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
