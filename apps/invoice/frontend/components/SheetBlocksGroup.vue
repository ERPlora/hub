<script setup lang="ts">
// The free blocks above the sheet's table or under its totals (INVOICE-F36), each followed by the «+» that inserts a
// block after it, and a «+» before the first; under the totals, the footnote stands above the first annex, with what the
// server refused of it. A drag by a block's handle reorders the group; «⋮» and the keyboard also move a block across the
// table. A change over a block already on the sheet waits in its place (INVOICE-F42).
import { IonReorderGroup } from '@ionic/vue';
import { computed } from 'vue';

import type { BlockGroup, useSheetBlocks } from '../composables/useSheetBlocks';
import type { SheetProposals } from '../composables/useSheetProposals';
import type { FreeSheetBlock } from '../lib/sheetBlocks';
import BlockInserter from './BlockInserter.vue';
import DocumentBlock from './DocumentBlock.vue';
import SheetProposal from './SheetProposal.vue';
import SheetTextBlock from './SheetTextBlock.vue';

const props = withDefaults(
  defineProps<{
    sheet: ReturnType<typeof useSheetBlocks>;
    group: BlockGroup;
    errors: Readonly<Record<string, string>>;
    readonly?: boolean;
    /** What the assistant proposes on the sheet, waiting for the person. */
    proposals?: SheetProposals | null;
  }>(),
  { readonly: false, proposals: null },
);

const notes = defineModel<string>('notes', { required: true });
const children = computed(() => (props.group === 'before' ? props.sheet.before.value : props.sheet.after.value));
/** Where the «+» before the first block inserts: at the top, or right under the totals. */
const start = computed(() => (props.group === 'before' ? 0 : props.sheet.mark.value + 1));
const footnoteFree = computed(() => !props.sheet.after.value.some((child) => child.kind === 'footnote'));

function onDrop(event: CustomEvent<{ from: number; to: number; complete: (data?: boolean) => void }>): void {
  props.sheet.drop(props.group, event.detail.from, event.detail.to);
  event.detail.complete(false);
}

const update = (block: FreeSheetBlock) => props.sheet.update(block);
/** Each block with the change waiting over it, if any. */
const painted = computed(() => children.value.map((child) => ({ child, edit: child.kind === 'block' ? props.proposals?.blockEdits.value.find((edit) => edit.was === child.block) : undefined })));
</script>

<template>
  <BlockInserter
    v-if="!readonly"
    :testid="`sheet-insert-${group}-start`"
    :footnote="footnoteFree"
    :payment="sheet.offersPayment"
    @insert="sheet.insert(start, $event)"
  />
  <ion-reorder-group
    class="sheet-blocks"
    :disabled="readonly"
    @ion-item-reorder="onDrop"
  >
    <div
      v-for="{ child, edit } in painted"
      :key="child.key"
      class="sheet-blocks__slot"
    >
      <DocumentBlock
        v-if="child.kind === 'footnote'"
        :name="$t('invoice.sheet.names.footnote')"
        testid="sheet-block-footnote"
        fixed
        :readonly="readonly"
        @act="sheet.removeFootnote()"
      >
        <p
          v-if="readonly"
          class="sheet-footnote"
          data-testid="sheet-footnote-text"
          v-text="notes"
        />
        <textarea
          v-else
          v-model="notes"
          class="sheet-cell sheet-footnote"
          rows="2"
          :aria-label="$t('invoice.sheet.blocks.footnote')"
          :placeholder="$t('invoice.sheet.blocks.footnote')"
          :aria-invalid="errors.notes ? 'true' : 'false'"
          data-testid="sheet-footnote"
        />
        <p
          v-if="!readonly && errors.notes"
          class="sheet-error"
          data-testid="sheet-footnote-error"
        >
          {{ errors.notes }}
        </p>
      </DocumentBlock>
      <SheetProposal
        v-else-if="edit"
        :name="proposals?.nameOf(edit) ?? ''"
        :testid="`sheet-proposal-${edit.id}`"
        @accept="proposals?.accept(edit.id)"
        @undo="proposals?.undo(edit.id)"
      >
        <SheetTextBlock
          :block="edit.was"
          readonly
          struck
          :testid="`sheet-proposal-${edit.id}-was`"
        />
        <SheetTextBlock
          v-if="edit.now"
          :block="edit.now"
          readonly
          :testid="`sheet-proposal-${edit.id}-now`"
        />
      </SheetProposal>
      <DocumentBlock
        v-else
        :name="sheet.nameOf(child.block)"
        :testid="`sheet-block-${child.block.uid}`"
        :first="child.index === 0"
        :last="child.index === sheet.count.value - 1"
        :lifted="sheet.keyboard.lifted.value === child.block.uid"
        :place="child.index"
        :readonly="readonly"
        @act="sheet.act(child.block.uid, $event)"
        @keydown="sheet.keyboard.onKeydown(child.block.uid, $event)"
        @blur="sheet.keyboard.release()"
      >
        <SheetTextBlock
          :block="child.block"
          :testid="`sheet-block-${child.block.uid}`"
          :readonly="readonly"
          :error="errors[`block-${child.block.uid}`]"
          @update:block="update"
        />
      </DocumentBlock>
      <BlockInserter
        v-if="!readonly"
        :testid="`sheet-insert-${group}-${child.kind === 'block' ? child.block.uid : 'footnote'}`"
        :footnote="footnoteFree"
        :payment="sheet.offersPayment"
        @insert="sheet.insert(child.kind === 'block' ? child.index + 1 : child.index, $event)"
      />
    </div>
  </ion-reorder-group>
</template>
