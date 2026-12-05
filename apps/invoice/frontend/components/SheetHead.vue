<script setup lang="ts">
// The head of the sheet, as the paper prints it: the logo and the business on the left and, on the right, its heading
// («Quote» unless another document says its own) and its number (a new one takes it when it is saved or issued). The
// document hands what it says under its number (`meta`: a quote's date and validity) and what it asks below them (the
// default slot).
import { shallowRef, watch } from 'vue';

import './document-paper.css';
import './quote-sheet.css';

const props = withDefaults(
  defineProps<{
    brand: string;
    /** Its number; empty while it is new. */
    number: string;
    heading?: string;
    /** Where the logo its A4 shows is served; empty, none. */
    logo?: string;
  }>(),
  { heading: '', logo: '' },
);

/** The logo could not be loaded: the A4 goes without it too. */
const broken = shallowRef(false);
watch(
  () => props.logo,
  () => (broken.value = false),
);
</script>

<template>
  <header class="sheet-head">
    <div class="sheet-head__business">
      <img
        v-if="logo && !broken"
        class="invoice-paper__logo"
        :src="logo"
        alt=""
        data-testid="sheet-logo"
        @error="broken = true"
      >
      <p
        class="sheet-head__brand"
        data-testid="sheet-brand"
      >
        {{ brand }}
      </p>
    </div>
    <div class="sheet-head__doc">
      <h2
        class="sheet-head__title"
        data-testid="sheet-heading"
      >
        {{ heading || $t('invoice.sheet.heading') }}
      </h2>
      <dl class="sheet-head__meta">
        <dt>{{ $t('invoice.paper.number') }}</dt>
        <dd data-testid="sheet-number">
          {{ number || '—' }}
        </dd>
        <slot name="meta" />
      </dl>
      <slot />
    </div>
  </header>
</template>
