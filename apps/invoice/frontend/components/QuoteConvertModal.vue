<script setup lang="ts">
// «Convert into invoice» (INVOICE-F35): the window of a manual invoice without its notes and lines, which are the
// accepted quote's. Its customer starts as the quote's: its name and, for whoever reads the cards, the tax details of the
// card it is linked to, which can be changed or taken away (the card always travels: empty, the invoice goes to no card,
// as editing a quote does). The quote's free blocks are listed, each ticked: unticking one leaves it out of the invoice.
// It runs `invoice.quote.convert`, says «Invoice <number> issued», closes and hands the quote, now invoiced, to the page;
// a refusal stays in the window, under its field when it is one.
import { FormModal, type FormModalError } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonCheckbox, IonItem, IonList, IonListHeader, IonNote } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { useInvoiceTerms } from '../composables/useInvoiceTerms';
import { useLocale, useT } from '../composables/useT';
import { type Recipient, recipientFrom } from '../lib/recipient';
import { refusal } from '../lib/refusal';
import { blockLabel, freeBlocks } from '../lib/sheet';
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

const choices = computed(() => (props.quote ? freeBlocks(props.quote.blocks) : []));
const everyBlock = () => choices.value.map((choice) => choice.index);
/** The indexes of the blocks that go to the invoice, in the quote's order. */
const ticked = shallowRef<readonly number[]>([]);

function tick(index: number, on: boolean): void {
  ticked.value = everyBlock().filter((at) => (at === index ? on : ticked.value.includes(at)));
}

/** None while every block is ticked: then all of them go. Else the blocks still ticked, the mark of the lines kept. */
const chosenBlocks = () =>
  ticked.value.length < choices.value.length && props.quote
    ? { blocks: props.quote.blocks.filter((block, index) => block.kind === 'lines' || ticked.value.includes(index)) }
    : {};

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
    ticked.value = everyBlock();
    command.error.value = null;
    void readCard(props.quote);
  },
  { immediate: true },
);

const opened = () => ({ ...terms.opened(), blocks: everyBlock() });
const written = () => ({ ...terms.written(), blocks: ticked.value });
const canDismiss = useUnsavedForm('quote-convert', () => (open.value ? written() : opened()), opened);
const error = computed<FormModalError | null>(() => refusal(command.error.value, t('invoice.quotes.convert.failed')));

async function convert(): Promise<void> {
  const quote = props.quote;
  if (!quote || !terms.ready.value || command.pending.value) return;
  let converted: QuoteOut;
  try {
    converted = await command.run({ quote_id: quote.id, ...terms.payload(), customer_id: terms.recipient.value.customerId ?? '', ...chosenBlocks() });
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
      <ion-list
        v-if="choices.length"
        lines="none"
        data-testid="quote-convert-blocks"
      >
        <ion-list-header>{{ $t('invoice.quotes.convert.blocks') }}</ion-list-header>
        <ion-item
          v-for="choice in choices"
          :key="choice.index"
        >
          <ion-checkbox
            :data-testid="`quote-convert-block-${choice.index}`"
            label-placement="end"
            justify="start"
            :checked="ticked.includes(choice.index)"
            @ion-change="tick(choice.index, $event.detail.checked === true)"
          >
            {{ blockLabel(choice.block) }}
          </ion-checkbox>
          <ion-note
            v-if="choice.block.kind === 'annex'"
            slot="end"
          >
            {{ $t('invoice.document.annex') }}
          </ion-note>
        </ion-item>
      </ion-list>
    </template>
  </FormModal>
</template>
