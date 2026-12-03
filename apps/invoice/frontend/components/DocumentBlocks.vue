<script setup lang="ts">
// The free blocks of a quote or a manual invoice, in their order, the same on its page and on its paper: each one its
// title (when it has one) and its text, plain and with its line breaks; an annex carries its mark and, on paper, starts
// a new page. Sizes follow the text around it, so the paper's smaller print shrinks them too.
import type { FreeBlock } from '../lib/sheet';
import './document-paper.css';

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
