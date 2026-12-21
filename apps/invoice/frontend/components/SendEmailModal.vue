<script setup lang="ts">
// «Send by email» of an invoice (INVOICE-F26) or of a quote (INVOICE-F34). From ERPlora's address it goes only to one of
// the business's people, who forwards it (whoever sends it, by default): an address typed freely would let anyone send as
// ERPlora to strangers. «Send from» an address of the business's own (EMAIL_INBOX-F20) sends it to the customer's email,
// editable. A retry goes with the key of the email it retries, so nobody gets it twice.
import { FormModal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import MailAddressFields from '../../../../base/frontend/components/MailAddressFields.vue';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import type { MailRecipient } from '../../../../base/frontend/operations/people';

import { useT } from '../composables/useT';
import { type DocumentKind, emailWords } from '../lib/emails';
import { refusal } from '../lib/refusal';
import type { DocumentLinkOut } from '../operations/fields';
import '../operations/emails';

const props = withDefaults(
  defineProps<{
    document: DocumentLinkOut | null;
    kind?: DocumentKind;
    /** The email on the customer's card; empty without one. */
    proposed: string;
    /** The business's own addresses it may leave from; none: only ERPlora's. */
    senders?: string[];
    /** Whom it may go to from ERPlora's address: the one sending it first; null until the server says them. */
    recipients?: MailRecipient[] | null;
  }>(),
  { kind: 'invoice', senders: () => [], recipients: null },
);

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const words = emailWords(t, props.kind);
const byInvoice = useCommand('invoice.email.send');
const byQuote = useCommand('invoice.quote_email.send');
const command = props.kind === 'quote' ? byQuote : byInvoice;
/** The customer's address, when it leaves from the business's own. */
const to = shallowRef('');
const written = shallowRef(false);
/** The person of the business it goes to, when it leaves from ERPlora's. */
const member = shallowRef('');
const attempt = shallowRef('');
/** The address it leaves from; empty: ERPlora's, on the business's behalf. */
const from = shallowRef('');

const newAttempt = (): string => `invoice-email-${globalThis.crypto.randomUUID()}`;

watch(
  open,
  (now) => {
    if (!now) return;
    written.value = false;
    from.value = '';
    member.value = '';
    attempt.value = newAttempt();
    command.error.value = null;
  },
  { immediate: true },
);

watch(
  [open, () => props.proposed],
  ([now, proposed]) => {
    if (now && !written.value) to.value = proposed;
  },
  { immediate: true },
);

watch(
  [open, () => props.recipients],
  ([now, recipients]) => {
    if (now && !member.value) member.value = recipients?.[0]?.email ?? '';
  },
  { immediate: true },
);

const address = computed(() => (from.value ? to.value.trim() : member.value));
const error = computed(() => refusal(command.error.value, words('failed')));
const help = computed(() => {
  const number = props.document?.number ?? '';
  return from.value ? words('helpFrom', { number, from: from.value }) : words('help', { number });
});

const recipient = computed({
  get: () => (from.value ? to.value : member.value),
  set: (value: string | string[]) => {
    if (!from.value) {
      member.value = String(value);
      return;
    }
    written.value = true;
    to.value = String(value);
  },
});

async function send(): Promise<void> {
  if (!props.document || !address.value) return;
  const email = { to: address.value, attempt_key: attempt.value, ...(from.value ? { send_from: from.value } : {}) };
  try {
    if (props.kind === 'quote') await byQuote.run({ quote_id: props.document.id, ...email });
    else await byInvoice.run({ invoice_id: props.document.id, ...email });
  } catch {
    return; // The window shows `command.error`.
  }
  toastSuccess(words('onItsWay', { to: address.value }));
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('invoice-email', () => ({ to: to.value, from: from.value, member: member.value }), open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="invoice-email"
    :title="$t('invoice.email.title')"
    :submit-label="$t('invoice.email.submit')"
    :cancel-label="$t('invoice.cancel')"
    :pending="command.pending.value"
    :error="error"
    :submit-disabled="!address"
    @submit="send"
  >
    <template #default="{ fieldErrors }">
      <MailAddressFields
        v-model:from="from"
        v-model:to="recipient"
        :senders="senders"
        :recipients="recipients"
        :address-label="$t('invoice.email.to')"
        :member-label="$t('invoice.email.toMember')"
        :helper-text="help"
        :from-error="fieldErrors.send_from"
        :to-error="fieldErrors.to"
        testid="invoice-email"
      />
    </template>
  </FormModal>
</template>
