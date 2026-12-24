<script setup lang="ts">
// «Next number» of «Quote numbering»: the number the next quote would carry with the prefix and the format typed, as
// the server writes it without using it.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';

import { nextNumberShown } from '../lib/nextNumber';

const props = defineProps<{
  /** The next number as the numbering is saved, said until the server answers. */
  saved: string;
  prefix: string;
  format: string;
}>();

const preview = useLive('invoice.quote_numbering.preview', () => ({
  prefix: props.prefix.trim(),
  format: props.format.trim(),
}));
const shown = nextNumberShown(preview, () => props.saved);
</script>

<template>
  <InlineFeedback
    tone="info"
    data-testid="quote-numbering-next"
  >
    {{ $t('invoice.series.form.preview') }}: {{ shown }}
  </InlineFeedback>
</template>
