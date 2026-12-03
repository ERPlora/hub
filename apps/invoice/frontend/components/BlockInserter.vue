<script setup lang="ts">
// The «+» between two blocks of the sheet: its menu offers only the free blocks (a titled text, the payment terms, the
// footnote while the sheet has none, an annex); the rows of the table are added from the table itself.
import { HubIcon } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';

import { useT } from '../composables/useT';
import SheetMenu, { type SheetMenuOption } from './SheetMenu.vue';

export type InsertKind = 'text' | 'payment' | 'footnote' | 'annex';

const props = defineProps<{
  /** Its hook, and its menu's: `<testid>-menu-<kind>`. */
  testid: string;
  /** The sheet has no footnote yet. */
  footnote: boolean;
}>();

const emit = defineEmits<{ insert: [kind: InsertKind] }>();

const t = useT();
const open = shallowRef(false);
const anchor = shallowRef<Event>();
const label = computed(() => t('invoice.sheet.blocks.add'));

const options = computed<SheetMenuOption[]>(() => [
  { id: 'text', label: t('invoice.sheet.blocks.text'), icon: 'ion:document-outline' },
  { id: 'payment', label: t('invoice.sheet.blocks.payment'), icon: 'ion:card-outline' },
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

<style scoped>
.block-inserter {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 34px;
}
.block-inserter::before {
  content: '';
  position: absolute;
  top: 50%;
  right: 0;
  left: 0;
  border-top: 1px dashed transparent;
}
.block-inserter:hover::before,
.block-inserter:focus-within::before,
.block-inserter--open::before {
  border-top-color: color-mix(in srgb, #0e78ad 60%, transparent);
}
.block-inserter__plus {
  position: relative;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #c5ccd5;
  border-radius: 50%;
  background: #fff;
  color: #5d6672;
  font-size: 18px;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(17, 24, 39, 0.08);
}
/* The touch target reaches 44 px around the 28 px circle. */
.block-inserter__plus::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.block-inserter:hover .block-inserter__plus,
.block-inserter__plus:focus-visible {
  border-color: #0e78ad;
  color: #0e78ad;
}
.block-inserter--open .block-inserter__plus {
  border-color: #0e78ad;
  background: #0e78ad;
  color: #fff;
}
</style>
