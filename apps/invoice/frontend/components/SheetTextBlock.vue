<script setup lang="ts">
// A free block of the sheet, written where it prints: its title and its plain text, which keeps its line breaks (a
// list is a dash at the start of each line). An annex shows the page break it starts on paper. Once the quote can no
// longer change, it reads as the paper prints it.
import { nextTick, onMounted, shallowRef, watch } from 'vue';

import type { FreeSheetBlock } from '../lib/sheetBlocks';

const props = withDefaults(
  defineProps<{
    block: FreeSheetBlock;
    /** Its hooks: `<testid>-title`, `-body`, `-break` and `-error`. */
    testid: string;
    readonly?: boolean;
    /** What is missing, said under it. */
    error?: string;
  }>(),
  { readonly: false, error: '' },
);

const emit = defineEmits<{ 'update:block': [block: FreeSheetBlock] }>();
const body = shallowRef<HTMLTextAreaElement>();

function set(field: 'title' | 'body', value: string): void {
  emit('update:block', { ...props.block, [field]: value });
}

/** The text area grows with its text, as the paper does. */
function fit(): void {
  const area = body.value;
  if (!area) return;
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight}px`;
}

onMounted(fit);
watch(
  () => props.block.body,
  () => void nextTick(fit),
);
</script>

<template>
  <section
    class="sheet-text"
    :class="{ 'sheet-text--annex': block.kind === 'annex' }"
  >
    <p
      v-if="block.kind === 'annex'"
      class="sheet-text__break"
      :data-testid="`${testid}-break`"
    >
      {{ $t('invoice.sheet.blocks.pageBreak') }}
    </p>
    <template v-if="readonly">
      <h2
        v-if="block.title.trim()"
        class="sheet-text__title"
        :data-testid="`${testid}-heading`"
      >
        {{ block.title }}
      </h2>
      <!-- v-text keeps the body exact: plain text, its line breaks drawn by pre-line, never read as HTML. -->
      <p
        class="sheet-text__body sheet-text__body--read"
        :data-testid="`${testid}-text`"
        v-text="block.body"
      />
    </template>
    <template v-else>
      <input
        class="sheet-text__title sheet-text__field"
        type="text"
        maxlength="200"
        :value="block.title"
        :aria-label="$t('invoice.sheet.blocks.title')"
        :placeholder="$t('invoice.sheet.blocks.title')"
        :data-testid="`${testid}-title`"
        @input="set('title', ($event.target as HTMLInputElement).value)"
      >
      <textarea
        ref="body"
        class="sheet-text__body sheet-text__field"
        rows="2"
        maxlength="20000"
        :value="block.body"
        :aria-label="$t('invoice.sheet.blocks.body')"
        :placeholder="$t('invoice.sheet.blocks.body')"
        :aria-invalid="error ? 'true' : 'false'"
        :data-testid="`${testid}-body`"
        @input="set('body', ($event.target as HTMLTextAreaElement).value)"
      />
      <p
        v-if="error"
        class="sheet-error"
        :data-testid="`${testid}-error`"
      >
        {{ error }}
      </p>
    </template>
  </section>
</template>

<style scoped>
.sheet-text {
  display: grid;
  gap: 4px;
}
.sheet-text__break {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 calc(-1 * var(--sheet-pad, 0px)) 18px;
  color: var(--sheet-ink-2);
  font-size: 11px;
}
.sheet-text__break::before,
.sheet-text__break::after {
  content: '';
  flex: 1;
  border-top: 1px dashed #b9c2cc;
}
.sheet-text__title {
  margin: 0;
  color: var(--sheet-accent);
  font-size: 14px;
  font-weight: 700;
}
.sheet-text--annex .sheet-text__title {
  color: var(--sheet-ink);
  font-size: 20px;
  font-weight: 600;
}
.sheet-text__body {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}
.sheet-text__body--read {
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.sheet-text__field {
  width: 100%;
  min-height: 32px;
  padding: 4px 6px;
  margin: 0 -6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  resize: none;
  overflow: hidden;
}
.sheet-text__title.sheet-text__field {
  color: var(--sheet-accent);
}
.sheet-text--annex .sheet-text__title.sheet-text__field {
  color: var(--sheet-ink);
}
.sheet-text__field:hover {
  border-color: #c9d2dc;
}
.sheet-text__field:focus {
  border-color: #0e78ad;
  outline: none;
}
.sheet-text__field[aria-invalid='true'] {
  border-color: var(--ep-danger-text, #b42f3f);
}
.sheet-text__field::placeholder {
  color: #6b7480;
  font-style: italic;
  font-weight: 400;
}
</style>
