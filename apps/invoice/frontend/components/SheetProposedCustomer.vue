<script setup lang="ts">
// The customer the assistant proposes on a quote (INVOICE-F41), under the sheet's own until accepted or undone, as
// «Accept» would put them: their card of Customers with its tax ID and address, or only the document's name, and
// «Attention of» when the document says one.
import { computed } from 'vue';

import type { SheetProposals } from '../composables/useSheetProposals';
import SheetProposal from './SheetProposal.vue';

const props = defineProps<{ proposals: SheetProposals }>();
const waiting = computed(() => props.proposals.customer.value);
</script>

<template>
  <SheetProposal
    v-if="waiting"
    :name="proposals.nameOf(waiting)"
    :testid="`sheet-proposal-${waiting.id}`"
    @accept="proposals.accept(waiting.id)"
    @undo="proposals.undo(waiting.id)"
  >
    <div
      class="sheet-party__details"
      :data-testid="`sheet-proposal-${waiting.id}-customer`"
    >
      <strong>{{ proposals.nameOf(waiting) }}</strong>
      <template v-if="waiting.card">
        <span v-if="waiting.card.customer_tax_id">{{ waiting.card.customer_tax_id }}</span>
        <span v-if="waiting.card.customer_address">{{ waiting.card.customer_address }}</span>
      </template>
      <span v-if="waiting.customer.attention">{{ $t('invoice.document.attention') }}: {{ waiting.customer.attention }}</span>
    </div>
  </SheetProposal>
</template>
