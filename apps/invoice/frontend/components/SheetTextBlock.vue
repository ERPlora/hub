<script setup lang="ts">
// A free block of the sheet, written where it prints: its title and its plain text, which keeps its line breaks (a
// list is a dash at the start of each line). An annex shows the page break it starts on paper. Once the quote can no
// longer change, it reads as the paper prints it.
import type { FreeSheetBlock } from '../lib/sheetBlocks';
import './sheet-pieces.css';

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

function set(field: 'title' | 'body', value: string): void {
  emit('update:block', { ...props.block, [field]: value });
}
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
