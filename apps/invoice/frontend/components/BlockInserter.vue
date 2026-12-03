<script setup lang="ts">
// The «+» between two blocks of the sheet: its menu offers only the free blocks (a titled text, the payment terms unless
// the sheet's payment is its own, the footnote while the sheet has none, an annex); the rows of the table are added
// from the table itself.
import { HubIcon } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';

import { useT } from '../composables/useT';
import SheetMenu, { type SheetMenuOption } from './SheetMenu.vue';
import './sheet-pieces.css';

export type InsertKind = 'text' | 'payment' | 'footnote' | 'annex';

const props = withDefaults(
  defineProps<{
    /** Its hook, and its menu's: `<testid>-menu-<kind>`. */
    testid: string;
    /** The sheet has no footnote yet. */
    footnote: boolean;
    /** The payment terms are a block of this sheet (an invoice says its payment itself). */
    payment?: boolean;
  }>(),
  { payment: true },
);

const emit = defineEmits<{ insert: [kind: InsertKind] }>();

const t = useT();
const open = shallowRef(false);
const anchor = shallowRef<Event>();
const label = computed(() => t('invoice.sheet.blocks.add'));

const options = computed<SheetMenuOption[]>(() => [
  { id: 'text', label: t('invoice.sheet.blocks.text'), icon: 'ion:document-outline' },
  ...(props.payment ? [{ id: 'payment', label: t('invoice.sheet.blocks.payment'), icon: 'ion:card-outline' }] : []),
  ...(props.footnote ? [{ id: 'footnote', label: t('invoice.sheet.blocks.footnote'), icon: 'ion:create-outline' }] : []),
  { id: 'annex', label: t('invoice.sheet.blocks.annex'), icon: 'ion:attach-outline' },
]);

function present(event: Event): void {
  anchor.value = event;
  open.value = true;
}
</script>

<template>
  <div
    class="block-inserter"
    :class="{ 'block-inserter--open': open }"
  >
    <button
      type="button"
      class="block-inserter__plus"
      aria-haspopup="menu"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-label="label"
      :title="label"
      :data-testid="testid"
      @click="present"
    >
      <HubIcon name="ion:add-outline" />
    </button>
    <SheetMenu
      v-model:open="open"
      :event="anchor"
      :title="label"
      :options="options"
      :testid="`${testid}-menu`"
      @pick="emit('insert', $event as InsertKind)"
    />
  </div>
</template>
