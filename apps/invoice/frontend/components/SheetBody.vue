<script setup lang="ts">
// What a sheet prints under its parties, the same for a quote and a manual invoice: the free blocks above the table, the
// table, its totals (on an invoice that withholds, what is withheld and what is paid) and what the sheet puts right
// under them (`totals`), then the free blocks and the footnote under the totals. Fixed rows (an accepted quote's, on its
// invoice) are only read, and so is the footnote, while the blocks are still written. What the assistant proposes waits
// where it would go: rows in the table, blocks right above it, right under the totals or at the end (INVOICE-F40).
import type { useSheetBlocks } from '../composables/useSheetBlocks';
import type { SheetProposals } from '../composables/useSheetProposals';
import type { Money } from '../lib/format';
import type { SheetFigures } from '../lib/sheetFigures';
import type { DraftLine } from './lines';
import SheetBlocksGroup from './SheetBlocksGroup.vue';
import SheetLinesEditor from './SheetLinesEditor.vue';
import SheetProposedBlocks from './SheetProposedBlocks.vue';
import SheetTotals, { type Withheld } from './SheetTotals.vue';

withDefaults(
  defineProps<{
    sheet: ReturnType<typeof useSheetBlocks>;
    /** The figures of the rows as they are typed. */
    figures: SheetFigures;
    /** What the totals say: the figures, or what the server computed once it can no longer change. */
    totals: Pick<SheetFigures, 'base' | 'tax' | 'total' | 'rates'>;
    money?: Money;
    /** The tax its rates are declared with (`vat`, `igic`, `ipsi`). */
    tax?: string;
    rateLabel: string;
    defaultRate: string;
    /** What cannot be sent, by `row-<uid>`, `block-<uid>` and `lines`. */
    errors: Readonly<Record<string, string>>;
    readonly?: boolean;
    fixedRows?: boolean;
    withheld?: Withheld | null;
    /** What the assistant proposes on the sheet, waiting for the person. */
    proposals?: SheetProposals | null;
  }>(),
  { money: undefined, tax: undefined, readonly: false, fixedRows: false, withheld: null, proposals: null },
);

const lines = defineModel<DraftLine[]>('lines', { required: true });
const notes = defineModel<string>('notes', { required: true });
</script>

<template>
  <SheetBlocksGroup
    v-model:notes="notes"
    :sheet="sheet"
    group="before"
    :errors="errors"
    :readonly="readonly"
    :fixed-footnote="fixedRows"
  />
  <SheetProposedBlocks
    v-if="proposals"
    :proposals="proposals"
    place="before"
  />
  <SheetLinesEditor
    v-model:lines="lines"
    :figures="figures"
    :money="money"
    :rate-label="rateLabel"
    :default-rate="defaultRate"
    :errors="errors"
    :readonly="readonly || fixedRows"
    :proposals="proposals"
  />
  <SheetTotals
    :totals="totals"
    :money="money"
    :tax="tax"
    :withheld="withheld"
  />
  <slot name="totals" />
  <SheetProposedBlocks
    v-if="proposals"
    :proposals="proposals"
    place="after"
  />
  <SheetBlocksGroup
    v-model:notes="notes"
    :sheet="sheet"
    group="after"
    :errors="errors"
    :readonly="readonly"
    :fixed-footnote="fixedRows"
  />
  <SheetProposedBlocks
    v-if="proposals"
    :proposals="proposals"
    place="end"
  />
  <p
    class="sheet-live"
    aria-live="polite"
  >
    {{ sheet.keyboard.announcement.value }}
  </p>
</template>
