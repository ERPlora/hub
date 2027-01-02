<script setup lang="ts">
// «Next number» of the edit window of a series: the number its next document would carry with what is typed, as the
// server writes it without using it. A series that already numbered a document says its own.
import { serverWhole } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';

import { nextNumberShown } from '../lib/nextNumber';
import type { SeriesOut } from '../../../../frontend/generated/operation-types/invoice';

const props = defineProps<{
  series: SeriesOut;
  /** What is typed in the window, as the person wrote it. */
  prefix: string;
  format: string;
  nextNumber: string;
}>();

const preview = useLive('invoice.series.preview', () => ({
  series_id: props.series.id,
  prefix: props.prefix.trim(),
  format: props.format.trim(),
  next_number: serverWhole(props.nextNumber) as number,
}));
const shown = nextNumberShown(preview, () => props.series.next_number);
</script>

<template>
  <p data-testid="invoice-series-preview">
    {{ $t('invoice.series.form.preview') }}: <strong>{{ shown }}</strong>
  </p>
</template>
