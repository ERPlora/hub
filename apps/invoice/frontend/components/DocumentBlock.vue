<script setup lang="ts">
// A block of the sheet with its tools: the handle and «⋮» sit in the paper's margin, out of what prints, and show while
// the block is pointed at, holds the focus or is lifted. Once the quote can no longer change, only the block remains.
import SheetTools from './SheetTools.vue';

withDefaults(
  defineProps<{
    name: string;
    /** Its hook, and its tools': `<testid>-handle`, `-more`. */
    testid: string;
    first?: boolean;
    last?: boolean;
    lifted?: boolean;
    /** It stays where it is: «⋮» only removes it. */
    fixed?: boolean;
    readonly?: boolean;
    /** Its place among the blocks: a lifted block's handle takes the focus back after each move. */
    place?: number;
  }>(),
  { first: false, last: false, lifted: false, fixed: false, readonly: false, place: 0 },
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
      :fixed="fixed"
      :place="place"
      @act="emit('act', $event)"
      @keydown="emit('keydown', $event)"
      @blur="emit('blur')"
    />
    <slot />
  </div>
</template>

<style scoped>
.document-block {
  position: relative;
  border-radius: 8px;
  --sheet-tools-inset: -6px calc(-1 * var(--sheet-pad, 64px) + 6px) auto calc(-1 * var(--sheet-pad, 64px) + 6px);
}
.document-block::after {
  content: '';
  position: absolute;
  inset: -6px -10px;
  border: 2px solid transparent;
  border-radius: 10px;
  pointer-events: none;
}
.document-block--edit:hover::after {
  border-color: color-mix(in srgb, #0e78ad 30%, transparent);
}
.document-block--edit:focus-within::after,
.document-block--lifted::after {
  border-color: #0e78ad;
}
.document-block--lifted {
  z-index: 5;
  background: #fff;
  box-shadow: 0 0 0 10px #fff, 0 14px 34px 8px rgba(17, 24, 39, 0.22);
}
.document-block__tools {
  opacity: 0;
  transition: opacity 0.12s;
}
.document-block:hover > .document-block__tools,
.document-block:focus-within > .document-block__tools,
.document-block--lifted > .document-block__tools {
  opacity: 1;
}
/* On a narrow sheet there is no margin: the tools sit over the block's top right corner. */
@container sheet (max-width: 560px) {
  .document-block {
    --sheet-tools-inset: -12px -6px auto auto;
  }
}
/* A finger cannot point: on a touch screen the tools are always there. */
@media (hover: none) {
  .document-block__tools {
    opacity: 1;
  }
}
</style>
