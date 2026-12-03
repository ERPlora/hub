<script setup lang="ts">
// The free blocks of a quote or a manual invoice, in their order, the same on its page and on its paper: each one its
// title (when it has one) and its text, plain and with its line breaks; an annex carries its mark and, on paper, starts
// a new page. Sizes follow the text around it, so the paper's smaller print shrinks them too.
import type { FreeBlock } from '../lib/sheet';

defineProps<{
  blocks: readonly FreeBlock[];
  testid: string;
}>();
</script>

<template>
  <div
    v-if="blocks.length"
    class="document-blocks"
    :data-testid="testid"
  >
    <section
      v-for="(block, index) in blocks"
      :key="index"
      class="document-blocks__block"
      :class="{ 'document-blocks__block--annex': block.kind === 'annex' }"
      data-testid="document-block"
    >
      <p
        v-if="block.kind === 'annex'"
        class="document-blocks__mark"
        data-testid="document-block-annex"
      >
        {{ $t('invoice.document.annex') }}
      </p>
      <h3
        v-if="block.title.trim()"
        class="document-blocks__title"
        data-testid="document-block-title"
      >
        {{ block.title }}
      </h3>
      <!-- v-text keeps the body exact: plain text, its line breaks drawn by pre-line, never read as HTML. -->
      <p
        class="document-blocks__body"
        data-testid="document-block-body"
        v-text="block.body"
      />
    </section>
  </div>
</template>

<style scoped>
.document-blocks {
  display: grid;
  gap: 1em;
  margin: 1em 0;
}
.document-blocks__block {
  display: grid;
  gap: 0.25em;
}
.document-blocks__mark {
  margin: 0;
  font-size: 0.75em;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ion-color-medium, #6b6b6b);
}
.document-blocks__title {
  margin: 0;
  font-size: 1em;
  font-weight: 700;
}
.document-blocks__body {
  margin: 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
@media print {
  .document-blocks__block--annex {
    break-before: page;
  }
}
</style>
