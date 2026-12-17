<script setup lang="ts">
// A block of the sheet with its tools: the handle and «⋮» sit in the paper's margin, out of what prints, and show while
// the block is pointed at, holds the focus or is lifted. Once the quote can no longer change, only the block remains.
import SheetTools from './SheetTools.vue';
import './sheet-pieces.css';

withDefaults(
  defineProps<{
    name: string;
    /** Its hook, and its tools': `<testid>-handle`, `-more`. */
    testid: string;
    first?: boolean;
    last?: boolean;
    lifted?: boolean;
    /** The keyboard is moving it: its handle keeps the focus. */
    held?: boolean;
    /** It stays where it is: «⋮» only removes it. */
    fixed?: boolean;
    readonly?: boolean;
    /** Its place among the blocks: a held block's handle takes the focus back after each move. */
    place?: number;
  }>(),
  { first: false, last: false, lifted: false, held: false, fixed: false, readonly: false, place: 0 },
);

const emit = defineEmits<{
  act: [id: 'up' | 'down' | 'duplicate' | 'remove'];
  keydown: [event: KeyboardEvent];
  blur: [];
}>();
</script>

<template>
  <div
    class="document-block"
    :class="{ 'document-block--lifted': lifted, 'document-block--edit': !readonly }"
    :data-testid="testid"
  >
    <SheetTools
      v-if="!readonly"
      class="document-block__tools"
      :name="name"
      :testid="testid"
      :first="first"
      :last="last"
      :lifted="lifted"
      :held="held"
      :fixed="fixed"
      :place="place"
      @act="emit('act', $event)"
      @keydown="emit('keydown', $event)"
      @blur="emit('blur')"
    />
    <slot />
  </div>
</template>
