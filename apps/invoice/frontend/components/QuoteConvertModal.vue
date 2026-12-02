<script setup lang="ts">
// «Convert into invoice» (INVOICE-F35): the window of a manual invoice without its notes and lines, which are the
// accepted quote's. Its customer starts as the quote's: its name and, for whoever reads the cards, the tax details of the
// card it is linked to, which can be changed or taken away (the card always travels: empty, the invoice goes to no card,
// as editing a quote does). It runs `invoice.quote.convert`, says «Invoice <number> issued», closes and hands the quote, now
// invoiced, to the page; a refusal stays in the window, under its field when it is one.
import { FormModal, type FormModalError } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { useInvoiceTerms } from '../composables/useInvoiceTerms';
import { useLocale, useT } from '../composables/useT';
import { type Recipient, recipientFrom } from '../lib/recipient';
import { refusal } from '../lib/refusal';
import type { QuoteOut } from '../operations/quotes';
import InvoiceFormFields from './InvoiceFormFields.vue';

const props = defineProps<{ quote: QuoteOut | null }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ converted: [quote: QuoteOut] }>();

const t = useT();
const locale = useLocale();
const session = useSession();
const client = useLiveClient();
const command = useCommand('invoice.quote.convert');
const terms = useInvoiceTerms();

/** The quote's customer by its name, linked to its card while that is read. */
function quoteCustomer(quote: QuoteOut): Recipient {
  return { ...recipientFrom(null), customerId: quote.customer_id, name: quote.customer_name };
}

async function readCard(quote: QuoteOut): Promise<void> {
  if (!quote.customer_id || !session.can('customer.view')) return;
  try {
    const card = await client.api.call('customer.customer.detail', { id: quote.customer_id });
    // Read when the window opened: the quote it now shows may be another.
    if (props.quote?.id === quote.id) terms.startWith(recipientFrom(snapshotOf(card, locale.value)));
  } catch {
    toastError(t('invoice.quotes.convert.cardFailed'));
  }
}

watch(
  open,
  (now) => {
    if (!now || !props.quote) return;
    terms.reset(quoteCustomer(props.quote));
    command.error.value = null;
    void readCard(props.quote);
  },
  { immediate: true },
);

const canDismiss = useUnsavedForm('quote-convert', () => (open.value ? terms.written() : terms.opened()), terms.opened);
const error = computed<FormModalError | null>(() => refusal(command.error.value, t('invoice.quotes.convert.failed')));

async function convert(): Promise<void> {
  const quote = props.quote;
  if (!quote || !terms.ready.value || command.pending.value) return;
  let converted: QuoteOut;
  try {
    converted = await command.run({ quote_id: quote.id, ...terms.payload(), customer_id: terms.recipient.value.customerId ?? '' });
  } catch {
    return; // The window shows `command.error`.
  }
  toastSuccess(t('invoice.create.done', { number: converted.invoice?.number ?? '' }));
  open.value = false;
  emit('converted', converted);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="quote-convert"
    :title="$t('invoice.quotes.convert.title', { number: quote?.number ?? '' })"
    :submit-label="$t('invoice.create.submit')"
    :cancel-label="$t('invoice.cancel')"
    :pending="command.pending.value"
    :error="error"
    :submit-disabled="!terms.ready.value"
    @submit="convert"
  >
    <template #default="{ fieldErrors }">
      <p data-testid="quote-convert-note">
        {{ $t('invoice.quotes.convert.note') }}
      </p>
      <InvoiceFormFields
        testid="quote-convert"
        :terms="terms"
        :field-errors="fieldErrors"
      />
    </template>
  </FormModal>
</template>
