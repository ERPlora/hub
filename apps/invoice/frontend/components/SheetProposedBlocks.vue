<script setup lang="ts">
// The blocks the assistant proposes for one place of the sheet (INVOICE-F40): right above the table, right under the
// totals or at the end, each as the paper prints it until it is accepted or undone.
import { computed } from 'vue';

import type { SheetProposals } from '../composables/useSheetProposals';
import type { BlockPlace } from '../lib/sheetProposals';
import SheetProposal from './SheetProposal.vue';
import SheetTextBlock from './SheetTextBlock.vue';

const props = defineProps<{ proposals: SheetProposals; place: BlockPlace }>();
const waiting = computed(() => props.proposals.blocks.value.filter((proposal) => proposal.place === props.place));
</script>

<template>
  <SheetProposal
    v-for="proposal in waiting"
    :key="proposal.id"
    :name="proposals.nameOf(proposal)"
    :testid="`sheet-proposal-${proposal.id}`"
    @accept="proposals.accept(proposal.id)"
    @undo="proposals.undo(proposal.id)"
  >
    <SheetTextBlock
      :block="proposal.block"
      :testid="`sheet-proposal-${proposal.id}-block`"
      readonly
    />
  </SheetProposal>
</template>
